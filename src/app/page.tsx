import Link from "next/link";
import { redirect } from "next/navigation";
import { ShareButton } from "@/components/ShareButton";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect(user.role === "developer" ? "/dev" : "/app");
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 anim-drift"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 70% 35%, rgba(61,214,165,0.16), transparent 60%), radial-gradient(ellipse 50% 40% at 20% 70%, rgba(30,90,80,0.35), transparent 55%)",
        }}
      />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8 md:px-10">
        <header className="flex items-center justify-between gap-4">
          <span className="font-display text-2xl tracking-tight">RR</span>
          <div className="flex items-center gap-2">
            <ShareButton />
            <Link href="/login" className="btn btn-ghost">
              دخول
            </Link>
          </div>
        </header>

        <section className="flex flex-1 flex-col justify-center pb-16 pt-10 md:pb-24">
          <p className="anim-rise font-display text-[clamp(4.5rem,18vw,11rem)] leading-none tracking-tight text-ink anim-brand">
            RR
          </p>
          <h1 className="anim-rise-delay mt-4 max-w-xl text-2xl font-semibold leading-snug md:text-3xl">
            رسائل مباشرة، بسيطة، وجاهزة للمشاركة
          </h1>
          <p className="anim-rise-delay mt-4 max-w-lg text-base text-muted md:text-lg">
            أرسل واستقبل الرسائل مع من تدعوهم عبر رابط الموقع.
          </p>
          <div className="anim-rise-delay mt-8 flex flex-wrap items-center gap-3">
            <Link href="/register" className="btn btn-primary">
              ابدأ الآن
            </Link>
            <Link href="/login" className="btn btn-ghost">
              لدي حساب
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
