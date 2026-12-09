# School application portal (POC)

Directorate of Primary Education, Education Department, Government of Gujarat.
Built with HTML, CSS, Bootstrap 5 and jQuery only. Every library and font is in `vendor/`, so it also works offline.

## Round 29 changes

- New school: the medium and school type chosen on the dashboard are shown read-only in the form.
- Section C: district first, then area type (Rural / Urban), taluka / zone, and village only for a rural school. Districts now include Rajkot and the Ahmedabad, Gandhinagar and Rajkot corporations; a corporation district is always Urban (locked). Officers: deo.<name>@demo.in / dpeo.<name>@demo.in, e.g. dpeo.rajkot@demo.in, deo.rajkotcorporation@demo.in (Officer@123).
- Section C order: building ownership, playground land, then construction. In both ownership groups the lease details come before the NA details. Each document sits right under its part (NA record under NA details, BU certificate under BU details, and so on), for the applicant and the officer.
- "Attach documents" replaces "Documents for this group". Undertakings: a sample affidavit to download (docs/sample-undertaking-affidavit.pdf) and one general affidavit upload. Photographs: a Yes / No question for each side of the building and playground, each with its photo upload. Salaries is its own group with one attachment. The trust seal is uploaded beside the signatures in the declaration; the signed print upload is removed.
- The form's progress bar ends with a Payment step, also shown on the payment page.
- Officer: details / orders / payment / history / transfer file tabs are always shown; the dashboard marks files "From applicant" or "Transferred from …" and has a Transferred filter. Inspector name and designation are separate. The predefined rejection reasons are removed: the rejection reasons are the rejected documents (with their reasons) plus any other reason. "Full application" is now "Preview". After a decision the whole bar is green and ends with Approved or Rejected.

## Round 28 changes

- Section C: the new school's academic year is fixed at 2027 (read-only). Building ownership, land NA and lease are one "School building ownership" panel: owner Yes shows the owner name, NA permission details are always asked, and No opens the lease details (15-year lease, lessor, lessee, start and end date) with the NA record upload.
- Construction and permissions are shown one line each: construction, plan approval, BU certificate, structural stability.
- Playground land follows the same pattern, with size and distance and a new Yes / No "vertical playground" question, all in one panel.
- The two "schools within 3 km" questions are removed. Fire safety details now ask the fire officer's name and designation, the certificate start and end date, and the certificate upload. End dates must be after start dates.

## Round 27 changes

- Applicant dashboard has three applications: 1. New Application – નવી શાળાઓ, 2. Additional Class – વર્ગ વધારો, 3. Progressive Class – ક્રમિક વધારો. New Application first asks New School 1 to 5 or 6 to 8, the proposed medium (Gujarati, Hindi, English, Sindhi, Urdu) and the school type (Boys, Girls, Mixed), and fills them in the form.
- Section A: "Trust name" group, no "Other" act. Section B is now "Bank balance details" with the latest bank balance as its own group; the fee field is gone and the fee is worked out at the end of the preview.
- Every document sits under the group it belongs to, for the applicant and the officer. The Documents step is removed.
- Declaration: place and date, then the trustee, secretary and other member names with signature uploads, then the undertaking affidavit (required), the trust seal and the signed print, and the declaration text last. No Save draft on the preview.
- Officer: Transfer sends an application to another district's DEO or DPEO office (with a reason, kept in history). The decision needs the order outward number and date, shows the order as a preview, and saves only on confirm. If any document is rejected or any rejection reason is ticked, only Reject is allowed.

## Run it (recommended)

```
node server.js
```

Then open http://localhost:3000. You don't need `npm install`.
All portal data is saved in one file, **`data/data.json`**. That includes users, applications, uploaded documents (stored as base64), payments and officer decisions. The file is created on first run.

## Run without the server

Open `index.html` directly. The same JSON data is kept in the browser's localStorage.
The officer dashboard has a **Download data.json** button to export it.
Browser storage holds only about 5 MB. When uploads don't fit, the portal still saves the application. It keeps each document's name and size but drops the file itself, and shows a notice. Run `node server.js` to keep the uploaded files.

## Demo accounts

