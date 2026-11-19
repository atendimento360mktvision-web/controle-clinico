"use client";

import { useState } from "react";
import { deleteQuestionnaireTemplate, saveQuestionnaireTemplate } from "@/server/actions/clinical";
import { ActionForm } from "./action-form";
import { Field, controlClass } from "./fields";

type Template = { id: string; title: string; description: string; category: string; questions: string[] };

export function TemplateBoard({ templates }: { templates: Template[] }) {
  const [edit, setEdit] = useState<Template | null>(null);
  const [creating, setCreating] = useState(false);
  const current = creating ? { id: "", title: "", description: "", category: "Anamnese", questions: ["Pergunta fictícia 1"] } : edit;
  return (
    <div>
      <div className="mb-3 flex justify-end">
        <button type="button" className="co-btn" onClick={() => { setCreating(true); setEdit(null); }}>+ Cadastrar</button>
      </div>
      {templates.map((template) => (
        <article key={template.id} className="template-card">
          <div>
            <h3>{template.title}</h3>
            <p>{template.description}</p>
            <p>{template.category}</p>
            <p>&gt; {template.questions.length} Perguntas</p>
          </div>
          <div className="template-actions">
            <button type="button" onClick={() => { setEdit(template); setCreating(false); }}>Editar</button>
            <form action={async (formData) => { await deleteQuestionnaireTemplate(formData); }}>
              <input type="hidden" name="id" value={template.id} />
              <button type="submit">Excluir</button>
            </form>
          </div>
        </article>
      ))}
      {current ? (
        <ActionForm action={saveQuestionnaireTemplate} submitLabel="Salvar modelo" onSuccess={() => { setEdit(null); setCreating(false); }}>
          {current.id ? <input type="hidden" name="id" value={current.id} /> : null}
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
