using SchoolApp.Common;
using SchoolApp.Model.Dtos;

namespace SchoolApp.IService;

public interface IVillageMasterService
{
    Task<List<VillageDto>> ListAsync(Guid talukaId);
    Task<ServiceResult<VillageDto>> CreateAsync(Guid talukaId, UpsertVillageRequest req);
    Task<ServiceResult<object?>> UpdateAsync(Guid id, UpsertVillageRequest req);
    Task<ServiceResult<object?>> DeleteAsync(Guid id);
}
