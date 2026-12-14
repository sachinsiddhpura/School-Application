using SchoolApp.Common;
using SchoolApp.Model.Service;

namespace SchoolApp.MYSQL;

/// <summary>Data access for the Applications table.</summary>
public class ApplicationRepository
{
    private const string Columns = @"Id, AppNo, Type, Status, ApplicantId, SchoolName, Medium, SchoolType, AreaType,
        DistrictId, TalukaId, VillageId, RouteDistrictId, RouteOfficeCode, FeeAmount,
        CurrentStep, ReachedStep, FormDataJson, CreatedAt, UpdatedAt, SubmittedAt";

    public Task<SchoolApplication?> GetByIdAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<SchoolApplication>(
            $"SELECT {Columns} FROM Applications WHERE Id = @Id", new { Id = id });

    public async Task<List<SchoolApplication>> ListByApplicantAsync(Guid applicantId)
        => (await DapperConnection.QueryAsync<SchoolApplication>(
            $"SELECT {Columns} FROM Applications WHERE ApplicantId = @ApplicantId ORDER BY CreatedAt DESC",
            new { ApplicantId = applicantId })).ToList();

    /// <summary>Everything currently routed to one officer's district + office, excluding drafts
    /// and applications still awaiting payment (an officer never sees those).</summary>
    public async Task<List<SchoolApplication>> ListForOfficerAsync(Guid districtId, string officeCode)
        => (await DapperConnection.QueryAsync<SchoolApplication>(
            $@"SELECT {Columns} FROM Applications
               WHERE RouteDistrictId = @DistrictId AND RouteOfficeCode = @OfficeCode
                 AND Status NOT IN (@Draft, @PaymentPending)
               ORDER BY CreatedAt DESC",
            new { DistrictId = districtId, OfficeCode = officeCode, Draft = ApplicationStatus.Draft, PaymentPending = ApplicationStatus.PaymentPending })).ToList();

    public async Task<List<SchoolApplication>> ListForHeadOfficeAsync()
        => (await DapperConnection.QueryAsync<SchoolApplication>(
            $@"SELECT {Columns} FROM Applications
               WHERE Status IN (@AppealSubmitted, @AppealApproved, @AppealRejected)
               ORDER BY CreatedAt DESC",
            new { AppealSubmitted = ApplicationStatus.AppealSubmitted, AppealApproved = ApplicationStatus.AppealApproved, AppealRejected = ApplicationStatus.AppealRejected })).ToList();

    public async Task<List<SchoolApplication>> ListAllAsync()
        => (await DapperConnection.QueryAsync<SchoolApplication>(
            $"SELECT {Columns} FROM Applications ORDER BY CreatedAt DESC")).ToList();

    public Task<int> CountByDistrictAsync(Guid districtId)
        => DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Applications WHERE DistrictId = @DistrictId", new { DistrictId = districtId });

    public async Task<bool> AnyByDistrictAsync(Guid districtId)
        => await CountByDistrictAsync(districtId) > 0;

    public async Task<bool> AnyByTalukaAsync(Guid talukaId)
        => await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Applications WHERE TalukaId = @TalukaId", new { TalukaId = talukaId }) > 0;

    public async Task<bool> AnyByVillageAsync(Guid villageId)
        => await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Applications WHERE VillageId = @VillageId", new { VillageId = villageId }) > 0;

    public async Task<bool> AnyByApplicantAsync(Guid applicantId)
        => await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Applications WHERE ApplicantId = @ApplicantId", new { ApplicantId = applicantId }) > 0;

    public Task InsertAsync(SchoolApplication a) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Applications
            (Id, AppNo, Type, Status, ApplicantId, SchoolName, Medium, SchoolType, AreaType,
             DistrictId, TalukaId, VillageId, RouteDistrictId, RouteOfficeCode, FeeAmount,
             CurrentStep, ReachedStep, FormDataJson, CreatedAt, UpdatedAt, SubmittedAt)
          VALUES
            (@Id, @AppNo, @Type, @Status, @ApplicantId, @SchoolName, @Medium, @SchoolType, @AreaType,
             @DistrictId, @TalukaId, @VillageId, @RouteDistrictId, @RouteOfficeCode, @FeeAmount,
             @CurrentStep, @ReachedStep, @FormDataJson, @CreatedAt, @UpdatedAt, @SubmittedAt)", a);

    public Task UpdateAsync(SchoolApplication a) => DapperConnection.ExecuteAsync(
        @"UPDATE Applications SET
            AppNo = @AppNo, Type = @Type, Status = @Status, SchoolName = @SchoolName, Medium = @Medium,
            SchoolType = @SchoolType, AreaType = @AreaType, DistrictId = @DistrictId, TalukaId = @TalukaId,
            VillageId = @VillageId, RouteDistrictId = @RouteDistrictId, RouteOfficeCode = @RouteOfficeCode,
            FeeAmount = @FeeAmount, CurrentStep = @CurrentStep, ReachedStep = @ReachedStep,
            FormDataJson = @FormDataJson, UpdatedAt = @UpdatedAt, SubmittedAt = @SubmittedAt
          WHERE Id = @Id", a);
}
