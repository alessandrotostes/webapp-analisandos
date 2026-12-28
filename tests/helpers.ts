import { expect, type Page } from "@playwright/test";

export interface MockAppOptions {
  activeTab?: "dashboard" | "patients" | "transfers" | "supervision";
  theme?: "light" | "dark";
  hideValues?: boolean;
}

/**
 * Inicializa o app em modo autenticado usando o mock leve do Firebase (window.__E2E_MOCK__)
 * com estado determinístico de localStorage.
 */
export async function openAuthenticatedApp(page: Page, opts: MockAppOptions = {}) {
  const { activeTab = "dashboard", theme = "light", hideValues = false } = opts;
  await page.addInitScript(
    ({ tab, th, hide }) => {
      (window as unknown as { __E2E_MOCK__: boolean }).__E2E_MOCK__ = true;
      localStorage.setItem("active_tab", tab);
      localStorage.setItem("app_theme", th);
      localStorage.setItem("hide_values", String(hide));
    },
    { tab: activeTab, th: theme, hide: hideValues },
  );
  await page.goto("/");
  await expect(page.locator("nav.tab-navigation")).toBeVisible({ timeout: 15_000 });
}

/**
 * Coleta erros de runtime não tratados (pageerror) na página durante o teste.
 */
export function attachPageErrorGuard(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

/**
 * Garante que o layout não apresenta overflow horizontal em desktop ou mobile.
 */
export async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2,
  );
  expect(overflow).toBe(false);
}
