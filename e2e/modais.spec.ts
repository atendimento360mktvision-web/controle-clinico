import { expect, test, type Page } from "@playwright/test";
import { demo } from "./credentials";

async function login(page: Page) {
  await page.goto("/entrar");
  await page.getByTestId("login-email").fill(demo.email);
  await page.getByTestId("login-password").fill(demo.password);
  await page.getByTestId("login-submit").click();
  await expect(page).toHaveURL(/\/$/);
}

async function closeBy(page: Page, label: string, how: "x" | "esc" | "fora") {
  const dialog = page.getByRole("dialog", { name: label });
  await expect(dialog).toBeVisible();
  if (how === "x") await dialog.locator(".app-modal-x").click();
  else if (how === "esc") await page.keyboard.press("Escape");
  else await page.getByTestId("modal-backdrop").last().click({ position: { x: 8, y: 8 } });
  await expect(dialog).toHaveCount(0);
}

test("os modais fecham pelo X, Esc e clique fora", async ({ page }) => {
  await login(page);

  await page.goto("/pacientes");
  await page.getByRole("link", { name: "Cadastrar Paciente", exact: true }).click();
  await expect(page).toHaveURL(/\/pacientes\/novo/);
  await page.getByRole("button", { name: "CPF" }).click();
  await page.getByRole("button", { name: "Telefone" }).click();
  await page.getByRole("button", { name: "Já tenho certeza que o paciente não está cadastrado" }).click();
  await expect(page.getByRole("dialog", { name: "Cadastrar Paciente" })).toBeVisible();
  const paths: string[] = [];
  const onNav = (frame: { url: () => string }) => {
    if (frame === page.mainFrame()) paths.push(new URL(frame.url()).pathname);
  };
  page.on("framenavigated", onNav);
  await page.getByRole("dialog", { name: "Cadastrar Paciente" }).locator(".app-modal-x").click();
  await expect(page).toHaveURL(/\/pacientes$/);
  page.off("framenavigated", onNav);
  expect(paths).toEqual(["/pacientes"]);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("link", { name: "Cadastrar Paciente", exact: true }).click();
  await closeBy(page, "Pesquisar Cadastro", "x");
  await expect(page).toHaveURL(/\/pacientes$/);

  await page.getByRole("link", { name: "Cadastrar Paciente", exact: true }).click();
  await closeBy(page, "Pesquisar Cadastro", "esc");
  await expect(page).toHaveURL(/\/pacientes$/);

  await page.getByRole("link", { name: "Cadastrar Paciente", exact: true }).click();
  await closeBy(page, "Pesquisar Cadastro", "fora");
  await expect(page).toHaveURL(/\/pacientes$/);

  await page.getByRole("link", { name: "Cadastrar Paciente", exact: true }).click();
  page.once("dialog", (dialog) => {
    expect(dialog.message()).toBe("Descartar alterações?");
    void dialog.accept();
  });
  await page.getByRole("dialog", { name: "Pesquisar Cadastro" }).locator("input").fill("Ana");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/pacientes$/);

  await page.getByRole("link", { name: "Cadastrar Paciente", exact: true }).click();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).not.toHaveURL(/\/novo/);

  await page.goto("/agenda");
  await page.getByRole("button", { name: "Novo Agendamento" }).click();
  await closeBy(page, "Novo Agendamento", "x");
  await page.getByRole("button", { name: "Novo Agendamento" }).click();
  await closeBy(page, "Novo Agendamento", "esc");
  await page.getByRole("button", { name: "Novo Agendamento" }).click();
  await closeBy(page, "Novo Agendamento", "fora");

  await page.getByRole("button", { name: "Novo Agendamento" }).click();
  await page.getByRole("button", { name: "Criar Compromisso" }).click();
  await closeBy(page, "Novo Compromisso", "x");

  await page.getByRole("button", { name: "Gerar link público" }).click();
  await closeBy(page, "Gerar link público", "esc");
  await page.getByRole("button", { name: "Gerar link público" }).click();
  await closeBy(page, "Gerar link público", "fora");

  const card = page.locator(".ag202-card").first();
  if (await card.count()) {
    await card.click();
    await closeBy(page, "Ações do bloco", "x");
    await card.click();
    await closeBy(page, "Ações do bloco", "esc");
    await card.click();
    await closeBy(page, "Ações do bloco", "fora");
  }

  await page.goto("/orcamentos");
  for (const how of ["x", "esc", "fora"] as const) {
    await page.getByRole("link", { name: "Novo orçamento" }).click();
    await closeBy(page, "Dados do Orçamento", how);
    await expect(page).toHaveURL(/\/orcamentos$/);
  }

  await page.goto("/pacientes");
  await page.locator("a.font-extrabold").first().click();
  await expect(page.getByRole("dialog", { name: /Prontuário de/ })).toBeVisible();
  await page.getByRole("dialog", { name: /Prontuário de/ }).getByRole("button", { name: "Fechar" }).click();
  await expect(page).toHaveURL(/\/pacientes$/);
});
