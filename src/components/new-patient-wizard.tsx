"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { PageHeader, Panel } from "@/components/fields";
import { Modal } from "@/components/modal";
import { PatientFields } from "@/components/patient-fields";
import { findDuplicatePatients, savePatient } from "@/server/actions/clinical";

type Match = { id: string; fullName: string; cpf: string | null; phone: string | null };

export function NewPatientWizard() {
  const [step, setStep] = useState<1 | 2>(1);
  const [field, setField] = useState<"nome" | "cpf" | "telefone">("nome");
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Match[] | null>(null);

  return (
    <Modal label={step === 1 ? "Pesquisar Cadastro" : "Cadastrar Paciente"} fallbackHref="/pacientes" panelClassName="cadastro-modal">
      <PageHeader icon={step === 1 ? "person_search" : "person_add"} title={step === 1 ? "Pesquisar Cadastro" : "Cadastrar Paciente"} />
      {step === 1 ? (
        <Panel>
          <p className="cadastro-alert"><span className="ms">info</span><span>Pesquise antes de cadastrar para evitar duplicidade.</span></p>
          <form
            className="grid gap-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const data = new FormData();
              data.set("q", query);
              setMatches(await findDuplicatePatients(data));
            }}
          >
            <p className="home-lead">ESCOLHA UM FILTRO</p>
            <div className="segmented" role="tablist" aria-label="Campo da pesquisa">
              {(["nome", "cpf", "telefone"] as const).map((item) => (
                <button key={item} type="button" className={field === item ? "is-on" : ""} onClick={() => setField(item)}>
                  {item === "nome" ? "Nome" : item === "cpf" ? "CPF" : "Telefone"}
                </button>
              ))}
            </div>
            <label className="grid gap-1 text-sm">
              {field === "nome" ? "Nome" : field === "cpf" ? "CPF" : "Telefone"}
              <input value={query} onChange={(event) => setQuery(event.target.value)} className="h-9 rounded-lg border border-[#C9D0D6] px-2.5" required minLength={2} placeholder={field === "cpf" ? "000.000.000-00" : field === "telefone" ? "(00) 00000-0000" : "Nome do paciente"} />
            </label>
            <button type="submit" className="co-btn w-fit">Pesquisar duplicados</button>
            <button type="button" className="co-btn cadastro-sure" onClick={() => setStep(2)}>Já tenho certeza que o paciente não está cadastrado</button>
          </form>
          {matches ? (
            <div className="mt-4 grid gap-2">
              {matches.length === 0 ? <p className="text-sm">Nenhum prontuário parecido. Pode cadastrar.</p> : matches.map((patient) => (
                <div key={patient.id} className="record">
                  <Link prefetch={false} href={`/pacientes/${patient.id}`} className="font-extrabold text-[#0F4A9A]">{patient.fullName}</Link>
                  <span className="text-sm text-[#5e6278]">{patient.cpf ?? "sem CPF"} · {patient.phone ?? "sem telefone"}</span>
                </div>
              ))}
              <button type="button" className="co-btn" onClick={() => setStep(2)}>Nenhum destes, cadastrar</button>
            </div>
          ) : null}
        </Panel>
      ) : (
        <Panel>
          <ActionForm action={savePatient} submitLabel="Cadastrar Paciente" redirectTo="/pacientes/{id}" besideSubmit={<Link prefetch={false} href="/pacientes" replace className="co-btn ghost">× Fechar</Link>}>
            <input type="hidden" name="cadastroCurto" value="1" />
            <input type="hidden" name="lgpdConsent" value="on" />
            <PatientFields short />
          </ActionForm>
        </Panel>
      )}
    </Modal>
  );
}
