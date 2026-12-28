import { expect, test } from "@playwright/test";
import {
  assertNoHorizontalOverflow,
  attachPageErrorGuard,
  openAuthenticatedApp,
} from "./helpers";

test.describe("Smoke & Navegação Global — Desktop e Mobile", () => {
  test("tela de login carrega sem erros e sem rolagem horizontal", async ({ page }) => {
    const errors = attachPageErrorGuard(page);

    await page.goto("/");
    await expect(page.getByRole("button", { name: /Entrar com o Google/i })).toBeVisible({
      timeout: 15_000,
    });

    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test("navega por todas as abas autenticadas, alterna tema e privacidade e fecha modais com Escape", async ({
    page,
  }) => {
    const errors = attachPageErrorGuard(page);
    await openAuthenticatedApp(page);

    const nav = page.locator("nav.tab-navigation");
    await expect(nav.getByRole("button", { name: /Dashboard/i })).toBeVisible();
    await expect(nav.getByRole("button", { name: /Analisandos \(3\)/i })).toBeVisible();

    // Aba Analisandos
    await nav.getByRole("button", { name: /Analisandos/i }).click();
    await expect(page.getByRole("heading", { name: /Controle de Analisandos/i })).toBeVisible();
    await expect(page.getByText("Ana Silva")).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Aba Repasses
    await nav.getByRole("button", { name: /Repasses/i }).click();
    await expect(page.getByRole("heading", { name: /Cálculos de Repasses e Reservas/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Aba Supervisão
    await nav.getByRole("button", { name: /Supervisão/i }).click();
    await expect(page.getByRole("heading", { name: /Planejamento de Supervisão Clínica/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Volta ao Dashboard, alterna tema claro <-> escuro
    await nav.getByRole("button", { name: /Dashboard/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByTitle(/Alternar para tema escuro/i).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByTitle(/Alternar para tema claro/i).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // Alterna modo privacidade (hideValues)
    await page.getByTitle(/Ocultar valores financeiros/i).click();
    await expect(page.getByText("R$ ••••").first()).toBeVisible();
    await page.getByTitle(/Exibir valores financeiros/i).click();

    // Abre e fecha modais globais com Escape (testa useEscapeKey)
    await page.getByRole("button", { name: /Novo Analisando/i }).click();
    await expect(page.getByRole("heading", { name: /Novo Analisando/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: /Novo Analisando/i })).toBeHidden();

    await page.getByRole("button", { name: /Registrar Sessão/i }).click();
    await expect(page.getByRole("heading", { name: /Novo Atendimento/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: /Novo Atendimento/i })).toBeHidden();

    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
});
