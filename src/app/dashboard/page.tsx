import { owner, projects } from "@/server/db";
import Dashboard from "@/components/Dashboard";
export default async function Page() {
  return <Dashboard items={await projects(await owner())} />;
}
