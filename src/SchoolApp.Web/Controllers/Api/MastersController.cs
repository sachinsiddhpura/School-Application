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

    [HttpPost("districts")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<DistrictDto>> CreateDistrict(UpsertDistrictRequest req)
    {
        if (await _db.Districts.AnyAsync(d => d.NameEn == req.NameEn))
            return Conflict(new { error = "A district with this name already exists." });

        var d = new District { Id = Guid.NewGuid(), NameEn = req.NameEn, NameGu = req.NameGu, IsCorporation = req.IsCorporation };
        _db.Districts.Add(d);
        await _db.SaveChangesAsync();

        // Matches the POC: adding a district also creates its officer login(s). A corporation
        // district's schools are always Urban, so only a DEO login makes sense there.
        var slug = new string(d.NameEn.Where(char.IsLetter).ToArray()).ToLowerInvariant();
        await EnsureOfficer($"deo.{slug}@demo.in", $"DEO {d.NameEn} (Demo)", d.Id, OfficeType.Deo);
        if (!d.IsCorporation)
            await EnsureOfficer($"dpeo.{slug}@demo.in", $"DPEO {d.NameEn} (Demo)", d.Id, OfficeType.Dpeo);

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

    private async Task EnsureOfficer(string email, string fullName, Guid districtId, OfficeType office)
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
            OfficeType = office
        };
        var result = await _users.CreateAsync(user, DefaultOfficerPassword);
        if (result.Succeeded) await _users.AddToRoleAsync(user, AppRole.Officer.ToString());
    }
}
