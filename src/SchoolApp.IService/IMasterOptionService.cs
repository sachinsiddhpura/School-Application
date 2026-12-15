using SchoolApp.Common;
using SchoolApp.Model.Dtos;

namespace SchoolApp.IService;

/// <summary>Admin-editable form dropdown options (medium, category, act, document rejection
/// reasons, office) plus office routing (which office handles Urban vs. Rural applications) - kept
/// together in one service because they're interdependent (deleting an Office option checks
/// whether routing currently uses it; updating routing validates against active Office options).</summary>
public interface IMasterOptionService
{
    Task<List<MasterOptionDto>> ActiveAsync();
    Task<List<MasterOptionDto>> AllAsync();
    Task<MasterOptionDto> CreateAsync(CreateMasterOptionRequest req);
    Task<ServiceResult<object?>> UpdateAsync(Guid id, UpdateMasterOptionRequest req);
    Task<ServiceResult<object?>> DeleteAsync(Guid id);

    /// <summary>The option's own Code if it is active and of the given type, else null - used by
    /// other services to validate/resolve a client-supplied office code.</summary>
    Task<string?> GetActiveCodeAsync(MasterOptionType type, string code);

    /// <summary>Which office (by Code) currently handles a given area type, per the admin-configured
    /// routing rule - falls back to the original "deo"/"dpeo" codes if no rule row exists yet.</summary>
    Task<string> RouteOfficeCodeAsync(AreaType areaType);

    Task<OfficeRoutingDto> OfficeRoutingAsync();
    Task<ServiceResult<object?>> UpdateOfficeRoutingAsync(UpdateOfficeRoutingRequest req);
}
