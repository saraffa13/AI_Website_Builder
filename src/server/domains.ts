"use server";
import { resolveTxt } from "node:dns/promises";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { cloud, local, origin, owner, projects, quota } from "./db";
export async function domain(id: string, input: string, verify: boolean) {
  const user = await owner();
  const token = process.env.HOSTING_TOKEN,
    project = process.env.HOSTING_PROJECT_ID;
  if (local || !token || !project)
    return "Domain management requires Supabase, HOSTING_TOKEN and HOSTING_PROJECT_ID.";
  const hostname = input.trim().toLowerCase();
  const root = process.env.WILDCARD_DOMAIN || new URL(origin).hostname;
  if (
    hostname.length > 253 ||
    !/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(hostname) ||
    hostname === root ||
    hostname.endsWith("." + root) ||
    hostname === new URL(origin).hostname ||
    hostname.endsWith(".vercel.app")
  )
    return "Use a valid external hostname you own.";
  if (!(await projects(user, z.uuid().parse(id))).length)
    return "Project unavailable.";
  const challenge = createHmac("sha256", token)
    .update(id + "|" + hostname)
    .digest("hex");
  const instruction =
    "Set a TXT record at _buildflow." +
    hostname +
    " with value " +
    challenge +
    ". Keep the record in place and click Verify after propagation.";
  if (!verify) return instruction;
  if (!(await quota("dns-" + user)))
    return "Hourly verification limit reached.";
  const records = await resolveTxt("_buildflow." + hostname).catch(() => []);
  if (!records.some((record) => record.join("") === challenge))
    return instruction;
  const db = cloud();
  const { error } = await db
    .from("domains")
    .upsert(
      { hostname, project_id: id },
      { onConflict: "hostname", ignoreDuplicates: true },
    );
  if (error) return "Could not register domain.";
  const mine = db
    .from("domains")
    .select("id")
    .eq("hostname", hostname)
    .eq("project_id", id);
  if (!(await mine.maybeSingle()).data)
    return "This hostname belongs to another project.";
  async function request(method: string, path: string, body?: string) {
    const suffix = process.env.HOSTING_TEAM_ID
      ? "?teamId=" + encodeURIComponent(process.env.HOSTING_TEAM_ID)
      : "";
    return fetch("https://api.vercel.com/" + path + suffix, {
      method,
      body,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      signal: AbortSignal.timeout(10000),
    });
  }
  const api = "/projects/" + encodeURIComponent(project) + "/domains";
  const path = "v9" + api + "/" + hostname;
  let response = await request(
    "POST",
    "v10" + api,
    JSON.stringify({ name: hostname }),
  );
  if (response.status === 409) response = await request("GET", path);
  if (!response.ok)
    return "Hosting provider declined the domain. Check project access and DNS.";
  let info = await response.json();
  if (info.verified !== true) {
    const check = await request("POST", path + "/verify");
    if (check.ok) info = await check.json();
  }
  if (info.verified !== true || info.name !== hostname)
    return (
      "Hosting verification pending. Add the provider DNS challenge shown in Vercel Domains. " +
      JSON.stringify(info.verification || [])
    );
  const result = await db
    .from("domains")
    .update({ verification_status: "verified" })
    .eq("hostname", hostname)
    .eq("project_id", id);
  return result.error
    ? "Verification could not be saved."
    : "Verified. Apply the DNS target shown in Vercel Domains for " +
        hostname +
        " and check certificate status there. Publish the site to serve it.";
}
