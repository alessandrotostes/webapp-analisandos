import type { Patient, Session } from '../types';

export interface PatientSupervisionMetrics {
  patient: Patient;
  firstSessionDate: string;
  lastSupervisionDate: string | null;
  supervisionsCount: number;
  monthsInAnalysis: number;
  monthsWithoutSupervision: number;
  waitingSinceDate: string;
}

export interface MonthlySupervisionPick {
  rank: 1 | 2;
  metrics: PatientSupervisionMetrics;
  alreadyDoneInMonth: string | null;
}

export interface MonthlySupervisionBlock {
  year: number;
  monthIndex: number;
  monthKey: string;
  label: string;
  picks: MonthlySupervisionPick[];
}

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const MONTH_NAME_TO_INDEX: Record<string, number> = {
  JANEIRO: 0,
  FEVEREIRO: 1,
  'MARÇO': 2,
  ABRIL: 3,
  MAIO: 4,
  JUNHO: 5,
  JULHO: 6,
  AGOSTO: 7,
  SETEMBRO: 8,
  OUTUBRO: 9,
  NOVEMBRO: 10,
  DEZEMBRO: 11,
};

export function formatDateBr(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
}

export function diffMonths(fromDateStr: string, toDateStr: string): number {
  if (!fromDateStr || !toDateStr) return 0;
  const [fy, fm, fd] = fromDateStr.split('-').map(Number);
  const [ty, tm, td] = toDateStr.split('-').map(Number);
  if (!fy || !fm || !ty || !tm) return 0;
  let months = (ty - fy) * 12 + (tm - fm);
  if (td < fd) months -= 1;
  return Math.max(0, months);
}

export function formatDurationMonths(totalMonths: number): string {
  if (totalMonths <= 0) return 'menos de 1 mês';
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (years === 0) return `${months} ${months === 1 ? 'mês' : 'meses'}`;
  if (months === 0) return `${years} ${years === 1 ? 'ano' : 'anos'}`;
  return `${years} ${years === 1 ? 'ano' : 'anos'} e ${months} ${months === 1 ? 'mês' : 'meses'}`;
}

