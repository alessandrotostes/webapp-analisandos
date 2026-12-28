import { useMemo, useState, useEffect } from 'react';
import type { Patient, Session } from '../../types';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';

interface SupervisionTabProps {
  hideValues?: boolean;
  patients: Patient[];
  sessions: Session[];
  selectedYear: number;
  selectedMonth: string;
  onSelectPatientByName?: (name: string) => void;
  onAddSupervisionForPatient?: (patientId: string, date: string) => Promise<void>;
  onMarkSupervisionSuggested?: (patientIds: string[], monthKey: string) => void;
  onSkipSupervisionForMonth?: (patientId: string, monthKey: string) => Promise<void>;
}

interface PatientSupervisionMetrics {
  patient: Patient;
  firstSessionDate: string;
  lastSupervisionDate: string | null;
  supervisionsCount: number;
  monthsInAnalysis: number;
  monthsWithoutSupervision: number;
  waitingSinceDate: string;
}

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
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

function formatDateBr(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
}

function diffMonths(fromDateStr: string, toDateStr: string): number {
  if (!fromDateStr || !toDateStr) return 0;
  const [fy, fm, fd] = fromDateStr.split('-').map(Number);
  const [ty, tm, td] = toDateStr.split('-').map(Number);
  if (!fy || !fm || !ty || !tm) return 0;
  let months = (ty - fy) * 12 + (tm - fm);
  if (td < fd) months -= 1;
  return Math.max(0, months);
}

function formatDurationMonths(totalMonths: number): string {
  if (totalMonths <= 0) return 'menos de 1 mês';
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (years === 0) return `${months} ${months === 1 ? 'mês' : 'meses'}`;
  if (months === 0) return `${years} ${years === 1 ? 'ano' : 'anos'}`;
  return `${years} ${years === 1 ? 'ano' : 'anos'} e ${months} ${months === 1 ? 'mês' : 'meses'}`;
}

