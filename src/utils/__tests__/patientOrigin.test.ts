import { describe, expect, it } from "vitest";
import {
  INTEGRANDO_SER_CUTOFF_DATE,
  getEffectivePatientOrigin,
  getEffectivePatientRateForDate,
  getEffectiveSessionPatientType,
  getLatestActiveReadjustmentRate,
  isDateFromDecember2026Onwards,
  isPeriodFromDecember2026Onwards,
} from "../patientOrigin";
import type { Patient, RateReadjustment, Session } from "../../types";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePatient(o: Partial<Patient> = {}): Patient {
  return {
    id: "p1",
    name: "Paciente Teste",
    origin: "particular",
    format: "online",
    defaultRate: 200,
    status: "active",
    ...o,
  };
}

function makeSession(o: Partial<Session> = {}): Session {
  return {
    id: "s1",
    patientName: "Paciente Teste",
    date: "2026-12-10",
    duration: 1,
    modality: "ONLINE",
    ...o,
  };
}

describe("patientOrigin — regras de corte e reajustes", () => {
  it("isDateFromDecember2026Onwards respeita a data de corte 2026-12-01", () => {
    expect(isDateFromDecember2026Onwards("2026-11-30")).toBe(false);
    expect(isDateFromDecember2026Onwards(INTEGRANDO_SER_CUTOFF_DATE)).toBe(true);
    expect(isDateFromDecember2026Onwards("2027-01-15")).toBe(true);
    expect(isDateFromDecember2026Onwards(undefined)).toBe(false);
  });

  it("isPeriodFromDecember2026Onwards trata anos e meses corretamente", () => {
    expect(isPeriodFromDecember2026Onwards(2025, "DEZEMBRO")).toBe(false);
    expect(isPeriodFromDecember2026Onwards(2026, "NOVEMBRO")).toBe(false);
    expect(isPeriodFromDecember2026Onwards(2026, "DEZEMBRO")).toBe(true);
    expect(isPeriodFromDecember2026Onwards(2027, "JANEIRO")).toBe(true);
  });

  it("getEffectivePatientOrigin migra integrando_ser -> social_clinic a partir de dez/2026 e preserva histórico antes", () => {
    const legacy = makePatient({ origin: "integrando_ser" });
    expect(getEffectivePatientOrigin(legacy, false)).toBe("integrando_ser");
    expect(getEffectivePatientOrigin(legacy, true)).toBe("social_clinic");

    const migrated = makePatient({
      origin: "social_clinic",
      previousOrigin: "integrando_ser",
      originChangedAt: INTEGRANDO_SER_CUTOFF_DATE,
    });
    expect(getEffectivePatientOrigin(migrated, false)).toBe("integrando_ser");
    expect(getEffectivePatientOrigin(migrated, true)).toBe("social_clinic");
  });

  it("getEffectivePatientRateForDate usa initialRate antes do primeiro reajuste e defaultRate sem reajustes", () => {
    expect(getEffectivePatientRateForDate(undefined, "2026-06-01")).toBe(150);

    const noReadj = makePatient({ defaultRate: 180 });
    expect(getEffectivePatientRateForDate(noReadj, "2026-06-01")).toBe(180);

    const withReadj = makePatient({
      defaultRate: 250,
      initialRate: 160,
      rateReadjustments: [
        { id: "r1", date: "2026-03-01", value: 200 },
        { id: "r2", date: "2026-09-01", value: 250 },
      ],
    });
    expect(getEffectivePatientRateForDate(withReadj, "2026-02-15")).toBe(160);
    expect(getEffectivePatientRateForDate(withReadj, "2026-03-01")).toBe(200);
    expect(getEffectivePatientRateForDate(withReadj, "2026-08-31")).toBe(200);
    expect(getEffectivePatientRateForDate(withReadj, "2026-09-01")).toBe(250);
  });

  it("invariante (property-based): a partir de 2026-12-01 nenhuma sessão retorna integrando_ser", () => {
    const rng = mulberry32(42);
    const origins: Patient["origin"][] = [
      "particular",
      "social_clinic",
      "zenklub",
      "integrando_ser",
      "training_student",
      "supervision",
    ];
    for (let i = 0; i < 200; i++) {
      const year = 2026 + Math.floor(rng() * 3);
      const month = year === 2026 ? 12 : 1 + Math.floor(rng() * 12);
      const day = 1 + Math.floor(rng() * 28);
      const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const origin = origins[Math.floor(rng() * origins.length)];
      const session = makeSession({
        date,
        patientType: rng() < 0.5 ? origin : undefined,
      });
      const patient = makePatient({ origin });
      const effective = getEffectiveSessionPatientType(session, patient);
      expect(effective).not.toBe("integrando_ser");
    }
  });

  it("invariante (property-based): getLatestActiveReadjustmentRate independe da ordem do array", () => {
    const rng = mulberry32(2026);
    for (let i = 0; i < 150; i++) {
      const count = 1 + Math.floor(rng() * 8);
      const list: RateReadjustment[] = Array.from({ length: count }, (_, idx) => {
        const m = 1 + Math.floor(rng() * 12);
        const d = 1 + Math.floor(rng() * 28);
        return {
          id: `r-${idx}`,
          date: `2026-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
          value: 100 + idx * 25,
        };
      });
      const refMonth = 1 + Math.floor(rng() * 12);
      const refDate = `2026-${String(refMonth).padStart(2, "0")}-15`;

      const forward = getLatestActiveReadjustmentRate(list, refDate);
      const reversed = getLatestActiveReadjustmentRate([...list].reverse(), refDate);
      // Quando há datas distintas, a ordem não altera o resultado; verifica sempre finitude
      if (new Set(list.map((r) => r.date)).size === list.length) {
        expect(forward).toBe(reversed);
      }
      if (forward !== null) expect(Number.isFinite(forward)).toBe(true);
    }
  });
});
