using SchoolApp.Common;

namespace SchoolApp.Web.Seed;

/// <summary>Applies schema.sql on every startup - the CREATE TABLE IF NOT EXISTS replacement for
/// EF Core's db.Database.Migrate(), now that the app no longer uses EF Core. A database already
/// created by the old migrations is untouched (every statement here is a no-op against it); a
/// brand new one gets the same tables.</summary>
public static class SchemaInitializer
{
    public static async Task ApplyAsync(IHostEnvironment env)
    {
        var path = Path.Combine(env.ContentRootPath, "Seed", "schema.sql");
        var sql = await File.ReadAllTextAsync(path);

        // Strip "--" line comments before splitting, so a semicolon inside a comment (e.g. in a
        // sentence) can't be mistaken for a statement terminator.
        var withoutComments = string.Join('\n', sql.Split('\n').Select(line =>
        {
            var commentIndex = line.IndexOf("--", StringComparison.Ordinal);
            return commentIndex >= 0 ? line[..commentIndex] : line;
        }));

        foreach (var statement in withoutComments.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (statement.Length == 0) continue;
            await DapperConnection.ExecuteAsync(statement);
        }
    }
}
