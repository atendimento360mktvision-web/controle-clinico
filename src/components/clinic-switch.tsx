"use client";

import { useEffect, useRef, useState } from "react";
import { setActiveClinic } from "@/server/actions/admin";

export function ClinicSwitch({
  clinics,
  clinicId,
}: {
  clinics: { id: string; name: string }[];
  clinicId: string;
}) {
  const [ready, setReady] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => setReady(true), []);
  if (clinics.length < 2) return null;
  return (
    <div className="clinic-switch-slot">
      {ready ? (
        <form ref={formRef} action={setActiveClinic}>
          <select
            name="clinicId"
            defaultValue={clinicId}
            aria-label="Clínica ativa"
            className="h-9 rounded-lg border border-[#d9dadf] bg-white px-2 text-sm"
            onChange={() => formRef.current?.requestSubmit()}
          >
            {clinics.map((clinic) => (
              <option key={clinic.id} value={clinic.id}>{clinic.name}</option>
            ))}
          </select>
        </form>
      ) : <div className="clinic-switch-placeholder" aria-hidden="true" />}
    </div>
  );
}
