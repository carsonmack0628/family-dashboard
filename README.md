# HomeWell
Your shared household dashboard.

## Hosting on Cloudflare Workers

The existing GitHub Pages site can remain online during migration. Cloudflare publishes an allowlisted copy of the same static app; Supabase authentication and shared household data are unchanged.

For Workers Builds, connect this repository on the `main` branch and use:

- Worker name: `homewell`
- Root directory: repository root
- Build command: `node scripts/build-cloudflare.mjs`
- Deploy command: `npx wrangler deploy`

Locally, run the build command before `npx wrangler dev` or `npx wrangler deploy`.

Verify email/password sign-in, shared-data sync, weather, and offline shell at the new HTTPS origin before changing bookmarks or home-screen shortcuts. Browser sessions and local caches are origin-specific; sign in again on the new origin. Keep the previous site available until verified.
