import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { iconNames } from "../../scripts/icon-names";

function ligatures(file: string) {
  const script = `
from fontTools.ttLib import TTFont
font = TTFont(${JSON.stringify(file)})
cmap = {g: c for c, g in font.getBestCmap().items()}
gsub = font["GSUB"].table
names = []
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
                names.append("".join(chars))
print("\\n".join(names))
`;
  const run = spawnSync("python3", ["-c", script], { encoding: "utf8" });
  if (run.status !== 0) throw new Error(run.stderr || "não foi possível ler a fonte");
  return new Set(run.stdout.split("\n").filter(Boolean));
}

describe("Material Symbols", () => {
  const css = readFileSync("src/app/co.css", "utf8");
  const file = css.match(/\/fonts\/(material-symbols-outlined\.[a-z0-9]+\.woff2)/)?.[1];

  it("aponta para um arquivo versionado com font-display block", () => {
    expect(file, "o @font-face precisa de um nome com hash").toBeTruthy();
    expect(css).toMatch(/font-display:\s*block/);
    expect(readdirSync("public/fonts")).toContain(file);
  });

  it("contém cada ícone usado no código", () => {
    const have = ligatures(join("public/fonts", file!));
    const missing = iconNames().filter((name) => !have.has(name));
    expect(missing).toEqual([]);
  });
});
