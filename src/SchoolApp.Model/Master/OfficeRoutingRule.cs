using SchoolApp.Common;

namespace SchoolApp.Model.Master;

/// <summary>
/// Which office (a MasterOption of type Office, by its stable Code) a newly created or re-addressed
/// application routes to for each area type. Exactly one row per AreaType (its primary key) - an
/// admin can repoint either row to a different office at any time, including to one they just added.
/// </summary>
public class OfficeRoutingRule
{
    public AreaType AreaType { get; set; }
    public string OfficeCode { get; set; } = string.Empty;
}
