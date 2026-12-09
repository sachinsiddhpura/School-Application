namespace SchoolApp.Domain.Entities;

public class District
{
    public Guid Id { get; set; }
    public string NameEn { get; set; } = string.Empty;
    public string NameGu { get; set; } = string.Empty;
    /// <summary>A corporation district (e.g. Ahmedabad Corporation) is always Urban.</summary>
    public bool IsCorporation { get; set; }

    public ICollection<Taluka> Talukas { get; set; } = new List<Taluka>();
}

public class Taluka
{
    public Guid Id { get; set; }
    public Guid DistrictId { get; set; }
    public District? District { get; set; }
    public string NameEn { get; set; } = string.Empty;
    public string NameGu { get; set; } = string.Empty;

    public ICollection<Village> Villages { get; set; } = new List<Village>();
}

public class Village
{
    public Guid Id { get; set; }
    public Guid TalukaId { get; set; }
    public Taluka? Taluka { get; set; }
    public string NameEn { get; set; } = string.Empty;
    public string NameGu { get; set; } = string.Empty;
}
