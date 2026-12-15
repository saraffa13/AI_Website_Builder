import { DatabaseSync } from "node:sqlite";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { anchor, flatten, Project, reserved, schema, Site } from "@/lib/model";
export const local =
  !process.env.VERCEL &&
  !process.env.SUPABASE_URL &&
  (process.env.NODE_ENV === "development" ||
    process.env.BUILDFLOW_LOCAL === "1");
export const origin = process.env.SITE_URL || "http://localhost:3000";
export function cloud(admin = true) {
  return createClient(
    process.env.SUPABASE_URL!,
    admin
      ? process.env.SUPABASE_SECRET_KEY!
      : process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
let conn: DatabaseSync;
export function db() {
  if (!local) throw Error("Local mode disabled");
  if (!conn) {
    conn = new DatabaseSync(
      process.env.BUILDFLOW_TEST === "1"
        ? "buildflow-test.sqlite"
        : "buildflow.sqlite",
    );
    conn.exec(`PRAGMA busy_timeout=5000;
create table if not exists users(id text primary key,email text unique,password text);
create table if not exists sessions(token text primary key,owner text,expires integer);
create table if not exists projects(id text primary key,owner text,slug text unique,data text);
create table if not exists publications(project text,version integer,data text,primary key(project,version));
create table if not exists media(id text primary key,project text,content blob);
create table if not exists quota(bucket text primary key,n integer);`);
  }
  return conn;
}
export async function identity() {
  const token = (await cookies()).get("bf")?.value;
  if (!token) return null;
  if (local)
    return db()
      .prepare("select owner from sessions where token=? and expires>?")
      .get(token, Date.now())?.owner as string | undefined;
  return (await cloud().auth.getUser(token)).data.user?.id;
}
export async function owner() {
  const id = await identity();
  if (!id) redirect("/auth");
  return id;
}
export async function session(token: string, refresh?: string) {
  const jar = await cookies();
  const config = {
    httpOnly: true,
    path: "/",
    secure: origin.startsWith("https:"),
    sameSite: "lax" as const,
    maxAge: 2592000,
  };
  jar.set("bf", token, config);
  if (refresh) jar.set("bf-refresh", refresh, config);
}
export async function localLogin(id: string) {
  const token = crypto.randomUUID();
  db()
    .prepare("insert into sessions values(?,?,?)")
    .run(token, id, Date.now() + 2592000000);
  await session(token);
}
function unwrap<T>({ data, error }: { data: T; error: unknown }) {
  if (error) throw Error("Database operation failed");
  return data;
}
export async function projects(user: string, id?: string): Promise<Project[]> {
  if (local)
    return db()
      .prepare(
        "select data from projects where owner=? and (? is null or id=?) order by json_extract(data,'$.updated_at') desc",
      )
      .all(user, id ?? null, id ?? null)
      .map((r) => JSON.parse(String(r.data)));
  let q = cloud()
    .from("projects")
    .select(
      "id,name,slug,version,revision,published_at,updated_at,project_pages(path,draft_schema)",
    )
    .eq("owner_id", user)
    .order("updated_at", { ascending: false });
  if (id) q = q.eq("id", id);
  return (unwrap(await q) ?? []).map(({ project_pages, ...p }) => ({
    ...p,
    pages: project_pages
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((x) => ({ path: x.path, nodes: x.draft_schema })),
  }));
}
export async function createProject(
  user: string,
  name: string,
  pages: Site,
  copy?: string,
) {
  const id = crypto.randomUUID(),
    base = anchor(name).slice(0, 45) || "site";
  const slug =
    (reserved.includes(base) ? "site-" + base : base) + "-" + id.slice(0, 8);
  const p: Project = {
    id,
    name,
    slug,
    pages: schema.parse(pages),
    updated_at: new Date().toISOString(),
    revision: 0,
    version: 0,
    published_at: null,
  };
  if (local) {
    const sql = db();
    sql.exec("begin immediate");
    try {
      if (copy) {
        const urls = new Map<string, string>();
        const files = sql
          .prepare(
            "select id from media where project=? and exists(select 1 from projects where id=? and owner=?)",
          )
          .all(copy, copy, user);
        for (const file of files) {
          const key = crypto.randomUUID() + ".webp";
          sql
            .prepare(
              "insert into media select ?,?,content from media where id=?",
            )
            .run(key, id, file.id);
          urls.set("/media/" + file.id, "/media/" + key);
        }
        for (const page of p.pages)
          for (const n of flatten(page.nodes)) {
            if (n.props.image)
              n.props.image = urls.get(n.props.image) ?? n.props.image;
          }
      }
      sql
        .prepare("insert into projects values(?,?,?,?)")
        .run(id, user, slug, JSON.stringify(p));
      sql.exec("commit");
    } catch (e) {
      sql.exec("rollback");
      throw e;
    }
  } else
    unwrap(
      await cloud().rpc("commit_site", {
        uid: user,
        doc: p,
        expected: -1,
        action: "create",
      }),
    );
  return id;
}
export type Operation = "save" | "publish" | "unpublish" | "rename" | "delete";
export async function commit(user: string, p: Project, action: Operation) {
  const expected = p.revision;
  p.revision++;
  p.updated_at = new Date().toISOString();
  if (action === "publish") {
    p.pages = schema.parse(p.pages);
    p.version++;
    p.published_at = p.updated_at;
  }
  if (action === "unpublish") p.published_at = null;
  if (!local) {
    unwrap(
      await cloud().rpc("commit_site", { uid: user, doc: p, expected, action }),
    );
    return;
  }
  const sql = db();
  sql.exec("begin immediate");
  try {
    const where =
      " where id=? and owner=? and json_extract(data,'$.revision')=?";
    const args = [p.id, user, expected] as const;
    const change =
      action === "delete"
        ? sql.prepare("delete from projects" + where).run(...args)
        : sql
            .prepare("update projects set data=?" + where)
            .run(JSON.stringify(p), ...args);
    if (!change.changes) throw Error("Conflict");
    if (action === "publish")
      sql
        .prepare("insert into publications values(?,?,?)")
        .run(p.id, p.version, JSON.stringify(p));
    if (action === "delete") {
      sql.prepare("delete from publications where project=?").run(p.id);
      sql.prepare("delete from media where project=?").run(p.id);
    }
    sql.exec("commit");
  } catch (e) {
    sql.exec("rollback");
    throw e;
  }
}
export async function live(slug: string): Promise<Project | null> {
  if (local) {
    const row = db()
      .prepare(
        "select v.data from projects p join publications v on p.id=v.project and json_extract(p.data,'$.version')=v.version where p.slug=? and json_extract(p.data,'$.published_at') is not null",
      )
      .get(slug);
    return row ? JSON.parse(String(row.data)) : null;
  }
  return unwrap(await cloud().rpc("live_site", { site_slug: slug }));
}
export async function quota(user: string) {
  const bucket = user + "-" + Math.floor(Date.now() / 3600000);
  if (!local) return !!unwrap(await cloud().rpc("take_credit", { bucket }));
  return (
    Number(
      db()
        .prepare(
          "insert into quota values(?,1) on conflict(bucket) do update set n=n+1 returning n",
        )
        .get(bucket)?.n,
    ) <= 10
  );
}
