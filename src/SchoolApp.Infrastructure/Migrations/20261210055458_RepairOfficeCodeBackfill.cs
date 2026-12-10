using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SchoolApp.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RepairOfficeCodeBackfill : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // OfficeAsMasterOption's own backfill ran too late on this database: dotnet watch
            // auto-rebuilt and applied it the moment the migration file was created, before its
            // data-preserving edit (add column -> backfill -> drop column, instead of the
            // originally scaffolded drop-then-add) had been written to disk, so it ran the
            // data-losing version. This repairs what that left behind, heuristically:
            // - AspNetUsers.OfficeCode: every demo officer's email/full name already encodes which
            //   office they were created for (see DevSeeder/MastersController's EnsureOfficer).
            // - Applications.RouteOfficeCode: recomputed from AreaType, the same deterministic rule
            //   ApplicationsController.RouteOfficeFor uses when an application isn't transferred.
            // - Decisions.OfficeCode (district-level only): the deciding officer's own office,
            //   now that AspNetUsers is repaired.
            // Transfers.From/ToOfficeCode has no such signal to recover from and is left as-is.
            migrationBuilder.Sql("UPDATE `AspNetUsers` SET `OfficeCode` = 'deo' WHERE `OfficeCode` IS NULL AND (`Email` LIKE 'deo.%' OR `FullName` LIKE 'DEO %');");
            migrationBuilder.Sql("UPDATE `AspNetUsers` SET `OfficeCode` = 'dpeo' WHERE `OfficeCode` IS NULL AND (`Email` LIKE 'dpeo.%' OR `FullName` LIKE 'DPEO %');");
            migrationBuilder.Sql("UPDATE `Applications` SET `RouteOfficeCode` = IF(`AreaType` = 1, 'deo', 'dpeo') WHERE `RouteOfficeCode` = '' OR `RouteOfficeCode` IS NULL;");
            migrationBuilder.Sql(
                "UPDATE `Decisions` d JOIN `AspNetUsers` u ON d.`DecidedByUserId` = u.`Id` " +
                "SET d.`OfficeCode` = u.`OfficeCode` WHERE d.`OfficeCode` IS NULL AND d.`Kind` = 0;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {

        }
    }
}
