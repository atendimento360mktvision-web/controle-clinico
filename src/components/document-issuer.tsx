"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Field, controlClass } from "@/components/fields";
import { issueDocument } from "@/server/actions/documents";

export function DocumentIssuer({
  patientId,
  kind,
  label,
  templates,
  professionals,
  defaultProfessionalId,
}: {
  patientId: string;
  kind: string;
  label: string;
  templates: { id: string; name: string; body: string }[];
  professionals: { id: string; name: string }[];
  defaultProfessionalId: string;
}) {
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [body, setBody] = useState(templates[0]?.body ?? "");
  return (
    <ActionForm action={issueDocument} submitLabel={`Emitir ${label.toLowerCase()} e imprimir`} redirectTo="/imprimir/documento/{id}">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="kind" value={kind} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Modelo">
          <select
            className={controlClass}
            value={templateId}
            data-testid="doc-modelo"
            onChange={(event) => {
              const next = templates.find((item) => item.id === event.target.value);
              setTemplateId(event.target.value);
              if (next) setBody(next.body);
            }}
          >
            {templates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Profissional">
          <select name="professionalId" className={controlClass} defaultValue={defaultProfessionalId}>
            <option value="">—</option>
            {professionals.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
      </div>
      <input type="hidden" name="title" value={templates.find((item) => item.id === templateId)?.name ?? label} />
      <Field label="Texto (pode editar antes de emitir)">
        <textarea name="body" value={body} onChange={(event) => setBody(event.target.value)} data-testid="doc-texto" className={`${controlClass} h-64 py-2 font-mono text-[13px]`} />
      </Field>
    </ActionForm>
  );
}
