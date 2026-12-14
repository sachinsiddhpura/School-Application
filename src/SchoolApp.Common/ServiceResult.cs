namespace SchoolApp.Common;

/// <summary>How a failed ServiceResult should be surfaced over HTTP - lets the Service layer stay
/// HTTP-agnostic while still telling the Web layer's controllers which status code to use.</summary>
public enum ServiceErrorKind
{
    BadRequest,
    Unauthorized,
    Forbidden,
    NotFound,
    Conflict
}

/// <summary>Outcome of a Service-layer call: either a value, or an error with enough information
/// for a controller to produce the right ActionResult without any business logic of its own.</summary>
public class ServiceResult<T>
{
    public bool Success { get; private init; }
    public T? Value { get; private init; }
    public ServiceErrorKind ErrorKind { get; private init; }
    public string? Error { get; private init; }
    public IEnumerable<string>? Errors { get; private init; }

    public static ServiceResult<T> Ok(T value) => new() { Success = true, Value = value };

    public static ServiceResult<T> Fail(ServiceErrorKind kind, string error)
        => new() { Success = false, ErrorKind = kind, Error = error };

    public static ServiceResult<T> Fail(ServiceErrorKind kind, IEnumerable<string> errors)
        => new() { Success = false, ErrorKind = kind, Errors = errors, Error = string.Join(" ", errors) };
}

/// <summary>Non-generic shortcut for calls that only ever succeed with no body (NoContent) or fail.</summary>
public class ServiceResult : ServiceResult<object?>
{
    public static ServiceResult<object?> Ok() => ServiceResult<object?>.Ok(null);
}
