// src/utils/financialMetrics.ts
// Cálculos financeiros puros (Zenklub, repasses, salário líquido, métricas anuais e saldo semanal).
import type { Patient, Session } from "../types";
import { getEffectiveSessionPatientType, isPeriodFromDecember2026Onwards } from "./patientOrigin";

export const MONTHS_LIST = [
  "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO",
  "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO",
] as const;

const MONTH_NUM_MAP: Record<string, number> = {
  JANEIRO: 1, FEVEREIRO: 2, "MARÇO": 3, ABRIL: 4,
  MAIO: 5, JUNHO: 6, JULHO: 7, AGOSTO: 8,
  SETEMBRO: 9, OUTUBRO: 10, NOVEMBRO: 11, DEZEMBRO: 12,
};

const MONTH_STR_MAP: Record<string, string> = {
  JANEIRO: "01", FEVEREIRO: "02", "MARÇO": "03", ABRIL: "04",
  MAIO: "05", JUNHO: "06", JULHO: "07", AGOSTO: "08",
  SETEMBRO: "09", OUTUBRO: "10", NOVEMBRO: "11", DEZEMBRO: "12",
};

function formatYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getPreviousMonthName(selectedMonth: string): string {
  if (!selectedMonth) return "";
  const prevMonths = [
    "DEZEMBRO", "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL",
    "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO",
  ];
  const m = MONTH_NUM_MAP[selectedMonth] || 1;
  return prevMonths[m - 1];
}

export function getZenklubCycleBounds(year: number, monthName: string) {
  const m = MONTH_NUM_MAP[monthName] || 1;
  const endMonthIndex = m;
  const endYear = year;
  let startMonthIndex = m - 1;
  let startYear = year;
  if (startMonthIndex === 0) {
    startMonthIndex = 12;
    startYear = year - 1;
  }
  return {
    monthNum: m,
    startStr: `${startYear}-${String(startMonthIndex).padStart(2, "0")}-24`,
    endStr: `${endYear}-${String(endMonthIndex).padStart(2, "0")}-23`,
    label: `24/${String(startMonthIndex).padStart(2, "0")}/${startYear} a 23/${String(endMonthIndex).padStart(2, "0")}/${endYear}`,
  };
}

export function getZenklubCyclePeriodLabel(selectedYear: number, selectedMonth: string): string {
  if (!selectedMonth) return "";
  return getZenklubCycleBounds(selectedYear, selectedMonth).label;
}

