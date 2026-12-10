using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SchoolApp.Domain;
using SchoolApp.Domain.Entities;
using SchoolApp.Infrastructure;

namespace SchoolApp.Web.Seed;

/// <summary>
/// Seeds roles, the district/taluka/village master and demo accounts - the same accounts and
/// locations the POC shipped with (its LOC_SEED, carried over verbatim as locations-seed.json),
/// so the existing README's login list keeps working against the real database. Extend the
/// location master later from the admin Masters screen.
/// </summary>
public static class DevSeeder
{
    private record SeedVillage(string En, string Gu);
    private record SeedTaluka(string En, string Gu, List<SeedVillage> Villages);
    private record SeedDistrict(string En, string Gu, bool? Corp, List<SeedTaluka> Talukas);

    public static async Task SeedAsync(IServiceProvider sp)
    {
        var db = sp.GetRequiredService<AppDbContext>();
        var env = sp.GetRequiredService<IHostEnvironment>();
        var roleManager = sp.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var userManager = sp.GetRequiredService<UserManager<ApplicationUser>>();

        foreach (var role in Enum.GetNames<AppRole>())
        {
            if (!await roleManager.RoleExistsAsync(role))
                await roleManager.CreateAsync(new IdentityRole<Guid>(role));
        }

        var districtsByName = new Dictionary<string, District>();

        if (!await db.Districts.AnyAsync())
        {
            var path = Path.Combine(env.ContentRootPath, "Seed", "locations-seed.json");
            var json = await File.ReadAllTextAsync(path);
            var seedDistricts = JsonSerializer.Deserialize<List<SeedDistrict>>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            }) ?? [];

            foreach (var sd in seedDistricts)
            {
                var district = new District
                {
                    Id = Guid.NewGuid(),
                    NameEn = sd.En,
                    NameGu = sd.Gu,
                    IsCorporation = sd.Corp ?? false
                };
                db.Districts.Add(district);
                districtsByName[sd.En] = district;

                foreach (var st in sd.Talukas)
                {
                    var taluka = new Taluka { Id = Guid.NewGuid(), DistrictId = district.Id, NameEn = st.En, NameGu = st.Gu };
                    db.Talukas.Add(taluka);
                    foreach (var sv in st.Villages)
                        db.Villages.Add(new Village { Id = Guid.NewGuid(), TalukaId = taluka.Id, NameEn = sv.En, NameGu = sv.Gu });
                }
            }
            await db.SaveChangesAsync();

