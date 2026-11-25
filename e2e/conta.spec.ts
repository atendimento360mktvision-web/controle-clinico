import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { admin } from "./credentials";

const sql = postgres(process.env.DATABASE_URL ?? "", { max: 1 });

function secret(prefix: string) {
  return `${prefix}${Date.now().toString(36)}9`;
}

async function resetToken(email: string) {
  const rows = await sql<{ identifier: string }[]>`
    select verification.identifier
    from verification
    join "user" on "user".id = verification.value
    where "user".email = ${email} and verification.identifier like 'reset-password:%'
    order by verification.created_at desc
    limit 1
  `;
  return (rows[0]?.identifier ?? "").replace(/^reset-password:/, "");
}

async function signup(page: Page, email: string, password: string, clinic: string) {
  await page.goto("/cadastro");
  await page.getByTestId("signup-name").fill("Conta Nova");
  await page.getByTestId("signup-email").fill(email);
  await page.getByTestId("signup-password").fill(password);
  await page.getByTestId("signup-confirm").fill(password);
  await page.getByTestId("signup-clinic").fill(clinic);
  await page.getByTestId("signup-submit").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Bem-vindo")).toBeVisible();
  await page.locator(".co-top").getByRole("button", { name: "Menu do usuário" }).click();
  await expect(page.getByText("plano CLINIC")).toBeVisible();
}

async function login(page: Page, email: string, password: string) {
  await page.goto("/entrar");
  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("login-password").fill(password);
  await page.getByTestId("login-submit").click();
}

test.describe.configure({ mode: "serial" });

test("criar conta entra na clínica e recusa e-mail duplicado", async ({ page }) => {
  const email = `conta-${Date.now()}@exemplo.test`;
  const password = secret("Conta");
  await signup(page, email, password, `Clinica ${Date.now()}`);
  await expect(page.getByText("Plano CLINIC").or(page.getByText("plano CLINIC"))).toBeVisible();
  await page.context().clearCookies();
  await page.goto("/cadastro");
  await page.getByTestId("signup-name").fill("Conta Nova");
  await page.getByTestId("signup-email").fill(email);
  await page.getByTestId("signup-password").fill(password);
  await page.getByTestId("signup-confirm").fill(password);
  await page.getByTestId("signup-clinic").fill("Outra Clinica");
  await page.getByTestId("signup-submit").click();
  await expect(page.locator(".login-error")).toContainText("já tem uma conta");
  const weak = await page.request.post("/api/cadastro", {
    form: { name: "Ana", email: `fraca-${Date.now()}@exemplo.test`, password: "123", confirm: "123", clinic: "Clinica Fraca" },
    maxRedirects: 0,
  });
  expect(weak.headers().location ?? "").toContain("erro=senha");
});

test("redefinição aceita token válido e recusa expirado ou reutilizado", async ({ page }) => {
  const email = `reset-${Date.now()}@exemplo.test`;
  const password = secret("Reset");
  const next = secret("Nova");
  await signup(page, email, password, `Reset ${Date.now()}`);
  await page.context().clearCookies();

  await page.goto("/esqueci-senha");
  await page.getByTestId("forgot-email").fill(`ninguem-${Date.now()}@exemplo.test`);
  await page.getByTestId("forgot-submit").click();
  const neutral = await page.getByTestId("forgot-sent").textContent();

  await page.goto("/esqueci-senha");
  await page.getByTestId("forgot-email").fill(email);
  await page.getByTestId("forgot-submit").click();
  await expect(page.getByTestId("forgot-sent")).toHaveText(neutral ?? "");

  const token = await resetToken(email);
  expect(token.length).toBeGreaterThan(8);
  await page.goto(`/redefinir-senha?token=${token}`);
  await page.getByTestId("reset-password").fill(next);
  await page.getByTestId("reset-confirm").fill(next);
  await page.getByTestId("reset-submit").click();
  await expect(page).toHaveURL(/senha=1/);

  await page.goto(`/redefinir-senha?token=${token}`);
  await page.getByTestId("reset-password").fill(secret("Outra"));
  await page.getByTestId("reset-confirm").fill(await page.getByTestId("reset-password").inputValue());
  await page.getByTestId("reset-submit").click();
  await expect(page.getByTestId("reset-error")).toContainText("expirou ou já foi usado");

  await page.goto("/esqueci-senha");
  await page.getByTestId("forgot-email").fill(email);
  await page.getByTestId("forgot-submit").click();
  const expired = await resetToken(email);
  await sql`update verification set expires_at = now() - interval '2 minutes' where identifier = ${`reset-password:${expired}`}`;
  await page.goto(`/redefinir-senha?token=${expired}`);
  await page.getByTestId("reset-password").fill(secret("Velha"));
  await page.getByTestId("reset-confirm").fill(await page.getByTestId("reset-password").inputValue());
  await page.getByTestId("reset-submit").click();
  await expect(page.getByTestId("reset-error")).toContainText("expirou ou já foi usado");

  await login(page, email, next);
  await expect(page).toHaveURL(/\/$/);
});

test("alterar senha encerra a outra sessão", async ({ browser }) => {
  const email = `sessao-${Date.now()}@exemplo.test`;
  const password = secret("Sessao");
  const next = secret("Troca");
  const first = await browser.newContext();
  const second = await browser.newContext();
  const page = await first.newPage();
  const other = await second.newPage();
  await signup(page, email, password, `Sessao ${Date.now()}`);
  await login(other, email, password);
  await expect(other).toHaveURL(/\/$/);
  await page.goto("/conta");
  await page.getByTestId("current-password").fill(password);
  await page.getByTestId("new-password").fill(next);
  await page.getByTestId("confirm-password").fill(next);
  await page.getByRole("button", { name: "Alterar senha" }).click();
  await expect(page).toHaveURL(/\/$/);
  await other.goto("/");
  await expect(other).toHaveURL(/entrar/);
  await first.close();
  await second.close();
});

test("administrador define senha e exige troca", async ({ page }) => {
  const email = `equipe-${Date.now()}@exemplo.test`;
  const initial = secret("Inicial");
  const forced = secret("Forcada");
  const chosen = secret("Escolha");
  await login(page, admin.email, admin.password);
  await page.goto("/admin?aba=equipe");
  const form = page.locator("form", { has: page.getByRole("button", { name: "Criar acesso" }) });
  await form.locator("input[name=name]").fill("Acesso Equipe Teste");
  await form.locator("input[name=email]").fill(email);
  await form.locator("input[name=password]").fill(initial);
  await form.locator("select[name=role]").selectOption("recepcao");
  await form.getByRole("button", { name: "Criar acesso" }).click();
  await expect(page.getByText("Acesso gravado")).toBeVisible();
  const member = page.locator("li", { hasText: email });
  await member.locator("input[name=password]").fill(forced);
  await member.getByRole("button", { name: "Definir senha" }).click();
  await expect(member.getByText("troca no próximo acesso")).toBeVisible();
  await page.context().clearCookies();
  await login(page, email, forced);
  await expect(page).toHaveURL(/\/conta/);
  await expect(page.getByText("Defina uma nova senha")).toBeVisible();
  await page.getByTestId("current-password").fill(forced);
  await page.getByTestId("new-password").fill(chosen);
  await page.getByTestId("confirm-password").fill(chosen);
  await page.getByRole("button", { name: "Alterar senha" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.context().clearCookies();
  await login(page, email, forced);
  await expect(page).toHaveURL(/erro=1/);
});
