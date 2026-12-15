using SchoolApp.Common;
using SchoolApp.Model.Dtos;

namespace SchoolApp.IService;

public interface ITalukaMasterService
{
    Task<List<TalukaDto>> ListAsync(Guid districtId);
    Task<ServiceResult<TalukaDto>> CreateAsync(Guid districtId, UpsertTalukaRequest req);
    Task<ServiceResult<object?>> UpdateAsync(Guid id, UpsertTalukaRequest req);
    Task<ServiceResult<object?>> DeleteAsync(Guid id);
}
