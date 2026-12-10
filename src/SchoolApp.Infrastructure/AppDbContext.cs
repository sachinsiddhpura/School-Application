using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using SchoolApp.Domain.Entities;

namespace SchoolApp.Infrastructure;

public class AppDbContext : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<District> Districts => Set<District>();
    public DbSet<Taluka> Talukas => Set<Taluka>();
    public DbSet<Village> Villages => Set<Village>();

    public DbSet<SchoolApplication> Applications => Set<SchoolApplication>();
    public DbSet<ApplicationDocument> Documents => Set<ApplicationDocument>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<Decision> Decisions => Set<Decision>();
    public DbSet<Appeal> Appeals => Set<Appeal>();
    public DbSet<Transfer> Transfers => Set<Transfer>();
    public DbSet<ApplicationHistoryEntry> HistoryEntries => Set<ApplicationHistoryEntry>();
    public DbSet<MasterOption> MasterOptions => Set<MasterOption>();
    public DbSet<OfficeRoutingRule> OfficeRoutingRules => Set<OfficeRoutingRule>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);

        b.Entity<ApplicationUser>(e =>
        {
            e.HasOne(u => u.District).WithMany().HasForeignKey(u => u.DistrictId).OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<District>(e =>
        {
            e.HasIndex(x => x.NameEn).IsUnique();
        });

        b.Entity<Taluka>(e =>
        {
            e.HasOne(x => x.District).WithMany(x => x.Talukas).HasForeignKey(x => x.DistrictId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.DistrictId, x.NameEn }).IsUnique();
        });

        b.Entity<Village>(e =>
        {
            e.HasOne(x => x.Taluka).WithMany(x => x.Villages).HasForeignKey(x => x.TalukaId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.TalukaId, x.NameEn }).IsUnique();
        });

        b.Entity<SchoolApplication>(e =>
        {
            e.HasIndex(x => x.AppNo).IsUnique();
            e.HasOne(x => x.Applicant).WithMany().HasForeignKey(x => x.ApplicantId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.District).WithMany().HasForeignKey(x => x.DistrictId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Taluka).WithMany().HasForeignKey(x => x.TalukaId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Village).WithMany().HasForeignKey(x => x.VillageId).OnDelete(DeleteBehavior.Restrict);
            e.Property(x => x.FormDataJson).HasColumnType("json");

            e.HasMany(x => x.Documents).WithOne(x => x.Application).HasForeignKey(x => x.ApplicationId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(x => x.Payments).WithOne(x => x.Application).HasForeignKey(x => x.ApplicationId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(x => x.Decisions).WithOne(x => x.Application).HasForeignKey(x => x.ApplicationId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Appeal).WithOne(x => x.Application!).HasForeignKey<Appeal>(x => x.ApplicationId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(x => x.Transfers).WithOne(x => x.Application).HasForeignKey(x => x.ApplicationId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(x => x.History).WithOne(x => x.Application).HasForeignKey(x => x.ApplicationId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<Decision>(e =>
        {
            e.Property(x => x.DetailsJson).HasColumnType("json");
            e.HasOne(x => x.DecidedBy).WithMany().HasForeignKey(x => x.DecidedByUserId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Appeal>(e =>
        {
            e.HasIndex(x => x.ApplicationId).IsUnique();
            e.HasOne(x => x.Decision).WithMany().HasForeignKey(x => x.DecisionId).OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<MasterOption>(e =>
        {
            e.HasIndex(x => new { x.Type, x.Code }).IsUnique();
        });

        b.Entity<OfficeRoutingRule>(e =>
        {
            e.HasKey(x => x.AreaType);
        });
    }
}
