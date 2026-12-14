using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using SchoolApp.Common;
using SchoolApp.Model.Master;
using SchoolApp.Model.Service;
using SchoolApp.MYSQL;

namespace SchoolApp.Web.Seed;

/// <summary>
/// Seeds the district/taluka/village master and demo accounts - the same accounts and locations
/// the POC shipped with (its LOC_SEED, carried over verbatim as locations-seed.json), so the
/// existing README's login list keeps working against the real database. Extend the location
/// master later from the admin Masters screen.
/// </summary>
public static class DevSeeder
{
    private record SeedVillage(string En, string Gu);
    private record SeedTaluka(string En, string Gu, List<SeedVillage> Villages);
    private record SeedDistrict(string En, string Gu, bool? Corp, List<SeedTaluka> Talukas);

    public static async Task SeedAsync(IServiceProvider sp)
    {
        var locations = sp.GetRequiredService<LocationRepository>();
        var options = sp.GetRequiredService<MasterOptionRepository>();
        var users = sp.GetRequiredService<UserRepository>();
        var env = sp.GetRequiredService<IHostEnvironment>();
        var hasher = new PasswordHasher<UserModel>();

        var districtsByName = new Dictionary<string, District>();

        if ((await locations.ListDistrictsAsync()).Count == 0)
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
                await locations.InsertDistrictAsync(district);
                districtsByName[sd.En] = district;

                foreach (var st in sd.Talukas)
                {
                    var taluka = new Taluka { Id = Guid.NewGuid(), DistrictId = district.Id, NameEn = st.En, NameGu = st.Gu };
                    await locations.InsertTalukaAsync(taluka);
                    foreach (var sv in st.Villages)
                        await locations.InsertVillageAsync(new Village { Id = Guid.NewGuid(), TalukaId = taluka.Id, NameEn = sv.En, NameGu = sv.Gu });
                }
            }

            // A DEO login for every district, and a DPEO login too for non-corporation districts
            // (schools in a corporation are always Urban/DEO) - matches the POC's convention. These
            // codes must match the Office options seeded below, and the Urban/Rural routing seeded
            // further down, which both default to the same two offices.
            foreach (var d in districtsByName.Values)
            {
                var slug = new string(d.NameEn.Where(char.IsLetter).ToArray()).ToLowerInvariant();
                await EnsureUserAsync(users, hasher, $"deo.{slug}@demo.in", "Officer@123", $"DEO {d.NameEn} (Demo)", AppRole.Officer, d.Id, "deo");
                if (!d.IsCorporation)
                    await EnsureUserAsync(users, hasher, $"dpeo.{slug}@demo.in", "Officer@123", $"DPEO {d.NameEn} (Demo)", AppRole.Officer, d.Id, "dpeo");
            }
        }

        async Task SeedOptionsIfMissing(MasterOptionType type, params (string Code, string En, string Gu)[] items)
        {
            if ((await options.ListAllAsync()).Any(o => o.Type == type)) return;
            var i = 0;
            foreach (var (code, en, gu) in items)
                await options.InsertAsync(new MasterOption { Id = Guid.NewGuid(), Type = type, Code = code, NameEn = en, NameGu = gu, SortOrder = i++ });
        }
        // These codes match the values the POC's forms already used, so existing/demo
        // application data keeps resolving to a label after the move to admin-managed masters.
        await SeedOptionsIfMissing(MasterOptionType.Medium,
            ("gujarati", "Gujarati", "ગુજરાતી"), ("hindi", "Hindi", "હિન્દી"), ("english", "English", "અંગ્રેજી"),
            ("sindhi", "Sindhi", "સિંધી"), ("urdu", "Urdu", "ઉર્દૂ"));
        await SeedOptionsIfMissing(MasterOptionType.Category,
            ("boys", "Boys", "કુમાર"), ("girls", "Girls", "કન્યા"), ("mixed", "Mixed (co-ed)", "મિશ્ર"));
        await SeedOptionsIfMissing(MasterOptionType.Act,
            ("bpt1950", "Bombay Public Trusts Act, 1950", "મુંબઈ સાર્વજનિક ટ્રસ્ટ અધિનિયમ - ૧૯૫૦"),
            ("srs1860", "Societies Registration Act, 1860", "સોસાયટી રજિસ્ટ્રેશન અધિનિયમ - ૧૮૬૦"),
            ("comp2013", "Companies Act, 2013 (Section 8)", "કંપની અધિનિયમ - ૨૦૧૩ (કલમ ૮)"));
        await SeedOptionsIfMissing(MasterOptionType.DocRejectReason,
            ("0", "Not legible / unclear copy", "નકલ વાંચી શકાય તેવી / સ્પષ્ટ નથી"),
            ("1", "Incomplete document", "દસ્તાવેજ અધૂરો છે"),
            ("2", "Not certified / attested", "પ્રમાણિત કરેલ નથી"),
            ("3", "Expired or out of date", "મુદત પૂરી થયેલ / જૂનો દસ્તાવેજ"),
            ("4", "Wrong document uploaded", "ખોટો દસ્તાવેજ અપલોડ કરેલ છે"),
            ("5", "Does not match the details in the application", "અરજીમાં દર્શાવેલ વિગતો સાથે મેળ ખાતો નથી"),
            ("6", "Other", "અન્ય"));
        // The two offices applications have always routed to - an admin can rename these, add
        // more, or repoint Urban/Rural to different offices entirely from the admin console.
        await SeedOptionsIfMissing(MasterOptionType.Office, ("deo", "DEO", "ડીઇઓ"), ("dpeo", "DPEO", "ડીપીઇઓ"));

        if (await options.GetRoutingOfficeAsync(AreaType.Urban) is null)
            await options.SetRoutingOfficeAsync(AreaType.Urban, "deo");
        if (await options.GetRoutingOfficeAsync(AreaType.Rural) is null)
            await options.SetRoutingOfficeAsync(AreaType.Rural, "dpeo");

        await EnsureUserAsync(users, hasher, "admin@demo.in", "Admin@123", "Administrator (Demo)", AppRole.Admin, null, null);
        await EnsureUserAsync(users, hasher, "headoffice@demo.in", "Head@123", "Director of Primary Education (Demo)", AppRole.HeadOffice, null, null);
        await EnsureUserAsync(users, hasher, "officer@demo.in", "Officer@123", "District Education Officer (Demo)", AppRole.Officer, null, null);
        await EnsureUserAsync(users, hasher, "applicant@demo.in", "Applicant@123", "Rameshbhai Patel", AppRole.Applicant, null, null);
    }

    private static async Task EnsureUserAsync(UserRepository users, PasswordHasher<UserModel> hasher, string email, string password,
        string fullName, AppRole role, Guid? districtId, string? officeCode)
    {
        if (await users.GetByEmailAsync(email) is not null) return;

        var user = new UserModel
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
            NormalizedUserName = email.ToUpperInvariant(),
            EmailConfirmed = true,
            FullName = fullName,
            Role = role,
            DistrictId = districtId,
            OfficeCode = officeCode,
            CreatedAt = DateTime.UtcNow
        };
        user.PasswordHash = hasher.HashPassword(user, password);
        await users.InsertAsync(user);
    }
}
