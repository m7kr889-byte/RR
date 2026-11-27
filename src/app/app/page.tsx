import { redirect } from "next/navigation";
import { MessagingApp } from "@/components/MessagingApp";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return <MessagingApp user={user} />;
}
