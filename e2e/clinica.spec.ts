import { expect, test } from "@playwright/test";
import { makeCpf } from "../src/lib/rules";
import { admin, demo } from "./credentials";

test("entra, vê alertas, bloqueia cadastro incompleto e abre agenda e fluxo", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByTestId("login-email").fill(demo.email);
  await page.getByTestId("login-password").fill(demo.password);
  await page.getByTestId("login-submit").click();
  await expect(page.getByRole("heading", { name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Aniversariantes (Janeiro|Fevereiro|Março|Abril|Maio|Junho|Julho|Agosto|Setembro|Outubro|Novembro|Dezembro) – / })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pendências" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Agenda da próxima semana" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Retornos da semana" })).toHaveCount(0);
  await expect(page.getByTestId("rotina-anel")).toHaveCount(0);

  await page.getByTestId("nav-pacientes").click();
  await page.getByRole("link", { name: "Cadastrar Paciente" }).click();
  await page.waitForURL("**/pacientes/novo");
  await expect(page.getByRole("heading", { name: "Pesquisar Cadastro" })).toBeVisible();
  await page.getByRole("button", { name: "Já tenho certeza que o paciente não está cadastrado" }).click();
  await page.getByLabel("Nome completo").fill("Paciente Teste E2E");
  await page.getByLabel("CPF").fill("11111111111");
  await page.getByLabel("Nascimento").fill("1990-01-01");
  await page.getByRole("button", { name: "Cadastrar Paciente" }).click();
  await expect(page.getByTestId("form-error")).toContainText(/CPF/);
  const cpf = makeCpf(String(200000000 + (Date.now() % 700000000)));
  await page.getByLabel("CPF").fill(cpf);
  await page.getByRole("button", { name: "Cadastrar Paciente" }).click();
  await expect(page).toHaveURL(/\/pacientes\/[0-9a-f-]+$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Paciente Teste E2E" })).toBeVisible();

  await page.getByTestId("nav-agenda").click();
  await expect(page.getByRole("heading", { name: "Agendamentos" })).toBeVisible({ timeout: 20_000 });
  const card = page.locator(".ag202-card", { hasText: "ANA BEATRIZ" }).first();
  await card.click();
  await expect(page.getByRole("button", { name: "Editar" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Editar" })).toHaveCount(0);
  await card.click();
  await page.getByRole("heading", { name: "Agendamentos" }).click();
  await expect(page.getByRole("button", { name: "Editar" })).toHaveCount(0);
  await page.getByRole("button", { name: "Fila de Espera" }).click();
  await expect(page.getByRole("heading", { name: "Fila de espera" })).toBeVisible();

  await page.getByTestId("nav-fluxo").click();
  await expect(page.getByRole("heading", { name: "Fluxo na Clínica" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Kanban" })).toBeVisible();
  await page.getByRole("button", { name: "Listas" }).click();
  await expect(page.getByRole("columnheader", { name: "Paciente" })).toBeVisible();
});

test("recepção não vê financeiro, estoque nem administração pela URL", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByTestId("login-email").fill(demo.email);
  await page.getByTestId("login-password").fill(demo.password);
  await page.getByTestId("login-submit").click();
  await expect(page.getByRole("heading", { name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible();

  for (const path of ["/financeiro", "/estoque", "/admin"]) {
    await page.goto(path);
    await expect(page.getByTestId("acesso-negado")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Acesso negado" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Registrar recebimento" })).toHaveCount(0);
    await expect(page.getByText("A receber")).toHaveCount(0);
  }
});

test("arrastar um cartão do fluxo grava o id do elemento arrastado", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByTestId("login-email").fill(demo.email);
  await page.getByTestId("login-password").fill(demo.password);
  await page.getByTestId("login-submit").click();
  await page.getByTestId("nav-fluxo").click();
  await expect(page.getByRole("heading", { name: "Fluxo na Clínica" })).toBeVisible();
  const aguardando = page.locator(".flow-col", { has: page.getByRole("heading", { name: /Aguardando/ }) });
  const espera = page.locator(".flow-col", { has: page.getByRole("heading", { name: /Em Espera/ }) });
  const cards = aguardando.locator("[data-appointment-id]");
  await expect(cards.first()).toBeVisible();
  const total = await cards.count();
  let index = 0;
  for (let i = 0; i < total; i += 1) {
    const text = await cards.nth(i).innerText();
    if (!/Diego/i.test(text)) {
      index = i;
      break;
    }
  }
  const source = cards.nth(index);
  await source.scrollIntoViewIfNeeded();
  const id = await source.getAttribute("data-appointment-id");
  const diego = aguardando.locator("[data-appointment-id]", { hasText: /Diego/ }).filter({ hasText: "09:00" });
  const diegoId = (await diego.count()) ? await diego.first().getAttribute("data-appointment-id") : null;
  await espera.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  const to = await espera.boundingBox();
  if (!from || !to || !id) throw new Error("cartão ou coluna sem posição");
  await page.mouse.move(from.x + 24, from.y + 24);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + 140, { steps: 16 });
  await page.mouse.up();
  await expect(espera.locator(`[data-appointment-id="${id}"]`)).toBeVisible({ timeout: 15_000 });
  if (diegoId && diegoId !== id) {
    await expect(aguardando.locator(`[data-appointment-id="${diegoId}"]`)).toBeVisible();
  }
});

test("senha errada volta para a entrada com o aviso", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByTestId("login-email").fill(demo.email);
  await page.getByTestId("login-password").fill("senha-errada");
  await page.getByTestId("login-submit").click();
  await expect(page).toHaveURL(/\/entrar\?erro=1$/);
  await expect(page.locator(".login-error")).toContainText("Não foi possível entrar");
});

test("dez logins da recepção não geram erro de hidratação no início", async ({ browser }) => {
  test.setTimeout(600_000);
  const context = await browser.newContext();
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 300,
    downloadThroughput: 80 * 1024,
    uploadThroughput: 30 * 1024,
  });
  const errors: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (/hydrat|did not match|Text content does not match|Minified React error #418/i.test(text)) errors.push(text);
  });
  page.on("pageerror", (error) => {
    if (/hydrat|did not match|418/i.test(error.message)) errors.push(error.message);
  });
  const rounds = [
    { user: demo, times: 10, label: "marina recepção" },
    { user: admin, times: 10, label: "otavio administrador" },
  ];
  try {
    for (const round of rounds) {
      for (let attempt = 1; attempt <= round.times; attempt += 1) {
        errors.length = 0;
        await page.goto("/entrar", { waitUntil: "domcontentloaded", timeout: 120_000 });
        await page.getByTestId("login-email").fill(round.user.email);
        await page.getByTestId("login-password").fill(round.user.password);
        await page.getByTestId("login-submit").click();
        await page.waitForURL(/\/$/, { timeout: 60_000 });
        await expect(page.getByRole("heading", { name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(500);
        expect(errors, `${round.label} tentativa ${attempt}`).toEqual([]);
        await context.clearCookies();
      }
    }
  } finally {
    await context.close();
  }
});
