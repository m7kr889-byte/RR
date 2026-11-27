import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) redirect(user.role === "developer" ? "/dev" : "/app");

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6 py-10">
      <Link href="/" className="mb-6 text-sm text-muted hover:text-ink">
        ← العودة
      </Link>
      <AuthForm mode="register" />
    </main>
  );
}
