"use client";

import { useState } from "react";
import { saveOnboarding } from "@/server/actions/onboarding";
import { FileInput } from "@/components/file-input";

const SPECIALTIES = [
  { value: "clinica_geral", label: "Clínica Geral", icon: "stethoscope" },
  { value: "estetica_facial", label: "Estética Facial", icon: "face_retouching_natural" },
  { value: "odontologia", label: "Odontologia", icon: "dentistry" },
  { value: "dermatologia", label: "Dermatologia", icon: "dermatology" },
  { value: "nutricao", label: "Nutrição", icon: "nutrition" },
  { value: "psicologia", label: "Psicologia", icon: "psychology" },
  { value: "fisioterapia", label: "Fisioterapia", icon: "physical_therapy" },
  { value: "outra", label: "Outra especialidade", icon: "medical_services" },
];

const COLORS = [
  { value: "#2267B8", label: "Azul" },
  { value: "#1A56A0", label: "Azul escuro" },
  { value: "#0E7490", label: "Ciano" },
  { value: "#047857", label: "Verde" },
  { value: "#7C3AED", label: "Roxo" },
  { value: "#B45309", label: "Âmbar" },
  { value: "#BE185D", label: "Rosa" },
  { value: "#374151", label: "Grafite" },
  { value: "#60A5FA", label: "Azul pastel" },
  { value: "#34D399", label: "Verde pastel" },
  { value: "#A78BFA", label: "Lilás" },
  { value: "#F472B6", label: "Rosa pastel" },
  { value: "#FBBF24", label: "Amarelo pastel" },
  { value: "#FB923C", label: "Laranja pastel" },
  { value: "#38BDF8", label: "Céu" },
  { value: "#86EFAC", label: "Menta" },
];

export function OnboardingForm({ clinicName }: { clinicName: string }) {
  const [loading, setLoading] = useState(false);
  const [specialtyError, setSpecialtyError] = useState(false);
  const [selected, setSelected] = useState("");
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  async function handleSubmit(formData: FormData) {
    if (!selected) {
      setSpecialtyError(true);
      return;
    }
    setSpecialtyError(false);
    setLoading(true);
    await saveOnboarding(formData);
  }

  function handleLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) { setLogoPreview(null); return; }
    const reader = new FileReader();
    reader.onload = (ev) => setLogoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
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

      {/* Logo da clínica */}
      <div className="grid gap-2">
        <label className="text-sm font-semibold text-[#173942]">Logo da clínica <span className="font-normal text-[#5C6B78]">(opcional)</span></label>
        {logoPreview ? (
          <img src={logoPreview} alt="Preview" className="mb-2 h-14 max-w-[180px] rounded object-contain border border-[#D0D7DE] p-1" />
        ) : null}
        <FileInput name="logo" accept="image/png,image/jpeg,image/svg+xml,image/webp" label="Escolher logo" onChange={handleLogo} />
        <p className="text-xs text-[#5C6B78]">PNG, JPG, SVG ou WebP · máx. 512 KB · preferencialmente fundo transparente</p>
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
