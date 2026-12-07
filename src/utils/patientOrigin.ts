import type { Patient, RateReadjustment, Session } from '../types';

export const INTEGRANDO_SER_CUTOFF_DATE = '2026-12-01';

const MONTH_NAME_TO_NUMBER: Record<string, number> = {
  JANEIRO: 1,
  FEVEREIRO: 2,
  'MARÇO': 3,
  ABRIL: 4,
  MAIO: 5,
  JUNHO: 6,
  JULHO: 7,
  AGOSTO: 8,
  SETEMBRO: 9,
  OUTUBRO: 10,
  NOVEMBRO: 11,
  DEZEMBRO: 12,
};

const VALID_PATIENT_TYPES = new Set([
  'particular',
  'social_clinic',
  'zenklub',
  'integrando_ser',
  'training_student',
  'supervision',
]);

export function isDateFromDecember2026Onwards(dateStr?: string): boolean {
  return !!dateStr && dateStr >= INTEGRANDO_SER_CUTOFF_DATE;
}

export function isPeriodFromDecember2026Onwards(selectedYear: number, selectedMonth: string): boolean {
  if (selectedYear > 2026) return true;
  if (selectedYear < 2026) return false;
  if (!selectedMonth) {
    // "Ano Inteiro" em 2026: usa o mês atual do sistema como referência (dez/2026 em diante = true)
    const now = new Date();
    return now.getFullYear() > 2026 || (now.getFullYear() === 2026 && now.getMonth() + 1 >= 12);
  }
  const monthNum = MONTH_NAME_TO_NUMBER[selectedMonth] || 1;
  return monthNum >= 12;
}

export function getEffectivePatientOrigin(
  patient: Patient,
  isFromDec2026Onwards: boolean
): Patient['origin'] {
  if (isFromDec2026Onwards) {
    return patient.origin === 'integrando_ser' ? 'social_clinic' : patient.origin;
  }
  if (
    patient.origin === 'social_clinic' &&
    patient.previousOrigin === 'integrando_ser' &&
    patient.originChangedAt === INTEGRANDO_SER_CUTOFF_DATE
  ) {
    return 'integrando_ser';
  }
  return patient.origin;
}

export function getEffectiveSessionPatientType(
  session: Session,
  patient?: Patient
): string {
  const isFromDec2026 = isDateFromDecember2026Onwards(session.date);
  const rawType =
    session.patientType ||
    (VALID_PATIENT_TYPES.has(session.modality) ? session.modality : undefined) ||
    (patient ? getEffectivePatientOrigin(patient, isFromDec2026) : 'particular');

  if (isFromDec2026 && rawType === 'integrando_ser') {
    return 'social_clinic';
  }
  return rawType;
}

export function getLatestActiveReadjustmentRate(
  readjustments: RateReadjustment[] | undefined,
  referenceDateStr: string
): number | null {
  if (!readjustments || readjustments.length === 0 || !referenceDateStr) return null;
  const applicable = readjustments
    .filter(r => !!r.date && r.date <= referenceDateStr && Number.isFinite(r.value))
    .sort((a, b) => b.date.localeCompare(a.date));
  return applicable.length > 0 ? applicable[0].value : null;
}

export function getEffectivePatientRateForDate(
  patient: Patient | undefined,
  dateStr?: string
): number {
  if (!patient) return 150;
  const targetDate = dateStr || new Date().toISOString().split('T')[0];
  const readjustments = patient.rateReadjustments || [];
  if (readjustments.length === 0) {
    return patient.defaultRate;
  }

  const activeRate = getLatestActiveReadjustmentRate(readjustments, targetDate);
  if (activeRate !== null) {
    return activeRate;
  }

  // Data anterior a todos os reajustes cadastrados: usa o valor inicial (se houver) ou defaultRate
  return patient.initialRate !== undefined ? patient.initialRate : patient.defaultRate;
}
