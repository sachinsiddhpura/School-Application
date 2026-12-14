using SchoolApp.Common;

namespace SchoolApp.Model.Master;

/// <summary>
/// One entry in an admin-editable form dropdown (medium of instruction, school category, trust
/// registration act, document rejection reason). Code is the stable value actually stored in an
/// application's FormDataJson or a document's RejectReason - it never changes once created, so
/// existing records keep resolving to a label even if an admin later renames or reorders options.
/// </summary>
public class MasterOption
{
    public Guid Id { get; set; }
    public MasterOptionType Type { get; set; }
    public string Code { get; set; } = string.Empty;
    public string NameEn { get; set; } = string.Empty;
    public string NameGu { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}