export function computeSupervisionWeeks(
  selectedYear: number,
  monthNum: number,
  supervisionWeeksStatus: Record<string, { isPaid?: boolean; isCancelled?: boolean }>
) {
  const daysInMonth = new Date(selectedYear, monthNum, 0).getDate();
  const fridays: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(selectedYear, monthNum - 1, day, 12, 0, 0);
    if (d.getDay() === 5) {
      fridays.push(`${selectedYear}-${String(monthNum).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
    }
  }
  const perWeekValue = fridays.length > 0 ? 360.0 / fridays.length : 90.0;
  return fridays.map((dateStr) => {
    const st = supervisionWeeksStatus[dateStr] || {};
    return {
      date: dateStr,
      value: perWeekValue,
      isPaid: !!st.isPaid,
      isCancelled: !!st.isCancelled,
    };
  });
}

export interface FinancialSummaryInput {
  patients: Patient[];
  allSessions: Session[];
  selectedYear: number;
  selectedMonth: string;
  supervisionWeeksStatus: Record<string, { isPaid?: boolean; isCancelled?: boolean }>;
  now?: Date;
}

export function computeFinancialSummary(input: FinancialSummaryInput) {
  const { patients, allSessions, selectedYear, selectedMonth, supervisionWeeksStatus } = input;
  const today = input.now ?? new Date();
  const todayStr = formatYMD(today);

  const zenklubPatientNames = new Set(patients.filter((p) => p.origin === "zenklub").map((p) => p.name));

  const getSessionValue = (s: Session) => {
    if (s.sessionValue !== undefined && s.sessionValue !== null) return s.sessionValue;
    const p = patients.find((pat) => pat.name === s.patientName);
    return p ? p.defaultRate : Number(s.paymentInfo) || 150;
  };

  const getZenklubSumForDashboard = (year: number, monthName: string) => {
    const bounds = getZenklubCycleBounds(year, monthName);
    if (year > 2026 || (year === 2026 && bounds.monthNum >= 10)) return 0;

    const cycleSessions = allSessions.filter((s) => {
      const isZenklub =
        s.patientType === "zenklub" ||
        (s.patientType === undefined && (zenklubPatientNames.has(s.patientName) || s.modality === "zenklub"));
      return isZenklub && s.date >= bounds.startStr && s.date <= bounds.endStr && s.date <= todayStr;
    });

    return cycleSessions.reduce((sum, s) => {
      const p = patients.find((pat) => pat.name === s.patientName);
      const rate = p ? p.defaultRate : Number(s.paymentInfo) || 0;
      const value = s.sessionValue !== undefined ? s.sessionValue : rate;
      return sum + value;
    }, 0);
  };

  const zenklubTotalFaturado = selectedMonth ? getZenklubSumForDashboard(selectedYear, selectedMonth) : 0;
  const zenklubCyclePeriodLabel = getZenklubCyclePeriodLabel(selectedYear, selectedMonth);

  const zenklubSessionsForDetail = (() => {
    if (!selectedMonth) return [];
    const bounds = getZenklubCycleBounds(selectedYear, selectedMonth);
    return allSessions
      .filter((s) => {
        const isZenklub =
          s.patientType === "zenklub" ||
          (s.patientType === undefined && (zenklubPatientNames.has(s.patientName) || s.modality === "zenklub"));
        return isZenklub && s.date >= bounds.startStr && s.date <= bounds.endStr && s.date <= todayStr;
      })
      .map((s) => {
        const p = patients.find((pat) => pat.name === s.patientName);
        const rate = p ? p.defaultRate : Number(s.paymentInfo) || 0;
        const value = s.sessionValue !== undefined ? s.sessionValue : rate;
        return { patientName: s.patientName, date: s.date, value };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  })();

  const selectedMonthNum = selectedMonth ? MONTH_STR_MAP[selectedMonth] : undefined;
  const selectedMonthPrefix = selectedMonthNum ? `${selectedYear}-${selectedMonthNum}` : null;

  const nonZenklubMonthSessions = allSessions.filter((s) => {
    const isBeforeOct2026 = !s.date || s.date < "2026-10-01";
    const isZenklub =
      isBeforeOct2026 &&
      (s.patientType === "zenklub" ||
        (s.patientType === undefined && (zenklubPatientNames.has(s.patientName) || s.modality === "zenklub")));
    if (isZenklub) return false;
    return selectedMonthPrefix ? Boolean(s.date && s.date.startsWith(selectedMonthPrefix) && (!s.isCancelled || s.isCharged)) : false;
  });

  const totalMetrics = {
    faturado: nonZenklubMonthSessions.reduce((sum, s) => sum + getSessionValue(s), 0),
    recebido: nonZenklubMonthSessions
      .filter((s) => s.isPaid === true || s.isPackage === true)
      .reduce((sum, s) => sum + getSessionValue(s), 0),
    pendente: nonZenklubMonthSessions
      .filter((s) => s.isPaid !== true && !s.isPackage)
      .reduce((sum, s) => sum + getSessionValue(s), 0),
  };

  const currentRepasseMonthName = selectedMonth || MONTHS_LIST[today.getMonth()];
  const monthNumForRepasse = MONTH_STR_MAP[currentRepasseMonthName];
  const isFromDecember2026Onwards = isPeriodFromDecember2026Onwards(selectedYear, selectedMonth);

  const repasseSessions = allSessions.filter((s) => {
    const [yearStr, monthStr] = s.date.split("-");
    return Number(yearStr) === selectedYear && monthStr === monthNumForRepasse;
  });

  const integrandoRows = isFromDecember2026Onwards
    ? []
    : (() => {
        const grouped = new Map<string, { date: string; value: number; discount: number }[]>();
        repasseSessions.forEach((s) => {
          if (s.isCancelled && !s.isCharged) return;
          const matchedPatient = patients.find((pat) => pat.name === s.patientName);
          if (getEffectiveSessionPatientType(s, matchedPatient) !== "integrando_ser") return;
          const value =
            s.sessionValue !== undefined
              ? s.sessionValue
              : matchedPatient
                ? matchedPatient.defaultRate
                : Number(s.paymentInfo) || 0;
          const discount = value * 0.25;
          const list = grouped.get(s.patientName) || [];
          list.push({ date: s.date, value, discount });
          grouped.set(s.patientName, list);
        });

        return Array.from(grouped.entries())
          .map(([name, rawSessions]) => {
            const sessions = rawSessions.sort((a, b) => a.date.localeCompare(b.date));
            return {
              name,
              sessionsCount: sessions.length,
              gross: sessions.reduce((sum, s) => sum + s.value, 0),
              repasse: sessions.reduce((sum, s) => sum + s.discount, 0),
              sessions,
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));
      })();

  const integrandoTotalSessions = integrandoRows.reduce((sum, r) => sum + r.sessionsCount, 0);
  const integrandoTotalGross = integrandoRows.reduce((sum, r) => sum + r.gross, 0);
  const integrandoTotalRepasse = integrandoRows.reduce((sum, r) => sum + r.repasse, 0);

  const presencialRows = patients
    .filter((p) => p.format === "presencial")
    .map((p) => {
      const pSessions = repasseSessions.filter(
        (s) => s.patientName === p.name && (!s.isCancelled || s.isCharged) && (s.modality || "").toLowerCase() === "presencial"
      );
      const sessions = pSessions
        .map((s) => {
          const value = s.sessionValue !== undefined ? s.sessionValue : p.defaultRate;
          const discount = s.isRentCancelled ? 0.0 : 30.0;
          return {
            id: s.id,
            date: s.date,
            value,
            discount,
            isRentCancelled: s.isRentCancelled || false,
            isRentPaid: s.isRentPaid || false,
          };
        })
        .sort((a, b) => a.date.localeCompare(b.date));

      const gross = sessions.reduce((sum, s) => sum + s.value, 0);
      const rent = sessions.reduce((sum, s) => sum + s.discount, 0);
      return {
        name: p.name,
        sessionsCount: sessions.length,
        gross,
        rent,
        netTotal: gross - rent,
        sessions,
      };
    })
    .filter((r) => r.sessionsCount > 0);

  const presencialTotalSessions = presencialRows.reduce((sum, r) => sum + r.sessionsCount, 0);
  const presencialTotalRent = presencialRows.reduce((sum, r) => sum + r.rent, 0);
  const presencialTotalRentPaid = presencialRows.reduce(
    (sum, r) =>
      sum + r.sessions.filter((s) => !s.isRentCancelled && s.isRentPaid).reduce((sSum, s) => sSum + s.discount, 0),
    0
  );
  const presencialTotalNet = presencialRows.reduce((sum, r) => sum + r.netTotal, 0);

  const privateRows = patients
    .filter((p) => p.origin === "particular" && p.format === "online")
    .map((p) => {
      const sessionsCount = repasseSessions.filter(
        (s) => s.patientName === p.name && (!s.isCancelled || s.isCharged)
      ).length;
      const rate = p.defaultRate;
      return { name: p.name, sessionsCount, rate, gross: sessionsCount * rate };
    })
    .filter((r) => r.sessionsCount > 0);

  const supervisionWeeks = computeSupervisionWeeks(
    selectedYear,
    Number(monthNumForRepasse || "10"),
    supervisionWeeksStatus
  );

  const privateTotalSessions = privateRows.reduce((sum, r) => sum + r.sessionsCount, 0);
  const privateTotalSupervision =
    privateTotalSessions > 0 ? supervisionWeeks.filter((w) => !w.isCancelled).reduce((sum, w) => sum + w.value, 0) : 0.0;
  const privateTotalGross = privateRows.reduce((sum, r) => sum + r.gross, 0);
  const privateTotalNet = privateTotalGross - privateTotalSupervision;

  const supervisionTarget = 360.0;
  const privateActivePatients = patients.filter(
    (p) => p.origin === "particular" && p.status === "active" && p.format === "online"
  );
  const privateSessionsCount = repasseSessions.filter((s) => {
    const p = patients.find((pat) => pat.name === s.patientName);
    return p?.origin === "particular" && p?.status === "active" && p?.format === "online" && (!s.isCancelled || s.isCharged);
  }).length;
  const suggestedSavePerSession = privateSessionsCount > 0 ? supervisionTarget / privateSessionsCount : 0;
  const suggestedSavePerPatientMonthly =
    privateActivePatients.length > 0 ? supervisionTarget / privateActivePatients.length : 0;
  const suggestedSavePerSessionAssumingFour =
    privateActivePatients.length > 0 ? supervisionTarget / privateActivePatients.length / 4 : 0;

  const salaryMonth = selectedMonth || MONTHS_LIST[today.getMonth()];
  const salaryMetrics = { faturado: totalMetrics.faturado, recebido: totalMetrics.recebido };
  const salaryTotalRepasses = integrandoTotalRepasse + presencialTotalRent + privateTotalSupervision;
  const salarioLiquidoPrevisto = salaryMetrics.faturado - salaryTotalRepasses;
  const salarioLiquidoRecebido = salaryMetrics.recebido - salaryTotalRepasses;

  const activeMonthIndex = MONTHS_LIST.indexOf(salaryMonth as (typeof MONTHS_LIST)[number]);
  const monthsSlice = MONTHS_LIST.slice(0, activeMonthIndex + 1);

  const annualRepasses = (() => {
    let totalIntegrandoRepasse = 0;
    let totalPresencialRent = 0;
    let totalPrivateSupervision = 0;

    monthsSlice.forEach((_, mIdx) => {
      const mNum = String(mIdx + 1).padStart(2, "0");
      const mSessions = allSessions.filter((s) => {
        const [yearStr, monthStr] = s.date.split("-");
        return Number(yearStr) === selectedYear && monthStr === mNum;
      });

      const isMonthFromDec2026 = selectedYear > 2026 || (selectedYear === 2026 && mIdx + 1 >= 12);
      if (!isMonthFromDec2026) {
        mSessions.forEach((s) => {
          if (s.isCancelled && !s.isCharged) return;
          const matchedPatient = patients.find((pat) => pat.name === s.patientName);
          if (getEffectiveSessionPatientType(s, matchedPatient) !== "integrando_ser") return;
          const val =
            s.sessionValue !== undefined
              ? s.sessionValue
              : matchedPatient
                ? matchedPatient.defaultRate
                : Number(s.paymentInfo) || 0;
          totalIntegrandoRepasse += val * 0.25;
        });
      }

      patients
        .filter((p) => p.format === "presencial")
        .forEach((p) => {
          mSessions
            .filter(
              (s) => s.patientName === p.name && (!s.isCancelled || s.isCharged) && (s.modality || "").toLowerCase() === "presencial"
            )
            .forEach((s) => {
              if (!s.isRentCancelled) totalPresencialRent += 30.0;
            });
        });

      const hasPrivateOnline = patients
        .filter((p) => p.origin === "particular" && p.format === "online")
        .some((p) => mSessions.some((s) => s.patientName === p.name && (!s.isCancelled || s.isCharged)));
      if (hasPrivateOnline) totalPrivateSupervision += 360.0;
    });

    return totalIntegrandoRepasse + totalPresencialRent + totalPrivateSupervision;
  })();

  const annualBruto = (() => {
    const monthsToIncludeNums = new Set(monthsSlice.map((m) => MONTH_STR_MAP[m]));
    const nonZenklubPaid = allSessions
      .filter((s) => {
        if (!s.date) return false;
        const [yearStr, monthStr] = s.date.split("-");
        const isBeforeOct2026 = s.date < "2026-10-01";
        const isZenklub =
          isBeforeOct2026 &&
          (s.patientType === "zenklub" ||
            (s.patientType === undefined && (zenklubPatientNames.has(s.patientName) || s.modality === "zenklub")));
        if (isZenklub) return false;
        return (
          Number(yearStr) === selectedYear &&
          monthsToIncludeNums.has(monthStr) &&
          (s.isPaid === true || s.isPackage === true) &&
          (!s.isCancelled || s.isCharged)
        );
      })
      .reduce((sum, s) => sum + getSessionValue(s), 0);

    let zenklubAnnualSum = 0;
    monthsSlice.forEach((mName) => {
      const sum = getZenklubSumForDashboard(selectedYear, mName);
      const mNum = MONTH_STR_MAP[mName] || "01";
      const paymentDateStr = `${selectedYear}-${mNum}-06`;
      if (todayStr >= paymentDateStr && sum > 0) zenklubAnnualSum += sum;
    });

    return nonZenklubPaid + zenklubAnnualSum;
  })();

  const annualLiquido = annualBruto - annualRepasses;
  const previousMonthName = getPreviousMonthName(selectedMonth);

  const weekSessionsToReceive = (() => {
    const day = today.getDay();
    const saturdayStart = new Date(today);
    const diffToSaturday = day === 6 ? 0 : day === 0 ? -1 : -(day + 1);
    saturdayStart.setDate(today.getDate() + diffToSaturday);
    saturdayStart.setHours(0, 0, 0, 0);

    const saturdayEnd = new Date(saturdayStart);
    saturdayEnd.setDate(saturdayStart.getDate() + 7);
    saturdayEnd.setHours(23, 59, 59, 999);

    const startStr = formatYMD(saturdayStart);
    const endStr = formatYMD(saturdayEnd);
    const currentYear = today.getFullYear();
    const m = MONTH_NUM_MAP[selectedMonth] || 1;
    let prevM = m - 1;
    let prevYear = currentYear;
    if (prevM === 0) {
      prevM = 12;
      prevYear = currentYear - 1;
    }
    const prevMonthPrefix = `${prevYear}-${String(prevM).padStart(2, "0")}`;
    const currentMonthPrefix = `${currentYear}-${String(m).padStart(2, "0")}`;

    return allSessions
      .filter((s) => {
        const isBeforeOct2026 = !s.date || s.date < "2026-10-01";
        const isZenklub =
          isBeforeOct2026 &&
          (s.patientType === "zenklub" || (s.patientType === undefined && zenklubPatientNames.has(s.patientName)));
        if (isZenklub) return false;
        if (s.isCancelled && !s.isCharged) return false;
        if (s.isPaid === true || s.isPackage) return false;
        const isPrevMonth = s.date.startsWith(prevMonthPrefix);
        const isWeekVigente = s.date >= startStr && s.date <= endStr && s.date.startsWith(currentMonthPrefix);
        return isPrevMonth || isWeekVigente;
      })
      .map((s) => {
        const p = patients.find((pat) => pat.name === s.patientName);
        const rate = p ? p.defaultRate : Number(s.paymentInfo) || 150;
        const value = s.sessionValue !== undefined ? s.sessionValue : rate;
        const sMonth = Number(s.date.split("-")[1]);
        const type: "vigente" | "anterior" = sMonth === m ? "vigente" : "anterior";
        return { id: s.id, patientName: s.patientName, date: s.date, value, type };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  })();

  const weekSessionsTotal = weekSessionsToReceive.reduce((sum, s) => sum + s.value, 0);

  return {
    zenklubTotalFaturado,
    zenklubCyclePeriodLabel,
    zenklubSessionsForDetail,
    totalMetrics,
    currentRepasseMonthName,
    isFromDecember2026Onwards,
    integrandoRows,
    integrandoTotalSessions,
    integrandoTotalGross,
    integrandoTotalRepasse,
    presencialRows,
    presencialTotalSessions,
    presencialTotalRent,
    presencialTotalRentPaid,
    presencialTotalNet,
    privateRows,
    supervisionWeeks,
    privateTotalSessions,
    privateTotalSupervision,
    privateTotalGross,
    privateTotalNet,
    supervisionTarget,
    privateActivePatients,
    privateSessionsCount,
    suggestedSavePerSession,
    suggestedSavePerPatientMonthly,
    suggestedSavePerSessionAssumingFour,
    salaryMonth,
    salaryMetrics,
    salaryTotalRepasses,
    salarioLiquidoPrevisto,
    salarioLiquidoRecebido,
    annualRepasses,
    annualBruto,
    annualLiquido,
    previousMonthName,
    weekSessionsToReceive,
    weekSessionsTotal,
  };
}
