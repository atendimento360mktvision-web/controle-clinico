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
    const metrics = await bands.evaluateAll((nodes) => nodes.map((node) => ({
      count: Number((node as HTMLElement).dataset.count ?? 0),
      width: (node as HTMLElement).getBoundingClientRect().width,
    })));
    const widest = Math.max(...metrics.map((item) => item.width));
    const narrowest = Math.min(...metrics.map((item) => item.width));
    const firstRatio = await finance.locator(".funnel-row").first().evaluate((row) => {
      const track = row.querySelector(".funnel-track")!.getBoundingClientRect().width;
      const band = row.querySelector(".funnel-band")!.getBoundingClientRect().width;
      return track ? band / track : 0;
    });
    expect(firstRatio).toBeGreaterThan(0.99);
    expect(widest).toBeGreaterThan(0);
    expect(new Set(metrics.map((item) => Math.round(item.width))).size).toBeGreaterThan(1);
    expect(narrowest / widest).toBeGreaterThan(0.05);
    expect(narrowest / widest).toBeLessThan(0.85);
    const clipped = await page.locator(".funnel-name, .funnel-label strong").evaluateAll((nodes) => nodes.filter((node) => {
      const style = getComputedStyle(node);
      return style.textOverflow === "ellipsis" || (node.textContent ?? "").includes("…") || node.scrollWidth > node.clientWidth + 1;
    }).map((node) => node.textContent));
    expect(clipped).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.mouse.move(0, 0);
    const tip = finance.locator(".funnel-tip").first();
    await expect(tip).toBeHidden();
    if (width > 700) await finance.locator(".funnel-row").first().hover();
    else await bands.first().click();
    await expect(tip).toBeVisible();
    await expect(tip).toContainText("% da anterior");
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
  const neg30 = Number(await page.getByRole("link", { name: "Em Negociação" }).getAttribute("data-count"));
  await expect(page.getByRole("link", { name: "Possibilidades" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Em Negociação" })).toBeVisible();
  await page.getByRole("link", { name: "120" }).click();
  await expect(page).toHaveURL(/dias=120/);
  const at120 = Number(await page.getByRole("link", { name: "Novos" }).getAttribute("data-count"));
  const poss120 = Number(await page.getByRole("link", { name: "Possibilidades" }).getAttribute("data-count"));
  const neg120 = Number(await page.getByRole("link", { name: "Em Negociação" }).getAttribute("data-count"));
  expect(poss120).toBeGreaterThan(possibilities);
  expect(neg120).toBeGreaterThan(neg30);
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