function addMonthsToMonthKey(monthKey: string, monthsToAdd: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const total = y * 12 + (m - 1) + monthsToAdd;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function SupervisionTab({
  hideValues,
  patients,
  sessions,
  selectedYear,
  selectedMonth,
  onSelectPatientByName,
  onAddSupervisionForPatient,
  onMarkSupervisionSuggested,
  onSkipSupervisionForMonth
}: SupervisionTabProps) {
  const [rightSortMode, setRightSortMode] = useState<'by_tenure' | 'by_count' | 'never' | 'longest_wait'>('by_tenure');
  const [rightSearchTerm, setRightSearchTerm] = useState('');
  const [doneModalPatient, setDoneModalPatient] = useState<Patient | null>(null);
  const [doneDate, setDoneDate] = useState<string>('');
  const [savingDone, setSavingDone] = useState(false);

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const currentMonthKey = todayStr.slice(0, 7);

  useEffect(() => {
    if (!doneModalPatient) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingDone) {
        setDoneModalPatient(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [doneModalPatient, savingDone]);

  const handleOpenDoneModal = (patient: Patient) => {
    setDoneModalPatient(patient);
    setDoneDate(todayStr);
  };

  const handleConfirmDone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doneModalPatient?.id || !doneDate || savingDone || !onAddSupervisionForPatient) return;
    setSavingDone(true);
    try {
      await onAddSupervisionForPatient(doneModalPatient.id, doneDate);
      setDoneModalPatient(null);
    } catch {
      // erro tratado no pai
    } finally {
      setSavingDone(false);
    }
  };

  // Pacientes elegíveis para supervisão clínica (ativos e que não são da categoria "supervision")
  const patientMetrics = useMemo<PatientSupervisionMetrics[]>(() => {
    const eligible = patients.filter(p => p.status === 'active' && p.origin !== 'supervision');

    return eligible.map((p) => {
      let firstSessionDate = p.firstSessionDate || '';
      if (!firstSessionDate) {
        const pSessions = sessions
          .filter(s => s.patientName === p.name && s.date && (!s.isCancelled || s.isCharged))
          .sort((a, b) => a.date.localeCompare(b.date));
        firstSessionDate = pSessions[0]?.date || '';
      }

      const sortedSups = [...(p.supervisions || [])]
        .filter(s => !!s.date)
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
        waitingSinceDate
      };
    });
  }, [patients, sessions, todayStr]);

  // Cronograma mensal: próximos 3 meses a partir do mês/ano selecionado, sempre 2 pacientes por mês
  // Prioriza quem está sem supervisão há mais tempo levando em conta o tempo em análise
  const monthlySchedule = useMemo(() => {
    const startMonthIdx = selectedMonth
      ? (MONTH_NAME_TO_INDEX[selectedMonth] ?? new Date().getMonth())
      : new Date().getMonth();

    // Estado simulado de última supervisão para rotação mensal sem repetir o mesmo par todo mês
    const simulated = patientMetrics.map(m => ({
      ...m,
      simLastSup: m.lastSupervisionDate,
      simCount: m.supervisionsCount
    }));

    const monthsPlan: {
      year: number;
      monthIndex: number;
      monthKey: string;
      label: string;
      picks: {
        rank: 1 | 2;
        metrics: PatientSupervisionMetrics;
        alreadyDoneInMonth: string | null;
      }[];
    }[] = [];

    for (let offset = 0; offset < 3; offset++) {
      const totalMonths = selectedYear * 12 + startMonthIdx + offset;
      const year = Math.floor(totalMonths / 12);
      const monthIndex = totalMonths % 12;
      const mm = String(monthIndex + 1).padStart(2, '0');
      const monthKey = `${year}-${mm}`;
      const monthRefDate = `${year}-${mm}-01`;

      // Pacientes que já tiveram supervisão registrada neste mês ficam fixados como FEITO
      const alreadyDoneCandidates = simulated
        .filter(item =>
          (item.patient.supervisions || []).some(s => s.date && s.date.startsWith(monthKey))
        )
        .sort((a, b) => a.patient.name.localeCompare(b.patient.name));

      const alreadyDoneIds = new Set(alreadyDoneCandidates.map(item => item.patient.id || item.patient.name));

      // Ordena candidatos restantes:
      // 0) Quem apareceu em mês anterior e não foi feito vai para o final da fila por 1 ano
      // 1) Menor data de "sem supervisão desde" (simLastSup || firstSessionDate) -> mais tempo sem supervisão + mais tempo em análise
      // 2) Nunca supervisionado antes de já supervisionado (em empate)
      // 3) Mais tempo em análise (firstSessionDate mais antiga)
      // 4) Menor quantidade total de supervisões
      // 5) Nome em ordem alfabética
      const rankedRemaining = simulated
        .filter(item => !alreadyDoneIds.has(item.patient.id || item.patient.name))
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

          // Se ambos adiados, quem foi adiado há mais tempo volta antes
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

      // Marca na simulação que os escolhidos foram supervisionados neste mês para rotacionar os meses seguintes
      chosen.forEach(item => {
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
            s => s.date && s.date.startsWith(monthKey)
          );
          return {
            rank: (idx + 1) as 1 | 2,
            metrics: item,
            alreadyDoneInMonth: doneInMonth?.date || null
          };
        })
      });
    }

    return monthsPlan;
  }, [patientMetrics, selectedYear, selectedMonth]);

  // Registra quais pacientes foram sugeridos no mês atual para que, se não forem feitos até a virada do mês,
  // entrem no final da fila por 1 ano automaticamente
  useEffect(() => {
    if (!onMarkSupervisionSuggested) return;
    const currentMonthBlock = monthlySchedule.find(b => b.monthKey === currentMonthKey);
    if (!currentMonthBlock) return;
    const idsToMark = currentMonthBlock.picks
      .map(p => p.metrics.patient.id)
      .filter((id): id is string => !!id);
    if (idsToMark.length > 0) {
      onMarkSupervisionSuggested(idsToMark, currentMonthKey);
    }
  }, [monthlySchedule, currentMonthKey, onMarkSupervisionSuggested]);

  const filteredRightMetrics = useMemo(() => {
    const q = normalizeText(rightSearchTerm.trim());
    if (!q) return patientMetrics;
    return patientMetrics.filter(m => normalizeText(m.patient.name).includes(q));
  }, [patientMetrics, rightSearchTerm]);

  // Coluna direita: pacientes com mais supervisões, separados por ano de início em análise (mais antigos primeiro)
  const groupedByStartYear = useMemo(() => {
    const groups = new Map<string, PatientSupervisionMetrics[]>();

    filteredRightMetrics.forEach(m => {
      const yearKey = m.firstSessionDate ? m.firstSessionDate.split('-')[0] : 'Sem data inicial';
      const list = groups.get(yearKey) || [];
      list.push(m);
      groups.set(yearKey, list);
    });

    return Array.from(groups.entries())
      .sort(([yearA], [yearB]) => {
        if (yearA === 'Sem data inicial') return 1;
        if (yearB === 'Sem data inicial') return -1;
        return yearA.localeCompare(yearB); // Mais tempo em análise primeiro (anos mais antigos no topo)
      })
      .map(([year, items]) => ({
        year,
        items: [...items].sort((a, b) => {
          if (b.supervisionsCount !== a.supervisionsCount) {
            return b.supervisionsCount - a.supervisionsCount; // Mais supervisões primeiro
          }
          const aFirst = a.firstSessionDate || '9999-12-31';
          const bFirst = b.firstSessionDate || '9999-12-31';
          if (aFirst !== bFirst) return aFirst.localeCompare(bFirst);
          return a.patient.name.localeCompare(b.patient.name);
        })
      }));
  }, [filteredRightMetrics]);

  // Lista plana da coluna direita de acordo com o filtro selecionado
  const rightFlatList = useMemo(() => {
    if (rightSortMode === 'never') {
      return filteredRightMetrics
        .filter(m => m.supervisionsCount === 0)
        .sort((a, b) => {
          const aFirst = a.firstSessionDate || '9999-12-31';
          const bFirst = b.firstSessionDate || '9999-12-31';
          if (aFirst !== bFirst) return aFirst.localeCompare(bFirst);
          return a.patient.name.localeCompare(b.patient.name);
        });
    }
    if (rightSortMode === 'longest_wait') {
      return [...filteredRightMetrics].sort((a, b) => {
        const aWait = a.lastSupervisionDate || a.firstSessionDate || '9999-12-31';
        const bWait = b.lastSupervisionDate || b.firstSessionDate || '9999-12-31';
        if (aWait !== bWait) return aWait.localeCompare(bWait);
        if (a.supervisionsCount !== b.supervisionsCount) {
          return a.supervisionsCount - b.supervisionsCount;
        }
        return a.patient.name.localeCompare(b.patient.name);
      });
    }
    return [...filteredRightMetrics].sort((a, b) => {
      if (b.supervisionsCount !== a.supervisionsCount) {
        return b.supervisionsCount - a.supervisionsCount;
      }
      const aFirst = a.firstSessionDate || '9999-12-31';
      const bFirst = b.firstSessionDate || '9999-12-31';
      if (aFirst !== bFirst) return aFirst.localeCompare(bFirst);
      return a.patient.name.localeCompare(b.patient.name);
    });
  }, [filteredRightMetrics, rightSortMode]);

  const neverSupervisedCount = patientMetrics.filter(m => m.supervisionsCount === 0).length;
  const totalSupervisionsDone = patientMetrics.reduce((sum, m) => sum + m.supervisionsCount, 0);

  const renderPatientName = (patient: Patient) => {
    const displayName = hideValues ? 'Analisando Oculto' : patient.name;
    if (!onSelectPatientByName) {
      return <strong style={{ color: 'var(--text-primary)', fontSize: '0.92rem' }}>{displayName}</strong>;
    }
    return (
      <button
        type="button"
        onClick={() => onSelectPatientByName(patient.name)}
        style={{
          background: 'none',
          border: 'none',
          padding: 0,
          margin: 0,
          color: 'var(--accent-primary)',
          fontWeight: 700,
          fontSize: '0.92rem',
          cursor: 'pointer',
          textDecoration: 'underline',
          textAlign: 'left',
          fontFamily: 'inherit'
        }}
        title={`Abrir prontuário de ${displayName}`}
      >
        {displayName}
      </button>
    );
  };

  const renderRegisterButton = (
    patient: Patient,
    options: { label?: string; tone?: 'success' | 'subtle' } = {}
  ) => {
    if (!onAddSupervisionForPatient || !patient.id) return null;
    const displayName = hideValues ? 'Analisando Oculto' : patient.name;
    const { label = '+ Registrar', tone = 'subtle' } = options;
    const isSuccess = tone === 'success';
    return (
      <button
        type="button"
        onClick={() => handleOpenDoneModal(patient)}
        style={{
          background: isSuccess ? 'rgba(16, 185, 129, 0.14)' : 'rgba(56, 189, 248, 0.1)',
          border: `1px solid ${isSuccess ? 'rgba(16, 185, 129, 0.45)' : 'rgba(56, 189, 248, 0.35)'}`,
          color: isSuccess ? 'var(--accent-success)' : 'var(--accent-primary)',
          borderRadius: '6px',
          padding: '0.2rem 0.55rem',
          fontSize: '0.7rem',
          fontWeight: 700,
          cursor: 'pointer',
          fontFamily: 'inherit',
          transition: 'var(--transition-smooth)',
          whiteSpace: 'nowrap'
        }}
        title={`Registrar supervisão realizada para ${displayName}`}
      >
        {label}
      </button>
    );
  };

  return (
    <div>
      {/* Cabeçalho e KPIs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: '600', margin: 0 }}>Planejamento de Supervisão Clínica</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            Sugestão de 2 analisandos por mês nos próximos 3 meses, priorizando quem está há mais tempo sem supervisão e há mais tempo em análise.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '0.5rem 0.9rem', fontSize: '0.8rem' }}>
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase' }}>Analisandos Ativos</span>
            <strong style={{ color: 'var(--text-primary)', fontSize: '1rem' }}>{patientMetrics.length}</strong>
          </div>
          <div style={{ background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.25)', borderRadius: '10px', padding: '0.5rem 0.9rem', fontSize: '0.8rem' }}>
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase' }}>Sem Nenhuma Supervisão</span>
            <strong style={{ color: 'var(--accent-warning)', fontSize: '1rem' }}>{neverSupervisedCount}</strong>
          </div>
          <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '10px', padding: '0.5rem 0.9rem', fontSize: '0.8rem' }}>
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase' }}>Total Realizadas</span>
            <strong style={{ color: 'var(--accent-primary)', fontSize: '1rem' }}>{totalSupervisionsDone}</strong>
          </div>
        </div>
      </div>

      {/* Layout em 2 Colunas: Esquerda (Ranking Mensal - 2 por mês) | Direita (Mais Supervisionados por Tempo de Análise) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(360px, 100%), 1fr))', gap: '1.5rem', alignItems: 'start' }}>
        {/* COLUNA ESQUERDA: 2 PACIENTES POR MÊS SEM SUPERVISÃO HÁ MAIS TEMPO (PRÓXIMOS 3 MESES) */}
        <Card title="Próximos 3 Meses — 2 Analisandos por Mês">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', maxHeight: '720px', overflowY: 'auto', paddingRight: '0.25rem' }}>
            {patientMetrics.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem', textAlign: 'center', margin: '2rem 0' }}>
                Nenhum analisando ativo encontrado para o planejamento de supervisão.
              </p>
            ) : (
              monthlySchedule.map((monthBlock, mIdx) => {
                const doneInBlockCount = monthBlock.picks.filter(p => !!p.alreadyDoneInMonth).length;
                return (
                <div
                  key={monthBlock.monthKey}
                  style={{
                    padding: '0.9rem',
                    borderRadius: '10px',
                    border: mIdx === 0 ? '1px solid rgba(56, 189, 248, 0.5)' : '1px dashed var(--border-color)',
                    background: mIdx === 0 ? 'rgba(56, 189, 248, 0.06)' : 'var(--bg-main)',
                    opacity: mIdx === 0 ? 1 : 0.78,
                    transition: 'var(--transition-smooth)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px dashed var(--border-color)', paddingBottom: '0.45rem', marginBottom: '0.65rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.9rem', color: mIdx === 0 ? 'var(--accent-primary)' : 'var(--text-secondary)', textTransform: 'uppercase' }}>
                      📅 {monthBlock.label}
                    </strong>
                    {mIdx === 0 ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '0.15rem 0.55rem',
                            borderRadius: '999px',
                            background: doneInBlockCount >= 2 ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.16)',
                            color: doneInBlockCount >= 2 ? 'var(--accent-success)' : 'var(--accent-warning)',
                            border: `1px solid ${doneInBlockCount >= 2 ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.35)'}`
                          }}
                        >
                          {doneInBlockCount} de 2 feitas
                        </span>
                        <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '999px', background: 'rgba(56, 189, 248, 0.15)', color: 'var(--accent-primary)' }}>
                          Mês de Referência
                        </span>
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                        Previsão
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {monthBlock.picks.map(({ metrics, alreadyDoneInMonth }) => (
                      <div
                        key={`${monthBlock.monthKey}-${metrics.patient.id || metrics.patient.name}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '0.75rem',
                          padding: '0.6rem 0.75rem',
                          borderRadius: '8px',
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-color)',
                          flexWrap: 'wrap'
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 200px' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                              {renderPatientName(metrics.patient)}
                              {alreadyDoneInMonth && (
                                <span
                                  style={{
                                    fontSize: '0.66rem',
                                    fontWeight: 700,
                                    padding: '0.1rem 0.45rem',
                                    borderRadius: '999px',
                                    background: 'rgba(16, 185, 129, 0.14)',
                                    color: 'var(--accent-success)',
                                    border: '1px solid rgba(16, 185, 129, 0.35)'
                                  }}
                                >
                                  Feita em {formatDateBr(alreadyDoneInMonth)}
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                              Em análise desde <strong>{formatDateBr(metrics.firstSessionDate)}</strong>
                              {metrics.firstSessionDate ? ` (${formatDurationMonths(metrics.monthsInAnalysis)})` : ''}
                            </span>
                            <span style={{ fontSize: '0.74rem', color: metrics.lastSupervisionDate ? 'var(--text-muted)' : 'var(--accent-warning)' }}>
                              {metrics.lastSupervisionDate
                                ? `Última supervisão: ${formatDateBr(metrics.lastSupervisionDate)} (há ${formatDurationMonths(metrics.monthsWithoutSupervision)})`
                                : 'Nunca teve supervisão registrada'}
                            </span>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.35rem' }}>
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '0.15rem 0.5rem',
                              borderRadius: '999px',
                              background: metrics.supervisionsCount === 0 ? 'rgba(245, 158, 11, 0.14)' : 'rgba(255, 255, 255, 0.06)',
                              color: metrics.supervisionsCount === 0 ? 'var(--accent-warning)' : 'var(--text-secondary)',
                              border: '1px solid var(--border-color)'
                            }}
                          >
                            {metrics.supervisionsCount} {metrics.supervisionsCount === 1 ? 'supervisão' : 'supervisões'}
                          </span>
                          {mIdx === 0 ? (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              {!alreadyDoneInMonth && onSkipSupervisionForMonth && metrics.patient.id && (
                                <button
                                  type="button"
                                  onClick={() => onSkipSupervisionForMonth(metrics.patient.id!, monthBlock.monthKey)}
                                  title="Pular este analisando na sugestão deste mês e trazer o próximo da fila"
                                  style={{
                                    background: 'transparent',
                                    border: '1px solid var(--border-color)',
                                    color: 'var(--text-muted)',
                                    borderRadius: '6px',
                                    padding: '0.2rem 0.5rem',
                                    fontSize: '0.68rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    fontFamily: 'inherit'
                                  }}
                                >
                                  Pular
                                </button>
                              )}
                              {renderRegisterButton(metrics.patient, {
                                label: alreadyDoneInMonth ? '+ Nova data' : '+ Registrar',
                                tone: alreadyDoneInMonth ? 'subtle' : 'success'
                              })}
                            </div>
                          ) : (
                            !alreadyDoneInMonth && (
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                Previsto
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                );
              })
            )}
          </div>
        </Card>

        {/* COLUNA DIREITA: MAIS SUPERVISIONADOS (SEPARADOS POR DATA DE INÍCIO EM ANÁLISE) */}
        <Card title="Mais Supervisionados — Por Tempo em Análise">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {/* Busca rápida por nome */}
            <input
              type="text"
              value={rightSearchTerm}
              onChange={(e) => setRightSearchTerm(e.target.value)}
              placeholder="Buscar analisando pelo nome..."
              style={{
                width: '100%',
                padding: '0.5rem 0.8rem',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-main)',
                color: 'var(--text-primary)',
                fontSize: '0.84rem',
                fontFamily: 'inherit',
                outline: 'none'
              }}
            />

            {/* Alternador de visualização */}
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'by_tenure', label: 'Por Ano de Início' },
                  { id: 'by_count', label: 'Mais Supervisões' },
                  { id: 'never', label: `Nunca supervisionados (${neverSupervisedCount})` },
                  { id: 'longest_wait', label: 'Mais tempo sem supervisão' },
                ] as const
              ).map((tab) => {
                const active = rightSortMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRightSortMode(tab.id)}
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      padding: '0.3rem 0.7rem',
                      borderRadius: '999px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      border: active ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                      background: active ? 'rgba(56, 189, 248, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                      color: active ? 'var(--accent-primary)' : 'var(--text-secondary)'
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', maxHeight: '620px', overflowY: 'auto', paddingRight: '0.25rem' }}>
              {patientMetrics.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem', textAlign: 'center', margin: '2rem 0' }}>
                  Nenhum analisando ativo encontrado.
                </p>
              ) : rightSortMode === 'by_tenure' ? (
                groupedByStartYear.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem', textAlign: 'center', margin: '1.5rem 0' }}>
                    Nenhum analisando encontrado para "{rightSearchTerm}".
                  </p>
                ) : (
                groupedByStartYear.map((group) => (
                  <div
                    key={group.year}
                    style={{
                      padding: '0.85rem',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-main)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px dashed var(--border-color)', paddingBottom: '0.45rem', marginBottom: '0.6rem' }}>
                      <strong style={{ fontSize: '0.88rem', color: 'var(--accent-primary)' }}>
                        {group.year === 'Sem data inicial'
                          ? '🗓️ Sem data inicial cadastrada'
                          : `🗓️ Em análise desde ${group.year}`}
                      </strong>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        {group.items.length} {group.items.length === 1 ? 'analisando' : 'analisandos'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {group.items.map((m) => (
                        <div
                          key={m.patient.id || m.patient.name}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.75rem',
                            padding: '0.55rem 0.75rem',
                            borderRadius: '8px',
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-color)',
                            flexWrap: 'wrap'
                          }}
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                              {renderPatientName(m.patient)}
                              {(m.patient.supervisions || []).some(s => s.date && s.date.startsWith(currentMonthKey)) && (
                                <span
                                  style={{
                                    fontSize: '0.66rem',
                                    fontWeight: 700,
                                    padding: '0.1rem 0.45rem',
                                    borderRadius: '999px',
                                    background: 'rgba(16, 185, 129, 0.14)',
                                    color: 'var(--accent-success)',
                                    border: '1px solid rgba(16, 185, 129, 0.35)'
                                  }}
                                >
                                  Feita este mês
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                              Início: <strong>{formatDateBr(m.firstSessionDate)}</strong>
                              {m.firstSessionDate ? ` • ${formatDurationMonths(m.monthsInAnalysis)}` : ''}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {m.lastSupervisionDate
                                ? `Última supervisão: ${formatDateBr(m.lastSupervisionDate)}`
                                : 'Nenhuma supervisão registrada'}
                            </span>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                padding: '0.2rem 0.58rem',
                                borderRadius: '999px',
                                background: m.supervisionsCount > 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(255, 255, 255, 0.05)',
                                color: m.supervisionsCount > 0 ? 'var(--accent-success)' : 'var(--text-muted)',
                                border: `1px solid ${m.supervisionsCount > 0 ? 'rgba(16, 185, 129, 0.35)' : 'var(--border-color)'}`
                              }}
                            >
                              {m.supervisionsCount} {m.supervisionsCount === 1 ? 'supervisão' : 'supervisões'}
                            </span>
                            {renderRegisterButton(m.patient)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
                )
              ) : rightFlatList.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem', textAlign: 'center', margin: '1.5rem 0' }}>
                  {rightSearchTerm.trim()
                    ? `Nenhum analisando encontrado para "${rightSearchTerm}".`
                    : 'Todos os analisandos ativos já tiveram pelo menos uma supervisão registrada.'}
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {rightFlatList.map((m, idx) => (
                    <div
                      key={m.patient.id || m.patient.name}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '8px',
                        background: 'var(--bg-main)',
                        border: '1px solid var(--border-color)',
                        flexWrap: 'wrap'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', minWidth: '24px' }}>
                          #{idx + 1}
                        </span>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            {renderPatientName(m.patient)}
                            {(m.patient.supervisions || []).some(s => s.date && s.date.startsWith(currentMonthKey)) && (
                              <span
                                style={{
                                  fontSize: '0.66rem',
                                  fontWeight: 700,
                                  padding: '0.1rem 0.45rem',
                                  borderRadius: '999px',
                                  background: 'rgba(16, 185, 129, 0.14)',
                                  color: 'var(--accent-success)',
                                  border: '1px solid rgba(16, 185, 129, 0.35)'
                                }}
                              >
                                Feita este mês
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                            Início: <strong>{formatDateBr(m.firstSessionDate)}</strong>
                            {m.firstSessionDate ? ` • ${formatDurationMonths(m.monthsInAnalysis)}` : ''}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {m.lastSupervisionDate
                              ? `Última supervisão: ${formatDateBr(m.lastSupervisionDate)}`
                              : 'Nenhuma supervisão registrada'}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.58rem',
                            borderRadius: '999px',
                            background: m.supervisionsCount > 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(255, 255, 255, 0.05)',
                            color: m.supervisionsCount > 0 ? 'var(--accent-success)' : 'var(--text-muted)',
                            border: `1px solid ${m.supervisionsCount > 0 ? 'rgba(16, 185, 129, 0.35)' : 'var(--border-color)'}`
                          }}
                        >
                          {m.supervisionsCount} {m.supervisionsCount === 1 ? 'supervisão' : 'supervisões'}
                        </span>
                        {renderRegisterButton(m.patient)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Modal de Calendário para Registrar Supervisão Feita */}
      {doneModalPatient && (
        <div
          className="modal-overlay"
          onClick={(e) => e.target === e.currentTarget && !savingDone && setDoneModalPatient(null)}
        >
          <form onSubmit={handleConfirmDone} className="modal-content" style={{ maxWidth: '420px', width: '90%' }}>
            <h3 style={{ fontSize: '1.15rem', marginBottom: '0.5rem', fontWeight: '700' }}>
              Registrar Supervisão Realizada
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
              Selecione a data em que a supervisão de{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {hideValues ? 'Analisando Oculto' : doneModalPatient.name}
              </strong>{' '}
              foi realizada. Essa data será adicionada automaticamente ao prontuário.
            </p>

            <div className="filter-group" style={{ marginBottom: '1.5rem' }}>
              <label className="filter-label">Data da Supervisão</label>
              <input
                type="date"
                className="filter-input"
                required
                autoFocus
                value={doneDate}
                onChange={(e) => setDoneDate(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDoneModalPatient(null)}
                disabled={savingDone}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="success" disabled={savingDone || !doneDate}>
                {savingDone ? 'Salvando...' : 'Confirmar Supervisão'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
