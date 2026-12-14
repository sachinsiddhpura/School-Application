using SchoolApp.Common;

namespace SchoolApp.Model.Service;

/// <summary>A district decision or an appeal (head office) decision on an application.</summary>
public class Decision
{
    public Guid Id { get; set; }
    public Guid ApplicationId { get; set; }

    public DecisionKind Kind { get; set; }
    public DecisionOutcome Outcome { get; set; }

    public Guid DecidedByUserId { get; set; }
    public string? OfficeCode { get; set; } // null for head office decisions

    public string OrderNo { get; set; } = string.Empty;
    public DateTime OutwardDate { get; set; }

    /// <summary>Rejection reasons (standard + custom) and remarks, inspection details, conditions of
    /// recognition, etc. - varies by outcome, kept as JSON like the form data.</summary>
    public string DetailsJson { get; set; } = "{}";

    public DateTime DecidedAt { get; set; } = DateTime.UtcNow;
}
