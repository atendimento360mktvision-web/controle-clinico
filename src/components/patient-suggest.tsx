"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

export function PatientSuggest({
  name,
  defaultValue,
  options,
}: {
  name: string;
  defaultValue: string;
  options: { id: string; label: string }[];
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const hits = useMemo(() => {
    const text = value.trim().toLowerCase();
    if (text.length < 2) return [];
    return options.filter((option) => option.label.toLowerCase().includes(text)).slice(0, 8);
  }, [options, value]);
  return (
    <div className="suggest">
      <input
        name={name}
        value={value}
        placeholder="Nome"
        aria-label="Nome"
        autoComplete="off"
        className="h-9 w-full rounded-lg border border-[#C9D0D6] px-2.5 text-sm"
        onChange={(event) => { setValue(event.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
      />
      {open && hits.length > 0 ? (
        <ul className="suggest-list" aria-label="Selecionar Paciente">
          {hits.map((option) => (
            <li key={option.id}>
              <button type="button" onClick={() => { setValue(option.label); setOpen(false); }}>{option.label}</button>
              <Link prefetch={false} href={`/pacientes/${option.id}`}>Abrir ficha</Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
