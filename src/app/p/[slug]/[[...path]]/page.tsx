import { cache } from "react";
import { live, origin } from "@/server/db";
import { notFound } from "next/navigation";
import { SiteView } from "@/components/Site";
import { flatten } from "@/lib/model";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string; path?: string[] }> };
const get = cache(async (slug: string, path: string) => {
  const p = await live(slug),
    page = p?.pages.find((x) => x.path === path);
  if (!p || !page) notFound();
  return { p, page };
});
export async function generateMetadata({ params }: Props) {
  const { slug, path } = await params,
    { p, page } = await get(slug, "/" + (path || []).join("/"));
  return {
    title: p.name + (path ? " · " + path[0] : ""),
    description: flatten(page.nodes)
      .find((n) => n.type === "Paragraph")
      ?.props.text?.slice(0, 160),
    alternates: {
      canonical: origin + "/p/" + slug + (path ? "/" + path.join("/") : ""),
    },
  };
}
export default async function Published({ params }: Props) {
  const { slug, path } = await params,
    { page } = await get(slug, "/" + (path || []).join("/"));
  return (
    <main>
      <SiteView nodes={page.nodes} base={"/p/" + slug} />
    </main>
  );
}
