# SafeScan Operations

A connected front end for the existing **SafeScan Quotes, Invoices & Cash Flow** workbook. Google Sheets remains the financial record; Google Drive holds receipts, project JSON backups, quote/invoice documents and PDFs. The existing Test Hole Collector remains unchanged.

## Company login and crew access

Crew use individual Google Workspace accounts at @safescanutilities.com. Only the configured owner is enabled initially. Domain membership alone does not grant access. In Operations → Team & assignments, the owner adds each employee, chooses Field crew or Office, and enables the account. Office access includes financial data; only the owner can manage accounts. Old ALLOWED_EMAILS properties no longer grant access.

Field crew receive a separate Field projects page. Jobs appear only after office assignment. Each request checks the verified Google session, active account role, and job assignment. The field API returns project number, client name, site address, service date, job type and field scope; it excludes pricing, invoice references, balances, client IDs and internal office notes. Field logins cannot call Operations, invoicing, receipts, user management or assignment APIs. Disabled accounts and removed assignments are rejected on subsequent requests. Previously downloaded files cannot be recalled.

Do not share the financial workbook, script project or Operations Drive folder with crew. Review and remove any old direct financial-file sharing separately. Owner/office users manage billing in Operations. Crew only save field drafts and submit PDFs for office review. Multiple PDFs are recorded in App Reports with job, type, test-hole ID, field-data version, submitter and time. Submission does not mark work complete, issue invoices or email anyone.

## Update and deploy

1. Copy the generated Code.gs into the existing SafeScan Apps Script project and save.
2. Run setupSafeScan as the owner. It creates App Users, App Assignments and App Reports alongside existing supporting tabs; existing records are preserved.
3. Update the web-app deployment: Execute as **Me (the owner)**; Who has access: **Anyone within safescanutilities.com**. Use a new version of the existing deployment so its URL remains stable. Never select anonymous access.
4. Verify the owner opens Operations, then add a real crew account and assign a job under Team & assignments.
5. Crew open the same deployment URL with ?view=field-jobs. They see the separate field interface. Sign in with the assigned company Google account. Google must expose a verified active-user email; blank identities are denied. This same-domain deployment must be tested with an actual crew login before rollout.
6. Verify the crew sees only the assigned job and cannot open Operations or another job. Submit one report and verify its PDF in the office job's Submitted deliverables section before live use.

The checked-in manifest remains owner-only until the owner deliberately configures the deployment. The owner-authorized backend accesses Sheets and Drive without giving crew direct file permissions. Keep confidential office discussion in Internal notes; field Scope is intentionally sent to the assigned crew.

## Daily workflow

Office: create the job and pricing → Team & assignments → assign an enabled employee. The job appears when the employee refreshes Field projects. Owner and office users can assign multiple crew to a job; concurrent field-data saves use version checks.

Crew: Projects → Open project → enter field data/photos → Save field draft → Submit to office. Submit exports the currently selected test hole, or the project report when that tab is active. Submit each test hole separately; filenames identify the hole. PDF export also submits the selected report to the office. A clear warning identifies a cloud failure; a locally generated PDF alone is not proof of submission. Device drafts are separated by Google account and job.

Office: open job → Submitted deliverables → review PDFs → record actual work completion → create/review invoice. Existing invoice issuance and payment functions remain office-only. Sending an email with invoice/report attachments is not implemented.

811 visits use the same assignments and report submission path. Field submission does not confirm a billable completed visit. Office retains completion and billing decisions.

## Development

Source is in src/Server.js, src/Portal.html, src/FieldPortal.html and src/FieldBridge.js. python operations/build.py rebuilds Code.gs with the field editor and branding. node operations/operations.test.js checks role boundaries, assigned jobs, submission versions, invoice protection and existing financial behavior. node operations/bundle.test.js checks script transport and syntax. Google authorization and a second-account deployment test are still required.
