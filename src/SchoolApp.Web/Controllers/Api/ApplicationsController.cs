using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolApp.Domain;
using SchoolApp.Domain.Entities;
using SchoolApp.Infrastructure;
using SchoolApp.Infrastructure.Storage;
using SchoolApp.Web.Dtos;

namespace SchoolApp.Web.Controllers.Api;

[ApiController]
[Route("api/applications")]
[Authorize]
public class ApplicationsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IDocumentStorageService _storage;

    public ApplicationsController(AppDbContext db, IDocumentStorageService storage)
    {
        _db = db;
        _storage = storage;
    }

    private const decimal FeeNewSchool = 25000m;
    private const decimal FeePerClass = 5000m;

    // ---------- create / list / get ----------

    [HttpPost]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<ActionResult<ApplicationDetailDto>> Create(CreateApplicationRequest req)
    {
        var district = await _db.Districts.FindAsync(req.DistrictId);
        if (district is null) return BadRequest(new { error = "Unknown district." });

        var areaType = district.IsCorporation ? AreaType.Urban : req.AreaType;
        var office = await RouteOfficeFor(areaType);

        var app = new SchoolApplication
        {
            Id = Guid.NewGuid(),
            Type = req.Type,
            Status = ApplicationStatus.Draft,
            ApplicantId = User.UserId(),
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
            FormDataJson = "{}"
        };
        _db.Applications.Add(app);
        AddHistory(app, "created", User.UserId(), "Application created");
        await _db.SaveChangesAsync();
        return Ok(await ToDetailAsync(app));
    }

    [HttpGet("mine")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<ActionResult<List<ApplicationSummaryDto>>> Mine()
    {
        var uid = User.UserId();
        var list = await _db.Applications.Include(a => a.District).Include(a => a.Transfers)
            .Where(a => a.ApplicantId == uid).OrderByDescending(a => a.CreatedAt)
            .ToListAsync();
        return await ToSummaryListAsync(list);
    }

    [HttpGet]
    [Authorize(Roles = $"{nameof(AppRole.Officer)},{nameof(AppRole.HeadOffice)},{nameof(AppRole.Admin)}")]
    public async Task<ActionResult<List<ApplicationSummaryDto>>> List()
    {
        var q = _db.Applications.Include(a => a.District).Include(a => a.Transfers).AsQueryable();
        var role = User.Role();
        if (role == AppRole.Officer)
        {
            var did = User.DistrictId(); var office = User.OfficeCode();
            q = q.Where(a => a.RouteDistrictId == did && a.RouteOfficeCode == office
                && a.Status != ApplicationStatus.Draft && a.Status != ApplicationStatus.PaymentPending);
        }
        else if (role == AppRole.HeadOffice)
        {
            q = q.Where(a => a.Status == ApplicationStatus.AppealSubmitted || a.Status == ApplicationStatus.AppealApproved || a.Status == ApplicationStatus.AppealRejected);
        }
        // Admin sees every application, every status.
        var list = await q.OrderByDescending(a => a.CreatedAt).ToListAsync();
        return await ToSummaryListAsync(list);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApplicationDetailDto>> Get(Guid id)
    {
        var app = await _db.Applications
            .Include(a => a.Documents)
            .Include(a => a.Decisions)
            .Include(a => a.Appeal!).ThenInclude(ap => ap.Decision)
            .Include(a => a.Payments)
            .Include(a => a.Transfers)
            .Include(a => a.History)
            .FirstOrDefaultAsync(a => a.Id == id);
        if (app is null) return NotFound();
        if (!await CanAccess(app)) return Forbid();
        return Ok(await ToDetailAsync(app));
    }

    // ---------- applicant wizard ----------

    [HttpPut("{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<IActionResult> Save(Guid id, SaveApplicationRequest req)
    {
        var app = await _db.Applications.FindAsync(id);
        if (app is null) return NotFound();
        if (app.ApplicantId != User.UserId()) return Forbid();
        if (app.Status != ApplicationStatus.Draft) return BadRequest(new { error = "Only a draft can be edited." });

        app.FormDataJson = req.FormDataJson;
        app.CurrentStep = req.CurrentStep;
        app.ReachedStep = Math.Max(app.ReachedStep, req.ReachedStep);
        if (req.SchoolName is not null) app.SchoolName = req.SchoolName;
        if (req.FeeAmount is not null) app.FeeAmount = req.FeeAmount.Value;
        if (req.Medium is not null) app.Medium = req.Medium;
        if (req.SchoolType is not null) app.SchoolType = req.SchoolType;

        // The wizard's own "District" question (section C) is the authoritative address, more
        // detailed than the quick pick made when the draft was created - re-routes the application
        // to the matching district officer, the same rule Create uses.
        if (req.DistrictId is not null && req.DistrictId != app.DistrictId)
        {
            var district = await _db.Districts.FindAsync(req.DistrictId.Value);
            if (district is null) return BadRequest(new { error = "Unknown district." });
            app.DistrictId = district.Id;
            var areaType = district.IsCorporation ? AreaType.Urban : (req.AreaType ?? app.AreaType);
            app.AreaType = areaType;
            app.RouteDistrictId = district.Id;
            app.RouteOfficeCode = await RouteOfficeFor(areaType);
        }
        else if (req.AreaType is not null && req.AreaType != app.AreaType)
        {
            app.AreaType = req.AreaType.Value;
            app.RouteOfficeCode = await RouteOfficeFor(app.AreaType);
        }
        app.TalukaId = req.TalukaId;
        app.VillageId = req.VillageId;

        app.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ---------- documents ----------

    [HttpPost("{id:guid}/documents/upload-url")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<ActionResult<RequestUploadUrlResponse>> RequestUploadUrl(Guid id, RequestUploadUrlRequest req)
    {
        var app = await _db.Applications.FindAsync(id);
        if (app is null) return NotFound();
        if (app.ApplicantId != User.UserId()) return Forbid();
        if (!await CanUploadDocument(app, req.SectionKey))
            return BadRequest(new { error = "Only a draft can be edited, or an appeal attachment added before the appeal is filed." });

        // One file per checklist key: replacing an upload reuses the same row instead of piling up duplicates.
        var existing = await _db.Documents.FirstOrDefaultAsync(d => d.ApplicationId == id && d.DocKey == req.DocKey);
        if (existing is not null)
        {
            await _storage.DeleteAsync(existing.StorageKey);
            _db.Documents.Remove(existing);
            await _db.SaveChangesAsync();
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
            StorageKey = key
        };
        _db.Documents.Add(doc);
        await _db.SaveChangesAsync();

        var url = await _storage.GetUploadUrlAsync(key, req.ContentType, TimeSpan.FromMinutes(15));
        return Ok(new RequestUploadUrlResponse(doc.Id, url.ToString(), key));
    }

    [HttpDelete("{id:guid}/documents/{docId:guid}")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<IActionResult> DeleteDocument(Guid id, Guid docId)
    {
        var app = await _db.Applications.FindAsync(id);
        if (app is null) return NotFound();
        if (app.ApplicantId != User.UserId()) return Forbid();

        var doc = await _db.Documents.FirstOrDefaultAsync(d => d.Id == docId && d.ApplicationId == id);
        if (doc is null) return NotFound();
        if (!await CanUploadDocument(app, doc.SectionKey))
            return BadRequest(new { error = "Only a draft can be edited, or an appeal attachment removed before the appeal is filed." });
        await _storage.DeleteAsync(doc.StorageKey);
        _db.Documents.Remove(doc);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("{id:guid}/documents/{docId:guid}/download-url")]
    public async Task<ActionResult<DownloadUrlResponse>> DownloadUrl(Guid id, Guid docId)
    {
        var app = await _db.Applications.FindAsync(id);
        if (app is null) return NotFound();
        if (!await CanAccess(app)) return Forbid();
        var doc = await _db.Documents.FirstOrDefaultAsync(d => d.Id == docId && d.ApplicationId == id);
        if (doc is null) return NotFound();

        var url = await _storage.GetDownloadUrlAsync(doc.StorageKey, TimeSpan.FromMinutes(10));
        return Ok(new DownloadUrlResponse(url.ToString()));
    }

    [HttpPost("{id:guid}/documents/{docId:guid}/review")]
    [Authorize(Roles = nameof(AppRole.Officer))]
    public async Task<IActionResult> ReviewDocument(Guid id, Guid docId, DocumentReviewRequest req)
    {
        var app = await _db.Applications.FindAsync(id);
        if (app is null) return NotFound();
        if (!await CanAccess(app)) return Forbid();
        if (app.Status != ApplicationStatus.Submitted) return BadRequest(new { error = "Only a submitted application can be reviewed." });

        var doc = await _db.Documents.FirstOrDefaultAsync(d => d.Id == docId && d.ApplicationId == id);
        if (doc is null) return NotFound();

        doc.ReviewStatus = req.Status;
        doc.RejectReason = req.RejectReason;
        doc.RejectRemarks = req.RejectRemarks;
        doc.ReviewedByUserId = User.UserId();
        doc.ReviewedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ---------- payment (submits the application) ----------

    [HttpPost("{id:guid}/payment")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<ActionResult<PaymentResultDto>> Pay(Guid id, ConfirmPaymentRequest req)
    {
        var app = await _db.Applications.Include(a => a.Documents).FirstOrDefaultAsync(a => a.Id == id);
        if (app is null) return NotFound();
        if (app.ApplicantId != User.UserId()) return Forbid();
        if (app.Status != ApplicationStatus.Draft && app.Status != ApplicationStatus.PaymentPending)
            return BadRequest(new { error = "This application is not awaiting payment." });

        var txn = "TXN" + DateTime.UtcNow.Ticks;
        var receiptNo = "RCPT" + DateTime.UtcNow.Ticks;
        // Added to the DbSet directly, not app.Payments.Add(...): see the comment on AddHistory -
        // the same new-entity-via-navigation gotcha applies here.
        _db.Payments.Add(new Payment
        {
            Id = Guid.NewGuid(),
            ApplicationId = id,
            Amount = req.Amount,
            Method = req.Method,
            Status = PaymentStatus.Success,
            TransactionNo = txn,
            ReceiptNo = receiptNo,
            PaidAt = DateTime.UtcNow
        });

        app.AppNo = await GenerateAppNo(app);
        app.Status = ApplicationStatus.Submitted;
        app.SubmittedAt = DateTime.UtcNow;
        AddHistory(app, "submitted", User.UserId(), $"Fee paid ({txn}); application submitted");

        await _db.SaveChangesAsync();
        return Ok(new PaymentResultDto(await ToDetailAsync(app), txn, receiptNo));
    }

    // ---------- officer decision / transfer ----------

    [HttpPost("{id:guid}/decision")]
    [Authorize(Roles = $"{nameof(AppRole.Officer)},{nameof(AppRole.HeadOffice)}")]
    public async Task<IActionResult> Decide(Guid id, DecisionRequest req)
    {
        var app = await _db.Applications.Include(a => a.Appeal).FirstOrDefaultAsync(a => a.Id == id);
        if (app is null) return NotFound();
        if (!await CanAccess(app)) return Forbid();

        var role = User.Role();
        if (role == AppRole.Officer)
        {
            if (app.Status != ApplicationStatus.Submitted) return BadRequest(new { error = "Only a submitted application can be decided." });
        }
        else
        {
            if (app.Status != ApplicationStatus.AppealSubmitted) return BadRequest(new { error = "Only an application under appeal can be decided." });
        }

        var decision = new Decision
        {
            Id = Guid.NewGuid(),
            ApplicationId = id,
            Kind = role == AppRole.Officer ? DecisionKind.District : DecisionKind.Appeal,
            Outcome = req.Outcome,
            DecidedByUserId = User.UserId(),
            OfficeCode = role == AppRole.Officer ? User.OfficeCode() : null,
            OrderNo = req.OrderNo,
            OutwardDate = req.OutwardDate,
            DetailsJson = req.DetailsJson
        };
        _db.Decisions.Add(decision);

        if (role == AppRole.Officer)
        {
            app.Status = req.Outcome == DecisionOutcome.Approved ? ApplicationStatus.Approved : ApplicationStatus.Rejected;
        }
        else
        {
            app.Appeal!.DecisionId = decision.Id;
            app.Status = req.Outcome == DecisionOutcome.Approved ? ApplicationStatus.AppealApproved : ApplicationStatus.AppealRejected;
        }

        AddHistory(app, app.Status.ToString(), User.UserId(), $"Order: {req.OrderNo}");
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("{id:guid}/transfer")]
    [Authorize(Roles = nameof(AppRole.Officer))]
    public async Task<IActionResult> Transfer(Guid id, TransferRequest req)
    {
        var app = await _db.Applications.FindAsync(id);
        if (app is null) return NotFound();
        if (!await CanAccess(app)) return Forbid();
        if (app.Status != ApplicationStatus.Submitted) return BadRequest(new { error = "Only a submitted application can be transferred." });
        // Resolved to the option's own Code (rather than trusting the request's casing) so a later
        // in-memory comparison against an officer's claim - e.g. CanAccess - is never fooled by a
        // client sending "Dpeo" where the stored/claimed form is "dpeo".
        var toOffice = await _db.MasterOptions.Where(o => o.Type == MasterOptionType.Office && o.Code == req.ToOffice && o.IsActive)
            .Select(o => o.Code).FirstOrDefaultAsync();
        if (toOffice is null) return BadRequest(new { error = "Unknown office." });

        _db.Transfers.Add(new Transfer
        {
            Id = Guid.NewGuid(),
            ApplicationId = id,
            FromDistrictId = app.RouteDistrictId,
            FromOfficeCode = app.RouteOfficeCode,
            ToDistrictId = req.ToDistrictId,
            ToOfficeCode = toOffice,
            Reason = req.Reason,
            TransferredByUserId = User.UserId()
        });
        app.RouteDistrictId = req.ToDistrictId;
        app.RouteOfficeCode = toOffice;
        AddHistory(app, "transferred", User.UserId(), req.Reason);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ---------- appeal ----------

    [HttpPost("{id:guid}/appeal")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<IActionResult> FileAppeal(Guid id, AppealRequest req)
    {
        var app = await _db.Applications.Include(a => a.Appeal).FirstOrDefaultAsync(a => a.Id == id);
        if (app is null) return NotFound();
        if (app.ApplicantId != User.UserId()) return Forbid();
        if (app.Status != ApplicationStatus.Rejected) return BadRequest(new { error = "An appeal can only be filed after a rejection." });
        if (app.Appeal is not null) return BadRequest(new { error = "An appeal has already been filed." });

        var seq = await _db.Appeals.CountAsync() + 1;
        var appeal = new Appeal
        {
            Id = Guid.NewGuid(),
            ApplicationId = id,
            No = $"{app.AppNo}/APL/{seq}",
            Seq = seq,
            Representative = req.Representative,
            Grounds = req.Grounds
        };
        _db.Appeals.Add(appeal);
        app.Status = ApplicationStatus.AppealSubmitted;
        AddHistory(app, "appeal_submitted", User.UserId(), appeal.No);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ---------- helpers ----------

    /// <summary>
    /// The checklist documents can only be added/removed while the application is still a draft.
    /// An appeal attachment is the one exception: the applicant can add supporting files to the
    /// rejected application while filling in the appeal form, right up until it's actually filed
    /// (after which the appeal, like the main application, is a fixed record).
    /// </summary>
    private async Task<bool> CanUploadDocument(SchoolApplication app, string sectionKey)
    {
        if (app.Status == ApplicationStatus.Draft) return true;
        if (app.Status != ApplicationStatus.Rejected || sectionKey != "Appeal") return false;
        return !await _db.Appeals.AnyAsync(a => a.ApplicationId == app.Id);
    }

    private Task<bool> CanAccess(SchoolApplication app)
    {
        var role = User.Role();
        return Task.FromResult(role switch
        {
            AppRole.Applicant => app.ApplicantId == User.UserId(),
            AppRole.Officer => app.RouteDistrictId == User.DistrictId() && app.RouteOfficeCode == User.OfficeCode(),
            AppRole.HeadOffice => true,
            AppRole.Admin => true,
            _ => false
        });
    }

    /// <summary>Which office (by Code) currently handles a given area type, per the admin-configured
    /// OfficeRoutingRule - falls back to the original "deo"/"dpeo" codes if no rule row exists yet
    /// (e.g. a database that predates this feature and hasn't been re-seeded).</summary>
    private async Task<string> RouteOfficeFor(AreaType areaType)
    {
        var code = await _db.OfficeRoutingRules.Where(r => r.AreaType == areaType).Select(r => r.OfficeCode).FirstOrDefaultAsync();
        return code ?? (areaType == AreaType.Urban ? "deo" : "dpeo");
    }

    private async Task<string> GenerateAppNo(SchoolApplication app)
    {
        var district = await _db.Districts.FindAsync(app.DistrictId);
        var code = new string((district?.NameEn ?? "GEN").Where(char.IsLetter).Take(3).ToArray()).ToUpperInvariant();
        var year = DateTime.UtcNow.ToString("yy");
        var typeDigit = app.Type is ApplicationType.New1To5 or ApplicationType.New6To8 ? "2" : "3";
        var seq = await _db.Applications.CountAsync(a => a.DistrictId == app.DistrictId) + 1;
        return $"{code}/{year}/{typeDigit}/{seq:D6}";
    }

    // Adds directly to the DbSet rather than app.History.Add(...): a new entity reached only via
    // collection navigation on an already-tracked (Unchanged/Modified, not Added) parent is marked
    // Modified rather than Added once its Guid key already holds a real value, so EF emits an
    // UPDATE for a row that doesn't exist yet instead of an INSERT.
    private void AddHistory(SchoolApplication app, string evt, Guid byUserId, string? note)
        => _db.HistoryEntries.Add(new ApplicationHistoryEntry { Id = Guid.NewGuid(), ApplicationId = app.Id, Event = evt, ByUserId = byUserId, ByName = User.Name(), Note = note });

    /// <summary>Resolves the "transferred from" district name for a batch of summaries in one query,
    /// same batching pattern as ToDetailAsync's NameOf for decided-by/transferred-by names.</summary>
    private async Task<List<ApplicationSummaryDto>> ToSummaryListAsync(List<SchoolApplication> list)
    {
        var fromDistrictIds = list.SelectMany(a => a.Transfers).Select(t => t.FromDistrictId).Distinct().ToList();
        var districtNames = fromDistrictIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await _db.Districts.Where(d => fromDistrictIds.Contains(d.Id)).ToDictionaryAsync(d => d.Id, d => d.NameEn);
        return list.Select(a => ToSummary(a, districtNames)).ToList();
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

    private static ApplicationSummaryDto ToSummary(SchoolApplication a, Dictionary<Guid, string> fromDistrictNames)
    {
        var t = a.Transfers.OrderBy(x => x.TransferredAt).LastOrDefault();
        return new(a.Id, a.AppNo, a.Type, a.Status, a.SchoolName, TrustNameOf(a), a.District?.NameEn ?? "", a.FeeAmount,
            a.CreatedAt, a.SubmittedAt,
            t is not null, t?.FromOfficeCode, t is not null && fromDistrictNames.TryGetValue(t.FromDistrictId, out var dn) ? dn : null, t?.Reason);
    }

    // Decisions/transfers only store the acting user's id, not their name - resolved here in one
    // batched lookup rather than a per-row query or a migration to denormalize a name column.
    private async Task<ApplicationDetailDto> ToDetailAsync(SchoolApplication a)
    {
        var ids = new HashSet<Guid>();
        foreach (var dec in a.Decisions) ids.Add(dec.DecidedByUserId);
        if (a.Appeal?.Decision is not null) ids.Add(a.Appeal.Decision.DecidedByUserId);
        foreach (var t in a.Transfers) ids.Add(t.TransferredByUserId);
        var names = ids.Count == 0
            ? new Dictionary<Guid, string>()
            : await _db.Users.Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName);
        string NameOf(Guid id) => names.TryGetValue(id, out var n) ? n : "";

        DecisionDto ToDecisionDto(Decision d)
            => new(d.Id, d.Kind, d.Outcome, NameOf(d.DecidedByUserId), d.OfficeCode, d.OrderNo, d.OutwardDate, d.DetailsJson, d.DecidedAt);

        return new(a.Id, a.AppNo, a.Type, a.Status, a.SchoolName, a.Medium, a.SchoolType, a.AreaType,
            a.DistrictId, a.TalukaId, a.VillageId, a.FeeAmount, a.CurrentStep, a.ReachedStep, a.FormDataJson,
            a.RouteDistrictId, a.RouteOfficeCode,
            a.CreatedAt, a.SubmittedAt, a.Documents.Select(ToDocumentDto).ToList(),
            a.Decisions.OrderBy(d => d.DecidedAt).Select(ToDecisionDto).ToList(),
            a.Appeal is null ? null : new AppealDto(a.Appeal.Id, a.Appeal.No, a.Appeal.Seq, a.Appeal.Representative, a.Appeal.Grounds, a.Appeal.FiledAt,
                a.Appeal.Decision is null ? null : ToDecisionDto(a.Appeal.Decision)),
            a.Payments.OrderBy(p => p.CreatedAt).Select(p => new PaymentDto(p.Id, p.Amount, p.Method, p.Status, p.TransactionNo, p.ReceiptNo, p.PaidAt)).ToList(),
            a.Transfers.OrderBy(t => t.TransferredAt).Select(t => new TransferDto(t.Id, t.FromDistrictId, t.FromOfficeCode, t.ToDistrictId, t.ToOfficeCode, t.Reason, NameOf(t.TransferredByUserId), t.TransferredAt)).ToList(),
            a.History.OrderBy(h => h.At).Select(h => new HistoryDto(h.Id, h.Event, h.Note, h.ByName, h.At)).ToList());
    }

    private static ApplicationDocumentDto ToDocumentDto(ApplicationDocument d)
        => new(d.Id, d.DocKey, d.SectionKey, d.FileName, d.ContentType, d.SizeBytes, d.ReviewStatus, d.RejectReason, d.RejectRemarks, d.UploadedAt);
}
