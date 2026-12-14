using SchoolApp.Common;
using SchoolApp.Model.Dtos;

namespace SchoolApp.IService;

/// <summary>District / taluka / village master plus admin-editable form dropdown options and
/// office routing, mirroring the POC's admin "Masters" tab.</summary>
public interface IMasterService
{
    Task<List<DistrictDto>> DistrictsAsync();
    Task<List<TalukaDto>> TalukasAsync(Guid districtId);
    Task<List<VillageDto>> VillagesAsync(Guid talukaId);

    Task<ServiceResult<DistrictDto>> CreateDistrictAsync(UpsertDistrictRequest req);
    Task<ServiceResult<object?>> UpdateDistrictAsync(Guid id, UpsertDistrictRequest req);
    Task<ServiceResult<object?>> DeleteDistrictAsync(Guid id);

    Task<ServiceResult<TalukaDto>> CreateTalukaAsync(Guid districtId, UpsertTalukaRequest req);
    Task<ServiceResult<object?>> UpdateTalukaAsync(Guid id, UpsertTalukaRequest req);
    Task<ServiceResult<object?>> DeleteTalukaAsync(Guid id);

    Task<ServiceResult<VillageDto>> CreateVillageAsync(Guid talukaId, UpsertVillageRequest req);
    Task<ServiceResult<object?>> UpdateVillageAsync(Guid id, UpsertVillageRequest req);
    Task<ServiceResult<object?>> DeleteVillageAsync(Guid id);

    Task<List<MasterOptionDto>> OptionsAsync();
    Task<List<MasterOptionDto>> AllOptionsAsync();
    Task<MasterOptionDto> CreateOptionAsync(CreateMasterOptionRequest req);
    Task<ServiceResult<object?>> UpdateOptionAsync(Guid id, UpdateMasterOptionRequest req);
    Task<ServiceResult<object?>> DeleteOptionAsync(Guid id);

    Task<OfficeRoutingDto> OfficeRoutingAsync();
    Task<ServiceResult<object?>> UpdateOfficeRoutingAsync(UpdateOfficeRoutingRequest req);
}
