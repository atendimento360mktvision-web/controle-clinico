"use client";

import { useState } from "react";
import { confirmPublicAppointment } from "@/server/actions/public-confirm";

export function ConfirmButton({ token }: { token: string }) {
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  return (
    <form action={async () => {
      const result = await confirmPublicAppointment(token);
      setDone(result.ok);
      setMessage(result.ok ? "Consulta confirmada." : result.error ?? "Não foi possível confirmar.");
    }}>
      {done ? null : <button type="submit">Confirmar consulta</button>}
      {message ? <p>{message}</p> : null}
    </form>
  );
}
