"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

let openDepth = 0;

export function Modal({
  label,
  children,
  onClose,
  fallbackHref,
  panelClassName = "",
  panelStyle,
  variant = "dialog",
}: {
  label: string;
  children: ReactNode;
  onClose?: () => void;
  fallbackHref?: string;
  panelClassName?: string;
  panelStyle?: CSSProperties;
  variant?: "dialog" | "menu";
}) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const dirty = useRef(false);
  const closeRef = useRef<() => void>(() => {});

  function requestClose() {
    if (dirty.current && !window.confirm("Descartar alterações?")) return;
    if (onClose) {
      onClose();
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else if (fallbackHref) router.push(fallbackHref);
  }

  closeRef.current = requestClose;

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const mine = ++openDepth;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || mine !== openDepth) return;
      event.preventDefault();
      closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      openDepth = Math.max(0, openDepth - 1);
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div
      className={`app-modal${variant === "menu" ? " is-menu" : ""}`}
      data-testid="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        className={`app-modal-panel ${panelClassName}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        style={panelStyle}
        onMouseDown={(event) => event.stopPropagation()}
        onChange={() => { dirty.current = true; }}
      >
        <button type="button" className="app-modal-x" aria-label="Fechar" onClick={requestClose}>×</button>
        {children}
      </div>
    </div>,
    document.body,
  );
}
