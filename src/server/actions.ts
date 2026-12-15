"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import {
  cloud,
  commit,
  createProject,
  db,
  local,
  localLogin,
  owner,
  projects,
  session,
  origin,
  type Operation,
} from "./db";
import { schema, type Site } from "@/lib/model";
import { template, templates } from "@/lib/templates";
export async function auth(mode: string, email: string, password: string) {
  if (
    !z.email().max(254).safeParse(email).success ||
    !z
      .string()
      .min(mode === "reset" ? 0 : 8)
      .max(128)
      .safeParse(password).success
  )
    return "Check your email and password.";
  email = email.toLowerCase();
  if (local) {
    if (mode === "reset")
      return "Email recovery requires Supabase. This is a local workspace.";
    const row = db().prepare("select * from users where email=?").get(email);
    const salt = row
      ? String(row.password).split(":")[0]
      : randomBytes(16).toString("hex");
    const hash = salt + ":" + scryptSync(password, salt, 64).toString("hex");
    if (mode === "signup" && !row) {
      const id = crypto.randomUUID();
      db().prepare("insert into users values(?,?,?)").run(id, email, hash);
      await localLogin(id);
    } else if (
      mode === "signin" &&
      row &&
      timingSafeEqual(Buffer.from(hash), Buffer.from(String(row.password)))
    )
      await localLogin(String(row.id));
    else return "Check your credentials or try another email.";
  } else {
    const client = cloud(false);
    if (mode === "reset") {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: origin + "/auth",
      });
      return error ? error.message : "Check your email for a recovery link.";
    }
    const { data, error } =
      mode === "signup"
        ? await client.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: origin + "/auth" },
          })
        : await client.auth.signInWithPassword({ email, password });
    if (error) return error.message;
    if (!data.session) return "Confirm your email, then sign in.";
    await session(data.session.access_token, data.session.refresh_token);
  }
  redirect("/dashboard");
}
export async function recover(
  access_token: string,
  refresh_token: string,
  password: string,
) {
  if (local || !z.string().min(8).max(128).safeParse(password).success)
    return "Use at least eight characters.";
  const client = cloud(false);
  if ((await client.auth.setSession({ access_token, refresh_token })).error)
    return "Recovery link expired.";
  const { error } = await client.auth.updateUser({ password });
  if (error) return error.message;
  redirect("/auth");
}
export async function logout() {
  const jar = await cookies(),
    token = jar.get("bf")?.value;
  if (token && local)
    db().prepare("delete from sessions where token=?").run(token);
  if (token && !local) await cloud().auth.admin.signOut(token, "local");
  jar.delete("bf");
  jar.delete("bf-refresh");
  redirect("/auth");
}
const title = z.string().trim().min(1).max(70);
export async function create(name: string, index: number, copy?: string) {
  const user = await owner();
  const pages = copy
    ? (await projects(user, z.uuid().parse(copy)))[0].pages
    : template(
        z
          .number()
          .int()
          .min(0)
          .max(templates.length - 1)
          .parse(index),
      );
  const id = await createProject(user, title.parse(name), pages, copy);
  return id;
}
export async function change(
  id: string,
  revision: number,
  action: Operation,
  value?: Site | string,
) {
  const user = await owner();
  try {
    const [p] = await projects(user, z.uuid().parse(id));
    if (!p || p.revision !== revision)
      return { error: "Project changed. Reload before editing." };
    if (!["save", "rename", "publish", "unpublish", "delete"].includes(action))
      return { error: "Invalid request" };
    if (action === "save") p.pages = schema.parse(value);
    if (action === "rename") p.name = title.parse(value);
    await commit(user, p, action);
    return {
      revision: p.revision,
      version: p.version,
      published_at: p.published_at,
    };
  } catch (e) {
    return {
      error:
        e instanceof z.ZodError
          ? "Invalid fields. Check links, email and styles."
          : "Could not save. Retry or reload to check for conflicts.",
    };
  }
}
