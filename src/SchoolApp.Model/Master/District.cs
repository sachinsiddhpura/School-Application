namespace SchoolApp.Model.Master;

public class District
{
    public Guid Id { get; set; }
    public string NameEn { get; set; } = string.Empty;
    public string NameGu { get; set; } = string.Empty;
    /// <summary>A corporation district (e.g. Ahmedabad Corporation) is always Urban.</summary>
    public bool IsCorporation { get; set; }
}

public class Taluka
{
    public Guid Id { get; set; }
    public Guid DistrictId { get; set; }
    public string NameEn { get; set; } = string.Empty;
    public string NameGu { get; set; } = string.Empty;
}

public class Village
{
    public Guid Id { get; set; }
    public Guid TalukaId { get; set; }
    public string NameEn { get; set; } = string.Empty;
    public string NameGu { get; set; } = string.Empty;
}