* Two approving officers in each district, each seeing only their own district:
  * DEO (District Education Officer), for schools whose area type is **Corporation**: `deo.<district>@demo.in` / `Officer@123`, e.g. `deo.ahmedabad@demo.in`
  * DPEO (District Primary Education Officer), for schools whose area type is **Rural**: `dpeo.<district>@demo.in` / `Officer@123`, e.g. `dpeo.ahmedabad@demo.in`
  * The order is issued in the name of the office that decided it.
* Demo officer for all districts: `officer@demo.in` / `Officer@123`
* Head office (Director of Primary Education, Gandhinagar), which sees **appeal cases only** from every district and decides them: `headoffice@demo.in` / `Head@123`
* Administrator, who sees **all applications** from every district and manages the district / taluka / village masters: `admin@demo.in` / `Admin@123`
* Demo applicant with 4 finished applications: `applicant@demo.in` / `Applicant@123` (Rameshbhai Patel)
* New applicant: use **Register** on the home page

The staff accounts and the demo applicant are added to `data.json` (or to the browser storage) automatically the first time the portal loads.

## Demo applications (to check the certificates)

Log in as `applicant@demo.in` / `Applicant@123`, click **View** on an application, then use the order buttons. Every order opens in Gujarati and can be printed or saved as PDF.

| Application no. | School | Result | Orders to check | Staff login that decided it |
|---|---|---|---|---|
| AHM/26/2/339520 | Saraswati Vidya Mandir (new school, Std 1 to 5) | Approved by the district | District approval order and recognition certificate | `dpeo.ahmedabad@demo.in` / `Officer@123` |
| GAN/26/2/931048 | Navchetan Primary School (new school, Std 6 to 8) | Rejected by the district | District rejection order (3 reasons) | `deo.gandhinagar@demo.in` / `Officer@123` |
| AHM/26/2/253551 | Gyan Jyoti Prathmik Shala (additional standard) | Rejected, then approved on appeal | District rejection order and appeal approval order | `deo.ahmedabad@demo.in`, then `headoffice@demo.in` / `Head@123` |
| GAN/26/2/338516 | Om Shanti Vidyalaya (new school, Std 1 to 5) | Rejected, appeal also rejected | District rejection order and appeal rejection order | `dpeo.gandhinagar@demo.in`, then `headoffice@demo.in` / `Head@123` |

The same orders open from the officer, head office and admin (`admin@demo.in` / `Admin@123`) dashboards. Each application has a filled form, a paid fee receipt and sample documents. They come from `js/demo-data.js` and are added once to a new data file. To start with an empty portal, delete `data/data.json` (or the browser storage) and remove the `js/demo-data.js` script line from the pages.

## Flow

1. Open `index.html`. The home page fits on one screen: a school picture on the left and the Log in / Create your account tabs on the right (`login.html` and `register.html` now just open these tabs). Register, then log in.
2. On the dashboard, pick one of three options:
   * New school (Std 1 to 5)
   * New school (Std 6 to 8)
   * Additional standard / classes in an existing school
3. Fill the form step by step. Steps: application details, A trust, B fee details, C school, D facilities, Documents, declaration, preview.
   * **The fee is paid at the end.** Section B shows the fee to pay. After the Preview the applicant ticks "I confirm that all the details and documents given in this application are correct" and clicks "Submit and pay fee". The mock payment page opens (UPI, card or net banking); "Back to the form" reopens the application for changes. The application is submitted as soon as the fee is paid. A payment receipt (e-challan, PNG in English and Gujarati) is generated and attached automatically as the challan document.
     * New school: ₹25,000
     * Additional classes: ₹5,000 per class
   * **All documents are uploaded in one Documents step** near the end, grouped by the part of the form they belong to (the mapping is `DOC_SECTION` in `js/forms.js`). Document numbers follow the official checklist.
   * Document uploads are optional for now (set `DOCS_REQUIRED = true` in `js/forms.js` to make the starred items mandatory again).
   * A progress bar at the top shows each step: orange for the current step (and the line leading to it), green with a tick once a step has been opened and filled, grey for steps not reached yet. The furthest step reached is saved with the draft (`reached`). You can click any step to jump to it. Field labels are bold and fields are not numbered.
   * The last step is a **preview** of the whole application with a list of its documents. Each section has an Edit button. "Submit application" asks "Submit this application?" and then submits it straight away, because the fee is already paid.
   * You can save a draft at any step. "Fill demo data" fills every field for testing.
