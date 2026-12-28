![RepairMesh — open-source repair desk](docs/banner.webp)

# <img src="docs/logo.svg" width="36" alt=""> RepairMesh

[![RepairMesh tests](https://github.com/lunexmotion956-spec/repairmesh/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/lunexmotion956-spec/repairmesh/actions/workflows/test.yml)
[![License MIT](https://img.shields.io/badge/license-MIT-007767)](LICENSE)
[![Node.js 24](https://img.shields.io/badge/Node.js-24-17394a)](package.json)

RepairMesh helps independent repair shops track jobs, reserve parts and refer specialist work to a partner without sharing customer contact details.

### [Try the interactive demo ↗](https://repairmesh-demo.cottongenet4.chatgpt.site)

No registration required. Follow ticket **#104** to reserve a USB-C port, mark the phone ready and record a simulated payment. Open **Network** to try a partner referral. Changes stay in your browser tab. Choose **Reset demo → Restore examples** to start over.

**v0.3.0-alpha.1** · Use fictional data. English with partial Gujarati and Hindi translations.

[Run locally](#run-locally) · [Try a referral](#try-a-referral) · [Report a bug](https://github.com/lunexmotion956-spec/repairmesh/issues/new?template=bug_report.yml) · [Request a feature](https://github.com/lunexmotion956-spec/repairmesh/issues/new?template=feature_request.yml)

![Repair desk with five fictional jobs from intake through delivery](docs/desk.jpg)

## Run locally

Install Node.js 24 with npm. If you have Git, run

```sh
git clone https://github.com/lunexmotion956-spec/repairmesh.git
cd repairmesh
npm start
```

Alternatively, download the source ZIP, extract it and run `npm start` from the folder containing `package.json`.

Open [Register shop](http://127.0.0.1:8787/register). No package installation, cloud account or API key is needed. The app uses Node’s built-in SQLite support. A warning about experimental SQLite support is expected on some Node releases. Stop the server with Ctrl+C. Restart with the same command.

## Try a referral

1. Register a fictional shop with a username, email and matching password of at least 12 characters. Use a unique test password. Create a repair and keep it open.
2. Open a private window, register a second shop and copy its code from Network.
3. In the first window choose Network → Send referral. Enter the second shop’s code, select the repair and choose a category.
4. Accept the request in the second window. Leave Network open in the first window to see the status refresh. Return the request after the work is done.

The referral contains shop codes, ticket number, category, time, request ID and status. Customer details, notes and quotes remain in the originating workspace. Local accounts on one server can exchange requests. Separate installations do not share records.

## What works

- Customer history, repair stages, quote approval, partial payment tracking and printable service slips in INR.
- Single-part reservations, low-stock flags, repair guides, partner contacts and network referrals.
- Offline demo and local browser workspace via workshop.html. Accounts and the network require the server.
- Hosted adapters for Google sign-in, administrator approvals, suspension, session revocation and manual plan labels. The development server disables Google and administrator access by default.

<details>
<summary>See how the parts inventory flags low stock</summary>

![A fictional A54 display stock level triggers a reorder flag](docs/parts.jpg)

</details>

## Architecture

```mermaid
flowchart TD
  A[Workshop browser] -->|Device only| B[Browser storage]
  A -->|Local account| C[Node.js loopback server]
  C --> D[Shared request handlers]
  E[Hosted workshop browser] --> F[Hosted Worker]
  G[Owner dashboard] -->|Verified identity| F
  F --> D
  D -->|Local adapter| H[SQLite]
  D -->|Hosted binding| I[D1]
```

Local and hosted installations use separate databases. The diagram shows two ways to run the same request handlers. The local server keeps administrator access disabled.

## Tests and layout

Run `npm test` on Node 24. This builds the Worker, exercises SQLite, uses simulated Google credentials, and runs an HTTP test across a database restart. The GitHub Actions workflow repeats the same suite. It does not test a real Google account or a mobile browser.

| Path | Purpose |
| --- | --- |
| workshop.html and admin.html | Browser interfaces and embedded QR encoder |
| worker/ | Request handling, authentication and administration |
| drizzle/ | Ordered SQLite migrations |
| scripts/local.mjs | Loopback-only server and SQLite adapter |
| scripts/embed.mjs | Embed the interfaces in dist/server/index.js |
| check.mjs and scripts/smoke.mjs | Application checks and local HTTP tests |

## Data and deployment limits

The local server keeps data in data/workshop.sqlite. Browser-local records are separate. Exported JSON contains private information. Keep databases and exports outside commits. Changing computers does not migrate existing browser data.

The pilot uses a 90 KB workspace limit per shop. Password registration does not verify email ownership. Subscription billing and tax invoices are outside this pilot. This alpha has no public production deployment recipe. See [SECURITY.md](SECURITY.md) before adapting it to a hosted environment.

## Contributing and licensing

See [CONTRIBUTING.md](CONTRIBUTING.md). Original project code carries the [MIT license](LICENSE). The offline QR encoder in workshop.html comes from the qrcode-terminal adaptation of Kazuhiko Arase’s QRCode for JavaScript. Its notices are embedded and preserved in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

## Recover a shop account

For password accounts, open **Settings → Generate recovery code** while signed in. Confirm the current password and save the code privately. Generating another one replaces it. Choose **Forgot password?** on the sign-in page with your login or email and code. Resetting signs out all sessions for that shop. Generate another code after signing in. Without a previously saved code there is no self-service reset. Google accounts use Google's recovery process.

## Restore shop records

For signed-in shops, each save keeps the preceding workspace in the same database. **Settings → Restore backup** shows the most recent ten revisions with record counts. Restoring also saves the current version. This covers the shop name, repairs, stock, partners and guides. Referrals and account settings stay unchanged. Check outstanding referrals after restoring an older revision. History starts with the first save after migration. Browser-only records and JSON exports are outside this feature. A separate database backup is necessary for disaster recovery.

### Local SQLite backup and restore

After running the current local server at least once, run the following command from the repository root with Node 24. Choose a new filename each time.

```sh
node scripts/backup.mjs data/workshop.sqlite data/backup-01.sqlite
```

Keep a protected copy on a separate device. To restore, stop the local server and run the command below. It verifies the new copy and refuses to overwrite an existing file.

```sh
node scripts/backup.mjs data/backup-01.sqlite data/restored.sqlite
```

Move the original database and any matching WAL, SHM and journal files together to a safe location before renaming the restored copy to workshop.sqlite in data/. Restart with npm start. Review permissions and credentials before use. The copy clears sessions, tracking links and pending Google challenges. It includes every shop, password hashes and historical recovery state. This command applies only to local SQLite.

## Customer updates and invoices

Open **Repairs → Slip** on a saved ticket.

- **Invoice** appears for approved repairs marked Ready or Delivered. Use **Print / Save as PDF** and choose the PDF destination in the print dialog. Parts are included in the quote. The invoice reflects the current ticket and payment balance. It is a non-tax service document, without GST calculations or a permanent accounting ledger.
- **Share update** previews a dated message with the shop name, repair number and stage. Copy it or open WhatsApp, choose the recipient and review before sending. No invoice or customer details are attached automatically.
- **Add tracking link** is available on hosted accounts. The link shows the current stage and next step when opened or refreshed. With the separate public portal configured, anyone with a new link can read this information for seven days. Earlier private links still require workshop access. If the portal is unavailable, use the dated message without a link. Browser-only and loopback previews use text updates.
- **Revoke link** stops access. Replacing a link, changing the customer, phone or device, or restoring the shop also invalidates the corresponding links. Already shared messages and downloaded documents remain with their recipients.


## Analytics and stock alerts

Choose **Analytics** to view repairs opened in the last 7, 30 or 90 days, or all repairs. Payments are current amounts on those tickets. The balance includes approved jobs only. Both exclude cancellations. Average turnaround measures calendar days between opening and delivery for completed jobs with valid dates.

**Review low stock** filters the Parts list to available quantities at or below their reorder levels. Update stock after a delivery. The alert clears when stock exceeds the threshold. Alerts appear inside the app.

## Public status portal

Issue a new link from **Repairs → Slip → Share update → Add tracking link**. Customers can open the link directly or paste it at [RepairMesh status](https://repairmesh-status.cottongenet4.chatgpt.site/). Refresh the page to check for changes.

If the workshop displays **Tracking sync pending**, a remote link may still show an earlier status or remain active after revocation. Choose **Retry sync** and confirm success. If issuing a link failed, generate a fresh one after retrying. Suspension hides statuses after the sync succeeds. Existing unexpired links can resume on reactivation.
