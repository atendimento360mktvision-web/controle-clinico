function describe(value: unknown) {
  if (typeof value === "string") return value;
  if (value instanceof Error) return `${value.name}: ${value.message}\n${value.stack ?? ""}`;
  if (value && typeof value === "object") {
    const record = value as { componentStack?: string; message?: string; stack?: string };
    return [record.message, record.componentStack, record.stack].filter(Boolean).join("\n");
  }
  return String(value);
}

if (typeof window !== "undefined") {
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const text = args.map(describe).join("\n");
    if (/hydrat|did not match|text content|Minified React error #41[89]/i.test(text)) {
      original("HYDRATION_DIVERGENCE", text);
    }
    original(...args);
  };

  window.addEventListener("error", (event) => {
    const text = `${event.message}\n${event.error instanceof Error ? event.error.stack ?? "" : ""}`;
    if (/hydrat|did not match|text content|418|419/i.test(text)) {
      original("HYDRATION_DIVERGENCE", text);
    }
  });
}
