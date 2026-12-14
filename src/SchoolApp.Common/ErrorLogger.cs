namespace SchoolApp.Common;

/// <summary>
/// Minimal static file logger, matching the call shape of the GMRCMetro reference project's
/// GMRC.Common.ErrorLogger (Error/Trace), without pulling in an external logging framework. Writes
/// one line per call to a rolling daily text file under <see cref="LogDirectory"/>. Never throws -
/// a logging failure must not break the request that triggered it.
/// </summary>
public static class ErrorLogger
{
    /// <summary>Set once at startup (see Program.cs) to the host's writable log folder.</summary>
    public static string LogDirectory { get; set; } = "logs";

    public static void Trace(string message, string location)
        => Write("TRACE", message, location, "", "", "");

    public static void Error(string message, string details, string controllerName = "", string actionName = "",
        string extra = "", bool isDbError = true)
        => Write(isDbError ? "ERROR" : "WARN", message, details, controllerName, actionName, extra);

    private static void Write(string level, string message, string details, string controllerName, string actionName, string extra)
    {
        try
        {
            Directory.CreateDirectory(LogDirectory);
            var file = Path.Combine(LogDirectory, $"app-{DateTime.UtcNow:yyyy-MM-dd}.log");
            var line = $"[{DateTime.UtcNow:O}] {level} {controllerName}.{actionName} - {message}" +
                (string.IsNullOrEmpty(details) ? "" : $"\r\n{details}") +
                (string.IsNullOrEmpty(extra) ? "" : $"\r\n{extra}") + "\r\n";
            File.AppendAllText(file, line);
        }
        catch
        {
            // Logging must never throw back into the caller.
        }
    }
}