4. The application goes to the District Primary Education Officer of the school's district.
5. After submission, the **applicant** sees a status bar, the orders and certificates (as soon as there is a decision), and every section of the application as a card that opens and closes on click (with Show all / Hide all), followed by Payment and History. **Staff** see the same tabs as the form (details on the left, that part's documents on the right, so the officer can review each document next to the details), followed by a "Full application" tab. Above the tabs, a bar "Show application information" opens and closes in place: it holds the officer's instructions and document counts, and tabs for Details, Orders (with the order and certificate links), Appeal (when there is one), Payment and History. For the applicant only, a status bar at the top shows where the application is: Application filled, Fee paid, Under process, Approved or Rejected, and after a rejection, Appeal filed, Appeal under hearing and the appeal result. On phones it shows the circles and a "Current status" line.
6. On the officer dashboard, click an application number to open it. The officer goes through the tabs, then the full application, and gives the **final approve or reject on the last tab** ("Final decision"). That tab opens only after the officer has reached the full application. The officer can **approve or reject each document**: Reject opens a dialog for the reason (from a list) and remarks, both required. The decision panel shows how many documents are approved, rejected and not reviewed. The officer enters the inspection details and then decides (each decision asks "Are you sure?" first and warns about rejected or unreviewed documents):
   * **Approve:** the system generates the approval order, including all conditions of recognition, and the recognition certificate.
   * **Reject:** the officer ticks the standard reasons and/or writes another reason. Rejected documents also count as reasons and are listed in the rejection order with their reason and remarks. The system generates the rejection order.
7. **Appeal:** after a rejection, the applicant can file an appeal from the application page. They give the hearing representative, their grounds and any supporting documents. The appeal goes to the head office.
   * The appeal window is set in `js/certificates.js` as `APPEAL_RULE`. It is `"within"` by default, meaning within 30 days of the order, as the rejection order format states. Set it to `"after"` to allow appeals only after 30 days. A "Demo: open the appeal now" button skips the wait for testing.
8. The head office goes through the same tabs and records the hearing on the last tab: date, who attended, both submissions and the findings. It then approves or rejects the appeal, and the system generates the appeal approval or rejection order.
9. Everyone involved can open each order from the application page and print it or save it as PDF (`certificate.html`). Orders and certificates are always issued in Gujarati, following the supplied formats, whatever language the portal is set to. The order opens in the same tab, so the login is kept; use "Back" to return to the application.

Use the language button in the top bar to switch between English and Gujarati.

All messages (saved, approved, rejected, errors, login and payment results) appear in a dialog box. Approve and reject of an application or appeal, submitting an application and filing an appeal all ask for confirmation first.

In every read-only view, a section's documents stay in view beside the details while you scroll a long section. The officer always sees Approve and Reject for each document; they are greyed out when the document was not uploaded.

## New school form layout (from the functional document)

* The new school forms have no separate "Application details" page. District, taluka, village, medium and school type are in section C (proposed school details), after the full address.
* Sections: A - School trustee details, B - Fee related details (fee shown here, paid after the preview), C - Proposed school details, D - Physical facilities, Documents, Declaration, Preview.
* Every section shows its fields in numbered group cards (title in English and Gujarati, a short line, then the fields); the preview and the application page use the same groups. The groups are defined in `GROUPS` in `js/forms.js`.
* Village / city is optional.
* School medium is asked on the first step: the second field of section A in the new school forms, and the second field of the first page in the additional standard form.
* Checks: dates such as registration, NA, permission, plan, BU and structural certificate cannot be in the future; years are picked from a list (YYYY); mobile 10 digits, phone 6 to 10 digits, PIN 6 digits, email format; the declaration date cannot be in the past.
* The declaration has an editable name and an upload of the sign & seal for the managing trustee / president, the secretary and the other office bearer.
* The application number follows the district picked in section C until the fee is paid.
* The additional standard form follows the same layout: district, taluka, village, medium and school type are in section C (existing school details). Its first page keeps only "Standards currently run by the school" and "Date the school started", because the standards decide which class counts can be filled in section B.

## Additional standard: class counts

In the additional standard application, "Standards currently run by the school" (Application details) decides which class counts can be typed in B - Fee details and in the current-classes table: additional classes only for the standards the school runs now, sequential classes only for the next standard (Std 6 starts a new level, so it needs a new school application). All other rows are greyed out and fixed at 0, and each count must be a whole number from 0 to 10. The fee is worked out from these counts (₹5,000 per class).

## Look and feel

Text and controls use a medium size (base 14.5px). On a wide screen the form shows 3 to 4 fields per row, with the inputs lined up even when labels wrap. Dialog headings are bold.

## Head office and administrator dashboards

* The officer, head office and administrator cards each have a coloured top and are clickable: click one to list those applications.
* **Head office** (`headoffice.html`) sees appeal cases only. Four cards: **Total appeal cases, Appeals under process, Approved on appeal, Rejected on appeal**. The district, type and search filters apply to the cards too. Click a card to list its cases, and click an application number to open it.
* **Administrator** (`admin.html`) sees all applications from every district. Four cards: **Total applications, Under process, Approved, Rejected** (by final outcome, so an application approved on appeal counts as Approved). It also has the Download data.json button and the Masters tab.
* **Masters** tab: the district > taluka > village master. Click a district to see its talukas and a taluka to see its villages. Add (English and Gujarati name), edit or delete. A place used by an application cannot be deleted; renaming it updates those applications. Adding a district also creates its officer login (`deo.<name>@demo.in` / `Officer@123`).
* The master is saved in `data.json` under `masters.locations` and fills the District, Taluka and Village dropdowns in registration and the application form. They are linked: choosing a district lists its talukas, and choosing a taluka lists its villages.
* Sample data covers only Ahmedabad (10 talukas) and Gandhinagar (4 talukas) with a few villages each. Replace or extend it from the Masters tab, or edit `LOC_SEED` in `js/core.js` before first run.

## Files

* `index.html`, `register.html`, `login.html`: public pages
* `dashboard.html`: the applicant's three options and their applications
* `apply.html`: the application form wizard, built from `js/forms.js`
* `payment.html`: the mock payment page (opened after the preview; payment submits the application)
* `application.html`: application details, the officer's approve / reject panel and print
* `officer.html`: the district officer dashboard, filtered to the officer's district
* `headoffice.html` + `js/headoffice.js`: the head office dashboard (appeal cases only)
* `admin.html` (also uses `js/headoffice.js`): the administrator dashboard (all applications) and the district / taluka / village master
* `certificate.html`: the printable orders and certificates, generated by `js/certificates.js` from the supplied formats
* `js/view.js`: the application page, including the officer decision, the appeal form and the head office decision
* `js/forms.js`: every field from both official forms, in English and Gujarati
* `js/i18n.js`: screen text in English and Gujarati
* `js/demo-data.js`: the demo applicant and the 4 demo applications
* `js/core.js`: data store, language toggle, session, navbar, dialogs and the location master (`DPE.loc`, sample data in `LOC_SEED`)
* `server.js`: a tiny Node server that reads and writes `data/data.json`

## POC limitations

* Passwords are stored as plain text and the session is kept in the browser. A real system needs server-side authentication and hashed passwords.
* `/api/db` returns the whole database to any caller.
* Payment is simulated.
* Generated orders carry a "proof of concept" banner. They use a placeholder seal and a "digitally generated" box instead of a real signature.

## Round 30 changes
- **Fee receipt in the department format** (`receipt.html`, `js/receipt.js`): emblem, office title and QR code; application no., transaction no. and date; trust, school, phone, email, bank, status, bank ref no. and CIN no.; double-bordered amount box, amount in words and the Gujarati non-refundable note; watermark with the office name. It opens from the payment success card and the officer's Payment tab, prints / saves as PDF, and the same layout is saved as the "challan" PNG. QR uses `vendor/qrcode.js` (qrcode-generator, MIT).
- Removed the "Chosen on the dashboard…" line under the locked medium / type, the lease registration hint, and the officer's blue instruction banner.
- Officer application information tabs (Details, Orders, Payment, History, Transfer file) are always shown; see round 31.
- After approval or rejection the orders card is no longer shown on the page; orders are in the Orders tab.

## Round 31 changes
- The officer's tabs (Details, Orders, Payment, History, Transfer file) are always visible. Each tab's content is hidden by default: click a tab to show it, click the same tab again to hide it. The outer "Show / hide application information" button is removed.
