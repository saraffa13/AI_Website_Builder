# BuildFlow AI

A Next.js visual site editor with a shared, server-rendered publishing runtime. See [architecture](ARCHITECTURE.md) and [the SQL migration](supabase/migrations/001_buildflow.sql).

## Run locally

Use Node 22.13.1 or newer with npm. Node 24 is the CI target. From this folder run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). With no Supabase URL, development creates an isolated local guest session and opens Forma Studio. Click the BuildFlow logo to see your projects. Open [authentication](http://localhost:3000/auth) to create a persistent local account. Guest projects stay with their session and do not transfer on sign-in. Signing out of a guest session loses access to those projects.

Local accounts, sessions, media and publications use buildflow.sqlite in the project root. Keep the local server private. Email recovery, cloud storage and domain management require cloud configuration. To run the production build locally, copy .env.example to .env.local, retain BUILDFLOW_LOCAL=1, then run npm run build and npm start. SQLite mode is disabled on Vercel.

## Editor

- Click Insert to append a component after the selection or inside a selected layout. Drag from the library or layer tree onto a layout to nest, or onto a sibling to reorder. Use Arrange for keyboard-accessible moves.
- Double-click canvas text to edit, then press Enter or click outside. Use Content for links, alt text, labels and image URLs. Click a navbar item directly, or select the navbar and open Content. Each item has an editable label, destination, style and hover effect. Use the arrows to reorder links. Use /projects for a page or #projects for a section.
- Select a layer and open Events to paste a link and choose a hover effect. A navbar's link applies to its logo. Preview opens external web links in another tab to keep your draft open. On the published site, the new-tab setting controls this behavior.
- For nested containers, choose Design ? Layout ? Width and switch Auto to % or px. Percentage widths refer to the parent?s available space. Enter a hex color such as #1862AF directly beside the Fill swatch. Three-digit shorthand expands on blur.
- Desktop styles cascade to tablet and mobile. Switch devices before editing overrides. The zoom control changes magnification only. Click Preview to try the links.
- Use Ctrl or Cmd with Z, Shift+Z, C, V, D and S for undo, redo, copy, paste, duplicate and save. Delete removes a selected block. Reusable blocks are saved in this browser per project.
- Upload JPEG, PNG or WebP up to 3 MB. Images become public WebP resources with random URLs. Do not upload confidential files. Duplicating a local project also copies its uploaded media. Supabase object cleanup is manual.
- Contact Form opens the visitor’s mail client. Set a real recipient before publishing. Review sample copy, testimonials, prices, links and AI output.
- Wait for Saved before leaving the editor. For conflicts, preserve any unsaved text separately and reload. A project supports up to 20 pages, 500 nodes total and 300 siblings per list.
- Publish creates a version under /p/{slug}. Slugs include a short UUID suffix. The live URL uses the current application origin. Republish to replace the active version or unpublish to remove public access. Per-project sitemaps live at /p/{slug}/sitemap.xml.

## Production setup

1. Use a new Supabase project. Apply supabase/migrations/001_buildflow.sql in the SQL editor or through the Supabase CLI. This creates the public media bucket and the database functions. The app uses the default public schema. RLS allows owners to read their data. Mutations are server-only.
2. Enable email/password authentication. Set the Auth site URL to the app origin and add the exact /auth redirect URL to the allowlist. Configure SMTP and confirmation/recovery emails. Recovery uses the default implicit-flow redirect with token fragments. Test mail delivery on your own domain.
3. Import this repository as one Next.js project in Vercel with the npm build script. Set SITE_URL to the full HTTPS app origin without a trailing slash. Supply SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY as server environment variables. Omit BUILDFLOW_LOCAL. Never prefix secrets with NEXT_PUBLIC_. Deploy, create two accounts, and smoke-test the owner and visitor flows on the deployed origin.
4. For shared Gemma 4 31B generation, set `GEMINI_API_KEY` in Vercel's production environment using a [Google AI Studio key](https://aistudio.google.com/apikey) and redeploy. For local use, add it to .env.local and restart. All signed-in users share the project's Google quota. Configure provider limits separately. Gemma takes precedence over OPENAI_API_KEY, AI_MODEL and AI_BASE_URL. Without the Google key, the previous OpenAI-compatible default and personal provider choices still work.
5. For wildcard sites configure WILDCARD_DOMAIN with the bare parent domain and connect the wildcard to the same hosting project. Reserve the app hostname, for example app.example.com. Canonicals remain path-based. The proxy rewrites tenant requests to the snapshot renderer.
6. For custom domains set HOSTING_TOKEN, HOSTING_PROJECT_ID and optional HOSTING_TEAM_ID for Vercel project domain management. In Publish, request DNS instructions and create the project-specific TXT record. Click Verify. Complete any additional provider challenge and apply the DNS target in the hosting dashboard. Check TLS provisioning there. The integration uses Vercel’s [add domain](https://vercel.com/docs/rest-api/projects/add-a-domain-to-a-project), [lookup](https://vercel.com/docs/rest-api/projects/get-a-project-domain) and [verification](https://vercel.com/docs/rest-api/projects/verify-project-domain) endpoints. Use a dedicated project and restrict credentials. Domain removal, ongoing DNS revalidation and certificate monitoring are operator tasks. Remove provider mappings when retiring domains.

## AI assistant

Open the editor's AI assistant, select OpenAI, Google Gemini or Groq, and paste a personal key. Use a model available to your account that supports Chat Completions with JSON Schema output. Generation replaces the active page and can be undone.

BuildFlow sends the key over the authenticated server action to the selected provider's fixed API endpoint. Use HTTPS outside local development and disable request-body logging. The app keeps the key in dialog memory and clears it on close or provider change. Personal requests bypass AI_BASE_URL and never fall back to shared credentials.

All sources share a limit of 10 requests per signed-in user per UTC hour and 1,500 prompt characters. API requests allow 2,200 output tokens per attempt. On HTTP 500, 502, 503 or 504 the shared Google integration retries Gemma 4 31B after one second, then tries Gemma 4 26B and finally Gemini Flash (`gemini-flash-latest`). Each model has its own time budget (55, 35 and 25 seconds respectively). A timeout or connection failure advances to the next model. The primary model can retry once within its budget for overload or malformed output. The chain consumes one BuildFlow quota credit. Google may bill each attempt according to the model used. Authentication and quota errors stop the chain. Personal provider keys and Codex never enter this fallback chain.

### Codex for local development

Install the current Codex CLI with `npm install -g @openai/codex`, then run `codex login` and choose ChatGPT. Check `codex login status` under the account running Next.js. Set `BUILDFLOW_CODEX=1` in .env.local and restart with `npm run dev -- --hostname 127.0.0.1`. Open http://localhost:3000 and choose **Codex · Local CLI**. This uses your Codex plan and sends prompts to OpenAI. Keep this server private and avoid tunnels or shared proxies.

The local action requires development mode, an explicit opt-in, a loopback host and a matching browser origin. Vercel deployments disable it. The CLI runs in a temporary directory with a read-only sandbox, shell tools disabled, an ephemeral session and a two-minute timeout. The app validates the resulting JSON before editing the page.

## Checks

```sh
npm run check
npm test
npm run build
npm run e2e
```

Playwright starts the compiled application on port 3100 with local persistence. Use installed Chrome locally. CI installs Playwright Chromium. Browser tests write test projects and accounts into a separate buildflow-test.sqlite database. Vitest covers templates, rendering, unsafe inputs, tree moves, cycle rejection, clipboard and patch history on a 200-node document. Browser tests cover account creation, sign-in, editing, save/reload, publication isolation, republishing, unpublishing, responsive controls and pointer drag.

## Release checks

Before serving real users, exercise the migration, email links, media uploads, AI provider and custom domains in a staging environment. Review tenant abuse controls, storage quotas, data retention, backups, DNS lifecycle, accessibility and Core Web Vitals. The history stress test measures command behavior only. It does not certify large-document frame rates or WCAG conformance.
