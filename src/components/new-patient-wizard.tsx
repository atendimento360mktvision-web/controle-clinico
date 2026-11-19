"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { PageHeader, Panel } from "@/components/fields";
import { PatientFields } from "@/components/patient-fields";
import { findDuplicatePatients, savePatient } from "@/server/actions/clinical";

type Match = { id: string; fullName: string; cpf: string | null; phone: string | null };

export function NewPatientWizard() {
  const [step, setStep] = useState<1 | 2>(1);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Match[] | null>(null);

  return (
    <div>
      <PageHeader
        title="Novo paciente"
        description={step === 1 ? "Primeiro a pesquisa anti-duplicidade. Se ninguém coincidir, o cadastro curto abre no passo seguinte." : "CPF, nascimento completo e origem são obrigatórios. O celular do paciente tem 11 dígitos."}
      />
      {step === 1 ? (
        <Panel>
          <form
            className="grid gap-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const data = new FormData();
              data.set("q", query);
              setMatches(await findDuplicatePatients(data));
            }}
          >
            <label className="grid gap-1 text-sm">
              Nome, CPF ou telefone
              <input value={query} onChange={(event) => setQuery(event.target.value)} className="h-9 rounded-lg border border-[#C9D0D6] px-2.5" required minLength={2} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="co-btn">Pesquisar duplicados</button>
              <button type="button" className="co-btn ghost" onClick={() => setStep(2)}>Já tenho certeza que o paciente não está cadastrado</button>
            </div>
          </form>
          {matches ? (
            <div className="mt-4 grid gap-2">
              {matches.length === 0 ? <p className="text-sm">Nenhum prontuário parecido. Pode cadastrar.</p> : matches.map((patient) => (
                <div key={patient.id} className="record">
                  <Link href={`/pacientes/${patient.id}`} className="font-extrabold text-[#0F4A9A]">{patient.fullName}</Link>
                  <span className="text-sm text-[#5e6278]">{patient.cpf ?? "sem CPF"} · {patient.phone ?? "sem telefone"}</span>
                </div>
              ))}
              <button type="button" className="co-btn" onClick={() => setStep(2)}>Nenhum destes, cadastrar</button>
            </div>
          ) : null}
        </Panel>
      ) : (
        <Panel>
          <button type="button" className="mb-3 text-sm text-[#0F4A9A]" onClick={() => setStep(1)}>Voltar à pesquisa</button>
          <ActionForm action={savePatient} submitLabel="Cadastrar Paciente" redirectTo="/pacientes/{id}">
            <input type="hidden" name="cadastroCurto" value="1" />
            <input type="hidden" name="lgpdConsent" value="on" />
            <PatientFields short />
          </ActionForm>
        </Panel>
      )}
    </div>
  );
}
