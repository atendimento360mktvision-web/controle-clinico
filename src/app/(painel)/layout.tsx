import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getContext();
  if (!ctx) redirect("/entrar");
  if (!ctx.clinic || !ctx.role) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F2F3F5] p-6">
        <div className="max-w-md rounded-xl bg-white p-6 text-sm text-[#173942]">
          Seu usuário não está vinculado a uma clínica ativa. Peça ao administrador para liberar o acesso.
        </div>
      </main>
    );
  }
  return (
    <AppShell
      userName={ctx.user.name}
      role={ctx.role}
      clinicId={ctx.clinic.id}
      clinicName={ctx.clinic.name}
      clinics={ctx.clinics.map((clinic) => ({ id: clinic.id, name: clinic.name }))}
    >
      {children}
    </AppShell>
  );
}