export function addMonthsToMonthKey(monthKey: string, monthsToAdd: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const total = y * 12 + (m - 1) + monthsToAdd;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function computePatientSupervisionMetrics(
  patients: Patient[],
  sessions: Session[],
  todayStr: string,
): PatientSupervisionMetrics[] {
  const eligible = patients.filter((p) => p.status === 'active' && p.origin !== 'supervision');

  return eligible.map((p) => {
    let firstSessionDate = p.firstSessionDate || '';
    if (!firstSessionDate) {
      const pSessions = sessions
        .filter((s) => s.patientName === p.name && s.date && (!s.isCancelled || s.isCharged))
        .sort((a, b) => a.date.localeCompare(b.date));
      firstSessionDate = pSessions[0]?.date || '';
    }

    const sortedSups = [...(p.supervisions || [])]
      .filter((s) => !!s.date)
      .sort((a, b) => b.date.localeCompare(a.date));

    const lastSupervisionDate = sortedSups[0]?.date || null;
    const supervisionsCount = sortedSups.length;
    const waitingSinceDate = lastSupervisionDate || firstSessionDate || todayStr;

    return {
      patient: p,
      firstSessionDate,
      lastSupervisionDate,
      supervisionsCount,
      monthsInAnalysis: firstSessionDate ? diffMonths(firstSessionDate, todayStr) : 0,
      monthsWithoutSupervision: waitingSinceDate ? diffMonths(waitingSinceDate, todayStr) : 0,
      waitingSinceDate,
    };
  });
}

export function buildMonthlySupervisionSchedule(
  patientMetrics: PatientSupervisionMetrics[],
  selectedYear: number,
  selectedMonth: string,
): MonthlySupervisionBlock[] {
  const startMonthIdx = selectedMonth
    ? (MONTH_NAME_TO_INDEX[selectedMonth] ?? new Date().getMonth())
    : new Date().getMonth();

  const simulated = patientMetrics.map((m) => ({
    ...m,
    simLastSup: m.lastSupervisionDate,
    simCount: m.supervisionsCount,
  }));

  const monthsPlan: MonthlySupervisionBlock[] = [];

  for (let offset = 0; offset < 3; offset++) {
    const totalMonths = selectedYear * 12 + startMonthIdx + offset;
    const year = Math.floor(totalMonths / 12);
    const monthIndex = totalMonths % 12;
    const mm = String(monthIndex + 1).padStart(2, '0');
    const monthKey = `${year}-${mm}`;
    const monthRefDate = `${year}-${mm}-01`;

    const alreadyDoneCandidates = simulated
      .filter((item) =>
        (item.patient.supervisions || []).some((s) => s.date && s.date.startsWith(monthKey)),
      )
      .sort((a, b) => a.patient.name.localeCompare(b.patient.name));

    const alreadyDoneIds = new Set(alreadyDoneCandidates.map((item) => item.patient.id || item.patient.name));

    const rankedRemaining = simulated
      .filter((item) => !alreadyDoneIds.has(item.patient.id || item.patient.name))
      .sort((a, b) => {
        const isDeferred = (item: typeof a) => {
          const manualSkip = item.patient.skippedSupervisionMonth;
          if (manualSkip && monthKey >= manualSkip) {
            const wasDoneAfterManualSkip = !!item.simLastSup && item.simLastSup.slice(0, 7) >= manualSkip;
            if (!wasDoneAfterManualSkip && monthKey < addMonthsToMonthKey(manualSkip, 12)) {
              return true;
            }
          }

          const skippedMonth = item.patient.lastSuggestedSupervisionMonth;
          if (!skippedMonth || skippedMonth >= monthKey) return false;
          const wasDoneInOrAfterSkipped = !!item.simLastSup && item.simLastSup.slice(0, 7) >= skippedMonth;
          if (wasDoneInOrAfterSkipped) return false;
          const deferredUntil = addMonthsToMonthKey(skippedMonth, 12);
          return monthKey < deferredUntil;
        };

        const aDeferred = isDeferred(a) ? 1 : 0;
        const bDeferred = isDeferred(b) ? 1 : 0;
        if (aDeferred !== bDeferred) return aDeferred - bDeferred;

        if (aDeferred === 1 && bDeferred === 1) {
          const aSkip = a.patient.skippedSupervisionMonth || a.patient.lastSuggestedSupervisionMonth || '';
          const bSkip = b.patient.skippedSupervisionMonth || b.patient.lastSuggestedSupervisionMonth || '';
          if (aSkip !== bSkip) return aSkip.localeCompare(bSkip);
        }

        const aWait = a.simLastSup || a.firstSessionDate || '9999-12-31';
        const bWait = b.simLastSup || b.firstSessionDate || '9999-12-31';
        if (aWait !== bWait) return aWait.localeCompare(bWait);

        const aNever = a.simCount === 0 ? 0 : 1;
        const bNever = b.simCount === 0 ? 0 : 1;
        if (aNever !== bNever) return aNever - bNever;

        const aFirst = a.firstSessionDate || '9999-12-31';
        const bFirst = b.firstSessionDate || '9999-12-31';
        if (aFirst !== bFirst) return aFirst.localeCompare(bFirst);

        if (a.simCount !== b.simCount) return a.simCount - b.simCount;
        return a.patient.name.localeCompare(b.patient.name);
      });

    const remainingSlots = Math.max(0, 2 - alreadyDoneCandidates.length);
    const chosen = [...alreadyDoneCandidates, ...rankedRemaining.slice(0, remainingSlots)];

    chosen.forEach((item) => {
      if (!item.simLastSup || item.simLastSup < monthRefDate) {
        item.simLastSup = monthRefDate;
      }
      if (!alreadyDoneIds.has(item.patient.id || item.patient.name)) {
        item.simCount += 1;
      }
    });

    monthsPlan.push({
      year,
      monthIndex,
      monthKey,
      label: `${MONTH_NAMES[monthIndex]} / ${year}`,
      picks: chosen.map((item, idx) => {
        const doneInMonth = (item.patient.supervisions || []).find(
          (s) => s.date && s.date.startsWith(monthKey),
        );
        return {
          rank: (idx + 1) as 1 | 2,
          metrics: item,
          alreadyDoneInMonth: doneInMonth?.date || null,
        };
      }),
    });
  }

  return monthsPlan;
}
