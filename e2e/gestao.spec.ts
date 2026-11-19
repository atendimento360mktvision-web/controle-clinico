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
  await expect(page.locator(".occ-list")).toContainText(/\d,\d h/);
  await expect(page.getByText("R$ 2,0 mil")).toBeVisible();
  const csv = await page.request.get("/api/gestao/csv?aba=producao&dias=120");
  expect(csv.ok()).toBeTruthy();
  expect(await csv.text()).toContain("Profissional");

  await page.goto("/gestao?aba=aquisicao&dias=30");
  await expect(page.getByRole("heading", { name: "Produção e ocupação" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Aquisição & Conversão" })).toBeVisible();
  const finance = page.locator(".funnel-card", { has: page.getByRole("heading", { name: "Conversão financeira" }) });
  const negotiation = page.locator(".funnel-card", { has: page.getByRole("heading", { name: "Negociação", exact: true }) });
  for (const width of [1280, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(finance.locator("h3")).toHaveText("Conversão financeira");
    await expect(negotiation.locator("h3")).toHaveText("Negociação");
    const bands = finance.locator(".funnel-band");
    await expect(bands).toHaveCount(6);
    const widths = await bands.evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).getBoundingClientRect().width));
    expect(widths[0]).toBeGreaterThan(0);
    expect(widths[widths.length - 1]).toBeLessThanOrEqual(widths[0] + 1);
    const cardBox = await finance.boundingBox();
    expect((cardBox?.x ?? 0) + (cardBox?.width ?? 0)).toBeLessThanOrEqual(width + 2);
    const tip = bands.first().locator(".funnel-tip");
    if (width > 700) await bands.first().hover();
    await expect(tip).toBeVisible();
    await expect(tip).toContainText("% do total");
    await expect(negotiation.locator(".funnel-band")).toHaveCount(2);
  }
  const novosCount = Number(await page.getByRole("link", { name: "Novos" }).getAttribute("data-count"));
  const possibilities = Number(await page.getByRole("link", { name: "Possibilidades" }).getAttribute("data-count"));
  expect(possibilities).not.toBe(novosCount);
  await expect(page.getByRole("link", { name: "Novos" }).first()).toBeVisible();
  await expect(page.locator(".funnel-card").first()).toContainText("% do total");
  for (const card of await page.locator(".funnel-card").all()) {
    await expect(card).not.toContainText("R$ 0,00");
  }
  const prevs = await page.locator("[data-prev]").evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute("data-prev"))));
  expect(prevs.every((value) => value <= 100)).toBeTruthy();
  const at30 = Number(await page.getByRole("link", { name: "Novos" }).getAttribute("data-count"));
  await expect(page.getByRole("link", { name: "Possibilidades" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Em Negociação" })).toBeVisible();
  await page.getByRole("link", { name: "120" }).click();
  await expect(page).toHaveURL(/dias=120/);
  const at120 = Number(await page.getByRole("link", { name: "Novos" }).getAttribute("data-count"));
  expect(at120).toBeGreaterThan(at30);
  await page.getByRole("link", { name: "Novos" }).first().click();
  await expect(page.locator(".gestao-people")).toBeVisible();
  await page.goto("/gestao?aba=aquisicao&funil=conversoes&dias=120");
  await expect(page.getByRole("heading", { name: "Conversão por origem" })).toBeVisible();
  await page.goto("/gestao?aba=aquisicao&funil=indicacoes&dias=120");
  await expect(page.getByText("sem origem informada")).toBeVisible();
  await expect(page.locator(".gestao-rank")).not.toContainText("Não informado");
  const funnel = await page.request.get("/api/gestao/csv?aba=aquisicao&dias=120");
  expect(await funnel.text()).toContain("Etapa");
});
