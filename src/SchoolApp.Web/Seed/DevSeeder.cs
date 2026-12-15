using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using SchoolApp.Common;
using SchoolApp.Model.Master;
using SchoolApp.Model.Service;

namespace SchoolApp.Web.Seed;

/// <summary>
/// Seeds the district/taluka/village master and demo accounts - the same accounts and locations
/// the POC shipped with (its LOC_SEED, carried over verbatim as locations-seed.json), so the
/// existing README's login list keeps working against the real database. Extend the location
/// master later from the admin Masters screen.
///
/// Talks to DapperConnection directly rather than through the Service layer: the admin-facing
/// write APIs (e.g. MasterOptionService.CreateAsync) derive option Codes from NameEn, which would
/// not reproduce the fixed codes ("mixed", "bpt1950", "0".."6", ...) application data and the
/// frontend already depend on.
/// </summary>
public static class DevSeeder
{
    private record SeedVillage(string En, string Gu);
    private record SeedTaluka(string En, string Gu, List<SeedVillage> Villages);
    private record SeedDistrict(string En, string Gu, bool? Corp, List<SeedTaluka> Talukas);

    public static async Task SeedAsync(IServiceProvider sp)
    {
        var env = sp.GetRequiredService<IHostEnvironment>();
        var hasher = new PasswordHasher<UserModel>();

        var districtsByName = new Dictionary<string, District>();

        if (await DapperConnection.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM Districts") == 0)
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
                await DapperConnection.ExecuteAsync(
                    "INSERT INTO Districts (Id, NameEn, NameGu, IsCorporation) VALUES (@Id, @NameEn, @NameGu, @IsCorporation)", district);
                districtsByName[sd.En] = district;

                foreach (var st in sd.Talukas)
                {
                    var taluka = new Taluka { Id = Guid.NewGuid(), DistrictId = district.Id, NameEn = st.En, NameGu = st.Gu };
                    await DapperConnection.ExecuteAsync(
                        "INSERT INTO Talukas (Id, DistrictId, NameEn, NameGu) VALUES (@Id, @DistrictId, @NameEn, @NameGu)", taluka);
                    foreach (var sv in st.Villages)
                        await DapperConnection.ExecuteAsync(
                            "INSERT INTO Villages (Id, TalukaId, NameEn, NameGu) VALUES (@Id, @TalukaId, @NameEn, @NameGu)",
                            new Village { Id = Guid.NewGuid(), TalukaId = taluka.Id, NameEn = sv.En, NameGu = sv.Gu });
                }
            }

            // A DEO login for every district, and a DPEO login too for non-corporation districts
            // (schools in a corporation are always Urban/DEO) - matches the POC's convention. These
            // codes must match the Office options seeded below, and the Urban/Rural routing seeded
            // further down, which both default to the same two offices.
            foreach (var d in districtsByName.Values)
            {
                var slug = new string(d.NameEn.Where(char.IsLetter).ToArray()).ToLowerInvariant();
                await EnsureUserAsync(hasher, $"deo.{slug}@demo.in", "Officer@123", $"DEO {d.NameEn} (Demo)", AppRole.Officer, d.Id, "deo");
                if (!d.IsCorporation)
                    await EnsureUserAsync(hasher, $"dpeo.{slug}@demo.in", "Officer@123", $"DPEO {d.NameEn} (Demo)", AppRole.Officer, d.Id, "dpeo");
            }
        }

        async Task SeedOptionsIfMissing(MasterOptionType type, params (string Code, string En, string Gu)[] items)
        {
            if (await DapperConnection.ExecuteScalarAsync<int>(
                    "SELECT COUNT(*) FROM MasterOptions WHERE Type = @Type", new { Type = type }) > 0) return;
            var i = 0;
            foreach (var (code, en, gu) in items)
                await DapperConnection.ExecuteAsync(
                    @"INSERT INTO MasterOptions (Id, Type, Code, NameEn, NameGu, SortOrder, IsActive)
                      VALUES (@Id, @Type, @Code, @NameEn, @NameGu, @SortOrder, @IsActive)",
                    new { Id = Guid.NewGuid(), Type = type, Code = code, NameEn = en, NameGu = gu, SortOrder = i++, IsActive = true });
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

        if (await DapperConnection.QuerySingleOrDefaultAsync<string>(
                "SELECT OfficeCode FROM OfficeRoutingRules WHERE AreaType = @AreaType", new { AreaType = AreaType.Urban }) is null)
            await SetRoutingOfficeAsync(AreaType.Urban, "deo");
        if (await DapperConnection.QuerySingleOrDefaultAsync<string>(
                "SELECT OfficeCode FROM OfficeRoutingRules WHERE AreaType = @AreaType", new { AreaType = AreaType.Rural }) is null)
            await SetRoutingOfficeAsync(AreaType.Rural, "dpeo");

        await EnsureUserAsync(hasher, "admin@demo.in", "Admin@123", "Administrator (Demo)", AppRole.Admin, null, null);
        await EnsureUserAsync(hasher, "headoffice@demo.in", "Head@123", "Director of Primary Education (Demo)", AppRole.HeadOffice, null, null);
        await EnsureUserAsync(hasher, "officer@demo.in", "Officer@123", "District Education Officer (Demo)", AppRole.Officer, null, null);
        await EnsureUserAsync(hasher, "applicant@demo.in", "Applicant@123", "Rameshbhai Patel", AppRole.Applicant, null, null);
    }

    private static Task SetRoutingOfficeAsync(AreaType areaType, string officeCode) => DapperConnection.ExecuteAsync(
        @"INSERT INTO OfficeRoutingRules (AreaType, OfficeCode) VALUES (@AreaType, @OfficeCode)
          ON DUPLICATE KEY UPDATE OfficeCode = @OfficeCode",
        new { AreaType = areaType, OfficeCode = officeCode });

    private static async Task EnsureUserAsync(PasswordHasher<UserModel> hasher, string email, string password,
        string fullName, AppRole role, Guid? districtId, string? officeCode)
    {
        var exists = await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM AspNetUsers WHERE NormalizedEmail = @Email", new { Email = email.ToUpperInvariant() }) > 0;
        if (exists) return;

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

        await DapperConnection.ExecuteAsync(
            @"INSERT INTO AspNetUsers
                (Id, FullName, Email, NormalizedEmail, UserName, NormalizedUserName, PasswordHash,
                 EmailConfirmed, Role, DistrictId, OfficeCode, CreatedAt)
              VALUES
                (@Id, @FullName, @Email, @NormalizedEmail, @UserName, @NormalizedUserName, @PasswordHash,
                 @EmailConfirmed, @Role, @DistrictId, @OfficeCode, @CreatedAt)", user);
    }
}
