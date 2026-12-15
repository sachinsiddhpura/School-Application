using System.Text.Json;
using SchoolApp.Common;
using SchoolApp.Common.Storage;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;
using SchoolApp.Model.Service;

namespace SchoolApp.Service;

public class ApplicationService : IApplicationService
{
    private readonly IDistrictMasterService _districts;
    private readonly IMasterOptionService _options;
    private readonly IDocumentStorageService _storage;

    private const decimal FeeNewSchool = 25000m;

    private const string ApplicationColumns = @"Id, AppNo, Type, Status, ApplicantId, SchoolName, Medium, SchoolType, AreaType,
        DistrictId, TalukaId, VillageId, RouteDistrictId, RouteOfficeCode, FeeAmount,
        CurrentStep, ReachedStep, FormDataJson, CreatedAt, UpdatedAt, SubmittedAt";

    public ApplicationService(IDistrictMasterService districts, IMasterOptionService options, IDocumentStorageService storage)
    {
        _districts = districts;
        _options = options;
        _storage = storage;
    }

    // ---------- create / list / get ----------

    public async Task<ServiceResult<ApplicationDetailDto>> CreateAsync(SessionUserModel caller, CreateApplicationRequest req)
    {
        var district = await _districts.GetAsync(req.DistrictId);
        if (district is null) return ServiceResult<ApplicationDetailDto>.Fail(ServiceErrorKind.BadRequest, "Unknown district.");

        var areaType = district.IsCorporation ? AreaType.Urban : req.AreaType;
        var office = await _options.RouteOfficeCodeAsync(areaType);

        var app = new SchoolApplication
        {
            Id = Guid.NewGuid(),
            Type = req.Type,
            Status = ApplicationStatus.Draft,
            ApplicantId = caller.UserId,
            SchoolName = req.SchoolName,
            Medium = req.Medium,
            SchoolType = req.SchoolType,
            AreaType = areaType,
            DistrictId = req.DistrictId,
            TalukaId = req.TalukaId,
            VillageId = req.VillageId,
            RouteDistrictId = req.DistrictId,
            RouteOfficeCode = office,
            FeeAmount = req.Type == ApplicationType.New1To5 || req.Type == ApplicationType.New6To8 ? FeeNewSchool : 0,
            FormDataJson = "{}",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        await InsertApplicationAsync(app);
        await AddHistoryAsync(app.Id, "created", caller, "Application created");
        return ServiceResult<ApplicationDetailDto>.Ok(await ToDetailAsync(app));
    }

    public async Task<List<ApplicationSummaryDto>> MineAsync(SessionUserModel caller)
    {
        var list = (await DapperConnection.QueryAsync<SchoolApplication>(
            $"SELECT {ApplicationColumns} FROM Applications WHERE ApplicantId = @ApplicantId ORDER BY CreatedAt DESC",
            new { ApplicantId = caller.UserId })).ToList();
        return await ToSummaryListAsync(list);
    }

    public async Task<List<ApplicationSummaryDto>> ListAsync(SessionUserModel caller)
    {
        var list = caller.Role switch
        {
            AppRole.Officer => (await DapperConnection.QueryAsync<SchoolApplication>(
                $@"SELECT {ApplicationColumns} FROM Applications
                   WHERE RouteDistrictId = @DistrictId AND RouteOfficeCode = @OfficeCode
                     AND Status NOT IN (@Draft, @PaymentPending)
                   ORDER BY CreatedAt DESC",
                new { DistrictId = caller.DistrictId ?? Guid.Empty, OfficeCode = caller.OfficeCode ?? "", Draft = ApplicationStatus.Draft, PaymentPending = ApplicationStatus.PaymentPending })).ToList(),
            AppRole.HeadOffice => (await DapperConnection.QueryAsync<SchoolApplication>(
                $@"SELECT {ApplicationColumns} FROM Applications
                   WHERE Status IN (@AppealSubmitted, @AppealApproved, @AppealRejected)
                   ORDER BY CreatedAt DESC",
                new { AppealSubmitted = ApplicationStatus.AppealSubmitted, AppealApproved = ApplicationStatus.AppealApproved, AppealRejected = ApplicationStatus.AppealRejected })).ToList(),
            // Admin sees every application, every status.
            _ => (await DapperConnection.QueryAsync<SchoolApplication>(
                $"SELECT {ApplicationColumns} FROM Applications ORDER BY CreatedAt DESC")).ToList()
        };
        return await ToSummaryListAsync(list);
    }

    public async Task<ServiceResult<ApplicationDetailDto>> GetAsync(Guid id, SessionUserModel caller)
    {
        var app = await GetApplicationAsync(id);
        if (app is null) return ServiceResult<ApplicationDetailDto>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (!CanAccess(app, caller)) return ServiceResult<ApplicationDetailDto>.Fail(ServiceErrorKind.Forbidden, "Forbidden.");
        return ServiceResult<ApplicationDetailDto>.Ok(await ToDetailAsync(app));
    }

    // ---------- applicant wizard ----------

    public async Task<ServiceResult<object?>> SaveAsync(Guid id, SessionUserModel caller, SaveApplicationRequest req)
    {
        var app = await GetApplicationAsync(id);
        if (app is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (app.ApplicantId != caller.UserId) return ServiceResult<object?>.Fail(ServiceErrorKind.Forbidden, "Forbidden.");
        if (app.Status != ApplicationStatus.Draft) return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Only a draft can be edited.");

        app.FormDataJson = req.FormDataJson;
        app.CurrentStep = req.CurrentStep;
        app.ReachedStep = Math.Max(app.ReachedStep, req.ReachedStep);
        if (req.SchoolName is not null) app.SchoolName = req.SchoolName;
        if (req.FeeAmount is not null) app.FeeAmount = req.FeeAmount.Value;
        if (req.Medium is not null) app.Medium = req.Medium;
        if (req.SchoolType is not null) app.SchoolType = req.SchoolType;

        // The wizard's own "District" question (section C) is the authoritative address, more
        // detailed than the quick pick made when the draft was created - re-routes the application
        // to the matching district officer, the same rule CreateAsync uses.
        if (req.DistrictId is not null && req.DistrictId != app.DistrictId)
        {
            var district = await _districts.GetAsync(req.DistrictId.Value);
            if (district is null) return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Unknown district.");
            app.DistrictId = district.Id;
            var areaType = district.IsCorporation ? AreaType.Urban : (req.AreaType ?? app.AreaType);
            app.AreaType = areaType;
            app.RouteDistrictId = district.Id;
            app.RouteOfficeCode = await _options.RouteOfficeCodeAsync(areaType);
        }
        else if (req.AreaType is not null && req.AreaType != app.AreaType)
        {
            app.AreaType = req.AreaType.Value;
            app.RouteOfficeCode = await _options.RouteOfficeCodeAsync(app.AreaType);
        }
        app.TalukaId = req.TalukaId;
        app.VillageId = req.VillageId;

        app.UpdatedAt = DateTime.UtcNow;
        await UpdateApplicationAsync(app);
        return ServiceResult.Ok();
    }

    // ---------- documents ----------

    public async Task<ServiceResult<RequestUploadUrlResponse>> RequestUploadUrlAsync(Guid id, SessionUserModel caller, RequestUploadUrlRequest req)
    {
        var app = await GetApplicationAsync(id);
        if (app is null) return ServiceResult<RequestUploadUrlResponse>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (app.ApplicantId != caller.UserId) return ServiceResult<RequestUploadUrlResponse>.Fail(ServiceErrorKind.Forbidden, "Forbidden.");
        if (!await CanUploadDocumentAsync(app, req.SectionKey))
            return ServiceResult<RequestUploadUrlResponse>.Fail(ServiceErrorKind.BadRequest,
                "Only a draft can be edited, or an appeal attachment added before the appeal is filed.");

        // One file per checklist key: replacing an upload reuses the same row instead of piling up duplicates.
        var existing = await GetDocumentByDocKeyAsync(id, req.DocKey);
        if (existing is not null)
        {
            await _storage.DeleteAsync(existing.StorageKey);
            await DeleteDocumentRowAsync(existing.Id);
        }

        var key = _storage.BuildObjectKey(id, req.DocKey, req.FileName);
        var doc = new ApplicationDocument
        {
            Id = Guid.NewGuid(),
            ApplicationId = id,
            DocKey = req.DocKey,
            SectionKey = req.SectionKey,
            FileName = req.FileName,
            ContentType = req.ContentType,
            SizeBytes = req.SizeBytes,
            StorageKey = key,
            UploadedAt = DateTime.UtcNow
        };
        await InsertDocumentAsync(doc);

        var url = await _storage.GetUploadUrlAsync(key, req.ContentType, TimeSpan.FromMinutes(15));
        return ServiceResult<RequestUploadUrlResponse>.Ok(new RequestUploadUrlResponse(doc.Id, url.ToString(), key));
    }

    public async Task<ServiceResult<object?>> DeleteDocumentAsync(Guid id, Guid docId, SessionUserModel caller)
    {
        var app = await GetApplicationAsync(id);
        if (app is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (app.ApplicantId != caller.UserId) return ServiceResult<object?>.Fail(ServiceErrorKind.Forbidden, "Forbidden.");

        var doc = await GetDocumentAsync(docId, id);
        if (doc is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (!await CanUploadDocumentAsync(app, doc.SectionKey))
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest,
                "Only a draft can be edited, or an appeal attachment removed before the appeal is filed.");
        await _storage.DeleteAsync(doc.StorageKey);
        await DeleteDocumentRowAsync(docId);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<DownloadUrlResponse>> DownloadUrlAsync(Guid id, Guid docId, SessionUserModel caller)
    {
        var app = await GetApplicationAsync(id);
        if (app is null) return ServiceResult<DownloadUrlResponse>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (!CanAccess(app, caller)) return ServiceResult<DownloadUrlResponse>.Fail(ServiceErrorKind.Forbidden, "Forbidden.");
        var doc = await GetDocumentAsync(docId, id);
        if (doc is null) return ServiceResult<DownloadUrlResponse>.Fail(ServiceErrorKind.NotFound, "Not found.");

        var url = await _storage.GetDownloadUrlAsync(doc.StorageKey, TimeSpan.FromMinutes(10));
        return ServiceResult<DownloadUrlResponse>.Ok(new DownloadUrlResponse(url.ToString()));
    }

    public async Task<ServiceResult<object?>> ReviewDocumentAsync(Guid id, Guid docId, SessionUserModel caller, DocumentReviewRequest req)
    {
        var app = await GetApplicationAsync(id);
        if (app is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (!CanAccess(app, caller)) return ServiceResult<object?>.Fail(ServiceErrorKind.Forbidden, "Forbidden.");
        if (app.Status != ApplicationStatus.Submitted) return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Only a submitted application can be reviewed.");

        var doc = await GetDocumentAsync(docId, id);
        if (doc is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");

        doc.ReviewStatus = req.Status;
        doc.RejectReason = req.RejectReason;
        doc.RejectRemarks = req.RejectRemarks;
        doc.ReviewedByUserId = caller.UserId;
        doc.ReviewedAt = DateTime.UtcNow;
        await UpdateDocumentReviewAsync(doc);
        return ServiceResult.Ok();
    }

    // ---------- payment (submits the application) ----------

    public async Task<ServiceResult<PaymentResultDto>> PayAsync(Guid id, SessionUserModel caller, ConfirmPaymentRequest req)
    {
        var app = await GetApplicationAsync(id);
        if (app is null) return ServiceResult<PaymentResultDto>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (app.ApplicantId != caller.UserId) return ServiceResult<PaymentResultDto>.Fail(ServiceErrorKind.Forbidden, "Forbidden.");
        if (app.Status != ApplicationStatus.Draft && app.Status != ApplicationStatus.PaymentPending)
            return ServiceResult<PaymentResultDto>.Fail(ServiceErrorKind.BadRequest, "This application is not awaiting payment.");

        var txn = "TXN" + DateTime.UtcNow.Ticks;
        var receiptNo = "RCPT" + DateTime.UtcNow.Ticks;
        await InsertPaymentAsync(new Payment
        {
            Id = Guid.NewGuid(),
            ApplicationId = id,
            Amount = req.Amount,
            Method = req.Method,
            Status = PaymentStatus.Success,
            TransactionNo = txn,
            ReceiptNo = receiptNo,
            CreatedAt = DateTime.UtcNow,
            PaidAt = DateTime.UtcNow
        });

        app.AppNo = await GenerateAppNoAsync(app);
        app.Status = ApplicationStatus.Submitted;
        app.SubmittedAt = DateTime.UtcNow;
        app.UpdatedAt = DateTime.UtcNow;
        await UpdateApplicationAsync(app);
        await AddHistoryAsync(app.Id, "submitted", caller, $"Fee paid ({txn}); application submitted");

        return ServiceResult<PaymentResultDto>.Ok(new PaymentResultDto(await ToDetailAsync(app), txn, receiptNo));
    }

    // ---------- officer decision / transfer ----------

    public async Task<ServiceResult<object?>> DecideAsync(Guid id, SessionUserModel caller, DecisionRequest req)
    {
        var app = await GetApplicationAsync(id);
        if (app is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (!CanAccess(app, caller)) return ServiceResult<object?>.Fail(ServiceErrorKind.Forbidden, "Forbidden.");

        if (caller.Role == AppRole.Officer)
        {
            if (app.Status != ApplicationStatus.Submitted)
                return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Only a submitted application can be decided.");
        }
        else
        {
            if (app.Status != ApplicationStatus.AppealSubmitted)
                return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Only an application under appeal can be decided.");
        }

        var decision = new Decision
        {
            Id = Guid.NewGuid(),
            ApplicationId = id,
            Kind = caller.Role == AppRole.Officer ? DecisionKind.District : DecisionKind.Appeal,
            Outcome = req.Outcome,
            DecidedByUserId = caller.UserId,
            OfficeCode = caller.Role == AppRole.Officer ? caller.OfficeCode : null,
            OrderNo = req.OrderNo,
            OutwardDate = req.OutwardDate,
            DetailsJson = req.DetailsJson,
            DecidedAt = DateTime.UtcNow
        };
        await InsertDecisionAsync(decision);

        if (caller.Role == AppRole.Officer)
        {
            app.Status = req.Outcome == DecisionOutcome.Approved ? ApplicationStatus.Approved : ApplicationStatus.Rejected;
        }
        else
        {
            var appeal = await GetAppealByApplicationAsync(id);
            if (appeal is not null) await SetAppealDecisionAsync(appeal.Id, decision.Id);
            app.Status = req.Outcome == DecisionOutcome.Approved ? ApplicationStatus.AppealApproved : ApplicationStatus.AppealRejected;
        }
        app.UpdatedAt = DateTime.UtcNow;
        await UpdateApplicationAsync(app);
        await AddHistoryAsync(app.Id, app.Status.ToString(), caller, $"Order: {req.OrderNo}");
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<object?>> TransferAsync(Guid id, SessionUserModel caller, TransferRequest req)
    {
        var app = await GetApplicationAsync(id);
        if (app is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (!CanAccess(app, caller)) return ServiceResult<object?>.Fail(ServiceErrorKind.Forbidden, "Forbidden.");
        if (app.Status != ApplicationStatus.Submitted)
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Only a submitted application can be transferred.");

        // Resolved to the option's own Code (rather than trusting the request's casing) so a later
        // in-memory comparison against an officer's claim - e.g. CanAccess - is never fooled by a
        // client sending "Dpeo" where the stored/claimed form is "dpeo".
        var toOffice = await _options.GetActiveCodeAsync(MasterOptionType.Office, req.ToOffice);
        if (toOffice is null) return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Unknown office.");

        await InsertTransferAsync(new Transfer
        {
            Id = Guid.NewGuid(),
            ApplicationId = id,
            FromDistrictId = app.RouteDistrictId,
            FromOfficeCode = app.RouteOfficeCode,
            ToDistrictId = req.ToDistrictId,
            ToOfficeCode = toOffice,
            Reason = req.Reason,
            TransferredByUserId = caller.UserId,
            TransferredAt = DateTime.UtcNow
        });
        app.RouteDistrictId = req.ToDistrictId;
        app.RouteOfficeCode = toOffice;
        app.UpdatedAt = DateTime.UtcNow;
        await UpdateApplicationAsync(app);
        await AddHistoryAsync(app.Id, "transferred", caller, req.Reason);
        return ServiceResult.Ok();
    }

    // ---------- appeal ----------

    public async Task<ServiceResult<object?>> FileAppealAsync(Guid id, SessionUserModel caller, AppealRequest req)
    {
        var app = await GetApplicationAsync(id);
        if (app is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (app.ApplicantId != caller.UserId) return ServiceResult<object?>.Fail(ServiceErrorKind.Forbidden, "Forbidden.");
        if (app.Status != ApplicationStatus.Rejected)
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "An appeal can only be filed after a rejection.");
        if (await GetAppealByApplicationAsync(id) is not null)
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "An appeal has already been filed.");

        var seq = await DapperConnection.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM Appeals") + 1;
        var appeal = new Appeal
        {
            Id = Guid.NewGuid(),
            ApplicationId = id,
            No = $"{app.AppNo}/APL/{seq}",
            Seq = seq,
            Representative = req.Representative,
            Grounds = req.Grounds,
            FiledAt = DateTime.UtcNow
        };
        await InsertAppealAsync(appeal);
        app.Status = ApplicationStatus.AppealSubmitted;
        app.UpdatedAt = DateTime.UtcNow;
        await UpdateApplicationAsync(app);
        await AddHistoryAsync(app.Id, "appeal_submitted", caller, appeal.No);
        return ServiceResult.Ok();
    }

    // ---------- cross-feature existence checks ----------

    public Task<bool> AnyByApplicantAsync(Guid applicantId)
        => ExistsAsync("SELECT COUNT(*) FROM Applications WHERE ApplicantId = @ApplicantId", new { ApplicantId = applicantId });

    public Task<bool> AnyDecidedByAsync(Guid userId)
        => ExistsAsync("SELECT COUNT(*) FROM Decisions WHERE DecidedByUserId = @UserId", new { UserId = userId });

    private static async Task<bool> ExistsAsync(string sql, object param)
        => await DapperConnection.ExecuteScalarAsync<int>(sql, param) > 0;

    // ---------- helpers ----------

    /// <summary>
    /// The checklist documents can only be added/removed while the application is still a draft.
    /// An appeal attachment is the one exception: the applicant can add supporting files to the
    /// rejected application while filling in the appeal form, right up until it's actually filed
    /// (after which the appeal, like the main application, is a fixed record).
    /// </summary>
    private async Task<bool> CanUploadDocumentAsync(SchoolApplication app, string sectionKey)
    {
        if (app.Status == ApplicationStatus.Draft) return true;
        if (app.Status != ApplicationStatus.Rejected || sectionKey != "Appeal") return false;
        return await GetAppealByApplicationAsync(app.Id) is null;
    }

    private static bool CanAccess(SchoolApplication app, SessionUserModel caller) => caller.Role switch
    {
        AppRole.Applicant => app.ApplicantId == caller.UserId,
        AppRole.Officer => app.RouteDistrictId == caller.DistrictId && app.RouteOfficeCode == caller.OfficeCode,
        AppRole.HeadOffice => true,
        AppRole.Admin => true,
        _ => false
    };

    private async Task<string> GenerateAppNoAsync(SchoolApplication app)
    {
        var district = await _districts.GetAsync(app.DistrictId);
        var code = new string((district?.NameEn ?? "GEN").Where(char.IsLetter).Take(3).ToArray()).ToUpperInvariant();
        var year = DateTime.UtcNow.ToString("yy");
        var typeDigit = app.Type is ApplicationType.New1To5 or ApplicationType.New6To8 ? "2" : "3";
        var seq = await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Applications WHERE DistrictId = @DistrictId", new { app.DistrictId }) + 1;
        return $"{code}/{year}/{typeDigit}/{seq:D6}";
    }

    private Task AddHistoryAsync(Guid applicationId, string evt, SessionUserModel caller, string? note)
        => DapperConnection.ExecuteAsync(
            @"INSERT INTO HistoryEntries (Id, ApplicationId, Event, Note, ByUserId, ByName, At)
              VALUES (@Id, @ApplicationId, @Event, @Note, @ByUserId, @ByName, @At)",
            new ApplicationHistoryEntry
            {
                Id = Guid.NewGuid(),
                ApplicationId = applicationId,
                Event = evt,
                ByUserId = caller.UserId,
                ByName = caller.FullName,
                Note = note,
                At = DateTime.UtcNow
            });

    /// <summary>Resolves the "transferred from" district name for a batch of summaries in one query,
    /// same batching pattern as ToDetailAsync's NameOf for decided-by/transferred-by names.</summary>
    private async Task<List<ApplicationSummaryDto>> ToSummaryListAsync(List<SchoolApplication> list)
    {
        var transfers = await ListLatestTransfersForApplicationsAsync(list.Select(a => a.Id));
        var latestByApp = transfers.GroupBy(t => t.ApplicationId).ToDictionary(g => g.Key, g => g.OrderBy(t => t.TransferredAt).Last());

        var fromDistrictIds = latestByApp.Values.Select(t => t.FromDistrictId).Distinct().ToList();
        var districtNames = new Dictionary<Guid, string>();
        foreach (var did in fromDistrictIds)
        {
            var d = await _districts.GetAsync(did);
            if (d is not null) districtNames[did] = d.NameEn;
        }

        var result = new List<ApplicationSummaryDto>();
        foreach (var a in list)
        {
            var district = await _districts.GetAsync(a.DistrictId);
            latestByApp.TryGetValue(a.Id, out var t);
            result.Add(new ApplicationSummaryDto(a.Id, a.AppNo, a.Type, a.Status, a.SchoolName, TrustNameOf(a),
                district?.NameEn ?? "", a.FeeAmount, a.CreatedAt, a.SubmittedAt,
                t is not null, t?.FromOfficeCode, t is not null && districtNames.TryGetValue(t.FromDistrictId, out var dn) ? dn : null, t?.Reason));
        }
        return result;
    }

    private static string? TrustNameOf(SchoolApplication a)
    {
        try
        {
            var data = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(a.FormDataJson);
            if (data is not null && data.TryGetValue("trust_name", out var v) && v.ValueKind == JsonValueKind.String)
                return v.GetString();
        }
        catch (JsonException) { /* malformed/empty draft data - no trust name yet */ }
        return null;
    }

    // Decisions/transfers only store the acting user's id, not their name - resolved here in one
    // batched lookup rather than a per-row query or a schema change to denormalize a name column.
    private async Task<ApplicationDetailDto> ToDetailAsync(SchoolApplication a)
    {
        var documents = await ListDocumentsByApplicationAsync(a.Id);
        var decisions = await ListDecisionsByApplicationAsync(a.Id);
        var payments = await ListPaymentsByApplicationAsync(a.Id);
        var transfers = await ListTransfersByApplicationAsync(a.Id);
        var history = await ListHistoryByApplicationAsync(a.Id);
        var appeal = await GetAppealByApplicationAsync(a.Id);
        Decision? appealDecision = appeal?.DecisionId is Guid did ? await GetDecisionAsync(did) : null;

        var ids = new HashSet<Guid>();
        foreach (var dec in decisions) ids.Add(dec.DecidedByUserId);
        if (appealDecision is not null) ids.Add(appealDecision.DecidedByUserId);
        foreach (var t in transfers) ids.Add(t.TransferredByUserId);
        var names = new Dictionary<Guid, string>();
        foreach (var uid in ids)
        {
            var name = await GetUserFullNameAsync(uid);
            if (name is not null) names[uid] = name;
        }
        string NameOf(Guid id) => names.TryGetValue(id, out var n) ? n : "";

        DecisionDto ToDecisionDto(Decision d)
            => new(d.Id, d.Kind, d.Outcome, NameOf(d.DecidedByUserId), d.OfficeCode, d.OrderNo, d.OutwardDate, d.DetailsJson, d.DecidedAt);

        return new(a.Id, a.AppNo, a.Type, a.Status, a.SchoolName, a.Medium, a.SchoolType, a.AreaType,
            a.DistrictId, a.TalukaId, a.VillageId, a.FeeAmount, a.CurrentStep, a.ReachedStep, a.FormDataJson,
            a.RouteDistrictId, a.RouteOfficeCode,
            a.CreatedAt, a.SubmittedAt, documents.Select(ToDocumentDto).ToList(),
            decisions.OrderBy(d => d.DecidedAt).Select(ToDecisionDto).ToList(),
            appeal is null ? null : new AppealDto(appeal.Id, appeal.No, appeal.Seq, appeal.Representative, appeal.Grounds, appeal.FiledAt,
                appealDecision is null ? null : ToDecisionDto(appealDecision)),
            payments.OrderBy(p => p.CreatedAt).Select(p => new PaymentDto(p.Id, p.Amount, p.Method, p.Status, p.TransactionNo, p.ReceiptNo, p.PaidAt)).ToList(),
            transfers.OrderBy(t => t.TransferredAt).Select(t => new TransferDto(t.Id, t.FromDistrictId, t.FromOfficeCode, t.ToDistrictId, t.ToOfficeCode, t.Reason, NameOf(t.TransferredByUserId), t.TransferredAt)).ToList(),
            history.OrderBy(h => h.At).Select(h => new HistoryDto(h.Id, h.Event, h.Note, h.ByName, h.At)).ToList());
    }

    private static ApplicationDocumentDto ToDocumentDto(ApplicationDocument d)
        => new(d.Id, d.DocKey, d.SectionKey, d.FileName, d.ContentType, d.SizeBytes, d.ReviewStatus, d.RejectReason, d.RejectRemarks, d.UploadedAt);

    // ---------- Applications table ----------

    private Task<SchoolApplication?> GetApplicationAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<SchoolApplication>(
            $"SELECT {ApplicationColumns} FROM Applications WHERE Id = @Id", new { Id = id });

    private Task InsertApplicationAsync(SchoolApplication a) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Applications
            (Id, AppNo, Type, Status, ApplicantId, SchoolName, Medium, SchoolType, AreaType,
             DistrictId, TalukaId, VillageId, RouteDistrictId, RouteOfficeCode, FeeAmount,
             CurrentStep, ReachedStep, FormDataJson, CreatedAt, UpdatedAt, SubmittedAt)
          VALUES
            (@Id, @AppNo, @Type, @Status, @ApplicantId, @SchoolName, @Medium, @SchoolType, @AreaType,
             @DistrictId, @TalukaId, @VillageId, @RouteDistrictId, @RouteOfficeCode, @FeeAmount,
             @CurrentStep, @ReachedStep, @FormDataJson, @CreatedAt, @UpdatedAt, @SubmittedAt)", a);

    private Task UpdateApplicationAsync(SchoolApplication a) => DapperConnection.ExecuteAsync(
        @"UPDATE Applications SET
            AppNo = @AppNo, Type = @Type, Status = @Status, SchoolName = @SchoolName, Medium = @Medium,
            SchoolType = @SchoolType, AreaType = @AreaType, DistrictId = @DistrictId, TalukaId = @TalukaId,
            VillageId = @VillageId, RouteDistrictId = @RouteDistrictId, RouteOfficeCode = @RouteOfficeCode,
            FeeAmount = @FeeAmount, CurrentStep = @CurrentStep, ReachedStep = @ReachedStep,
            FormDataJson = @FormDataJson, UpdatedAt = @UpdatedAt, SubmittedAt = @SubmittedAt
          WHERE Id = @Id", a);

    // ---------- Documents table ----------

    private const string DocumentColumns = @"Id, ApplicationId, DocKey, SectionKey, FileName, ContentType, SizeBytes,
        StorageKey, ReviewStatus, RejectReason, RejectRemarks, ReviewedByUserId, ReviewedAt, UploadedAt";

    private async Task<List<ApplicationDocument>> ListDocumentsByApplicationAsync(Guid applicationId)
        => (await DapperConnection.QueryAsync<ApplicationDocument>(
            $"SELECT {DocumentColumns} FROM Documents WHERE ApplicationId = @ApplicationId ORDER BY UploadedAt",
            new { ApplicationId = applicationId })).ToList();

    private Task<ApplicationDocument?> GetDocumentAsync(Guid id, Guid applicationId)
        => DapperConnection.QuerySingleOrDefaultAsync<ApplicationDocument>(
            $"SELECT {DocumentColumns} FROM Documents WHERE Id = @Id AND ApplicationId = @ApplicationId",
            new { Id = id, ApplicationId = applicationId });

    private Task<ApplicationDocument?> GetDocumentByDocKeyAsync(Guid applicationId, string docKey)
        => DapperConnection.QuerySingleOrDefaultAsync<ApplicationDocument>(
            $"SELECT {DocumentColumns} FROM Documents WHERE ApplicationId = @ApplicationId AND DocKey = @DocKey",
            new { ApplicationId = applicationId, DocKey = docKey });

    private Task InsertDocumentAsync(ApplicationDocument d) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Documents
            (Id, ApplicationId, DocKey, SectionKey, FileName, ContentType, SizeBytes, StorageKey,
             ReviewStatus, RejectReason, RejectRemarks, ReviewedByUserId, ReviewedAt, UploadedAt)
          VALUES
            (@Id, @ApplicationId, @DocKey, @SectionKey, @FileName, @ContentType, @SizeBytes, @StorageKey,
             @ReviewStatus, @RejectReason, @RejectRemarks, @ReviewedByUserId, @ReviewedAt, @UploadedAt)", d);

    private Task UpdateDocumentReviewAsync(ApplicationDocument d) => DapperConnection.ExecuteAsync(
        @"UPDATE Documents SET ReviewStatus = @ReviewStatus, RejectReason = @RejectReason,
            RejectRemarks = @RejectRemarks, ReviewedByUserId = @ReviewedByUserId, ReviewedAt = @ReviewedAt
          WHERE Id = @Id", d);

    private Task DeleteDocumentRowAsync(Guid id) => DapperConnection.ExecuteAsync(
        "DELETE FROM Documents WHERE Id = @Id", new { Id = id });

    // ---------- Payments table ----------

    private async Task<List<Payment>> ListPaymentsByApplicationAsync(Guid applicationId)
        => (await DapperConnection.QueryAsync<Payment>(
            @"SELECT Id, ApplicationId, Amount, Method, Status, TransactionNo, ReceiptNo, BankRefNo, CinNo, CreatedAt, PaidAt
              FROM Payments WHERE ApplicationId = @ApplicationId ORDER BY CreatedAt",
            new { ApplicationId = applicationId })).ToList();

    private Task InsertPaymentAsync(Payment p) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Payments
            (Id, ApplicationId, Amount, Method, Status, TransactionNo, ReceiptNo, BankRefNo, CinNo, CreatedAt, PaidAt)
          VALUES
            (@Id, @ApplicationId, @Amount, @Method, @Status, @TransactionNo, @ReceiptNo, @BankRefNo, @CinNo, @CreatedAt, @PaidAt)", p);

    // ---------- Decisions table ----------

    private const string DecisionColumns = @"Id, ApplicationId, Kind, Outcome, DecidedByUserId, OfficeCode,
        OrderNo, OutwardDate, DetailsJson, DecidedAt";

    private async Task<List<Decision>> ListDecisionsByApplicationAsync(Guid applicationId)
        => (await DapperConnection.QueryAsync<Decision>(
            $"SELECT {DecisionColumns} FROM Decisions WHERE ApplicationId = @ApplicationId ORDER BY DecidedAt",
            new { ApplicationId = applicationId })).ToList();

    private Task<Decision?> GetDecisionAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<Decision>(
            $"SELECT {DecisionColumns} FROM Decisions WHERE Id = @Id", new { Id = id });

    private Task InsertDecisionAsync(Decision d) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Decisions
            (Id, ApplicationId, Kind, Outcome, DecidedByUserId, OfficeCode, OrderNo, OutwardDate, DetailsJson, DecidedAt)
          VALUES
            (@Id, @ApplicationId, @Kind, @Outcome, @DecidedByUserId, @OfficeCode, @OrderNo, @OutwardDate, @DetailsJson, @DecidedAt)", d);

    // ---------- Appeals table ----------

    private Task<Appeal?> GetAppealByApplicationAsync(Guid applicationId)
        => DapperConnection.QuerySingleOrDefaultAsync<Appeal>(
            "SELECT Id, ApplicationId, No, Seq, Representative, Grounds, FiledAt, DecisionId, HearingJson FROM Appeals WHERE ApplicationId = @ApplicationId",
            new { ApplicationId = applicationId });

    private Task InsertAppealAsync(Appeal a) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Appeals (Id, ApplicationId, No, Seq, Representative, Grounds, FiledAt, DecisionId, HearingJson)
          VALUES (@Id, @ApplicationId, @No, @Seq, @Representative, @Grounds, @FiledAt, @DecisionId, @HearingJson)", a);

    private Task SetAppealDecisionAsync(Guid appealId, Guid decisionId) => DapperConnection.ExecuteAsync(
        "UPDATE Appeals SET DecisionId = @DecisionId WHERE Id = @AppealId", new { AppealId = appealId, DecisionId = decisionId });

    // ---------- Transfers table ----------

    private async Task<List<Transfer>> ListTransfersByApplicationAsync(Guid applicationId)
        => (await DapperConnection.QueryAsync<Transfer>(
            @"SELECT Id, ApplicationId, FromDistrictId, FromOfficeCode, ToDistrictId, ToOfficeCode, Reason, TransferredByUserId, TransferredAt
              FROM Transfers WHERE ApplicationId = @ApplicationId ORDER BY TransferredAt",
            new { ApplicationId = applicationId })).ToList();

    /// <summary>Latest transfer per application, for a batch of applications (one query instead of
    /// N+1) - used to build the "transferred from" badge on a list of summaries.</summary>
    private async Task<List<Transfer>> ListLatestTransfersForApplicationsAsync(IEnumerable<Guid> applicationIds)
    {
        var ids = applicationIds.ToList();
        if (ids.Count == 0) return [];
        return (await DapperConnection.QueryAsync<Transfer>(
            @"SELECT Id, ApplicationId, FromDistrictId, FromOfficeCode, ToDistrictId, ToOfficeCode, Reason, TransferredByUserId, TransferredAt
              FROM Transfers WHERE ApplicationId IN @Ids ORDER BY TransferredAt",
            new { Ids = ids })).ToList();
    }

    private Task InsertTransferAsync(Transfer t) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Transfers (Id, ApplicationId, FromDistrictId, FromOfficeCode, ToDistrictId, ToOfficeCode, Reason, TransferredByUserId, TransferredAt)
          VALUES (@Id, @ApplicationId, @FromDistrictId, @FromOfficeCode, @ToDistrictId, @ToOfficeCode, @Reason, @TransferredByUserId, @TransferredAt)", t);

    // ---------- HistoryEntries table ----------

    private async Task<List<ApplicationHistoryEntry>> ListHistoryByApplicationAsync(Guid applicationId)
        => (await DapperConnection.QueryAsync<ApplicationHistoryEntry>(
            "SELECT Id, ApplicationId, Event, Note, ByUserId, ByName, At FROM HistoryEntries WHERE ApplicationId = @ApplicationId ORDER BY At",
            new { ApplicationId = applicationId })).ToList();

    // ---------- AspNetUsers (name resolution only - user CRUD itself lives in AccountService/UserService) ----------

    private Task<string?> GetUserFullNameAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<string>("SELECT FullName FROM AspNetUsers WHERE Id = @Id", new { Id = id });
}
