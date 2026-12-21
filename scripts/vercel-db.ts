import { spawnSync } from "node:child_process";

// Na Vercel, cada build aplica as migrações pendentes antes do next build,
// para o código novo nunca subir com o banco desatualizado. Fora da Vercel não faz nada:
// localmente continue usando `npm run db:setup`.
if (!process.env.VERCEL) {
  console.log("Fora da Vercel: migração do build ignorada.");
  process.exit(0);
}
if (!process.env.DATABASE_URL) {
  console.warn("DATABASE_URL ausente no build: migração ignorada.");
  process.exit(0);
}
const run = spawnSync("npx", ["tsx", "scripts/setup-db.ts"], {
  stdio: "inherit",
  env: { ...process.env, SEED_SEM_SENHAS: "1" },
});
process.exit(run.status ?? 1);
