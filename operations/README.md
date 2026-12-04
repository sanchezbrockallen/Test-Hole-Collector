# SafeScan Operations

A connected front end for the existing **SafeScan Quotes, Invoices & Cash Flow** workbook. Google Sheets remains the financial record; Google Drive holds receipts, project JSON backups, quote/invoice documents and PDFs. The existing Test Hole Collector remains unchanged.

## Status

Implementation and local backend tests are complete. **This app has not been installed, authorized, or deployed in Google Apps Script yet.** There is no live Operations URL until the owner performs the deployment below. Hosted Google service writes, generated documents and the mobile UI have not been tested in a signed-in deployment. The existing 811 and quarterly ChatGPT automations are separate and remain active.

## One-time installation (desktop recommended)

1. Open the financial workbook while signed in to the account that owns it. Choose **Extensions → Apps Script**. If a script already exists, preserve it; use a new standalone Apps Script project instead, or review naming conflicts before adding this code.
2. Replace the empty `Code.gs` with the complete contents of this folder's **Code.gs**. The installer page has a Copy app code button. This single file contains the portal, reporting app and server code; do not paste the files in `src/` separately.
3. In Project Settings, choose the **America/New_York** time zone. Name the project **SafeScan Operations**.
4. Select **setupSafeScan** in the function dropdown and click **Run**. Review and authorize Google's requested Sheets, Drive, Docs and account-email access. Run only in your own project with your own account. Setup creates a private **SafeScan Operations** Drive folder and adds **App Jobs**, **App District Links** and **App Activity** tabs. It preserves the existing financial and 811 records. It creates no Gmail permissions or extra scheduled triggers.
5. Choose **Deploy → New deployment → Web app**. Set **Execute as: User accessing the web app** and **Who has access: Only myself** for the first trial. Click **Deploy**, authorize when prompted, and copy the URL ending in `/exec`.
6. Open the web app link. Confirm the customer list and existing jobs match the sheet. Create a clearly labeled test job with a custom $1 line, generate a quote PDF, save a field report, and upload a test receipt before using it for live work. These are real writes: use a copy of the workbook for testing if you prefer; change `DEFAULT_SHEET_ID_` before running setup against that copy.

If Google presents any account restriction or sign-in warning you are unsure about, stop there and share the message. Do not make the web app anonymous or change execution to the owner as a workaround.

## Add your brother after the owner trial

Ask for his exact Google account email. Share the workbook and the Operations folder with that email as Editor. In Apps Script **Project Settings → Script properties**, add `ALLOWED_EMAILS` with that email (comma-separated for more people). Update the deployment access to signed-in Google users while retaining **execute as User accessing the web app**. He signs in and authorizes his own access. The app also enforces the owner/email allowlist server-side, and Google enforces the underlying file permissions. No public-link file sharing is created.

## Daily workflow

- **New job / quote:** choose or add the customer in the same form, add services and quantities, review minimums and optional overrides, and save. Customer/job numbers are assigned automatically. Existing Items formulas calculate totals.
- **Job:** record customer approval, open the linked field report, and record actual service completion. Generate quote/invoice PDFs in Drive. Invoice generation is a draft until **Record invoice issued** is used; enter the issue/due dates only after actual issuance. No emails are sent by the app.
- **Field report:** the original test-hole and project-report editors are bundled. The linked job fills customer, project, address and scope. Tap **Save report to Drive** after edits. PDF export also attempts to save the project and PDF; failed cloud writes are explicitly reported while local PDF export remains available. Reload uses the latest cloud report. A saved device draft can be recovered explicitly. Concurrent cloud edits produce a version conflict instead of silently overwriting.
- **811 tickets:** existing intake automation creates pending visits. Open each visit's field report, add photos, and use **Complete visit** for the actual date, technician, rate and billable decision. A return locate gets a separate pending visit. Saving a report does not mark work completed.
- **Receipts:** take a photo or choose a JPG, PNG or PDF up to 8 MB. Enter/check vendor, date, amount, category, job and paid status. The file goes to Drive and the expense goes into the existing Expenses tab. Automatic OCR is not included in this version.
- **Quarterly billing:** review quarter-close draft lines, then select **Create invoice drafts**. The app reconciles visits and existing Items to hold overlaps. It creates priced job batches of up to ten lines to match the current workbook's document layout. Review each invoice PDF before issuing it. Issuance writes the actual invoice reference back to the included visits. Existing historical district draft batches require reconciliation before conversion; no charges are added automatically for uncertain overlaps.
- **Payments:** record receipts against issued invoices; the existing workbook formulas update balances and cash flow.

## Data and access

All business data is loaded at runtime from the authorized workbook; no customer or financial snapshots are shipped in source. Apps Script uses the signed-in Google user's identity and permissions. Every public server method rechecks authorization. No Google tokens or passwords are embedded. Mutations use a script lock and operation IDs; uncertain partial operations are held for review rather than blindly replayed. The app preserves formula columns and stays inside the workbook's existing row limits, failing clearly when templates must be extended.

The file folder is initially private. Files inherit its permissions. Shared-user access and real iPhone behavior must be verified after deployment. The Apps Script interface uses a Google-hosted web-app URL; the existing GitHub Pages app remains available separately and retains its current local data. Previously stored browser reports are not migrated automatically: export a `.thproject.json` backup and import it into the corresponding linked report only after confirming the job number.

## Build and checks

From the repository root:

```
python operations/build.py
node operations/operations.test.js
node tests/project-report.test.js
node tests/project-site-map.test.js
node tests/report.test.js
node tests/map-geometry.test.js
```

`Code.gs` is generated from `src/Server.js`, `src/Portal.html`, `src/FieldBridge.js` and the existing report app. Rebuild after changing either app. Generated source includes branding and application code only.

The `appsscript.json` file is an optional manifest with V8, New York time and an initial owner-only web app declaration. Standard setup through the Google deployment UI works without pasting it.

## Map and field-workspace update (December 2026)

The standalone app links to **Operations jobs**. The connected app has a **Field reports** tab with all Jobs and 811 visits, search and Refresh. Open a job to prefill its field report; use **All field jobs** to return. Reports still require **Save report to Drive** before switching. Local standalone projects remain separate until manually transferred.

Satellite requests now use 3200 × 2400 pixels. Older generated aerial URLs upgrade at display/export without changing their geographic bounds. Uploaded low-resolution images retain their original detail. PDF pages use original aerial layers at the report aspect ratio rather than a phone viewport screenshot, with lossless 300-DPI output and aspect-preserving photo/logo rendering.

To update an existing deployment: copy the latest generated Code.gs into the existing project and save, then **Deploy → Manage deployments → Edit → Version: New version → Deploy**. Keep the existing account/access settings. The deployment URL stays the same; no setup or new deployment is required.
