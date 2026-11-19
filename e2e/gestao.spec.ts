import { expect, test } from "@playwright/test";
import { demo } from "./credentials";

test("produção e aquisição mostram números e o csv", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByTestId("login-email").fill(demo.email);
  await page.getByTestId("login-password").fill(demo.password);
  await page.getByTestId("login-submit").click();
  await page.goto("/gestao?aba=producao&dias=30");
  await expect(page.getByRole("heading", { name: "Painel de Gestão" })).toBeVisible();
  await expect(page.getByText("Produzido", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Aquisição & Conversão").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Aquisição & Conversão" })).toHaveCount(0);
  await expect(page.locator(".gestao-table")).toContainText("Helena");
  await expect(page.locator(".gestao-cards")).toContainText("R$");
  await expect(page.locator(".occ-list")).toContainText("%");
  const csv = await page.request.get("/api/gestao/csv?aba=producao&dias=120");
  expect(csv.ok()).toBeTruthy();
  expect(await csv.text()).toContain("Profissional");

  await page.goto("/gestao?aba=aquisicao&dias=30");
  await expect(page.getByRole("heading", { name: "Produção e ocupação" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Aquisição & Conversão" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Novos" }).first()).toBeVisible();
  await expect(page.locator(".funnel-card").first()).toContainText("% do total");
  await expect(page.getByRole("link", { name: "Possibilidades" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Em Negociação" })).toBeVisible();
  await page.getByRole("link", { name: "60" }).click();
  await expect(page).toHaveURL(/dias=60/);
  await page.getByRole("link", { name: "Novos" }).first().click();
  await expect(page.locator(".gestao-people")).toBeVisible();
  await page.goto("/gestao?aba=aquisicao&funil=conversoes&dias=120");
  await expect(page.getByRole("heading", { name: "Conversão por origem" })).toBeVisible();
  await page.goto("/gestao?aba=aquisicao&funil=indicacoes&dias=120");
  await expect(page.locator(".gestao-rank, .home-lead").first()).toBeVisible();
  const funnel = await page.request.get("/api/gestao/csv?aba=aquisicao&dias=120");
  expect(await funnel.text()).toContain("Etapa");
});
