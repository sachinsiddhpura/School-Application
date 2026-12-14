using System.Text.Json;
using Microsoft.AspNetCore.Http;

namespace SchoolApp.Common;

/// <summary>Typed session storage - the session-cookie equivalent of the old JWT claims payload.
/// Ported from the GMRCMetro reference project's GMRC.Common.SessionWrapper.</summary>
public static class SessionWrapper
{
    public static void Set<T>(this ISession session, string key, T value)
    {
        session.Set(key, JsonSerializer.SerializeToUtf8Bytes(value));
    }

    public static T? GetObject<T>(this ISession session, string key)
    {
        return session.TryGetValue(key, out var value) ? JsonSerializer.Deserialize<T>(value) : default;
    }
}
