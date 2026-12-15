import { live, origin } from "@/server/db";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const p = await live((await params).slug);
  if (!p) return new Response(null, { status: 404 });
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      p.pages
        .map(
          (x) =>
            "<url><loc>" +
            origin +
            "/p/" +
            p.slug +
            (x.path === "/" ? "" : x.path) +
            "</loc></url>",
        )
        .join("") +
      "</urlset>",
    { headers: { "content-type": "application/xml" } },
  );
}
export const dynamic = "force-dynamic";
