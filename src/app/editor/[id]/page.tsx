import { notFound } from "next/navigation";
import { owner, projects } from "@/server/db";
import Editor from "@/editor/Loader";
import { localCodexEnabled } from "@/server/local-codex";
import { z } from "zod";
export const maxDuration = 135;
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [p] = await projects(await owner(), id);
  if (!p) notFound();
  return (
    <Editor
      p={p}
      codex={await localCodexEnabled()}
      serverAI={
        process.env.GEMINI_API_KEY?.trim()
          ? "Gemma"
          : process.env.OPENAI_API_KEY
            ? "Server"
            : false
      }
    />
  );
}
