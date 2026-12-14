using SchoolApp.Common;
using SchoolApp.Model.Service;

namespace SchoolApp.MYSQL;

/// <summary>Data access for the Appeals table (one row per application, at most).</summary>
public class AppealRepository
{
    private const string Columns = "Id, ApplicationId, No, Seq, Representative, Grounds, FiledAt, DecisionId, HearingJson";

    public Task<Appeal?> GetByApplicationAsync(Guid applicationId)
        => DapperConnection.QuerySingleOrDefaultAsync<Appeal>(
            $"SELECT {Columns} FROM Appeals WHERE ApplicationId = @ApplicationId", new { ApplicationId = applicationId });

    public Task<int> CountAsync()
        => DapperConnection.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM Appeals");

    public Task InsertAsync(Appeal a) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Appeals (Id, ApplicationId, No, Seq, Representative, Grounds, FiledAt, DecisionId, HearingJson)
          VALUES (@Id, @ApplicationId, @No, @Seq, @Representative, @Grounds, @FiledAt, @DecisionId, @HearingJson)", a);

    public Task SetDecisionAsync(Guid appealId, Guid decisionId) => DapperConnection.ExecuteAsync(
        "UPDATE Appeals SET DecisionId = @DecisionId WHERE Id = @AppealId", new { AppealId = appealId, DecisionId = decisionId });
}
