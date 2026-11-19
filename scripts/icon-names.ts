import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" || name === ".next" ? [] : files(path);
    return path.endsWith(".ts") || path.endsWith(".tsx") ? [path] : [];
  });
}

export function iconNames(root = "src"): string[] {
  const names = new Set<string>();
  for (const path of files(root)) {
    const text = readFileSync(path, "utf8");
    for (const match of text.matchAll(/className="ms"[^>]*>\s*([a-z][a-z0-9_]*)\s*</g)) names.add(match[1]);
    for (const match of text.matchAll(/className="ms">\{[^}]*"([a-z][a-z0-9_]*)"/g)) names.add(match[1]);
    for (const match of text.matchAll(/icon:\s*"([a-z][a-z0-9_]*)"/g)) names.add(match[1]);
    for (const block of text.matchAll(/const (?:TAB_ICON|SEC_ICON)[^=]*= \{([\s\S]*?)\n\};/g)) {
      for (const match of block[1].matchAll(/:\s*"([a-z][a-z0-9_]*)"/g)) names.add(match[1]);
    }
    if (path.endsWith("dashboard-screen.tsx")) {
      for (const match of text.matchAll(/\["[a-z_]+",\s*"[^"]+",\s*"([a-z][a-z0-9_]*)"/g)) names.add(match[1]);
    }
  }
  return [...names].sort();
}
