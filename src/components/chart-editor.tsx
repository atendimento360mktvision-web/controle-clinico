"use client";

import { useState, type ReactNode } from "react";

export function ChartEditor({
  title,
  children,
  form,
}: {
  title: string;
  children: ReactNode;
  form?: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {form ? (
          <button type="button" className="co-btn ghost" onClick={() => setEditing((value) => !value)}>
            {editing ? "Cancelar" : "Editar"}
          </button>
        ) : null}
      </div>
      {editing && form ? form : children}
    </section>
  );
}
