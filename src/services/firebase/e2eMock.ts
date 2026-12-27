// src/services/firebase/e2eMock.ts
// Store em memória ativada apenas quando window.__E2E_MOCK__ está presente (testes Playwright).
import type { Patient, RentLog, Session } from "../../types";

interface MockStore {
  patients: Patient[];
  sessions: Session[];
  rentLogs: RentLog[];
  supervisionStatuses: Record<string, { isPaid?: boolean; isCancelled?: boolean }>;
  seq: number;
}

function defaultSeed(): MockStore {
  const today = new Date();
  const ym = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  return {
    seq: 100,
    patients: [
      {
        id: "p-1",
        name: "Ana Silva",
        origin: "particular",
        format: "online",
        defaultRate: 220,
        status: "active",
        firstSessionDate: "2025-03-10",
      },
      {
        id: "p-2",
        name: "Bruno Costa",
        origin: "social_clinic",
        previousOrigin: "integrando_ser",
        originChangedAt: "2026-12-01",
        format: "presencial",
        defaultRate: 120,
        status: "active",
        firstSessionDate: "2025-08-05",
      },
      {
        id: "p-3",
        name: "Carla Mendes",
        origin: "zenklub",
        format: "online",
        defaultRate: 180,
        status: "active",
        firstSessionDate: "2026-01-12",
      },
    ],
    sessions: [
      {
        id: "s-1",
        patientName: "Ana Silva",
        date: `${ym}-05`,
        duration: 1,
        modality: "ONLINE",
        sessionValue: 220,
        isPaid: true,
        patientType: "particular",
      },
      {
        id: "s-2",
        patientName: "Bruno Costa",
        date: `${ym}-10`,
        duration: 1,
        modality: "PRESENCIAL",
        sessionValue: 120,
        isPaid: false,
        patientType: "social_clinic",
      },
      {
        id: "s-3",
        patientName: "Carla Mendes",
        date: `${ym}-12`,
        duration: 1,
        modality: "ONLINE",
        sessionValue: 180,
        isPaid: true,
        patientType: "zenklub",
      },
    ],
    rentLogs: [],
    supervisionStatuses: {},
  };
}

export function isE2EMockEnabled(): boolean {
  return typeof window !== "undefined" && Boolean((window as any).__E2E_MOCK__);
}

export function getE2EMockStore(): MockStore {
  const win = window as any;
  if (!win.__E2E_STORE__) {
    win.__E2E_STORE__ = defaultSeed();
  }
  return win.__E2E_STORE__ as MockStore;
}
