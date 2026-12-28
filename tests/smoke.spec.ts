import { expect, test, type Page } from "@playwright/test";

async function openAuthenticatedApp(page: Page) {
  await page.addInitScript(() => {
    (window as any).__E2E_MOCK__ = true;
    localStorage.setItem("active_tab", "dashboard");
    localStorage.setItem("hide_values", "false");
  });
  await page.goto("/");
  await expect(page.getByRole("navigation")).toBeVisible({ timeout: 15_000 });
}

test.describe("WebApp Analisandos — E2E em navegador aberto", () => {
  test("tela de login carrega sem erros e sem rolagem horizontal", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await expect(page.getByRole("button", { name: /Entrar com o Google/i })).toBeVisible({ timeout: 15_000 });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });

  test("navega por todas as abas autenticadas, alterna privacidade e abre/fecha modais com Escape", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await openAuthenticatedApp(page);

    // 1. Aba Dashboard
    const nav = page.locator("nav.tab-navigation");
    await expect(nav.getByRole("button", { name: /Dashboard/i })).toBeVisible();
    await expect(nav.getByRole("button", { name: /Analisandos \(3\)/i })).toBeVisible();

    // 2. Aba Analisandos (lista os 3 pacientes do mock)
    await nav.getByRole("button", { name: /Analisandos/i }).click();
    await expect(page.getByText("Ana Silva")).toBeVisible();
    await expect(page.getByText("Bruno Costa")).toBeVisible();

    // 3. Aba Repasses
    await nav.getByRole("button", { name: /Repasses/i }).click();
    await expect(page.locator(".container")).toBeVisible();

    // 4. Aba Supervisão
    await nav.getByRole("button", { name: /Supervisão/i }).click();
    await expect(page.locator(".container")).toBeVisible();

    // 5. Volta ao Dashboard, alterna tema (claro/escuro) e privacidade (hideValues)
    await nav.getByRole("button", { name: /Dashboard/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByTitle(/Alternar para tema escuro/i).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByTitle(/Alternar para tema claro/i).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page.getByTitle(/Ocultar valores financeiros/i).click();
    await expect(page.getByText("R$ ••••").first()).toBeVisible();
    await page.getByTitle(/Exibir valores financeiros/i).click();

    // 6. Abre e fecha PatientModal e SessionModal com Escape (testa useEscapeKey)
    await page.getByRole("button", { name: /Novo Analisando/i }).click();
    await expect(page.getByRole("heading", { name: /Novo Analisando|Cadastrar|Paciente/i }).first()).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /Registrar Sessão/i }).click();
    await page.keyboard.press("Escape");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
