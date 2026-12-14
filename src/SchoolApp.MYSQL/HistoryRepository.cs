using SchoolApp.Common;
using SchoolApp.Model.Service;

namespace SchoolApp.MYSQL;

/// <summary>Data access for the HistoryEntries table.</summary>
public class HistoryRepository
{
    private const string Columns = "Id, ApplicationId, Event, Note, ByUserId, ByName, At";

    public async Task<List<ApplicationHistoryEntry>> ListByApplicationAsync(Guid applicationId)
        => (await DapperConnection.QueryAsync<ApplicationHistoryEntry>(
            $"SELECT {Columns} FROM HistoryEntries WHERE ApplicationId = @ApplicationId ORDER BY At",
            new { ApplicationId = applicationId })).ToList();

    public Task InsertAsync(ApplicationHistoryEntry h) => DapperConnection.ExecuteAsync(
        @"INSERT INTO HistoryEntries (Id, ApplicationId, Event, Note, ByUserId, ByName, At)
          VALUES (@Id, @ApplicationId, @Event, @Note, @ByUserId, @ByName, @At)", h);
}
