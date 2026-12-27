import { useEffect } from "react";

/** Notifica a persistência dos pacientes sugeridos para supervisão no mês atual. */
export function useMarkSupervisionSuggested(
  idsToMark: string[],
  currentMonthKey: string,
  onMark?: (patientIds: string[], monthKey: string) => void
): void {
  const idsKey = idsToMark.join(",");
  useEffect(() => {
    if (!onMark || !idsKey) return;
    onMark(idsKey.split(","), currentMonthKey);
  }, [idsKey, currentMonthKey, onMark]);
}
