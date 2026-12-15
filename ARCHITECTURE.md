# BuildFlow
1. Foundation — App Router server pages check identity, client forms call server actions. Supabase Auth issues sessions. A browser-specific local development workspace uses SQLite on disk. No shared default user.
2. Editor — a page is an ordered forest of validated nodes with UUID, registered type, editable fields, breakpoint styles and children. Only layout nodes accept children. Immer patches form reversible transactions. Selection and viewport are ephemeral.
3. Persistence — projects own project_pages, assets, publications and domains. Profiles extend auth.users. Writes compare revisions to prevent silent multi-tab overwrites. Uploads are immutable public media. Templates use the same document model.
4. Generation — authenticated server requests consume quota before contacting a configurable provider. Parse declarative content and instantiate registered blocks only.
5. Publishing — check ownership, schema and revision. Commit an independent version and active pointer together. Public requests resolve only the active snapshot by unique slug, never read draft content. Bypass mutable HTML caches so republish and unpublish are immediately visible.
6. Quality — test commands and validation, exercise the browser journey, check production builds. Vercel hosts one Next application.
7. Hosting — resolve reserved and wildcard hosts at the request boundary. Only verified domain mappings should reach published snapshots. Provisioning requires hosting-provider credentials and DNS control.
