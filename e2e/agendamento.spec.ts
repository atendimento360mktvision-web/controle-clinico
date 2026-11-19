import { expect, test } from "@playwright/test";
import { admin, demo } from "./credentials";

test.describe.configure({ mode: "serial" });

async function enter(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/entrar");
  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("login-password").fill(password);
  await page.getByTestId("login-submit").click();
  await expect(page.getByRole("heading", { name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible();
}

test("cria um agendamento na célula e ele aparece na grade", async ({ page }) => {
  await enter(page, demo.email, demo.password);
  await page.getByTestId("nav-agenda").click();
  await page.getByRole("button", { name: "Novo Agendamento" }).click();
  await expect(page.getByRole("heading", { name: "Novo Agendamento" })).toBeVisible();
  await page.getByTestId("ag-search").fill("Ana Beatriz");
  await page.getByRole("button", { name: /Ana Beatriz/ }).click();
  await page.getByLabel("Data").fill("2026-11-24");
  await page.getByLabel("Início").fill("11:30");
  await page.getByLabel("Fim").fill("11:45");
  await page.getByTestId("ag-room").selectOption({ label: "Consultório 1" });
  await page.getByTestId("ag-save").click();
  await expect(page.getByRole("heading", { name: "Novo Agendamento" })).toHaveCount(0);
  await page.locator(".ag202-strip button").filter({ has: page.locator("strong", { hasText: /^24$/ }) }).click();
  await expect(page.locator(".ag202-card", { hasText: "11:30 a 11:45" }).first()).toBeVisible();
});

test("edita o horário do agendamento", async ({ page }) => {
  await enter(page, demo.email, demo.password);
  await page.getByTestId("nav-agenda").click();
  await page.locator(".ag202-strip button").filter({ has: page.locator("strong", { hasText: /^24$/ }) }).click();
  await page.locator(".ag202-card", { hasText: "11:30 a 11:45" }).first().click();
  await page.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Fim").fill("12:00");
  await page.getByTestId("ag-save").click();
  await expect(page.locator(".ag202-card", { hasText: "11:30 a 12:00" }).first()).toBeVisible();
});

test("recusa conflito de sala e aceita quando a disponibilidade é ignorada", async ({ page }) => {
  await enter(page, demo.email, demo.password);
  await page.getByTestId("nav-agenda").click();
  await page.getByRole("button", { name: "Novo Agendamento" }).click();
  await page.getByTestId("ag-search").fill("Sofia");
  await page.getByRole("button", { name: /Sofia/ }).first().click();
  await page.getByLabel("Data").fill("2026-11-24");
  await page.getByLabel("Início").fill("11:30");
  await page.getByLabel("Fim").fill("12:00");
  await page.getByLabel("Dentista").selectOption({ label: "Caio Nogueira" });
  await page.getByTestId("ag-room").selectOption({ label: "Consultório 1" });
  await page.getByTestId("ag-save").click();
  await expect(page.getByTestId("form-error")).toBeVisible();
  await page.getByTestId("ag-skip").check();
  await page.getByTestId("ag-save").click();
  await expect(page.getByRole("heading", { name: "Novo Agendamento" })).toHaveCount(0);
});

test("cria compromisso recorrente", async ({ page }) => {
  await enter(page, demo.email, demo.password);
  await page.getByTestId("nav-agenda").click();
  await page.getByRole("button", { name: "Novo Agendamento" }).click();
  await page.getByRole("button", { name: "Criar Compromisso" }).click();
  await page.getByTestId("ag-title").fill("Bloqueio fictício E2E");
  await page.getByLabel("Data").fill("2026-11-19");
  await page.getByLabel("Início").fill("22:00");
  await page.getByLabel("Fim").fill("22:30");
  await page.getByRole("button", { name: "Recorrência" }).click();
  await page.getByLabel("Até").fill("2026-11-19");
  await expect(page.getByTestId("ag-count")).toContainText("1");
  await page.getByTestId("ag-save-block").click();
  await expect(page.locator(".ag202-card", { hasText: "Bloqueio fictício E2E" }).first()).toBeVisible();
});

test("cadastra sala e mostra produção por profissional", async ({ page }) => {
  await enter(page, admin.email, admin.password);
  await page.goto("/admin?aba=salas");
  await page.getByLabel("Nome").last().fill("Sala Teste E2E");
  await page.getByRole("button", { name: "Nova sala" }).click();
  await expect(page.locator("input[value='Sala Teste E2E']")).toBeVisible();
  await page.goto("/gestao?aba=producao");
  await expect(page.getByRole("heading", { name: "Produção e ocupação" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Helena Martins" })).toBeVisible();
  await page.goto("/dashboard?prof=pro_helena");
  await expect(page.getByLabel("Filtrar profissional")).toHaveValue("pro_helena");
});
