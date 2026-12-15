import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { reserved } from "@/lib/model";
export async function proxy(req: NextRequest) {
  const root = process.env.WILDCARD_DOMAIN?.toLowerCase();
  const host = req.headers.get("host")?.split(":")[0].toLowerCase();
  const path = req.nextUrl.pathname;
  let slug = "";
  if (root && host?.endsWith("." + root)) {
    const sub = host.slice(0, -root.length - 1);
    if (!reserved.includes(sub)) slug = sub;
  } else if (
    process.env.HOSTING_TOKEN &&
    process.env.SUPABASE_URL &&
    host &&
    process.env.SITE_URL &&
    host !== new URL(process.env.SITE_URL).hostname &&
    host !== process.env.VERCEL_URL
  ) {
    const service = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data } = await service
      .from("domains")
      .select("projects!inner(slug)")
      .eq("hostname", host)
      .eq("verification_status", "verified")
      .maybeSingle();
    const mapping = data?.projects as unknown as { slug?: string } | undefined;
    if (!mapping?.slug) return new NextResponse(null, { status: 404 });
    slug = mapping.slug;
  }
  if (slug) {
    if (!/^[a-z0-9-]+$/.test(slug) || !["GET", "HEAD"].includes(req.method))
      return new NextResponse(null, { status: 404 });
    const dest = req.nextUrl.clone();
    if (path === "/p/" + slug || path.startsWith("/p/" + slug + "/")) {
      dest.pathname = path.slice(slug.length + 3) || "/";
      return NextResponse.redirect(dest);
    }
    dest.pathname = "/p/" + slug + (path === "/" ? "" : path);
    return NextResponse.rewrite(dest);
  }
  const token = req.cookies.get("bf")?.value,
    refresh_token = req.cookies.get("bf-refresh")?.value;
  if (!process.env.SUPABASE_URL || !refresh_token || path.startsWith("/p/"))
    return NextResponse.next();
  let exp = 0;
  try {
    exp =
      JSON.parse(
        Buffer.from(token?.split(".")[1] || "", "base64url").toString(),
      ).exp || 0;
  } catch {}
  if (exp > Date.now() / 1000 + 120) return NextResponse.next();
  const { data } = await createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  ).auth.refreshSession({ refresh_token });
  if (!data.session) return NextResponse.next();
  const values = {
    bf: data.session.access_token,
    "bf-refresh": data.session.refresh_token,
  };
  for (const [k, v] of Object.entries(values)) req.cookies.set(k, v);
  const res = NextResponse.next({ request: { headers: req.headers } });
  for (const [k, v] of Object.entries(values))
    res.cookies.set(k, v, {
      httpOnly: true,
      secure: process.env.SITE_URL?.startsWith("https:"),
      maxAge: 2592000,
      sameSite: "lax",
      path: "/",
    });
  res.headers.set("Cache-Control", "private,no-store");
  return res;
}
export const config = {
  matcher: [
    "/((?!_next/|media/|favicon.ico|coast.webp|house.webp|cabin.webp).*)",
  ],
};
