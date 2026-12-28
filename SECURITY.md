# Security and privacy

This alpha is for evaluation with fictional data. Use a private GitHub vulnerability report through the repository Security tab when enabled. Otherwise contact the maintainer privately. Keep credentials, customer details, access tokens and database files out of issues and pull requests.

## Trust boundaries

- Run the development server only on the same computer as your browser. It uses HTTP and development cookies. Do not expose it through a tunnel, port forwarding or a reverse proxy. It strips incoming identity headers. Anyone with filesystem access can read its SQLite file.
- The Worker needs a D1-compatible DB binding and the SQL migrations applied in order. Protect it with an authenticated access gate before enabling registration. It assumes a restricted audience.
- Owner access defaults to off. A hosted integration may set TRUST_HOST_IDENTITY to yes only if its trusted ingress removes any client-provided identity headers and injects authenticated, verified site identities. It must also block direct access outside that ingress. Configure RM_OWNER_EMAIL privately. The initial verified email match binds the stable owner identifier. A shop login never grants owner access.
- For hosted Google sign-in configure your own GOOGLE_WEB_CLIENT_ID and authorized HTTPS origin. Keep secrets out of source control. Stored admin settings override the default ID.
- Before using real records, review access controls, recovery procedures, storage protections, rate limiting, retention and backups. Test restoration and mobile login on the target host.
