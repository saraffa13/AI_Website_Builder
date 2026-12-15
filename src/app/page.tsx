import { redirect } from "next/navigation";
import { identity, local } from "@/server/db";
export default async function Home() {
  redirect((await identity()) ? "/dashboard" : local ? "/workspace" : "/auth");
}
