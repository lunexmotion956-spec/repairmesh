# RepairMesh

A repair desk for independent workshops. Track a job from intake to pickup, reserve a part and refer specialist work to another shop without sending the customer’s contact details.

**Alpha 0.3.0-alpha.1** · English with partial Gujarati and Hindi translations · Use fictional data.

## Run locally

Install Node.js 24 with npm. From the folder containing package.json run

```sh
npm start
```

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

The pilot uses a 90 KB workspace limit per shop. Password registration does not verify email ownership. No password recovery, backup restore, real billing or tax invoice generation is included. This alpha has no public production deployment recipe. See [SECURITY.md](SECURITY.md) before adapting it to a hosted environment.

## Contributing and licensing

See [CONTRIBUTING.md](CONTRIBUTING.md). Original project code carries the [MIT license](LICENSE). The offline QR encoder in workshop.html comes from the qrcode-terminal adaptation of Kazuhiko Arase’s QRCode for JavaScript. Its notices are embedded and preserved in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
