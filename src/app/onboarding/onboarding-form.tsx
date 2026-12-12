"use client";

import { useState } from "react";
import { saveOnboarding } from "@/server/actions/onboarding";

const SPECIALTIES = [
  { value: "clinica_geral", label: "Clínica Geral", icon: "local_hospital" },
  { value: "estetica_facial", label: "Estética Facial", icon: "face_retouching_natural" },
  { value: "odontologia", label: "Odontologia", icon: "stethoscope" },
  { value: "dermatologia", label: "Dermatologia", icon: "dermatology" },
  { value: "nutricao", label: "Nutrição", icon: "nutrition" },
  { value: "psicologia", label: "Psicologia", icon: "psychology" },
  { value: "fisioterapia", label: "Fisioterapia", icon: "physical_therapy" },
  { value: "outra", label: "Outra especialidade", icon: "medical_services" },
];

const COLORS = [
  { value: "#2267B8", label: "Azul" },
  { value: "#1A7A5E", label: "Verde" },
  { value: "#7B2FBE", label: "Roxo" },
  { value: "#C0392B", label: "Vermelho" },
  { value: "#D35400", label: "Laranja" },
  { value: "#16A085", label: "Turquesa" },
  { value: "#2C3E50", label: "Grafite" },
  { value: "#8E44AD", label: "Violeta" },
];

export function OnboardingForm({ clinicName }: { clinicName: string }) {
  const [loading, setLoading] = useState(false);
  const [specialtyError, setSpecialtyError] = useState(false);
  const [selected, setSelected] = useState("");

  async function handleSubmit(formData: FormData) {
    if (!selected) {
      setSpecialtyError(true);
      return;
    }
    setSpecialtyError(false);
    setLoading(true);
    await saveOnboarding(formData);
  }

  return (
    <form action={handleSubmit} className="grid gap-6">
      {/* Nome da clínica */}
      <div className="grid gap-2">
        <label className="text-sm font-semibold text-[#173942]">Nome da clínica</label>
        <input
          name="clinicName"
          type="text"
          required
          minLength={2}
          defaultValue={clinicName}
          className="h-10 rounded-lg border border-[#D0D7DE] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2267B8]"
          placeholder="Ex: Clínica Saúde & Bem-Estar"
        />
      </div>

      {/* Especialidade */}
      <div className="grid gap-2">
        <label className="text-sm font-semibold text-[#173942]">Qual é a especialidade principal?</label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SPECIALTIES.map((s) => (
            <label
              key={s.value}
              className={`onboarding-specialty-card${selected === s.value ? " onboarding-specialty-selected" : ""}`}
            >
              <input
                type="radio"
                name="specialty"
                value={s.value}
                className="sr-only"
                onChange={() => { setSelected(s.value); setSpecialtyError(false); }}
              />
              <span className="ms text-2xl" aria-hidden="true">{s.icon}</span>
              <span className="text-xs text-center leading-tight">{s.label}</span>
            </label>
          ))}
        </div>
        {specialtyError && (
          <p className="text-xs text-red-600 mt-1">Selecione uma especialidade para continuar.</p>
        )}
      </div>

      {/* Cor principal */}
      <div className="grid gap-2">
        <label className="text-sm font-semibold text-[#173942]">Cor do sistema</label>
        <div className="flex flex-wrap gap-3">
          {COLORS.map((c, i) => (
            <label key={c.value} title={c.label} className="onboarding-color-card">
              <input
                type="radio"
                name="primaryColor"
                value={c.value}
                defaultChecked={i === 0}
                className="sr-only peer"
              />
              <span
                className="block w-9 h-9 rounded-full border-2 border-transparent peer-checked:border-[#173942] peer-checked:scale-110 transition-transform"
                style={{ backgroundColor: c.value }}
              />
            </label>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        aria-busy={loading}
        className="mt-2 h-11 rounded-xl bg-[#2267B8] text-white font-semibold text-sm hover:bg-[#1a52a0] transition-colors disabled:opacity-60"
      >
        {loading ? "Salvando…" : "Salvar e entrar no sistema"}
      </button>
    </form>
  );
}
