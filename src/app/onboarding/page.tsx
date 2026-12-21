import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { OnboardingForm } from "./onboarding-form";

export default async function OnboardingPage() {
  const ctx = await getContext();
  if (!ctx) redirect("/entrar");
  if (ctx.clinic?.onboardingDone || ctx.role !== "administrador") redirect("/");

  const clinicName = ctx.clinic?.name ?? "";

  return (
    <main className="min-h-screen bg-[#F2F3F5] flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-[0_4px_30px_rgba(34,36,85,0.10)] p-8">
        <div className="mb-8 text-center">
          <span className="ms text-4xl text-[#2267B8]" aria-hidden="true">local_hospital</span>
          <h1 className="mt-3 text-2xl font-bold text-[#173942]">Configure sua clínica</h1>
          <p className="mt-1 text-sm text-[#5C6B78]">Essas informações aparecem no sistema. Você pode alterar depois.</p>
        </div>
        <OnboardingForm clinicName={clinicName} />
      </div>
    </main>
  );
}
