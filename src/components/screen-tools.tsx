"use client";

import { useState } from "react";

export function ScreenTools({ help }: { help: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="screen-tools">
      <button type="button" aria-label="Ajuda" title="Ajuda" onClick={() => setOpen((value) => !value)}>
        <span className="ms">help</span>
      </button>
      <button type="button" aria-label="Recarregar" title="Recarregar" onClick={() => window.location.reload()}>
        <span className="ms">refresh</span>
      </button>
      <button
        type="button"
        aria-label="Modo janela"
        title="Modo janela"
        onClick={() => document.documentElement.classList.toggle("is-window")}
      >
        <span className="ms">open_in_full</span>
      </button>
      {open ? <p className="screen-help" role="note">{help}</p> : null}
    </div>
  );
}
