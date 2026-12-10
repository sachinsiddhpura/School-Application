using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolApp.Domain;
using SchoolApp.Domain.Entities;
using SchoolApp.Infrastructure;
using SchoolApp.Web.Dtos;

namespace SchoolApp.Web.Controllers.Api;

/// <summary>District / taluka / village master, mirroring the POC's admin "Masters" tab.
/// Read endpoints are public (needed for registration and the application form); writes are admin-only.</summary>
[ApiController]
[Route("api/masters")]
public class MastersController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly UserManager<ApplicationUser> _users;

    public MastersController(AppDbContext db, UserManager<ApplicationUser> users)
    {
        _db = db;
        _users = users;
    }

    private const string DefaultOfficerPassword = "Officer@123";

    [HttpGet("districts")]
    public async Task<ActionResult<List<DistrictDto>>> Districts()
        => await _db.Districts.OrderBy(d => d.NameEn)
            .Select(d => new DistrictDto(d.Id, d.NameEn, d.NameGu, d.IsCorporation)).ToListAsync();

    [HttpGet("districts/{districtId:guid}/talukas")]
    public async Task<ActionResult<List<TalukaDto>>> Talukas(Guid districtId)
        => await _db.Talukas.Where(t => t.DistrictId == districtId).OrderBy(t => t.NameEn)
            .Select(t => new TalukaDto(t.Id, t.DistrictId, t.NameEn, t.NameGu)).ToListAsync();

    [HttpGet("talukas/{talukaId:guid}/villages")]
    public async Task<ActionResult<List<VillageDto>>> Villages(Guid talukaId)
        => await _db.Villages.Where(v => v.TalukaId == talukaId).OrderBy(v => v.NameEn)
            .Select(v => new VillageDto(v.Id, v.TalukaId, v.NameEn, v.NameGu)).ToListAsync();

    // ---------- form dropdown options (medium, category, act, document rejection reasons) ----------

    [HttpGet("options")]
    public async Task<ActionResult<List<MasterOptionDto>>> Options()
        => await _db.MasterOptions.Where(o => o.IsActive).OrderBy(o => o.Type).ThenBy(o => o.SortOrder)
            .Select(o => new MasterOptionDto(o.Id, o.Type, o.Code, o.NameEn, o.NameGu, o.SortOrder, o.IsActive)).ToListAsync();

    [HttpGet("options/all")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<List<MasterOptionDto>>> AllOptions()
        => await _db.MasterOptions.OrderBy(o => o.Type).ThenBy(o => o.SortOrder)
            .Select(o => new MasterOptionDto(o.Id, o.Type, o.Code, o.NameEn, o.NameGu, o.SortOrder, o.IsActive)).ToListAsync();

    [HttpPost("options")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<MasterOptionDto>> CreateOption(CreateMasterOptionRequest req)
    {
        var code = await UniqueCode(req.Type, req.NameEn);
        var o = new MasterOption { Id = Guid.NewGuid(), Type = req.Type, Code = code, NameEn = req.NameEn, NameGu = req.NameGu, SortOrder = req.SortOrder };
        _db.MasterOptions.Add(o);
        await _db.SaveChangesAsync();
        return Ok(new MasterOptionDto(o.Id, o.Type, o.Code, o.NameEn, o.NameGu, o.SortOrder, o.IsActive));
    }

    [HttpPut("options/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateOption(Guid id, UpdateMasterOptionRequest req)
    {
        var o = await _db.MasterOptions.FindAsync(id);
        if (o is null) return NotFound();
        o.NameEn = req.NameEn; o.NameGu = req.NameGu; o.SortOrder = req.SortOrder; o.IsActive = req.IsActive;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("options/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> DeleteOption(Guid id)
    {
        var o = await _db.MasterOptions.FindAsync(id);
        if (o is null) return NotFound();
        if (o.Type == MasterOptionType.Office)
        {
            if (await _db.OfficeRoutingRules.AnyAsync(r => r.OfficeCode == o.Code))
                return Conflict(new { error = "This office currently handles Urban or Rural applications; repoint office routing before deleting it." });
            if (await _db.Users.AnyAsync(u => u.OfficeCode == o.Code))
                return Conflict(new { error = "This office has a staff account assigned to it and can't be deleted." });
        }
        _db.MasterOptions.Remove(o);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>
    /// A stable, URL-safe code derived from the English label (e.g. "Marathi" -> "marathi"), unique
    /// within its type - this is the value actually stored in application data, so it's generated
    /// once at creation and never changes, even if the label is edited later.
    /// </summary>
    private async Task<string> UniqueCode(MasterOptionType type, string nameEn)
    {
        var baseCode = new string(nameEn.Where(char.IsLetterOrDigit).ToArray()).ToLowerInvariant();
        if (baseCode.Length == 0) baseCode = "option";
        var code = baseCode;
        var n = 1;
        while (await _db.MasterOptions.AnyAsync(o => o.Type == type && o.Code == code))
            code = baseCode + (++n);
        return code;
    }

    [HttpPost("districts")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<DistrictDto>> CreateDistrict(UpsertDistrictRequest req)
    {
        if (await _db.Districts.AnyAsync(d => d.NameEn == req.NameEn))
            return Conflict(new { error = "A district with this name already exists." });

        var d = new District { Id = Guid.NewGuid(), NameEn = req.NameEn, NameGu = req.NameGu, IsCorporation = req.IsCorporation };
        _db.Districts.Add(d);
        await _db.SaveChangesAsync();

        // Matches the POC: adding a district also creates its officer login(s), for whichever
        // offices currently handle Urban/Rural (see the office-routing endpoints below - an admin
        // may have repointed these away from the original DEO/DPEO). A corporation district's
        // schools are always Urban, so only the Urban office's login makes sense there.
        var slug = new string(d.NameEn.Where(char.IsLetter).ToArray()).ToLowerInvariant();
        var urbanOffice = await RouteOfficeCode(AreaType.Urban);
        await EnsureOfficer($"{urbanOffice}.{slug}@demo.in", $"{urbanOffice.ToUpperInvariant()} {d.NameEn} (Demo)", d.Id, urbanOffice);
        if (!d.IsCorporation)
        {
            var ruralOffice = await RouteOfficeCode(AreaType.Rural);
            await EnsureOfficer($"{ruralOffice}.{slug}@demo.in", $"{ruralOffice.ToUpperInvariant()} {d.NameEn} (Demo)", d.Id, ruralOffice);
        }

        return Ok(new DistrictDto(d.Id, d.NameEn, d.NameGu, d.IsCorporation));
    }

    [HttpPut("districts/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateDistrict(Guid id, UpsertDistrictRequest req)
    {
        var d = await _db.Districts.FindAsync(id);
        if (d is null) return NotFound();
        d.NameEn = req.NameEn; d.NameGu = req.NameGu; d.IsCorporation = req.IsCorporation;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("districts/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> DeleteDistrict(Guid id)
    {
        if (await _db.Applications.AnyAsync(a => a.DistrictId == id))
            return Conflict(new { error = "District is used by an application and cannot be deleted." });
        var d = await _db.Districts.FindAsync(id);
        if (d is null) return NotFound();
        _db.Districts.Remove(d);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("districts/{districtId:guid}/talukas")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<TalukaDto>> CreateTaluka(Guid districtId, UpsertTalukaRequest req)
    {
        if (!await _db.Districts.AnyAsync(d => d.Id == districtId)) return NotFound();
        var t = new Taluka { Id = Guid.NewGuid(), DistrictId = districtId, NameEn = req.NameEn, NameGu = req.NameGu };
        _db.Talukas.Add(t);
        await _db.SaveChangesAsync();
        return Ok(new TalukaDto(t.Id, t.DistrictId, t.NameEn, t.NameGu));
    }

    [HttpPut("talukas/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateTaluka(Guid id, UpsertTalukaRequest req)
    {
        var t = await _db.Talukas.FindAsync(id);
        if (t is null) return NotFound();
        t.NameEn = req.NameEn; t.NameGu = req.NameGu;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("talukas/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> DeleteTaluka(Guid id)
    {
        if (await _db.Applications.AnyAsync(a => a.TalukaId == id))
            return Conflict(new { error = "Taluka is used by an application and cannot be deleted." });
        var t = await _db.Talukas.FindAsync(id);
        if (t is null) return NotFound();
        _db.Talukas.Remove(t);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("talukas/{talukaId:guid}/villages")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<VillageDto>> CreateVillage(Guid talukaId, UpsertVillageRequest req)
    {
        if (!await _db.Talukas.AnyAsync(t => t.Id == talukaId)) return NotFound();
        var v = new Village { Id = Guid.NewGuid(), TalukaId = talukaId, NameEn = req.NameEn, NameGu = req.NameGu };
        _db.Villages.Add(v);
        await _db.SaveChangesAsync();
        return Ok(new VillageDto(v.Id, v.TalukaId, v.NameEn, v.NameGu));
    }

    [HttpPut("villages/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateVillage(Guid id, UpsertVillageRequest req)
    {
        var v = await _db.Villages.FindAsync(id);
        if (v is null) return NotFound();
        v.NameEn = req.NameEn; v.NameGu = req.NameGu;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("villages/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> DeleteVillage(Guid id)
    {
        if (await _db.Applications.AnyAsync(a => a.VillageId == id))
            return Conflict(new { error = "Village is used by an application and cannot be deleted." });
        var v = await _db.Villages.FindAsync(id);
        if (v is null) return NotFound();
        _db.Villages.Remove(v);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private async Task EnsureOfficer(string email, string fullName, Guid districtId, string officeCode)
    {
        if (await _users.FindByEmailAsync(email) is not null) return;
        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = fullName,
            Role = AppRole.Officer,
            DistrictId = districtId,
            OfficeCode = officeCode
        };
        var result = await _users.CreateAsync(user, DefaultOfficerPassword);
        if (result.Succeeded) await _users.AddToRoleAsync(user, AppRole.Officer.ToString());
    }

    // ---------- office routing: which office (by Code) handles Urban vs. Rural applications ----------

    private async Task<string> RouteOfficeCode(AreaType areaType)
    {
        var code = await _db.OfficeRoutingRules.Where(r => r.AreaType == areaType).Select(r => r.OfficeCode).FirstOrDefaultAsync();
        return code ?? (areaType == AreaType.Urban ? "deo" : "dpeo");
    }

    [HttpGet("office-routing")]
    public async Task<ActionResult<OfficeRoutingDto>> OfficeRouting()
        => Ok(new OfficeRoutingDto(await RouteOfficeCode(AreaType.Urban), await RouteOfficeCode(AreaType.Rural)));

    [HttpPut("office-routing")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateOfficeRouting(UpdateOfficeRoutingRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Urban) || string.IsNullOrWhiteSpace(req.Rural))
            return BadRequest(new { error = "Both Urban and Rural need an office." });
        if (!await _db.MasterOptions.AnyAsync(o => o.Type == MasterOptionType.Office && o.Code == req.Urban && o.IsActive))
            return BadRequest(new { error = "Unknown office for Urban." });
        if (!await _db.MasterOptions.AnyAsync(o => o.Type == MasterOptionType.Office && o.Code == req.Rural && o.IsActive))
            return BadRequest(new { error = "Unknown office for Rural." });

        async Task SetRule(AreaType areaType, string code)
        {
            var row = await _db.OfficeRoutingRules.FindAsync(areaType);
            if (row is null) _db.OfficeRoutingRules.Add(new OfficeRoutingRule { AreaType = areaType, OfficeCode = code });
            else row.OfficeCode = code;
        }
        await SetRule(AreaType.Urban, req.Urban);
        await SetRule(AreaType.Rural, req.Rural);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
