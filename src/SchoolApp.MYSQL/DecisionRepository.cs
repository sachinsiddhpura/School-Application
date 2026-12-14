using SchoolApp.Common;
using SchoolApp.Model.Service;

namespace SchoolApp.MYSQL;

/// <summary>Data access for the Decisions table.</summary>
public class DecisionRepository
{
    private const string Columns = @"Id, ApplicationId, Kind, Outcome, DecidedByUserId, OfficeCode,
        OrderNo, OutwardDate, DetailsJson, DecidedAt";

    public async Task<List<Decision>> ListByApplicationAsync(Guid applicationId)
        => (await DapperConnection.QueryAsync<Decision>(
            $"SELECT {Columns} FROM Decisions WHERE ApplicationId = @ApplicationId ORDER BY DecidedAt",
            new { ApplicationId = applicationId })).ToList();

    public Task<Decision?> GetAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<Decision>(
            $"SELECT {Columns} FROM Decisions WHERE Id = @Id", new { Id = id });

    public async Task<bool> AnyDecidedByAsync(Guid userId)
        => await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Decisions WHERE DecidedByUserId = @UserId", new { UserId = userId }) > 0;

    public Task InsertAsync(Decision d) => DapperConnection.ExecuteAsync(
        @"INSERT INTO Decisions
            (Id, ApplicationId, Kind, Outcome, DecidedByUserId, OfficeCode, OrderNo, OutwardDate, DetailsJson, DecidedAt)
          VALUES
            (@Id, @ApplicationId, @Kind, @Outcome, @DecidedByUserId, @OfficeCode, @OrderNo, @OutwardDate, @DetailsJson, @DecidedAt)", d);
}
