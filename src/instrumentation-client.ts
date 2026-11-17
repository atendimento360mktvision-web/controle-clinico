import * as ReactDOMClient from "react-dom/client";
import { startTransition } from "react";

type HydrateRoot = typeof ReactDOMClient.hydrateRoot;

// main-app.js is async in <head>. After /entrar it is cached, so it can run
// while the next document is still streaming and React hydrates a partial tree
// (#418, args HTML). Wait until the parser finishes, then hydrate.
function afterDocumentParsed(original: HydrateRoot): HydrateRoot {
  const wrapped: HydrateRoot = (container, element, options) => {
    if (document.readyState === "loading") {
      document.addEventListener(
        "DOMContentLoaded",
        () => {
          setTimeout(() => {
            startTransition(() => {
              original(container, element, options);
            });
          }, 0);
        },
        { once: true },
      );
      return { render() {}, unmount() {} } as ReturnType<HydrateRoot>;
    }
    return original(container, element, options);
  };
  return wrapped;
}

function installHydrationDelay() {
  type Holder = { hydrateRoot?: (HydrateRoot & { __ccDelayed?: boolean }) | undefined };
  const mod = ReactDOMClient as unknown as Holder & { default?: Holder };
  const holders = [mod, mod.default].filter((holder): holder is Holder & { hydrateRoot: HydrateRoot & { __ccDelayed?: boolean } } => typeof holder?.hydrateRoot === "function");
  let patched = 0;
  for (const holder of holders) {
    if (holder.hydrateRoot.__ccDelayed) continue;
    const wrapped = afterDocumentParsed(holder.hydrateRoot) as HydrateRoot & { __ccDelayed?: boolean };
    wrapped.__ccDelayed = true;
    try {
      holder.hydrateRoot = wrapped;
      patched += 1;
    } catch {
      // The ESM namespace can be frozen. Next calls the CJS default export.
    }
  }
  if (patched === 0) console.error("HYDRATION_DELAY_FAILED");
}

installHydrationDelay();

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
