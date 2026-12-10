using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SchoolApp.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class OfficeAsMasterOption : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Add the new string columns alongside the old enum (int) ones first, backfill them
            // from the old values (0 = Deo -> "deo", 1 = Dpeo -> "dpeo" - the enum's only two
            // members, and the Office codes DevSeeder has always used for them), then drop the old
            // columns - existing staff assignments, decisions, applications and transfers keep
            // resolving to the same office instead of losing it.
            migrationBuilder.AddColumn<string>(
                name: "FromOfficeCode",
                table: "Transfers",
                type: "longtext",
                nullable: false,
                defaultValue: "")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "ToOfficeCode",
                table: "Transfers",
                type: "longtext",
                nullable: false,
                defaultValue: "")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "OfficeCode",
                table: "Decisions",
                type: "longtext",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "OfficeCode",
                table: "AspNetUsers",
                type: "longtext",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "RouteOfficeCode",
                table: "Applications",
                type: "longtext",
                nullable: false,
                defaultValue: "")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.Sql("UPDATE `Transfers` SET `FromOfficeCode` = IF(`FromOffice` = 0, 'deo', 'dpeo');");
            migrationBuilder.Sql("UPDATE `Transfers` SET `ToOfficeCode` = IF(`ToOffice` = 0, 'deo', 'dpeo');");
            migrationBuilder.Sql("UPDATE `Decisions` SET `OfficeCode` = CASE `Office` WHEN 0 THEN 'deo' WHEN 1 THEN 'dpeo' ELSE NULL END;");
            migrationBuilder.Sql("UPDATE `AspNetUsers` SET `OfficeCode` = CASE `OfficeType` WHEN 0 THEN 'deo' WHEN 1 THEN 'dpeo' ELSE NULL END;");
            migrationBuilder.Sql("UPDATE `Applications` SET `RouteOfficeCode` = IF(`RouteOffice` = 0, 'deo', 'dpeo');");

            migrationBuilder.DropColumn(
                name: "FromOffice",
                table: "Transfers");

            migrationBuilder.DropColumn(
                name: "ToOffice",
                table: "Transfers");

            migrationBuilder.DropColumn(
                name: "Office",
                table: "Decisions");

            migrationBuilder.DropColumn(
                name: "OfficeType",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "RouteOffice",
                table: "Applications");

            migrationBuilder.CreateTable(
                name: "OfficeRoutingRules",
                columns: table => new
                {
                    AreaType = table.Column<int>(type: "int", nullable: false),
                    OfficeCode = table.Column<string>(type: "longtext", nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OfficeRoutingRules", x => x.AreaType);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            // Seed the Office form options and the Urban/Rural routing rule here too, not only in
            // DevSeeder, so an existing (non-fresh) database ends up in a consistent state: every
            // AspNetUsers/Decisions/Applications/Transfers row just backfilled above with "deo" or
            // "dpeo" needs a matching Office option and routing rule to actually resolve anywhere.
            migrationBuilder.Sql(
                "INSERT INTO `MasterOptions` (`Id`, `Type`, `Code`, `NameEn`, `NameGu`, `SortOrder`, `IsActive`) " +
                "SELECT UUID(), 4, 'deo', 'DEO', N'ડીઇઓ', 0, 1 FROM (SELECT 1 AS x) t " +
                "WHERE NOT EXISTS (SELECT 1 FROM `MasterOptions` WHERE `Type` = 4 AND `Code` = 'deo');");
            migrationBuilder.Sql(
                "INSERT INTO `MasterOptions` (`Id`, `Type`, `Code`, `NameEn`, `NameGu`, `SortOrder`, `IsActive`) " +
                "SELECT UUID(), 4, 'dpeo', 'DPEO', N'ડીપીઇઓ', 1, 1 FROM (SELECT 1 AS x) t " +
                "WHERE NOT EXISTS (SELECT 1 FROM `MasterOptions` WHERE `Type` = 4 AND `Code` = 'dpeo');");
            migrationBuilder.Sql("INSERT INTO `OfficeRoutingRules` (`AreaType`, `OfficeCode`) VALUES (1, 'deo');");
            migrationBuilder.Sql("INSERT INTO `OfficeRoutingRules` (`AreaType`, `OfficeCode`) VALUES (0, 'dpeo');");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "OfficeRoutingRules");

            migrationBuilder.DropColumn(
                name: "FromOfficeCode",
                table: "Transfers");

            migrationBuilder.DropColumn(
                name: "ToOfficeCode",
                table: "Transfers");

            migrationBuilder.DropColumn(
                name: "OfficeCode",
                table: "Decisions");

            migrationBuilder.DropColumn(
                name: "OfficeCode",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "RouteOfficeCode",
                table: "Applications");

            migrationBuilder.AddColumn<int>(
                name: "FromOffice",
                table: "Transfers",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "ToOffice",
                table: "Transfers",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "Office",
                table: "Decisions",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "OfficeType",
                table: "AspNetUsers",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "RouteOffice",
                table: "Applications",
                type: "int",
                nullable: false,
                defaultValue: 0);
        }
    }
}
