import { expect, test } from "@playwright/test";
import { demo } from "./credentials";

const routes = ["/", "/dashboard", "/fluxo", "/agenda", "/conversas", "/gestao?aba=producao&dias=30", "/gestao?aba=aquisicao&dias=30", "/pacientes", "/negocios", "/retornos", "/movimentacoes", "/procedimentos", "/financeiro", "/estoque", "/admin", "/lembretes", "/orcamentos"];

test("a página cabe na tela em 1280, 768 e 390", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto("/entrar");
  await page.getByTestId("login-email").fill(demo.email);
  await page.getByTestId("login-password").fill(demo.password);
  await page.getByTestId("login-submit").click();
  await expect(page).not.toHaveURL(/entrar/);
  for (const width of [1280, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator(".co-top")).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${route} em ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});
