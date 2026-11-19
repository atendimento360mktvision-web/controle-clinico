"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { SPECIALTY_LABEL, type Specialty } from "@/lib/constants";
import { createBudget } from "@/server/actions/clinical";
import { ActionForm } from "@/components/action-form";
import { Field, controlClass } from "@/components/fields";

type Option = { id: string; label: string };

export function BudgetDraft({
  patients,
  professionals,
  catalog,
  specialties,
  defaultSpecialty,
  patientId,
}: {
  patients: Option[];
  professionals: Option[];
  catalog: Option[];
  specialties: string[];
  defaultSpecialty: string;
  patientId?: string;
}) {
  const [tab, setTab] = useState<"geral" | "procedimentos" | "pagamento">("geral");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <div className="budget-overlay">
      <div className="cadastro-modal" role="dialog" aria-modal="true" aria-label="Dados do Orçamento">
        <h2 className="co-title">Dados do Orçamento</h2>
        <div className="co-tabs">
          <button type="button" className={tab === "geral" ? "is-on" : ""} onClick={() => setTab("geral")}>Geral</button>
          <button type="button" className={tab === "procedimentos" ? "is-on" : ""} onClick={() => setTab("procedimentos")}>Procedimentos</button>
          <button type="button" className={tab === "pagamento" ? "is-on" : ""} onClick={() => setTab("pagamento")}>Pagamento</button>
        </div>
        <ActionForm action={createBudget} submitLabel="Abrir orçamento" redirectTo="/orcamentos/{id}">
          <div hidden={tab !== "geral"}>
            <Field label="Paciente">
              <select name="patientId" className={controlClass} defaultValue={patientId ?? ""}>
                <option value="">Selecione</option>
                {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.label}</option>)}
              </select>
            </Field>
            <Field label="Profissional">
              <select name="professionalId" className={controlClass}>
                {professionals.map((person) => <option key={person.id} value={person.id}>{person.label}</option>)}
              </select>
            </Field>
            <Field label="Título"><input name="title" className={controlClass} placeholder="Planejamento de novembro" /></Field>
          </div>
          <div hidden={tab !== "procedimentos"}>
            <Field label="Procedimento do catálogo">
              <select name="catalogId" className={controlClass}>
                <option value="">Descrever manualmente</option>
                {catalog.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </Field>
            <Field label="Nome do procedimento"><input name="name" className={controlClass} placeholder="Restauração em resina composta" /></Field>
            <Field label="Especialidade">
              <select name="specialty" className={controlClass} defaultValue={defaultSpecialty}>
                {specialties.map((specialty) => (
                  <option key={specialty} value={specialty}>{SPECIALTY_LABEL[specialty as Specialty] ?? specialty}</option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="requiresRegion" /> Exige dente ou região</label>
            <Field label="Dente FDI ou região"><input name="regionCode" className={controlClass} placeholder="16, maxila ou face" /></Field>
          </div>
          <div hidden={tab !== "pagamento"}>
            <Field label="Valor, se diferente do catálogo"><input name="priceReais" className={controlClass} placeholder="280,00" /></Field>
            <Field label="Validade"><input type="date" name="validUntil" className={controlClass} lang="pt-BR" /></Field>
          </div>
        </ActionForm>
      </div>
    </div>,
    document.body,
  );
}
