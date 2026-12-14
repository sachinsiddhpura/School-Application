using SchoolApp.Common;
using SchoolApp.Model.Service;

namespace SchoolApp.MYSQL;

/// <summary>Data access for the Transfers table.</summary>
public class TransferRepository
{
    private const string Columns = @"Id, ApplicationId, FromDistrictId, FromOfficeCode, ToDistrictId, ToOfficeCode,
        Reason, TransferredByUserId, TransferredAt";

    public async Task<List<Transfer>> ListByApplicationAsync(Guid applicationId)
        => (await DapperConnection.QueryAsync<Transfer>(
            $"SELECT {Columns} FROM Transfers WHERE ApplicationId = @ApplicationId ORDER BY TransferredAt",
            new { ApplicationId = applicationId })).ToList();

    /// <summary>Latest transfer per application, for a batch of applications (one query instead of
    /// N+1) - used to build the "transferred from" badge on a list of summaries.</summary>
    public async Task<List<Transfer>> ListLatestForApplicationsAsync(IEnumerable<Guid> applicationIds)
    {
        var ids = applicationIds.ToList();
        if (ids.Count == 0) return [];
        return (await DapperConnection.QueryAsync<Transfer>(
            $"SELECT {Columns} FROM Transfers WHERE ApplicationId IN @Ids ORDER BY TransferredAt",
            new { Ids = ids })).ToList();
    }

    public Task InsertAsync(Transfer t) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Transfers (Id, ApplicationId, FromDistrictId, FromOfficeCode, ToDistrictId, ToOfficeCode, Reason, TransferredByUserId, TransferredAt)
          VALUES (@Id, @ApplicationId, @FromDistrictId, @FromOfficeCode, @ToDistrictId, @ToOfficeCode, @Reason, @TransferredByUserId, @TransferredAt)", t);
}
