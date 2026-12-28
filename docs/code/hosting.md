# Hosting

How the site is served, and what the server may do.

## On Cloudflare

Cloudflare Workers (`wrangler.jsonc`).
The Worker is TanStack Start's own server entry: it answers with the page's shell (the editor's route is `ssr: false`) and with the few addresses a program reads to write a document (`/llms.txt` and the rest, see [Documents written outside the editor](document.md#documents-written-outside-the-editor)), and Cloudflare serves the client build as static assets.
Its bindings (`src/cloudflare-workers.d.ts` says which, rather than `wrangler types`) are for sharing by link: the `USER_DOCS` and `USER_PATTERNS` KV namespaces, the `USER_DOC_UPLOADS`, `USER_PATTERN_UPLOADS` and `DOC_CHECKS` rate limits (per IPv4 address or IPv6 /64, `server/rateLimitKey.ts`) and the `SHARING_DISABLED` var, the kill switch; `previews` in `wrangler.jsonc` repeats them, since a preview inherits none.
The dev server simulates them locally, and needs a restart after `wrangler.jsonc` changes.

Everything else the app keeps is in the browser.
A new server reads its code before it answers, so what a route needs only when it's asked for is loaded then: the answers for programs are in `server/answers/`, fetched by their routes with `import()`, and a route file itself imports nothing from `doc/` that's large (what they all share is in `lib/agentAnswers.ts`, apart from the long guides).
`public/_headers` gives the built files (`/assets/*`, named by a hash of their contents) a year in the browser's cache, so a refresh doesn't ask for the scripts and fonts again.
`@cloudflare/vite-plugin` runs the dev server in the Workers runtime too; it's kept on its 1.x line, which reads `wrangler.jsonc`.

## Nothing makes an id or a random number as a module is imported

Where: `src/serverStart.test.ts` checks.

The Workers runtime refuses it outside a request, and the server then sends that page without its picture, which the dev server never shows.
Make it when it's first asked for, as the store does the document it begins with.
After a change to what the server draws, look at a build (`pnpm build`, then `pnpm preview`).
