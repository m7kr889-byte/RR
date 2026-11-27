import { redirect } from "next/navigation";
import { DeveloperPanel } from "@/components/DeveloperPanel";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DevPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "developer") redirect("/app");
  return <DeveloperPanel user={user} />;
}
