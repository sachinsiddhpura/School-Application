namespace SchoolApp.Domain.Entities;

public class Appeal
{
    public Guid Id { get; set; }

    public Guid ApplicationId { get; set; }
    public SchoolApplication? Application { get; set; }

    public string No { get; set; } = string.Empty;
    public int Seq { get; set; }
    public string Representative { get; set; } = string.Empty;
    public string Grounds { get; set; } = string.Empty;

    public DateTime FiledAt { get; set; } = DateTime.UtcNow;

    public Guid? DecisionId { get; set; }
    public Decision? Decision { get; set; }

    /// <summary>Head office hearing record: date, attendees, submissions, findings.</summary>
    public string? HearingJson { get; set; }
}
