using SchoolApp.Common;

namespace SchoolApp.Model.Service;

/// <summary>
/// One application (new school Std 1-5 / 6-8, additional classes, or progressive classes).
/// The form itself (sections A-D: trust, fee, school, facilities, declaration) has a field set
/// defined in configuration rather than a fixed schema, so it is kept as a JSON document
/// (FormDataJson) alongside the real, queryable workflow columns below.
/// </summary>
public class SchoolApplication
{
    public Guid Id { get; set; }

    /// <summary>Official application number, e.g. AHM/26/2/339520. Assigned once the fee is paid.</summary>
    public string? AppNo { get; set; }

    public ApplicationType Type { get; set; }
    public ApplicationStatus Status { get; set; } = ApplicationStatus.Draft;

    public Guid ApplicantId { get; set; }

    public string SchoolName { get; set; } = string.Empty;
    public string Medium { get; set; } = string.Empty;
    public string SchoolType { get; set; } = string.Empty; // boys / girls / mixed
    public AreaType AreaType { get; set; }

    public Guid DistrictId { get; set; }
    public Guid? TalukaId { get; set; }
    public Guid? VillageId { get; set; }

    /// <summary>Office currently handling the application: starts as the school's own district/office,
    /// changes when the application is transferred.</summary>
    public Guid RouteDistrictId { get; set; }
    public string RouteOfficeCode { get; set; } = string.Empty;

    public decimal FeeAmount { get; set; }

    /// <summary>Wizard progress: furthest step reached and the step currently open.</summary>
    public int CurrentStep { get; set; }
    public int ReachedStep { get; set; }

    /// <summary>Full section data (A-D + facilities + declaration), keyed by field key, as submitted by the wizard.</summary>
    public string FormDataJson { get; set; } = "{}";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? SubmittedAt { get; set; }
}
