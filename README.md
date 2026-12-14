# School Application Portal

Rebuild of the Bootstrap POC (`school-app-poc/` reference: the original static HTML/jQuery
prototype) as a real ASP.NET Core 8 application: MySQL via Dapper, a REST API secured with
session-cookie auth, and a document repository abstraction aimed at GSDC's object storage.

The project is laid out as six layered class libraries (Common/Model/IService/Service/MYSQL/Web),
matching the structure used by other teams working on sibling GSDC projects.

## Stack

- **Back-end**: ASP.NET Core 8 (C# 12), REST API with session-cookie auth
- **Front-end**: Razor views + Bootstrap 5.3
- **Database**: MySQL (via Dapper + MySqlConnector, inline parameterized SQL - no ORM). Schema is
  hand-written in `src/SchoolApp.Web/Seed/schema.sql` and applied idempotently on every startup
- **Document storage**: `IDocumentStorageService` - a local-disk + signed-URL provider for dev
  (`LocalFileDocumentStorageService`), an S3-compatible provider for GSDC in production
  (`S3DocumentStorageService`); same interface, swapped by config (`DocumentStorage:Provider`)

## Project layout

- `src/SchoolApp.Common` - cross-cutting utilities: `DapperConnection`, `ErrorLogger`,
  `SessionWrapper` (typed session get/set), `ServiceResult`/`ServiceErrorKind`, `Enums.cs`, and the
  document storage providers under `Storage/`
- `src/SchoolApp.Model` - flat POCOs, no ORM attributes or navigation properties: master data
  (`Master/`: District, Taluka, Village, MasterOption, OfficeRoutingRule), workflow entities
  (`Service/`: UserModel, SchoolApplication, ApplicationDocument, Payment, Decision, Appeal,
  Transfer), and API request/response records (`Dtos/`)
- `src/SchoolApp.IService` - one interface per feature (`IAccountService`, `IUserService`,
  `IMasterService`, `IApplicationService`, `IFileService`)
- `src/SchoolApp.Service` - implementations of the above; this is where all workflow/business logic
  (routing, status transitions, validation, lockout) lives
- `src/SchoolApp.MYSQL` - one repository class per aggregate (`UserRepository`,
  `LocationRepository`, `MasterOptionRepository`, `ApplicationRepository`, `DocumentRepository`,
  `PaymentRepository`, `DecisionRepository`, `AppealRepository`, `TransferRepository`,
  `HistoryRepository`), each using Dapper with inline parameterized SQL
- `src/SchoolApp.Web` - the ASP.NET Core host: API controllers (`Controllers/Api`, now thin
  wrappers over the `IService` interfaces), session auth handler (`Auth/`), Razor views, and
  `Seed/schema.sql` + `Seed/DevSeeder.cs` (schema, district master, demo accounts)

The form itself (sections A-D: trust, fee, school, facilities, declaration) has a field set defined
in code rather than a fixed schema - like the POC, it's kept as a JSON document
(`SchoolApplication.FormDataJson`) alongside the real, queryable workflow columns (status, type,
district, fee, dates). Documents, payments, decisions, appeals, transfers and history each get
their own table since those need to be queried and reviewed individually.

## Getting started (from a fresh clone, or after closing everything)

Nothing needs to be installed locally except Docker and MySQL itself - no .NET SDK, no Node, no EF
tools. The app runs with `dotnet watch` inside the official SDK container, so `docker compose up`
is the only thing that ever needs to be run.

### Prerequisites (once per machine)

1. **Docker Desktop**, installed and running (Windows: WSL2 backend; make sure it's actually
   started - `docker compose` will fail with a connection error otherwise).
2. **A MySQL server reachable at `localhost:3306`**. This is *not* containerized - the app reaches
   it through `host.docker.internal`, which Docker Desktop resolves to the host machine
   automatically. Any local MySQL install (MySQL Installer, XAMPP, etc.) works; you just need to
   know its `root` password. Nothing needs to be created inside it in advance - `schema.sql` creates
   the `school_app` database's tables itself the first time the app starts.

### First-time setup (once per clone of the repo)

`src/SchoolApp.Web/appsettings.Development.json` holds the real DB password and signing keys, so
it's gitignored and never committed - closing/re-cloning the repo loses it, and it has to be
recreated from the committed template:

1. Copy the template - in PowerShell/cmd:
   ```
   copy src\SchoolApp.Web\appsettings.Development.json.example src\SchoolApp.Web\appsettings.Development.json
   ```
   in Git Bash/macOS/Linux:
   ```
   cp src/SchoolApp.Web/appsettings.Development.json.example src/SchoolApp.Web/appsettings.Development.json
   ```
   (or just duplicate the file in Explorer/Finder and rename it, dropping `.example`)
2. Open the new file and fill in the two `CHANGE_ME` placeholders:
   - `ConnectionStrings:Default`'s `password=` - your MySQL `root` password
   - `DocumentStorage:SigningKey` - any random string, at least 32 characters

### Every time you want to run it

```
docker compose up -d
```

This builds/runs the app with `dotnet watch` inside the SDK container (hot reload on file
changes), applies `schema.sql` (`CREATE TABLE IF NOT EXISTS` - a no-op against a database that
already has these tables), re-seeds anything missing (the Gujarat district/taluka master, demo
accounts, form option masters - all idempotent, so existing data is never touched), and serves the
site at **http://localhost:8090**.

- The **first** start (or the first one after pulling new NuGet packages) restores packages and
  builds from scratch, which can take a minute or two. Watch it come up with:
  ```
  docker compose logs -f app
  ```
  and look for `Now listening on: http://0.0.0.0:8080` - the site isn't ready until that line
  appears (a request before then just hangs or connection-refuses).
- Log in with any of the seeded demo accounts:

  | Role | Login | Password |
  |---|---|---|
  | Applicant | `applicant@demo.in` | `Applicant@123` |
  | Officer (district) | `deo.<district>@demo.in` / `dpeo.<district>@demo.in` | `Officer@123` |
  | Head office | `headoffice@demo.in` | `Head@123` |
  | Admin | `admin@demo.in` | `Admin@123` |

- Swagger UI (API reference) is at `/swagger` in Development.

### Stopping / closing it

- `docker compose stop` pauses the container without removing it (fastest to resume later).
- `docker compose down` stops and removes the container entirely. Either way, nothing is lost:
  application data lives in your host MySQL server, and uploaded documents live on disk under
  `./data/documents` (both outside the container) - the next `docker compose up -d` just picks up
  where things left off.

### Troubleshooting a first start

- **"Cannot connect to the Docker daemon"** - Docker Desktop isn't running; start it and retry.
- **App container keeps restarting / logs show a MySQL connection error** - the local MySQL server
  isn't running, isn't on port 3306, or the password in `appsettings.Development.json` doesn't
  match it.
- **Port 8090 already in use** - something else is bound to it; change the `8090:8080` line in
  `docker-compose.yml` to a free port (e.g. `8091:8080`) and use that instead.
- **Blank page / connection refused right after `docker compose up -d`** - it's still building
  (see "Every time you want to run it" above); give it a minute and check the logs.

## Running it without Docker

Everything above assumes Docker; it's not required - the app is an ordinary ASP.NET Core project
and runs fine directly with the .NET SDK. This needs more installed locally, since nothing now
runs inside a container for you.

### Prerequisites

1. **.NET 8 SDK** (not just the runtime) - https://dotnet.microsoft.com/download/dotnet/8.0.
   Confirm with `dotnet --version` (should print `8.x`).
2. **MySQL Server**, running and reachable at `localhost:3306`. Nothing needs to be created inside
   it in advance - `schema.sql` creates the `school_app` database's tables the first time the app
   starts.

### Setup and run

1. Create `src/SchoolApp.Web/appsettings.Development.json` from the committed template (same file
   the Docker path uses - see "First-time setup" above for the copy command), then edit it:
   - `ConnectionStrings:Default` - change `host.docker.internal` to `localhost` (that hostname only
     resolves inside Docker; running natively, MySQL is just local), and set the real password.
   - `DocumentStorage:SigningKey` - any random string, 32+ characters.
   - `DocumentStorage:RootPath` - change from `/src/data/documents` (a path meant for the
     container's filesystem) to a real folder on this machine, e.g. `C:\school-app-documents`.
   - `DocumentStorage:PublicBaseUrl` - match whatever URL you run on below, e.g. `http://localhost:8090`.
2. From the repo root:
   ```
   dotnet restore
   dotnet run --project src/SchoolApp.Web/SchoolApp.Web.csproj --urls http://localhost:8090
   ```
   This applies `schema.sql` and seeds demo data automatically on first run, exactly like the
   Docker path. Wait for `Now listening on: http://localhost:8090`, then open that URL; `Ctrl+C`
   stops it. Log in with the same demo accounts listed above.

### Changing the database schema

There's no ORM and no migrations - edit `src/SchoolApp.Web/Seed/schema.sql` directly (it's a plain
`CREATE TABLE IF NOT EXISTS` script, applied on every startup) and add any corresponding SQL to the
relevant repository in `src/SchoolApp.MYSQL`. A table that already exists in a given database is
left untouched, so changing a column on a database that already has data needs a manual `ALTER
TABLE` run once against it (`schema.sql` only ever creates missing tables, it never alters existing
ones).

## What's implemented

- Registration/login via a session cookie; roles: Applicant, Officer, HeadOffice, Admin
- District/taluka/village master (read for everyone, write for Admin)
- Applicant: create an application, save the wizard's form data as a draft, request a signed
  upload URL per document, pay (which assigns the official application number and submits)
- Officer: sees only applications routed to their own district + office (which office handles
  Urban/corporation vs. Rural is admin-configurable - see "Office routing" below, seeded as
  DEO/DPEO to match the POC), reviews individual documents, records the district decision,
  transfers an application to another district's office
- Applicant: files an appeal after a rejection; Head office decides it
- Full history trail per application
- **Razor/Bootstrap UI, ported from the POC**: home page (login/register), a shared applications
  list at `/dashboard` (Applicant), `/officer`, `/headoffice`, `/admin`, all driven by the REST API
  over the session cookie (`wwwroot/js/site.js`, `auth.js`, `dashboard.js`)
- **Admin console** (`wwwroot/js/admin.js`, on the `/admin` page): district > taluka > village
  master (add/edit/delete at each level; a place used by an application can't be deleted; adding a
  district auto-creates a demo login for whichever office currently handles Urban and, unless it's
  a corporation, Rural - see "Office routing" below); form option masters (medium of instruction,
  school category, trust registration act, document rejection reason, **and office** - add/rename/
  deactivate/delete any of these; an office in use by a staff account, or by Office routing, can't
  be deleted); **office routing**, under Roles & Access: which office (any `Office` form option)
  handles Urban/corporation vs. Rural applications - repointing it only affects applications
  created or re-addressed afterwards, not ones already routed; staff account management
  (create/edit Officer - with district + office, which is what grants approve/reject rights for
  that district via `ApplicationsController`'s routing check -, HeadOffice and Admin accounts),
  password reset, and enable/disable login; search and pagination on every list
- Real Gujarat location master (`Seed/locations-seed.json`): all 34 districts and ~250 talukas
  (English names only for now - the Gujarati field duplicates English as a placeholder; no village
  data). 17 districts that contain a state municipal corporation (Ahmedabad, Anand, Bhavnagar,
  Gandhinagar, Jamnagar, Junagadh, Kheda, Kutch, Mehsana, Morbi, Navsari, Porbandar, Rajkot, Surat,
  Surendranagar, Vadodara, Valsad) are flagged `IsCorporation` and only get a login for whichever
  office currently handles Urban (always Urban routing); the other 17 get logins for both.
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
    and - after a rejection - the appeal form (representative + grounds + optional supporting
    attachments, PDF/JPG/PNG up to 2 MB each).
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
- **Orders and certificates in the official format** (`/certificate?id=...&doc=district|appeal`,
  `wwwroot/js/certificates.js`): ported from the POC's `certificate.html`/`js/certificates.js` -
  generates the district approval order + recognition certificate, the district rejection order,
  and the head office's appeal approval/rejection order, as printable A4 pages with the exact
  bilingual (Gujarati/English) legal text from the supplied formats (standard conditions of
  recognition, rejection reasons, appeal deadline notice). Always rendered in Gujarati, as the real
  orders are. Linked from a "View order" button on each decision shown on the application details
  page. Certificate numbers are generated client-side when a district decision approves.
- **Fee receipt** (`/receipt?id=...`, `wwwroot/js/receipt.js`): ported from the POC's
  `receipt.html`/`js/receipt.js` - a printable department-letterhead receipt (QR code via the
  already-vendored `vendor/qrcode.js`, amount in words, the standard non-refundable note) using the
  real `TransactionNo`/`ReceiptNo` the payment endpoint generates. Linked from the application
  details page's payment panel and from the payment success screen. Drops the POC's canvas-drawn
  PNG export, which only existed there to auto-attach the receipt as an application document - our
  backend doesn't model a receipt that way.
- **Appeal attachments**: the applicant can attach supporting files (PDF/JPG/PNG, up to 2 MB each)
  to a rejected application while drafting the appeal, using the same presigned-URL document
  storage as the main wizard, tagged with `SectionKey = "Appeal"` - no new entity/table needed.
  Uploads and removals are only allowed in the window between a district rejection and the appeal
  actually being filed (`ApplicationsController.CanUploadDocument`); once filed, the attachments
  are a fixed part of the record, visible/downloadable by the applicant, the officer and head
  office like any other document.
- **User hard-delete**: `DELETE /api/admin/users/{id}` permanently removes a staff account, but
  only if it has never acted as the decider/transferrer on any application (checked against
  Decisions/History/Transfers) and isn't the admin's own account - otherwise it's refused with a
  clear error, and disabling (lock/unlock, already supported) is the way to deactivate an account
  with history. Wired into the Admin console's Staff & Users panel (`wwwroot/js/admin.js`).
- **Form option masters** (`MasterOptionType`: Medium, Category, Act, DocRejectReason):
  medium of instruction, school category, trust registration act, and document-rejection reasons
  are now admin-managed data (`api/masters/options`, `Admin.cshtml`'s "Form Options" panel), the
  same read-for-everyone/write-for-Admin pattern as the district/taluka/village master. Each option
  has a stable, auto-generated `Code` (derived once from its English label, never shown or editable
  directly) that is the value actually stored in an application's form data or a document's
  rejection reason - admins can freely rename, reorder, add or deactivate options later without
  corrupting how already-submitted applications resolve their stored values back to a label. The
  application wizard (`forms.js`) and the application details page (`view.js`) read these options
  live via `site.js`'s `DPE.masters`, fetched once at page boot alongside the location tree. This
  also fixed a latent bug ported from the POC: document rejection reasons used to be looked up by
  array index, so reordering the reasons would have silently corrupted every historical rejection's
  displayed reason - lookup is now by the stable `Code` instead. Rural/Urban area and the standard
  grade ranges stay hardcoded, since they're tied to routing/numeric logic elsewhere, not free-form
  reference data. Verified end to end via the API: public read, Admin-only write, rename keeps the
  code stable, deactivate hides an option from the public list while keeping it visible (and
  restorable) in the admin list, and delete.

Verified end to end via the API: the applicant flow above (create through payment), two full
review lifecycles - (1) document rejected then re-approved, application transferred to another
district's office, district decision approves it; (2) district decision rejects outright, the
applicant appeals, head office approves the appeal - with the final `ApplicationDetailDto` showing
the correct status, decisions and resolved decider names at each step - and a third lifecycle
specifically for appeal attachments (upload refused before rejection, allowed and removable after
rejection but before filing, refused again once filed, downloadable by head office afterward). The
order/certificate and receipt rendering logic itself (`DPE_CERTS.render`, `DPE_RECEIPT.html`) was
additionally run directly under Node against representative decisions and payments (district
approval, rejection, appeal approval, appeal rejection, an `AddStd` approval, all four `docTitle`
combinations, and a zero/missing payment amount), confirming no `undefined`/`NaN` leaks into the
generated text. The wizard/payment/application/certificate/receipt pages' own JavaScript has not
been clicked through in a real browser in this session - only exercised directly against the API
and via that Node harness - so please try the actual flows in the browser and report anything that
misbehaves.

## What's next

- **GSDC storage wiring**: once real GSDC S3-compatible credentials/endpoint exist, set
  `DocumentStorage:Provider` to `S3` and fill in `ServiceUrl`/`AccessKey`/`SecretKey`/`BucketName`
  in production config - no code changes needed.
