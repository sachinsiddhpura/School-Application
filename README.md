# School Application Portal

Rebuild of the Bootstrap POC (`school-app-poc/` reference: the original static HTML/jQuery
prototype) as a real ASP.NET Core 8 application: MySQL via EF Core, REST API secured with JWT,
and a document repository abstraction aimed at GSDC's object storage.

## Stack

- **Back-end**: ASP.NET Core 8 (C# 12), REST API with JWT bearer auth
- **Front-end**: Razor views + Bootstrap 5.3 (porting the POC's pages is the next phase - see below)
- **Database**: MySQL (Pomelo EF Core provider), migrations in `src/SchoolApp.Infrastructure/Migrations`
- **Document storage**: `IDocumentStorageService` - a local-disk + signed-URL provider for dev
  (`LocalFileDocumentStorageService`), an S3-compatible provider for GSDC in production
  (`S3DocumentStorageService`); same interface, swapped by config (`DocumentStorage:Provider`)

## Project layout

- `src/SchoolApp.Domain` - entities and enums (SchoolApplication, Decision, Appeal, Transfer,
  Payment, ApplicationDocument, District/Taluka/Village, ApplicationUser)
- `src/SchoolApp.Infrastructure` - `AppDbContext` (ASP.NET Identity + the domain tables) and the
  document storage providers
- `src/SchoolApp.Web` - the ASP.NET Core host: API controllers (`Controllers/Api`), JWT issuing
  (`Auth/`), DTOs, Razor views, and `Seed/DevSeeder.cs` (roles, district master, demo accounts)

The form itself (sections A-D: trust, fee, school, facilities, declaration) has a field set defined
in code rather than a fixed schema - like the POC, it's kept as a JSON document
(`SchoolApplication.FormDataJson`) alongside the real, queryable workflow columns (status, type,
district, fee, dates). Documents, payments, decisions, appeals, transfers and history each get
their own table since those need to be queried and reviewed individually.

## Running it

No local .NET SDK or MySQL client is needed - only Docker and a MySQL server reachable at
`localhost:3306` (already the case on this machine, with `root` / the password you provided).

```
docker compose up -d
```

This builds/runs the app with `dotnet watch` inside the SDK container (hot reload on file
changes) and serves it at **http://localhost:8090**. On first run it creates the `school_app`
database, applies migrations, and seeds roles + the real Gujarat district/taluka master (see below)
+ the same demo accounts the POC shipped with:

| Role | Login | Password |
|---|---|---|
| Applicant | `applicant@demo.in` | `Applicant@123` |
| Officer (district) | `deo.<district>@demo.in` / `dpeo.<district>@demo.in` | `Officer@123` |
| Head office | `headoffice@demo.in` | `Head@123` |
| Admin | `admin@demo.in` | `Admin@123` |

Swagger UI (API reference) is at `/swagger` in Development.

Config lives in `src/SchoolApp.Web/appsettings.Development.json`, which is **gitignored** (it
holds the real DB password and signing keys) - copy `appsettings.Development.json.example` if you
need to recreate it.

### Generating a new EF Core migration

```
docker run --rm -v "${PWD}:/src" -v nuget-cache:/root/.nuget/packages -w /src mcr.microsoft.com/dotnet/sdk:8.0 bash -c "dotnet tool restore && dotnet dotnet-ef migrations add <Name> --project src/SchoolApp.Infrastructure --startup-project src/SchoolApp.Web --output-dir Migrations"
```

Migrations apply automatically on startup (`db.Database.Migrate()` in `Program.cs`).

## What's implemented

- Registration/login issuing JWTs; roles: Applicant, Officer, HeadOffice, Admin
- District/taluka/village master (read for everyone, write for Admin)
- Applicant: create an application, save the wizard's form data as a draft, request a signed
  upload URL per document, pay (which assigns the official application number and submits)
- Officer: sees only applications routed to their own district + office (DEO for urban/corporation,
  DPEO for rural, matching the POC's routing rule), reviews individual documents, records the
  district decision, transfers an application to another district's office
- Applicant: files an appeal after a rejection; Head office decides it
- Full history trail per application
- **Razor/Bootstrap UI, ported from the POC**: home page (login/register), a shared applications
  list at `/dashboard` (Applicant), `/officer`, `/headoffice`, `/admin`, all driven by the REST API
  with a JWT kept client-side (`wwwroot/js/site.js`, `auth.js`, `dashboard.js`)
- **Admin console** (`wwwroot/js/admin.js`, on the `/admin` page): district > taluka > village
  master (add/edit/delete at each level; a place used by an application can't be deleted; adding a
  district auto-creates its DEO/DPEO login at `Officer@123`, matching the POC); staff account
  management (create/edit Officer - with district + office, which is what grants approve/reject
  rights for that district via `ApplicationsController`'s routing check -, HeadOffice and Admin
  accounts), password reset, and enable/disable login
- Real Gujarat location master (`Seed/locations-seed.json`): all 34 districts and ~250 talukas
  (English names only for now - the Gujarati field duplicates English as a placeholder; no village
  data). 17 districts that contain a state municipal corporation (Ahmedabad, Anand, Bhavnagar,
  Gandhinagar, Jamnagar, Junagadh, Kheda, Kutch, Mehsana, Morbi, Navsari, Porbandar, Rajkot, Surat,
  Surendranagar, Vadodara, Valsad) are flagged `IsCorporation` and only get a DEO login (always
  Urban routing, matching the POC's rule); the other 17 get both a DEO and a DPEO login.
- **The application wizard** (`wwwroot/js/forms.js` + `apply.js`, ported from the POC's
  `js/forms.js`/`apply.js`), at `/apply?id=...`: every field of both official forms (section
  A trust, B fee/bank, C school/property, D facilities, declaration), with conditional fields,
  grids and repeating tables, bilingual labels, and a per-field document checklist uploaded
  straight to object storage via a presigned URL (no more base64-in-the-browser like the POC).
  The wizard's own "District" question re-routes the application (recomputes which officer sees
  it) if it's changed from what was picked when the draft was created.
- **Payment** (`/payment?id=...`, `wwwroot/js/payment.js`): a mocked gateway (UPI/card/netbanking,
  no real integration - same as the POC) that calls the real payment endpoint, which assigns the
  official application number and submits.
- Admin console, applicant dashboard and the new-application dialog all link into the wizard
  (Continue / Pay now actions per application row).
- **Application details page** (`/application?id=...`, `wwwroot/js/view.js`): one page, adapted
  from the POC's `application.html`/`js/view.js` (simplified from its tab-wise stepper into a
  single scrollable page), that serves every role:
  - **Applicant**: status progress bar, the decision/appeal order summary once decided, the full
    read-only application (reusing `forms.js`'s `renderReadonly`), payment/history/transfer info,
    and - after a rejection - the appeal form (representative + grounds; no file attachments, since
    the backend doesn't model appeal documents separately from the main application's).
  - **Officer**: the same read-only application with each checklist document's approve/reject
    controls inline, the district decision panel (inspector details, outward order number,
    rejection reasons collected from the documents rejected above, approve disabled once any
    document is rejected), and a transfer-to-another-office dialog.
  - **Head office**: the appeal hearing and decision panel (hearing date, trust/district
    submissions, findings, approve/reject).
  - Every row in the shared applications list (`/dashboard`, `/officer`, `/headoffice`) now links
    to this page once an application is past Draft/PaymentPending.
  - Backend: `ApplicationDetailDto` now carries the full decision/appeal/payment/transfer/history
    trail (resolving each acting user's name in one batched lookup); `ApplicationHistoryEntry` now
    records who did what.

Verified end to end via the API: the applicant flow above (create through payment), and two full
review lifecycles - (1) document rejected then re-approved, application transferred to another
district's office, district decision approves it; (2) district decision rejects outright, the
applicant appeals, head office approves the appeal - with the final `ApplicationDetailDto` showing
the correct status, decisions and resolved decider names at each step. The wizard/payment/
application pages' own JavaScript has not been clicked through in a real browser in this session -
only exercised directly against the API - so please try the actual flows in the browser and report
anything that misbehaves.

## What's next

- **Certificates/orders in the official format**: `certificate.html` + `js/certificates.js` in the
  POC generate the approval/rejection/appeal orders and the recognition certificate as styled,
  printable A4 documents. The application details page shows the same decision data as a plain
  table today; the styled certificate/order documents themselves aren't ported yet.
- **Fee receipt**: `receipt.html` + `js/receipt.js` (QR code, department letterhead format) - the
  application details page shows the raw payment details today, not the formatted receipt.
- **GSDC storage wiring**: once real GSDC S3-compatible credentials/endpoint exist, set
  `DocumentStorage:Provider` to `S3` and fill in `ServiceUrl`/`AccessKey`/`SecretKey`/`BucketName`
  in production config - no code changes needed.
- **User management**: accounts can be disabled but not hard-deleted (kept as the safer default,
  preserves the audit trail); add a delete endpoint only if you actually want that.
- **Appeal documents**: the official POC lets an appellant attach supporting files to the appeal
  itself; the backend only models `Representative`/`Grounds` for an appeal today, so this isn't
  exposed - add an `Appeal`-scoped document type if that's actually needed.
