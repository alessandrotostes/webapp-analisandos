import { describe, expect, it } from "vitest";
import {
  computeFinancialSummary,
  computeSupervisionWeeks,
  getPreviousMonthName,
  getZenklubCyclePeriodLabel,
} from "../financialMetrics";
import type { Patient, Session } from "../../types";

const samplePatients: Patient[] = [
  { id: "p1", name: "Ana", origin: "particular", format: "online", defaultRate: 200, status: "active" },
  { id: "p2", name: "Bruno", origin: "social_clinic", format: "presencial", defaultRate: 120, status: "active" },
  { id: "p3", name: "Carla", origin: "integrando_ser", format: "online", defaultRate: 100, status: "active" },
];

describe("financialMetrics — invariantes financeiras", () => {
  it("getPreviousMonthName e getZenklubCyclePeriodLabel lidam com virada de ano", () => {
    expect(getPreviousMonthName("JANEIRO")).toBe("DEZEMBRO");
    expect(getPreviousMonthName("MARÇO")).toBe("FEVEREIRO");
    expect(getPreviousMonthName("")).toBe("");
    expect(getZenklubCyclePeriodLabel(2026, "JANEIRO")).toBe("24/12/2025 a 23/01/2026");
  });

  it("computeSupervisionWeeks sempre soma R$ 360,00 em qualquer mês (4 ou 5 sextas)", () => {
    for (let month = 1; month <= 12; month++) {
      const weeks = computeSupervisionWeeks(2026, month, {});
      expect(weeks.length).toBeGreaterThanOrEqual(4);
      expect(weeks.length).toBeLessThanOrEqual(5);
      const total = weeks.reduce((sum, w) => sum + w.value, 0);
      expect(total).toBeCloseTo(360, 5);
    }
  });

  it("invariantes: faturado === recebido + pendente e salarioLiquido === bruto - repasses", () => {
    const sessions: Session[] = [
      { id: "s1", patientName: "Ana", date: "2026-11-05", duration: 1, modality: "ONLINE", sessionValue: 200, isPaid: true },
      { id: "s2", patientName: "Bruno", date: "2026-11-08", duration: 1, modality: "PRESENCIAL", sessionValue: 120, isPaid: false },
      { id: "s3", patientName: "Carla", date: "2026-11-10", duration: 1, modality: "ONLINE", sessionValue: 100, isPaid: true, patientType: "integrando_ser" },
    ];

    const summary = computeFinancialSummary({
      patients: samplePatients,
      allSessions: sessions,
      selectedYear: 2026,
      selectedMonth: "NOVEMBRO",
      supervisionWeeksStatus: {},
      now: new Date(2026, 10, 20),
    });

    expect(summary.totalMetrics.faturado).toBe(summary.totalMetrics.recebido + summary.totalMetrics.pendente);
    expect(summary.salarioLiquidoPrevisto).toBeCloseTo(summary.salaryMetrics.faturado - summary.salaryTotalRepasses, 5);
    expect(summary.salarioLiquidoRecebido).toBeCloseTo(summary.salaryMetrics.recebido - summary.salaryTotalRepasses, 5);
    expect(summary.annualLiquido).toBeCloseTo(summary.annualBruto - summary.annualRepasses, 5);
    expect(summary.integrandoTotalRepasse).toBe(25);
    expect(summary.presencialTotalRent).toBe(30);
  });

  it("invariante de corte: a partir de dez/2026 integrandoRows fica sempre vazio", () => {
    const sessions: Session[] = [
      { id: "s1", patientName: "Carla", date: "2026-12-10", duration: 1, modality: "ONLINE", sessionValue: 100, isPaid: true, patientType: "integrando_ser" },
    ];

    const summary = computeFinancialSummary({
      patients: samplePatients,
      allSessions: sessions,
      selectedYear: 2026,
      selectedMonth: "DEZEMBRO",
      supervisionWeeksStatus: {},
      now: new Date(2026, 11, 20),
    });

    expect(summary.isFromDecember2026Onwards).toBe(true);
    expect(summary.integrandoRows).toEqual([]);
    expect(summary.integrandoTotalRepasse).toBe(0);
  });
});
