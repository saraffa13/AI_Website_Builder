import { db, local } from "@/server/db";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const row =
    local &&
    db()
      .prepare("select content from media where id=?")
      .get((await params).id);
  return row
    ? new Response(new Uint8Array(row.content as Uint8Array), {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "public,max-age=31536000,immutable",
        },
      })
    : new Response(null, { status: 404 });
}
export const dynamic = "force-dynamic";
