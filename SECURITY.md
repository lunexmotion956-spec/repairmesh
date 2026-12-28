# Security and privacy

This alpha is for evaluation with fictional data. Use a private GitHub vulnerability report through the repository Security tab when enabled. Otherwise contact the maintainer privately. Keep credentials, customer details, access tokens and database files out of issues and pull requests.

## Trust boundaries

- Run the development server only on the same computer as your browser. It uses HTTP and development cookies. Do not expose it through a tunnel, port forwarding or a reverse proxy. It strips incoming identity headers. Anyone with filesystem access can read its SQLite file.
- The Worker needs a D1-compatible DB binding and the SQL migrations applied in order. Protect it with an authenticated access gate before enabling registration. It assumes a restricted audience.
- Owner access defaults to off. A hosted integration may set TRUST_HOST_IDENTITY to yes only if its trusted ingress removes any client-provided identity headers and injects authenticated, verified site identities. It must also block direct access outside that ingress. Configure RM_OWNER_EMAIL privately. The initial verified email match binds the stable owner identifier. A shop login never grants owner access.
- For hosted Google sign-in configure your own GOOGLE_WEB_CLIENT_ID and authorized HTTPS origin. Keep secrets out of source control. Stored admin settings override the default ID.
- Before using real records, review access controls, recovery procedures, storage protections, rate limiting, retention and backups. Test restoration and mobile login on the target host.

## Recovery and retention

Treat a recovery code like a password. Only its SHA-256 digest is stored. Codes remain valid until used or replaced. Password registration does not verify email ownership. Never send a code to a maintainer. Previous workspace revisions can retain deleted customer records for up to ten more saves, indefinitely for inactive shops. Apply access controls and retention rules to all database copies. A restored database can contain obsolete account permissions, password hashes and recovery codes. Review access and rotate credentials before resuming use.

## Tracking links

The tracking URL holds a bearer token in its fragment. The browser posts the token to the status endpoint. The database stores a digest. Keep request bodies out of logs. A recipient can forward the link. Opening WhatsApp shares the prepared message, including any link, with that service. Confirm the recipient and revoke access when needed. Site access restrictions apply independently. Expired tokens fail at read time and are cleaned up on the next shop save.

## Separate public portal

Deploy portal/worker/index.js with its own empty D1 binding named DB and apply portal/drizzle/0000_status.sql there. Keep the workshop private. Configure the same high-entropy REPAIR_SYNC_KEY secret on both Workers. On the private Worker only, set REPAIR_PORTAL_URL to the trusted HTTPS portal origin without a trailing slash. Never point this setting at a third-party portal. Omit both settings for the original private tracker.

Only newly shared tickets enter the public feed. The private Worker sends a pseudonymous shop channel, revision, link digest, repair number, status and expiry. Old revisions cannot overwrite newer ones. Expiry is enforced at lookup. Entries may remain in storage until a later sync. Sync failures can delay revocation. Retry from the workshop and verify before relying on it. Restoring an entire database or rotating the sync secret requires separately clearing old portal feeds and reissuing links. Never log tokens, request bodies or authorization headers.
