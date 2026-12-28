import { expect, test } from "@playwright/test";
import {
  assertNoHorizontalOverflow,
  attachPageErrorGuard,
  openAuthenticatedApp,
} from "./helpers";

test.describe("Dashboard — KPIs, Modais de Detalhe, Evolução Anual e Período", () => {
  test("exibe KPIs, abre e fecha modais de detalhamento com Escape e renderiza Evolução Anual", async ({
    page,
  }) => {
    const errors = attachPageErrorGuard(page);
    await openAuthenticatedApp(page, { activeTab: "dashboard" });

    // Barra de resumo acumulado e KPI cards principais
    await expect(page.locator(".dashboard-summary-bar")).toBeVisible();
    const previstaCard = page.locator(".kpi-card.clickable", { hasText: "Receita Prevista" });
    const efetivadaCard = page.locator(".kpi-card.clickable", { hasText: "Receita Efetivada" });
    const devedorCard = page.locator(".kpi-card.clickable", { hasText: "Saldo Devedor" });

    await expect(previstaCard).toBeVisible();
    await expect(efetivadaCard).toBeVisible();
    await expect(devedorCard).toBeVisible();

    // Modal Receita Prevista
    await previstaCard.click();
    await expect(page.locator(".modal-overlay")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".modal-overlay")).toBeHidden();

    // Modal Receita Efetivada
    await efetivadaCard.click();
    await expect(page.locator(".modal-overlay")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".modal-overlay")).toBeHidden();

    // Modal Saldo Devedor
    await devedorCard.click();
    await expect(page.locator(".modal-overlay")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".modal-overlay")).toBeHidden();

    // 4º card clicável (Investimentos a partir de out/2026 ou Zenklub antes)
    const fourthCard = page.locator(".kpi-card.clickable").nth(3);
    await expect(fourthCard).toBeVisible();
    await fourthCard.click();
    await expect(page.locator(".modal-overlay")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".modal-overlay")).toBeHidden();

    // Card de Evolução Anual (componente extraído AnnualEvolutionCard)
    await expect(page.getByText(/Evolução da Clínica ao Longo do Ano/i)).toBeVisible();

    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test("alterar mês e ano no filtro do cabeçalho atualiza o Dashboard sem erros", async ({
    page,
  }) => {
    const errors = attachPageErrorGuard(page);
    await openAuthenticatedApp(page, { activeTab: "dashboard" });

    const periodSelects = page.locator("header select.filter-select");
    await expect(periodSelects).toHaveCount(2);

    // Muda o ano (select 0) e o mês (select 1)
    await periodSelects.nth(1).selectOption("JANEIRO");
    await expect(page.locator(".dashboard-summary-bar")).toContainText(/jan/i);

    await periodSelects.nth(1).selectOption("OUTUBRO");
    await expect(page.locator(".dashboard-summary-bar")).toContainText(/out/i);

    await periodSelects.nth(0).selectOption("2025");
    await expect(page.locator(".dashboard-summary-bar")).toContainText(/2025/);

    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
});
