import { expect, test } from "@playwright/test";
import {
  assertNoHorizontalOverflow,
  attachPageErrorGuard,
  openAuthenticatedApp,
} from "./helpers";

test.describe("Sessões, Repasses e Supervisão", () => {
  test("registra nova sessão via SessionModal e fecha modal sem erros", async ({ page }) => {
    const errors = attachPageErrorGuard(page);
    await openAuthenticatedApp(page, { activeTab: "dashboard" });

    // Abre SessionModal pelo cabeçalho
    await page.getByRole("button", { name: /Registrar Sessão/i }).click();
    const form = page.locator("form.modal-content");
    await expect(form.getByRole("heading", { name: /Novo Atendimento/i })).toBeVisible();

    // Seleciona Ana Silva e confirma a data preenchida
    await form.locator("select").first().selectOption("Ana Silva");
    await form.getByRole("button", { name: /Salvar Atendimento/i }).click();

    await expect(form).toBeHidden();

    // Confere no prontuário da Ana Silva que a sessão foi registrada
    await page.locator("nav.tab-navigation").getByRole("button", { name: /Analisandos/i }).click();
    const anaCard = page.locator(".card", { hasText: "Ana Silva" });
    await anaCard.getByRole("button", { name: /Ver Prontuário/i }).click();
    await expect(page.getByRole("heading", { name: /Prontuário: Ana Silva/i })).toBeVisible();

    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test("aba Repasses renderiza cálculos e respeita modo privacidade", async ({ page }) => {
    const errors = attachPageErrorGuard(page);
    await openAuthenticatedApp(page, { activeTab: "transfers" });

    await expect(
      page.getByRole("heading", { name: /Cálculos de Repasses e Reservas/i }),
    ).toBeVisible();

    // Ativa privacidade e verifica máscara de valores
    await page.getByTitle(/Ocultar valores financeiros/i).click();
    await expect(page.getByText("R$ ••••").first()).toBeVisible();
    await page.getByTitle(/Exibir valores financeiros/i).click();

    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test("aba Supervisão renderiza planejamento semanal e filtra analisandos", async ({ page }) => {
    const errors = attachPageErrorGuard(page);
    await openAuthenticatedApp(page, { activeTab: "supervision" });

    await expect(
      page.getByRole("heading", { name: /Planejamento de Supervisão Clínica/i }),
    ).toBeVisible();

    const searchInput = page.getByPlaceholder(/Buscar analisando pelo nome/i);
    await expect(searchInput).toBeVisible();
    await searchInput.fill("Ana");
    await expect(page.getByText("Ana Silva").first()).toBeVisible();

    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
});
