using SchoolApp.Common;
using SchoolApp.Model.Dtos;

namespace SchoolApp.IService;

public interface IDistrictMasterService
{
    Task<List<DistrictDto>> ListAsync();
    Task<DistrictDto?> GetAsync(Guid id);
    Task<ServiceResult<DistrictDto>> CreateAsync(UpsertDistrictRequest req);
    Task<ServiceResult<object?>> UpdateAsync(Guid id, UpsertDistrictRequest req);
    Task<ServiceResult<object?>> DeleteAsync(Guid id);
}
