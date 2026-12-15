import { local, localLogin, createProject, identity } from "@/server/db";
import { redirect } from "next/navigation";
import { template } from "@/lib/templates";
export async function GET() {
  if (!local || (await identity())) redirect("/dashboard");
  const user = crypto.randomUUID();
  await localLogin(user);
  const id = await createProject(user, "Forma Studio", template(1));
  redirect("/editor/" + id);
}
export const dynamic = "force-dynamic";
