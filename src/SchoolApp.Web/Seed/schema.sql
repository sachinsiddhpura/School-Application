-- Hand-written schema (replaces EF Core migrations - see the restructuring plan's "Execution
-- phases"). Table/column names and types were taken from the last EF Core migration snapshot, so
-- an existing database (already created by those migrations) matches this exactly and needs no
-- changes. CREATE TABLE IF NOT EXISTS makes this safe to run on every startup. Referential
-- integrity between tables is enforced in the Service layer (see e.g. MasterService's delete
-- checks), not by database foreign keys, matching the reference project's own plain-table style.

CREATE TABLE IF NOT EXISTS AspNetUsers (
    Id char(36) NOT NULL PRIMARY KEY,
    FullName longtext NOT NULL,
    Email varchar(256) NULL,
    NormalizedEmail varchar(256) NULL,
    UserName varchar(256) NULL,
    NormalizedUserName varchar(256) NULL,
    PasswordHash longtext NULL,
    PhoneNumber longtext NULL,
    PhoneNumberConfirmed tinyint(1) NOT NULL DEFAULT 0,
    EmailConfirmed tinyint(1) NOT NULL DEFAULT 0,
    TwoFactorEnabled tinyint(1) NOT NULL DEFAULT 0,
    LockoutEnabled tinyint(1) NOT NULL DEFAULT 1,
    LockoutEnd datetime(6) NULL,
    AccessFailedCount int NOT NULL DEFAULT 0,
    ConcurrencyStamp longtext NULL,
    SecurityStamp longtext NULL,
    Role int NOT NULL,
    DistrictId char(36) NULL,
    OfficeCode longtext NULL,
    CreatedAt datetime(6) NOT NULL,
    UNIQUE KEY IX_AspNetUsers_NormalizedUserName (NormalizedUserName),
    KEY IX_AspNetUsers_NormalizedEmail (NormalizedEmail),
    KEY IX_AspNetUsers_DistrictId (DistrictId)
);

CREATE TABLE IF NOT EXISTS Districts (
    Id char(36) NOT NULL PRIMARY KEY,
    NameEn varchar(255) NOT NULL,
    NameGu longtext NOT NULL,
    IsCorporation tinyint(1) NOT NULL,
    UNIQUE KEY IX_Districts_NameEn (NameEn)
);

CREATE TABLE IF NOT EXISTS Talukas (
    Id char(36) NOT NULL PRIMARY KEY,
    DistrictId char(36) NOT NULL,
    NameEn varchar(255) NOT NULL,
    NameGu longtext NOT NULL,
    UNIQUE KEY IX_Talukas_DistrictId_NameEn (DistrictId, NameEn)
);

CREATE TABLE IF NOT EXISTS Villages (
    Id char(36) NOT NULL PRIMARY KEY,
    TalukaId char(36) NOT NULL,
    NameEn varchar(255) NOT NULL,
    NameGu longtext NOT NULL,
    UNIQUE KEY IX_Villages_TalukaId_NameEn (TalukaId, NameEn)
);

CREATE TABLE IF NOT EXISTS MasterOptions (
    Id char(36) NOT NULL PRIMARY KEY,
    Type int NOT NULL,
    Code varchar(255) NOT NULL,
    NameEn longtext NOT NULL,
    NameGu longtext NOT NULL,
    SortOrder int NOT NULL,
    IsActive tinyint(1) NOT NULL DEFAULT 1,
    UNIQUE KEY IX_MasterOptions_Type_Code (Type, Code)
);

CREATE TABLE IF NOT EXISTS OfficeRoutingRules (
    AreaType int NOT NULL PRIMARY KEY,
    OfficeCode longtext NOT NULL
);

CREATE TABLE IF NOT EXISTS Applications (
    Id char(36) NOT NULL PRIMARY KEY,
    AppNo varchar(255) NULL,
    Type int NOT NULL,
    Status int NOT NULL,
    ApplicantId char(36) NOT NULL,
    SchoolName longtext NOT NULL,
    Medium longtext NOT NULL,
    SchoolType longtext NOT NULL,
    AreaType int NOT NULL,
    DistrictId char(36) NOT NULL,
    TalukaId char(36) NULL,
    VillageId char(36) NULL,
    RouteDistrictId char(36) NOT NULL,
    RouteOfficeCode longtext NOT NULL,
    FeeAmount decimal(65,30) NOT NULL,
    CurrentStep int NOT NULL,
    ReachedStep int NOT NULL,
    FormDataJson json NOT NULL,
    CreatedAt datetime(6) NOT NULL,
    UpdatedAt datetime(6) NOT NULL,
    SubmittedAt datetime(6) NULL,
    UNIQUE KEY IX_Applications_AppNo (AppNo),
    KEY IX_Applications_ApplicantId (ApplicantId),
    KEY IX_Applications_DistrictId (DistrictId),
    KEY IX_Applications_TalukaId (TalukaId),
    KEY IX_Applications_VillageId (VillageId),
    KEY IX_Applications_RouteDistrictId_RouteOfficeCode (RouteDistrictId, RouteOfficeCode(100))
);

CREATE TABLE IF NOT EXISTS Documents (
    Id char(36) NOT NULL PRIMARY KEY,
    ApplicationId char(36) NOT NULL,
    DocKey longtext NOT NULL,
    SectionKey longtext NOT NULL,
    FileName longtext NOT NULL,
    ContentType longtext NOT NULL,
    SizeBytes bigint NOT NULL,
    StorageKey longtext NOT NULL,
    ReviewStatus int NOT NULL,
    RejectReason longtext NULL,
    RejectRemarks longtext NULL,
    ReviewedByUserId char(36) NULL,
    ReviewedAt datetime(6) NULL,
    UploadedAt datetime(6) NOT NULL,
    KEY IX_Documents_ApplicationId (ApplicationId)
);

CREATE TABLE IF NOT EXISTS Payments (
    Id char(36) NOT NULL PRIMARY KEY,
    ApplicationId char(36) NOT NULL,
    Amount decimal(65,30) NOT NULL,
    Method longtext NOT NULL,
    Status int NOT NULL,
    TransactionNo longtext NOT NULL,
    ReceiptNo longtext NULL,
    BankRefNo longtext NULL,
    CinNo longtext NULL,
    CreatedAt datetime(6) NOT NULL,
    PaidAt datetime(6) NULL,
    KEY IX_Payments_ApplicationId (ApplicationId)
);

CREATE TABLE IF NOT EXISTS Decisions (
    Id char(36) NOT NULL PRIMARY KEY,
    ApplicationId char(36) NOT NULL,
    Kind int NOT NULL,
    Outcome int NOT NULL,
    DecidedByUserId char(36) NOT NULL,
    OfficeCode longtext NULL,
    OrderNo longtext NOT NULL,
    OutwardDate datetime(6) NOT NULL,
    DetailsJson json NOT NULL,
    DecidedAt datetime(6) NOT NULL,
    KEY IX_Decisions_ApplicationId (ApplicationId),
    KEY IX_Decisions_DecidedByUserId (DecidedByUserId)
);

CREATE TABLE IF NOT EXISTS Appeals (
    Id char(36) NOT NULL PRIMARY KEY,
    ApplicationId char(36) NOT NULL,
    No longtext NOT NULL,
    Seq int NOT NULL,
    Representative longtext NOT NULL,
    Grounds longtext NOT NULL,
    FiledAt datetime(6) NOT NULL,
    DecisionId char(36) NULL,
    HearingJson longtext NULL,
    UNIQUE KEY IX_Appeals_ApplicationId (ApplicationId),
    KEY IX_Appeals_DecisionId (DecisionId)
);

CREATE TABLE IF NOT EXISTS Transfers (
    Id char(36) NOT NULL PRIMARY KEY,
    ApplicationId char(36) NOT NULL,
    FromDistrictId char(36) NOT NULL,
    FromOfficeCode longtext NOT NULL,
    ToDistrictId char(36) NOT NULL,
    ToOfficeCode longtext NOT NULL,
    Reason longtext NOT NULL,
    TransferredByUserId char(36) NOT NULL,
    TransferredAt datetime(6) NOT NULL,
    KEY IX_Transfers_ApplicationId (ApplicationId)
);

CREATE TABLE IF NOT EXISTS HistoryEntries (
    Id char(36) NOT NULL PRIMARY KEY,
    ApplicationId char(36) NOT NULL,
    Event longtext NOT NULL,
    Note longtext NULL,
    ByUserId char(36) NULL,
    ByName longtext NOT NULL,
    At datetime(6) NOT NULL,
    KEY IX_HistoryEntries_ApplicationId (ApplicationId)
);
