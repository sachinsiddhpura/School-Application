namespace SchoolApp.Web.Dtos;

public record DistrictDto(Guid Id, string NameEn, string NameGu, bool IsCorporation);
public record TalukaDto(Guid Id, Guid DistrictId, string NameEn, string NameGu);
public record VillageDto(Guid Id, Guid TalukaId, string NameEn, string NameGu);

public record UpsertDistrictRequest(string NameEn, string NameGu, bool IsCorporation);
public record UpsertTalukaRequest(string NameEn, string NameGu);
public record UpsertVillageRequest(string NameEn, string NameGu);
