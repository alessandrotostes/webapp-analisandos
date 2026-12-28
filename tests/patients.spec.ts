import { expect, test } from "@playwright/test";
import {
  assertNoHorizontalOverflow,
  attachPageErrorGuard,
  openAuthenticatedApp,
} from "./helpers";

test.describe("Analisandos — Busca, Filtros, CRUD, Prontuário e Exclusão", () => {
  test("busca por nome, filtra por categoria e limpa filtros", async ({ page }) => {
    const errors = attachPageErrorGuard(page);
    await openAuthenticatedApp(page, { activeTab: "patients" });

    await expect(page.getByRole("heading", { name: /Controle de Analisandos/i })).toBeVisible();
    await expect(page.getByText("Ana Silva")).toBeVisible();
    await expect(page.getByText("Bruno Costa")).toBeVisible();

    // Busca por nome
    const searchInput = page.getByPlaceholder(/Buscar analisando por nome/i);
    await searchInput.fill("Bruno");
    await expect(page.getByText("Bruno Costa")).toBeVisible();
    await expect(page.getByText("Ana Silva")).toBeHidden();

    // Busca sem resultados e botão Limpar Filtros
    await searchInput.fill("Paciente Inexistente XYZ");
    await expect(page.getByText(/Nenhum analisando encontrado/i)).toBeVisible();
    await page.getByRole("button", { name: /Limpar Filtros/i }).click();
    await expect(page.getByText("Ana Silva")).toBeVisible();

    // Filtro por categoria Particular
    await page.getByRole("button", { name: /Particular \(1\)/i }).click();
    await expect(page.getByText("Ana Silva")).toBeVisible();
    await expect(page.getByText("Bruno Costa")).toBeHidden();

    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test("cadastra novo analisando, abre prontuário e exclui com ConfirmModal", async ({ page }) => {
    const errors = attachPageErrorGuard(page);
    await openAuthenticatedApp(page, { activeTab: "patients" });

    const nav = page.locator("nav.tab-navigation");
    await expect(nav.getByRole("button", { name: /Analisandos \(3\)/i })).toBeVisible();

    // Cadastra novo analisando via PatientModal
    await page.getByRole("button", { name: /Novo Analisando/i }).click();
    const form = page.locator("form.modal-content");
    await expect(form.getByRole("heading", { name: /Novo Analisando/i })).toBeVisible();

    await form.locator('input[type="text"][required]').fill("Diana Oliveira");
    await form.getByRole("button", { name: /Salvar Analisando/i }).click();

    // Valida criação e atualização do contador
    await expect(form).toBeHidden();
    await expect(nav.getByRole("button", { name: /Analisandos \(4\)/i })).toBeVisible();
    const dianaCard = page.locator(".card", { hasText: "Diana Oliveira" });
    await expect(dianaCard).toBeVisible();

    // Abre prontuário (PatientDashboard) e volta para lista
    await dianaCard.getByRole("button", { name: /Ver Prontuário/i }).click();
    await expect(page.getByRole("heading", { name: /Prontuário: Diana Oliveira/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.getByRole("button", { name: /Voltar para Lista/i }).click();
    await expect(page.getByRole("heading", { name: /Controle de Analisandos/i })).toBeVisible();

    // Testa cancelamento e depois confirmação no ConfirmModal de exclusão
    await dianaCard.getByRole("button", { name: /^Excluir$/i }).click();
    const confirmOverlay = page.locator(".modal-overlay");
    await expect(confirmOverlay).toBeVisible();
    await confirmOverlay.getByRole("button", { name: /Cancelar/i }).click();
    await expect(dianaCard).toBeVisible();

    await dianaCard.getByRole("button", { name: /^Excluir$/i }).click();
    await expect(confirmOverlay).toBeVisible();
    await confirmOverlay.getByRole("button", { name: /Confirmar|Excluir/i }).click();

    await expect(dianaCard).toBeHidden();
    await expect(nav.getByRole("button", { name: /Analisandos \(3\)/i })).toBeVisible();

    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
});
