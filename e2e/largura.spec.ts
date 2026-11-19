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
      if (width > 1100) await expect(page.locator(".top-more")).toBeHidden();
      else await expect(page.locator(".top-more")).toBeVisible();
      const ligatures = await page.locator(".co-top .ms").evaluateAll((nodes) => nodes.filter((node) => {
        const style = getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden") return false;
        const box = node.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) return false;
        return box.width > 32;
      }).map((node) => `${(node.textContent ?? "").trim()} ${Math.round(node.getBoundingClientRect().width)}px`));
      expect(ligatures, `${route} em ${width}px`).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${route} em ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});
