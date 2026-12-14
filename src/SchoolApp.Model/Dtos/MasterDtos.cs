using SchoolApp.Common;

namespace SchoolApp.Model.Dtos;

public record DistrictDto(Guid Id, string NameEn, string NameGu, bool IsCorporation);
public record TalukaDto(Guid Id, Guid DistrictId, string NameEn, string NameGu);
public record VillageDto(Guid Id, Guid TalukaId, string NameEn, string NameGu);

public record UpsertDistrictRequest(string NameEn, string NameGu, bool IsCorporation);
public record UpsertTalukaRequest(string NameEn, string NameGu);
public record UpsertVillageRequest(string NameEn, string NameGu);

public record MasterOptionDto(Guid Id, MasterOptionType Type, string Code, string NameEn, string NameGu, int SortOrder, bool IsActive);
public record CreateMasterOptionRequest(MasterOptionType Type, string NameEn, string NameGu, int SortOrder);
public record UpdateMasterOptionRequest(string NameEn, string NameGu, int SortOrder, bool IsActive);

/// <summary>Which office (by Code, from the Office form options) handles Urban vs. Rural applications.</summary>
public record OfficeRoutingDto(string Urban, string Rural);
public record UpdateOfficeRoutingRequest(string Urban, string Rural);
