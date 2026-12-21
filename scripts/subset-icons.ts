import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { iconNames } from "./icon-names";

function fontToolsReady() {
  const run = spawnSync("python3", ["-c", "import fontTools"], { encoding: "utf8" });
  return run.status === 0;
}

function covered(file: string, names: string[]) {
  const run = spawnSync("python3", ["-c", `
from fontTools.ttLib import TTFont
font = TTFont(${JSON.stringify(file)})
cmap = {g: c for c, g in font.getBestCmap().items()}
gsub = font["GSUB"].table
have = set()
for lookup in gsub.LookupList.Lookup:
    for sub in lookup.SubTable:
        table = getattr(sub, "ExtSubTable", sub)
        if not hasattr(table, "ligatures"):
            continue
        for first, ligs in table.ligatures.items():
            for lig in ligs:
                chars = []
                for name in [first, *lig.Component]:
                    code = cmap.get(name)
                    chars.append(chr(code) if code else "")
                have.add("".join(chars))
missing = [name for name in ${JSON.stringify(names)} if name not in have]
print("\\n".join(missing))
`], { encoding: "utf8" });
  return run.status === 0 && run.stdout.trim() === "";
}

function ligaturesOf(file: string): string[] {
  if (!file) return [];
  const run = spawnSync("python3", ["-c", `
from fontTools.ttLib import TTFont
font = TTFont(${JSON.stringify(file)})
cmap = {g: c for c, g in font.getBestCmap().items()}
out = set()
for lookup in font["GSUB"].table.LookupList.Lookup:
    for sub in lookup.SubTable:
        table = getattr(sub, "ExtSubTable", sub)
        for first, ligs in getattr(table, "ligatures", {}).items():
            for lig in ligs:
                out.add("".join(chr(cmap[n]) if n in cmap else "" for n in [first, *lig.Component]))
print("\\n".join(sorted(out)))
`], { encoding: "utf8" });
  return run.status === 0 ? run.stdout.split("\n").map((line) => line.trim()).filter((line) => /^[a-z][a-z0-9_]*$/.test(line)) : [];
}

const cssPath = "src/app/co.css";
const fontDir = "public/fonts";

async function main() {
  const names = iconNames();
  const cssNow = readFileSync(cssPath, "utf8");
  const currentFile = cssNow.match(/\/fonts\/(material-symbols-outlined\.[a-z0-9]+\.woff2)/)?.[1];
  const committed = currentFile ? join(fontDir, currentFile) : "";
  if (!fontToolsReady()) {
    console.warn(committed
      ? `fontTools ausente: validação pulada. O build usa a fonte já commitada (${currentFile}).`
      : "fontTools ausente e não há woff2 versionado no CSS. O build segue sem gerar a fonte.");
    return;
  }
  if (currentFile && covered(committed, names)) {
    console.log(`${currentFile} já cobre os ${names.length} ícones.`);
    return;
  }
  const local = "node_modules/material-symbols/material-symbols-outlined.woff2";
  if (existsSync(local)) {
    const temp = join(fontDir, "material-symbols-outlined.tmp.woff2");
    // Mantém também os ícones que já estavam na fonte: alguns vêm de dados e não aparecem no código.
    const keep = [...new Set([...names, ...ligaturesOf(committed)])].sort();
    const run = spawnSync("python3", ["scripts/build-icon-font.py", local, temp, ...keep], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
    if (run.status !== 0) throw new Error(`Não foi possível gerar a fonte local: ${run.stdout}`);
    const bytes = readFileSync(temp);
    unlinkSync(temp);
    publish(bytes, names.length);
    return;
  }
  const query = names.join(",");
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,500,0,0&icon_names=${query}`,
    { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36" } },
  );
  if (!css.ok) throw new Error(`Google Fonts respondeu ${css.status}`);
  const body = await css.text();
  const url = body.match(/url\(([^)]+)\)/)?.[1];
  if (!url) throw new Error("A resposta da fonte não trouxe o arquivo.");
  const font = await fetch(url);
  if (!font.ok) throw new Error(`Download da fonte respondeu ${font.status}`);
  const bytes = Buffer.from(await font.arrayBuffer());
  if (bytes.length < 8000) throw new Error(`Subconjunto pequeno demais (${bytes.length} bytes) para ${names.length} ícones.`);
  publish(bytes, names.length);
}

function publish(bytes: Buffer, count: number) {
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
  const file = `material-symbols-outlined.${hash}.woff2`;
  for (const old of readdirSync(fontDir)) {
    if (old.startsWith("material-symbols-outlined") && old !== file) unlinkSync(join(fontDir, old));
  }
  writeFileSync(join(fontDir, file), bytes);
  const current = readFileSync(cssPath, "utf8");
  const next = current.replace(
    /src: url\("\/fonts\/material-symbols-outlined[^"]*"\) format\("woff2"\);/,
    `src: url("/fonts/${file}") format("woff2");`,
  );
  if (next === current) {
    console.log("A fonte gerada já está no CSS. Nada a reescrever.");
    return;
  }
  writeFileSync(cssPath, next);
  console.log(`${file} · ${count} ícones · ${bytes.length} bytes`);
}

main();
