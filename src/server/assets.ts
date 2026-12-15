"use server";
import sharp from "sharp";
import { owner, projects, local, db, cloud } from "./db";
import { z } from "zod";
async function check(id: string) {
  if (!(await projects(await owner(), z.uuid().parse(id))).length)
    throw Error("Not found");
}
const url = (path: string) =>
  cloud().storage.from("media").getPublicUrl(path).data.publicUrl;
export async function media(id: string) {
  await check(id);
  if (local)
    return db()
      .prepare("select id from media where project=?")
      .all(id)
      .map((r) => "/media/" + r.id);
  const { data, error } = await cloud()
    .from("assets")
    .select("storage_path")
    .eq("project_id", id);
  if (error) throw error;
  return data.map((r) => url(r.storage_path));
}
export async function upload(id: string, form: FormData) {
  await check(id);
  const file = form.get("file");
  if (!(file instanceof File) || file.size > 3000000)
    throw Error("Invalid file");
  const source = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 25000000,
  });
  if (!["jpeg", "png", "webp"].includes((await source.metadata()).format || ""))
    throw Error("Unsupported image");
  const bytes = await source
    .rotate()
    .resize({ width: 2000, withoutEnlargement: true })
    .webp()
    .toBuffer();
  const key = crypto.randomUUID() + ".webp";
  if (local) {
    db().prepare("insert into media values(?,?,?)").run(key, id, bytes);
    return "/media/" + key;
  }
  const path = id + "/" + key;
  const { error } = await cloud()
    .storage.from("media")
    .upload(path, bytes, {
      contentType: "image/webp",
      cacheControl: "31536000",
    });
  if (error) throw error;
  const result = await cloud()
    .from("assets")
    .insert({ project_id: id, storage_path: path, mime_type: "image/webp" });
  if (result.error) throw result.error;
  return url(path);
}
