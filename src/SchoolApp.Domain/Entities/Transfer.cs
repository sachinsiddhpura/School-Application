namespace SchoolApp.Domain.Entities;

/// <summary>A transfer of an application to another district's DEO/DPEO office.</summary>
public class Transfer
{
    public Guid Id { get; set; }

    public Guid ApplicationId { get; set; }
    public SchoolApplication? Application { get; set; }

    public Guid FromDistrictId { get; set; }
    public OfficeType FromOffice { get; set; }
    public Guid ToDistrictId { get; set; }
    public OfficeType ToOffice { get; set; }

    public string Reason { get; set; } = string.Empty;
    public Guid TransferredByUserId { get; set; }
    public DateTime TransferredAt { get; set; } = DateTime.UtcNow;
}

public class ApplicationHistoryEntry
{
    public Guid Id { get; set; }

    public Guid ApplicationId { get; set; }
    public SchoolApplication? Application { get; set; }

    public string Event { get; set; } = string.Empty;
    public string? Note { get; set; }
    public Guid? ByUserId { get; set; }
    public string ByName { get; set; } = string.Empty;

    public DateTime At { get; set; } = DateTime.UtcNow;
}
