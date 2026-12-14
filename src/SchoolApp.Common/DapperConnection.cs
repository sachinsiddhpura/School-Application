using Dapper;
using MySqlConnector;

namespace SchoolApp.Common;

/// <summary>
/// Thin Dapper/MySqlConnector wrapper used by every SchoolApp.MYSQL repository - the MySQL
/// equivalent of the GMRCMetro reference project's GMRC.Common.DapperConnection, adapted to call
/// inline parameterized SQL text (CommandType.Text) instead of pre-existing stored procedures,
/// since this database has none (see the restructuring plan's "data access style" decision).
/// Every call logs and rethrows on failure rather than swallowing the error, so a bad query still
/// surfaces as the 500 response it always has, with the query now also recorded via ErrorLogger.
/// </summary>
public static class DapperConnection
{
    /// <summary>Set once at startup from ConnectionStrings:Default (see Program.cs).</summary>
    public static string ConnectionString { get; set; } = string.Empty;

    public static MySqlConnection CreateConnection() => new(ConnectionString);

    public static async Task<IEnumerable<T>> QueryAsync<T>(string sql, object? param = null)
    {
        try
        {
            await using var conn = CreateConnection();
            return await conn.QueryAsync<T>(sql, param);
        }
        catch (Exception ex)
        {
            ErrorLogger.Error("Error in query => " + sql, ex.ToString());
            throw;
        }
    }

    public static async Task<T?> QuerySingleOrDefaultAsync<T>(string sql, object? param = null)
    {
        try
        {
            await using var conn = CreateConnection();
            return await conn.QuerySingleOrDefaultAsync<T>(sql, param);
        }
        catch (Exception ex)
        {
            ErrorLogger.Error("Error in query => " + sql, ex.ToString());
            throw;
        }
    }

    public static async Task<T?> QueryFirstOrDefaultAsync<T>(string sql, object? param = null)
    {
        try
        {
            await using var conn = CreateConnection();
            return await conn.QueryFirstOrDefaultAsync<T>(sql, param);
        }
        catch (Exception ex)
        {
            ErrorLogger.Error("Error in query => " + sql, ex.ToString());
            throw;
        }
    }

    public static async Task<int> ExecuteAsync(string sql, object? param = null)
    {
        try
        {
            await using var conn = CreateConnection();
            return await conn.ExecuteAsync(sql, param);
        }
        catch (Exception ex)
        {
            ErrorLogger.Error("Error in exec => " + sql, ex.ToString());
            throw;
        }
    }

    public static async Task<T?> ExecuteScalarAsync<T>(string sql, object? param = null)
    {
        try
        {
            await using var conn = CreateConnection();
            return await conn.ExecuteScalarAsync<T>(sql, param);
        }
        catch (Exception ex)
        {
            ErrorLogger.Error("Error in scalar => " + sql, ex.ToString());
            throw;
        }
    }

    /// <summary>For a handful of operations (e.g. applying a batch of inserts together) that need
    /// one open connection/transaction shared across several statements.</summary>
    public static async Task<MySqlConnection> OpenConnectionAsync()
    {
        var conn = CreateConnection();
        await conn.OpenAsync();
        return conn;
    }
}
