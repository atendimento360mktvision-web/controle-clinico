import { headers } from "next/headers";
import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { deniedRoute } from "@/lib/permissions";
import { AccessDenied } from "@/components/access-denied";
import { AppShell } from "@/components/app-shell";
import { ClientBoundary } from "@/components/client-boundary";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getContext();
  if (!ctx) redirect("/entrar");
  const [account] = await db
    .select({ mustChangePassword: schema.user.mustChangePassword })
    .from(schema.user)
    .where(eq(schema.user.id, ctx.user.id))
    .limit(1);
  const pathname = (await headers()).get("x-pathname") ?? "/";
  if (account?.mustChangePassword && pathname !== "/conta") redirect("/conta?troca=1");
  if (ctx.clinic && !ctx.clinic.onboardingDone && ctx.role === "administrador" && pathname !== "/onboarding") redirect("/onboarding");
  if (!ctx.clinic || !ctx.role) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F2F3F5] p-6">
        <div className="max-w-md rounded-xl bg-white p-6 text-sm text-[#173942]">
          Seu usuário não está vinculado a uma clínica ativa. Peça ao administrador para liberar o acesso.
        </div>
      </main>
    );
  }
  const denied = deniedRoute(pathname, ctx.role);
  const primaryColor = ctx.clinic.primaryColor ?? "#2267B8";
  const recent = await db
    .select({ id: schema.patients.id, fullName: schema.patients.fullName })
    .from(schema.patients)
    .where(eq(schema.patients.clinicId, ctx.clinic.id))
    .orderBy(desc(schema.patients.updatedAt), schema.patients.id)
    .limit(4);
  return (
    <div style={{
      "--primary": primaryColor,
      "--blue-600": primaryColor,
      "--main-color": primaryColor,
      "--aside-nav-active-bg": primaryColor,
      "--btn-primary-bg": primaryColor,
      "--btn-primary-bg-hover": primaryColor,
    } as React.CSSProperties}>
    <AppShell
      userName={ctx.user.name}
      role={ctx.role}
      clinicId={ctx.clinic.id}
      clinicName={ctx.clinic.name}
      clinicLogo={ctx.clinic.logo}
      clinics={ctx.clinics.map((clinic) => ({ id: clinic.id, name: clinic.name }))}
      initialPath={pathname}
      recent={recent.map((patient) => ({ href: `/pacientes/${patient.id}`, label: patient.fullName }))}
    >
      <ClientBoundary home={pathname === "/"}>{denied ? <AccessDenied area={denied} /> : children}</ClientBoundary>
    </AppShell>
    </div>
  );
}
