"use client";

import { useState } from "react";
import { deleteQuestionnaireTemplate, saveQuestionnaireTemplate } from "@/server/actions/clinical";
import { ActionForm } from "./action-form";
import { Field, controlClass } from "./fields";

type Template = { id: string; title: string; description: string; category: string; questions: string[] };

export function TemplateBoard({ templates }: { templates: Template[] }) {
  const ordered = [...templates].sort((a, b) => a.title.localeCompare(b.title, "pt") || a.id.localeCompare(b.id));
  const [editId, setEditId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const selected = ordered.find((template) => template.id === editId) ?? null;
  const current = creating
    ? { id: "", title: "", description: "", category: "Anamnese", questions: ["Pergunta fictícia 1"] }
    : selected;
  return (
    <div>
      <div className="mb-3 flex justify-end">
        <button type="button" className="co-btn" onClick={() => { setCreating(true); setEditId(null); }}>+ Cadastrar</button>
      </div>
      {ordered.map((template) => (
        <article key={template.id} className="template-card" data-template-id={template.id}>
          <div>
            <h3>{template.title}</h3>
            <p>{template.description}</p>
            <p>{template.category}</p>
            <p>&gt; {template.questions.length} Perguntas</p>
          </div>
          <div className="template-actions">
            <button type="button" onClick={() => { setEditId(template.id); setCreating(false); }}>Editar</button>
            <button
              type="button"
              onClick={() => {
                if (!window.confirm(`Excluir o modelo ${template.title}?`)) return;
                const data = new FormData();
                data.set("id", template.id);
                void deleteQuestionnaireTemplate(data);
              }}
            >
              Excluir
            </button>
          </div>
        </article>
      ))}
      {current ? (
        <ActionForm key={current.id || "novo"} action={saveQuestionnaireTemplate} submitLabel="Salvar modelo" onSuccess={() => { setEditId(null); setCreating(false); }}>
          <input type="hidden" name="id" value={current.id} />
          <Field label="Título"><input name="title" defaultValue={current.title} className={controlClass} required /></Field>
          <Field label="Descrição"><input name="description" defaultValue={current.description} className={controlClass} /></Field>
          <Field label="Categoria">
            <select name="category" defaultValue={current.category} className={controlClass}>
              <option>Anamnese</option>
              <option>Outros</option>
            </select>
          </Field>
          <Field label="Perguntas, uma por linha">
            <textarea name="questions" defaultValue={current.questions.join("\n")} className={controlClass} rows={8} />
          </Field>
        </ActionForm>
      ) : null}
    </div>
  );
}