            // A DEO login for every district, and a DPEO login too for non-corporation districts
            // (schools in a corporation are always Urban/DEO) - matches the POC's convention. These
            // codes must match the Office options seeded below, and the Urban/Rural routing seeded
            // further down, which both default to the same two offices.
            foreach (var d in districtsByName.Values)
            {
                var slug = new string(d.NameEn.Where(char.IsLetter).ToArray()).ToLowerInvariant();
                await EnsureUser(userManager, $"deo.{slug}@demo.in", "Officer@123", $"DEO {d.NameEn} (Demo)", AppRole.Officer, d.Id, "deo");
                if (!d.IsCorporation)
                    await EnsureUser(userManager, $"dpeo.{slug}@demo.in", "Officer@123", $"DPEO {d.NameEn} (Demo)", AppRole.Officer, d.Id, "dpeo");
            }
        }

        // Seeded per type, not gated on "any master option at all exists" - the OfficeAsMasterOption
        // migration inserts the two Office options directly (so a database upgraded from the old
        // OfficeType enum ends up with a matching master, not just backfilled FK-less codes), which
        // would otherwise make a single blanket guard skip seeding Medium/Category/Act/DocRejectReason.
        async Task SeedIfMissing(MasterOptionType type, params (string Code, string En, string Gu)[] items)
        {
            if (await db.MasterOptions.AnyAsync(o => o.Type == type)) return;
            var i = 0;
            foreach (var (code, en, gu) in items)
                db.MasterOptions.Add(new MasterOption { Id = Guid.NewGuid(), Type = type, Code = code, NameEn = en, NameGu = gu, SortOrder = i++ });
            await db.SaveChangesAsync();
        }
        // These codes match the values the POC's forms already used, so existing/demo
        // application data keeps resolving to a label after the move to admin-managed masters.
        await SeedIfMissing(MasterOptionType.Medium,
            ("gujarati", "Gujarati", "ગુજરાતી"), ("hindi", "Hindi", "હિન્દી"), ("english", "English", "અંગ્રેજી"),
            ("sindhi", "Sindhi", "સિંધી"), ("urdu", "Urdu", "ઉર્દૂ"));
        await SeedIfMissing(MasterOptionType.Category,
            ("boys", "Boys", "કુમાર"), ("girls", "Girls", "કન્યા"), ("mixed", "Mixed (co-ed)", "મિશ્ર"));
        await SeedIfMissing(MasterOptionType.Act,
            ("bpt1950", "Bombay Public Trusts Act, 1950", "મુંબઈ સાર્વજનિક ટ્રસ્ટ અધિનિયમ - ૧૯૫૦"),
            ("srs1860", "Societies Registration Act, 1860", "સોસાયટી રજિસ્ટ્રેશન અધિનિયમ - ૧૮૬૦"),
            ("comp2013", "Companies Act, 2013 (Section 8)", "કંપની અધિનિયમ - ૨૦૧૩ (કલમ ૮)"));
        await SeedIfMissing(MasterOptionType.DocRejectReason,
            ("0", "Not legible / unclear copy", "નકલ વાંચી શકાય તેવી / સ્પષ્ટ નથી"),
            ("1", "Incomplete document", "દસ્તાવેજ અધૂરો છે"),
            ("2", "Not certified / attested", "પ્રમાણિત કરેલ નથી"),
            ("3", "Expired or out of date", "મુદત પૂરી થયેલ / જૂનો દસ્તાવેજ"),
            ("4", "Wrong document uploaded", "ખોટો દસ્તાવેજ અપલોડ કરેલ છે"),
            ("5", "Does not match the details in the application", "અરજીમાં દર્શાવેલ વિગતો સાથે મેળ ખાતો નથી"),
            ("6", "Other", "અન્ય"));
        // The two offices applications have always routed to - an admin can rename these, add
        // more, or repoint Urban/Rural to different offices entirely from the admin console. Also
        // inserted directly by the OfficeAsMasterOption migration, so this is normally a no-op.
        await SeedIfMissing(MasterOptionType.Office, ("deo", "DEO", "ડીઇઓ"), ("dpeo", "DPEO", "ડીપીઇઓ"));

        if (!await db.OfficeRoutingRules.AnyAsync())
        {
            db.OfficeRoutingRules.Add(new OfficeRoutingRule { AreaType = AreaType.Urban, OfficeCode = "deo" });
            db.OfficeRoutingRules.Add(new OfficeRoutingRule { AreaType = AreaType.Rural, OfficeCode = "dpeo" });
            await db.SaveChangesAsync();
        }

        await EnsureUser(userManager, "admin@demo.in", "Admin@123", "Administrator (Demo)", AppRole.Admin, null, null);
        await EnsureUser(userManager, "headoffice@demo.in", "Head@123", "Director of Primary Education (Demo)", AppRole.HeadOffice, null, null);
        await EnsureUser(userManager, "officer@demo.in", "Officer@123", "District Education Officer (Demo)", AppRole.Officer, null, null);
        await EnsureUser(userManager, "applicant@demo.in", "Applicant@123", "Rameshbhai Patel", AppRole.Applicant, null, null);
    }

    private static async Task EnsureUser(UserManager<ApplicationUser> users, string email, string password,
        string fullName, AppRole role, Guid? districtId, string? officeCode)
    {
        if (await users.FindByEmailAsync(email) is not null) return;

        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = fullName,
            Role = role,
            DistrictId = districtId,
            OfficeCode = officeCode
        };
        var result = await users.CreateAsync(user, password);
        if (result.Succeeded)
            await users.AddToRoleAsync(user, role.ToString());
    }
}
