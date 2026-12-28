import { useState } from 'react';
import {
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  PiggyBank,
  Building2,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Card } from '../ui/Card';
import { AnnualEvolutionCard } from './AnnualEvolutionCard';
import { DashboardModals } from './DashboardModals';
import type { Session, Patient } from '../../types';
import {
  isPeriodFromDecember2026Onwards,
  getEffectivePatientOrigin
} from '../../utils/patientOrigin';

interface DashboardTabProps {
  hideValues?: boolean;
  totalMetrics: {
    faturado: number;
    recebido: number;
    pendente: number;
  };
  rentTotalPaid: number;
  patients: Patient[];
  upcomingSessions: Session[];
  loadingUpcomingSessions: boolean;
  loadingSessions: boolean;
  zenklubTotalFaturado: number;
  weekSessionsToReceive: { id?: string; patientName: string; date: string; value: number; type: 'vigente' | 'anterior' }[];
  weekSessionsTotal: number;
  formatCurrency: (val: number) => string;
  zenklubSessionsForDetail: { patientName: string; date: string; value: number }[];
  zenklubCyclePeriodLabel: string;
  selectedMonth: string;
  previousMonthName: string;
  salarioLiquidoPrevisto: number;
  salarioLiquidoRecebido: number;
  salaryTotalRepasses: number;
  annualBruto: number;
  annualLiquido: number;
  salaryMonth: string;
  selectedYear: number;
  sessions?: Session[];
  onSelectPatientByName?: (name: string) => void;
  onAckReadjustmentReminder?: (patientId: string) => Promise<void> | void;
  onAddManualReadjustment?: (patientId: string) => Promise<void> | void;
  onRemoveManualReadjustment?: (patientId: string) => Promise<void> | void;
  onUpdateSuggestedReadjustmentValue?: (patientId: string, value: number | undefined) => Promise<void> | void;
  onMarkSessionsPaid?: (sessionIds: string[], patientName?: string) => Promise<void> | void;
}

export function DashboardTab({
  hideValues,
  totalMetrics,
  rentTotalPaid,
  patients,
  upcomingSessions,
  loadingUpcomingSessions,
  loadingSessions,
  zenklubTotalFaturado,
  weekSessionsToReceive,
  weekSessionsTotal,
  formatCurrency,
  zenklubSessionsForDetail,
  zenklubCyclePeriodLabel,
  selectedMonth,
  previousMonthName,
  salarioLiquidoRecebido,
  salaryTotalRepasses,
  annualBruto,
  annualLiquido,
  salaryMonth,
  selectedYear,
  sessions = [],
  onSelectPatientByName,
  onAckReadjustmentReminder,
  onAddManualReadjustment,
  onRemoveManualReadjustment,
  onUpdateSuggestedReadjustmentValue,
  onMarkSessionsPaid,
}: DashboardTabProps) {
  const [showZenklubModal, setShowZenklubModal] = useState(false);
  const [showInvestimentosModal, setShowInvestimentosModal] = useState(false);
  const [showReceitaModal, setShowReceitaModal] = useState(false);
  const [showPrevistaModal, setShowPrevistaModal] = useState(false);
  const [showPendenteModal, setShowPendenteModal] = useState(false);
  const [showAddReadjustmentModal, setShowAddReadjustmentModal] = useState(false);
  const [readjustmentSearchTerm, setReadjustmentSearchTerm] = useState('');
  const [suggestedValueDrafts, setSuggestedValueDrafts] = useState<Record<string, string>>({});
  const [markingPaidKey, setMarkingPaidKey] = useState<string | null>(null);

  const anyModalOpen =
    showZenklubModal ||
    showInvestimentosModal ||
    showReceitaModal ||
    showPrevistaModal ||
    showPendenteModal ||
    showAddReadjustmentModal;

  useEscapeKey(anyModalOpen, () => {
    setShowZenklubModal(false);
    setShowInvestimentosModal(false);
    setShowReceitaModal(false);
    setShowPrevistaModal(false);
    setShowPendenteModal(false);
    setShowAddReadjustmentModal(false);
  });

  const fmtDateBr = (dStr: string) => {
    if (!dStr) return '—';
    const parts = dStr.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dStr;
  };

  const todayForReadj = new Date();
  const oneYearAgoDate = new Date(
    todayForReadj.getFullYear() - 1,
    todayForReadj.getMonth(),
    todayForReadj.getDate()
  );
  const oneYearAgoStr = `${oneYearAgoDate.getFullYear()}-${String(
    oneYearAgoDate.getMonth() + 1
  ).padStart(2, '0')}-${String(oneYearAgoDate.getDate()).padStart(2, '0')}`;

  const activePatientsReadjustmentInfo = patients
    .filter((p) => p.status === 'active')
    .map((p) => {
      const sortedReadj = [...(p.rateReadjustments || [])]
        .filter((r) => !!r.date)
        .sort((a, b) => b.date.localeCompare(a.date));
      const lastReadj = sortedReadj[0] || null;

      let firstSession = p.firstSessionDate || '';
      if (!firstSession) {
        const pSessions = (sessions || [])
          .filter(
            (s) =>
              s.patientName === p.name &&
              s.date &&
              (!s.isCancelled || s.isCharged)
          )
          .sort((a, b) => a.date.localeCompare(b.date));
        firstSession = pSessions[0]?.date || '';
      }

      const baseReferenceDate = lastReadj ? lastReadj.date : firstSession;
      const referenceDate =
        p.readjustmentReminderAckDate &&
        (!baseReferenceDate || p.readjustmentReminderAckDate > baseReferenceDate)
          ? p.readjustmentReminderAckDate
          : baseReferenceDate;
      const isOneYearOrMore =
        !!referenceDate && referenceDate <= oneYearAgoStr;
      const isManual = !!p.manualReadjustmentReminder;

      return {
        id: p.id || p.name,
        patientId: p.id,
        name: p.name,
        currentRate: p.defaultRate,
        lastReadjustmentDate: lastReadj ? lastReadj.date : null,
        firstSessionDate: firstSession,
        referenceDate,
        isOneYearOrMore,
        isManual,
        suggestedReadjustmentValue: p.suggestedReadjustmentValue,
      };
    });

  const commitSuggestedReadjustmentValue = (patientId: string, savedValue?: number) => {
    if (!onUpdateSuggestedReadjustmentValue) return;
    const raw = suggestedValueDrafts[patientId];
    if (raw === undefined) return;

    const trimmed = raw.trim().replace(',', '.');
    let parsed: number | undefined;
    if (trimmed === '') {
      parsed = undefined;
    } else {
      const num = Number(trimmed);
      if (Number.isNaN(num) || num < 0) {
        setSuggestedValueDrafts(prev => {
          const next = { ...prev };
          delete next[patientId];
          return next;
        });
        return;
      }
      parsed = num;
    }

    setSuggestedValueDrafts(prev => {
      const next = { ...prev };
      delete next[patientId];
      return next;
    });

    if (parsed !== savedValue) {
      onUpdateSuggestedReadjustmentValue(patientId, parsed);
    }
  };

  const overdueReadjustmentPatients = activePatientsReadjustmentInfo
    .filter((item) => item.isOneYearOrMore || item.isManual)
    .sort((a, b) =>
      (a.referenceDate || '9999-99-99').localeCompare(b.referenceDate || '9999-99-99')
    );

  const availablePatientsForManualReadjustment = activePatientsReadjustmentInfo
    .filter((item) => !item.isOneYearOrMore && !item.isManual && !!item.patientId)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  const isPatientClickable = (name: string) => patients.some(p => p.name === name);

  const renderPatientLink = (name: string, defaultStyle: React.CSSProperties = {}) => {
    const clickable = isPatientClickable(name);
    const displayName = hideValues ? 'Analisando Oculto' : name;
    if (!clickable) {
      return <strong style={{ color: 'var(--text-primary)', ...defaultStyle }}>{displayName}</strong>;
    }
    return (
      <strong 
        onClick={() => onSelectPatientByName?.(name)}
        style={{ 
          color: 'var(--accent-primary)', 
          cursor: 'pointer', 
          textDecoration: 'underline',
          ...defaultStyle 
        }}
        title={`Ir para o prontuário de ${displayName}`}
      >
        {displayName}
      </strong>
    );
  };
  const getWeekdayName = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr + 'T12:00:00');
    return [
      'Domingo',
      'Segunda',
      'Terça',
      'Quarta',
      'Quinta',
      'Sexta',
      'Sábado'
    ][date.getDay()];
  };

  const monthNumMap: Record<string, string> = {
    'JANEIRO': '01', 'FEVEREIRO': '02', 'MARÇO': '03', 'ABRIL': '04',
    'MAIO': '05', 'JUNHO': '06', 'JULHO': '07', 'AGOSTO': '08',
    'SETEMBRO': '09', 'OUTUBRO': '10', 'NOVEMBRO': '11', 'DEZEMBRO': '12'
  };

  const monthNum = monthNumMap[selectedMonth] || '10';
  const prefix = `${selectedYear}-${monthNum}`;
  const isFromOctoberOnwards = selectedYear > 2026 || (selectedYear === 2026 && (!selectedMonth || Number(monthNum) >= 10));
  const isFromDecember2026Onwards = isPeriodFromDecember2026Onwards(selectedYear, selectedMonth);

  const getSessionValueHelper = (s: Session) => {
    if (s.sessionValue !== undefined && s.sessionValue !== null) return s.sessionValue;
    const p = patients.find(pat => pat.name === s.patientName);
    return p ? p.defaultRate : (Number(s.paymentInfo) || 150);
  };

  // Cálculo dos valores recebidos na semana vigente (para o card Investimentos - 20%)
  const { weekPaidSessions, weekReceivedTotal, weeklyInvestment, monthlyAccumulatedInvestment } = (() => {
    const today = new Date();
    const day = today.getDay();
    const saturdayStart = new Date(today);
    let diffToSaturday = 0;
    if (day === 6) {
      diffToSaturday = 0;
    } else if (day === 0) {
      diffToSaturday = -1;
    } else {
      diffToSaturday = -(day + 1);
    }
    saturdayStart.setDate(today.getDate() + diffToSaturday);
    saturdayStart.setHours(0, 0, 0, 0);

    const saturdayEnd = new Date(saturdayStart);
    saturdayEnd.setDate(saturdayStart.getDate() + 7);
    saturdayEnd.setHours(23, 59, 59, 999);

    const fmt = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayStr = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${dayStr}`;
    };

    const startStr = fmt(saturdayStart);
    const endStr = fmt(saturdayEnd);

    const zenklubPatientsLocal = patients.filter(p => p.origin === 'zenklub');
    const zenklubPatientNamesLocal = new Set(zenklubPatientsLocal.map(p => p.name));

    const monthPaidSessions = (sessions || []).filter(s => {
      const isZenklub = !isFromOctoberOnwards && (s.patientType === 'zenklub' || (s.patientType === undefined && (zenklubPatientNamesLocal.has(s.patientName) || s.modality === 'zenklub')));
      if (isZenklub) return false;
      if (!s.date || !s.date.startsWith(prefix)) return false;
      if (s.isCancelled && !s.isCharged) return false;
      return s.isPaid === true || s.isPackage === true;
    });

    const paidThisWeek = monthPaidSessions
      .filter(s => s.date >= startStr && s.date <= endStr)
      .sort((a, b) => a.date.localeCompare(b.date));

    const weekRec = paidThisWeek.reduce((sum, s) => sum + getSessionValueHelper(s), 0);
    const monthRec = monthPaidSessions.reduce((sum, s) => sum + getSessionValueHelper(s), 0);

    return {
      weekPaidSessions: paidThisWeek,
      weekReceivedTotal: weekRec,
      weeklyInvestment: weekRec * 0.20,
      monthlyAccumulatedInvestment: monthRec * 0.20
    };
  })();

  const eligiblePatientsForPrevista = patients
    .filter(p => {
      if (!isFromOctoberOnwards && p.origin === 'zenklub') return false;
      if (p.status === 'active') return true;
      const hasSessionInMonth = (sessions || []).some(s =>
        s.patientName === p.name &&
        s.date &&
        s.date.startsWith(prefix) &&
        (!s.isCancelled || s.isCharged)
      );
      return hasSessionInMonth;
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const previstaList = eligiblePatientsForPrevista.map(p => {
    const patientSessions = (sessions || []).filter(s => {
      return (
        s.patientName === p.name &&
        s.date &&
        s.date.startsWith(prefix) &&
        (!s.isCancelled || s.isCharged)
      );
    });

    const expectedValue = patientSessions.reduce((sum, s) => {
      const rate = p.defaultRate;
      const val = s.sessionValue !== undefined ? s.sessionValue : rate;
      return sum + val;
    }, 0);

    return {
      patientName: p.name,
      sessionsCount: patientSessions.length,
      expectedValue
    };
  });

  const totalPrevistaCalculated = previstaList.reduce((sum, item) => sum + item.expectedValue, 0);

  const sessionsVigente = weekSessionsToReceive.filter(s => s.type === 'vigente');
  const sessionsAnterior = weekSessionsToReceive.filter(s => s.type === 'anterior');

  const totalVigente = sessionsVigente.reduce((sum, s) => sum + s.value, 0);
  const totalAnterior = sessionsAnterior.reduce((sum, s) => sum + s.value, 0);

  return (
    <div>
      {/* Acumulado do Ano e Resumo Mensal em Pílulas Integradas */}
      <div className="dashboard-summary-bar">
        <div className="dashboard-summary-group">
          <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.8rem', marginRight: '0.15rem' }}>
            Acumulado (Jan–{salaryMonth.slice(0, 3).toLowerCase()}/{selectedYear})
          </span>
          <span className="summary-pill">
            <span>Bruto</span>
            <strong>{formatCurrency(annualBruto)}</strong>
          </span>
          <span className="summary-pill">
            <span>Líquido</span>
            <strong>{formatCurrency(annualLiquido)}</strong>
          </span>
        </div>
        <div className="dashboard-summary-group">
          <span className="summary-pill summary-pill-success">
            <span>Pago</span>
            <strong>{formatCurrency(salarioLiquidoRecebido)}</strong>
          </span>
          <span className="summary-pill">
            <span>Despesas/Repasses</span>
            <strong>{formatCurrency(salaryTotalRepasses)}</strong>
          </span>
        </div>
      </div>

      <section className="dashboard-grid">
        <div
          className="kpi-card clickable"
          style={{ borderTopColor: 'var(--accent-primary)' }}
          onClick={() => setShowPrevistaModal(true)}
          title="Ver detalhamento de receita prevista"
        >
          <div className="kpi-card-header">
            <span className="kpi-card-title">
              <TrendingUp size={15} style={{ color: 'var(--accent-primary)' }} />
              Receita Prevista
            </span>
            <ArrowUpRight size={15} className="kpi-card-arrow" />
          </div>
          <div className="kpi-card-value">{formatCurrency(totalPrevistaCalculated)}</div>
          <p className="kpi-card-subtitle">Total previsto de atendimentos no filtro</p>
        </div>

        <div
          className="kpi-card clickable"
          style={{ borderTopColor: 'var(--accent-success)' }}
          onClick={() => setShowReceitaModal(true)}
          title="Ver pagamentos confirmados"
        >
          <div className="kpi-card-header">
            <span className="kpi-card-title">
              <CheckCircle2 size={15} style={{ color: 'var(--accent-success)' }} />
              Receita Efetivada
            </span>
            <ArrowUpRight size={15} className="kpi-card-arrow" />
          </div>
          <div className="kpi-card-value" style={{ color: 'var(--accent-success)' }}>
            {formatCurrency(totalMetrics.recebido)}
          </div>
          <p className="kpi-card-subtitle">Pagamentos confirmados no período</p>
        </div>

        <div
          className="kpi-card clickable"
          style={{ borderTopColor: 'var(--accent-danger)' }}
          onClick={() => setShowPendenteModal(true)}
          title="Ver faturas em aberto"
        >
          <div className="kpi-card-header">
            <span className="kpi-card-title">
              <AlertCircle size={15} style={{ color: 'var(--accent-danger)' }} />
              Saldo Devedor
            </span>
            <ArrowUpRight size={15} className="kpi-card-arrow" />
          </div>
          <div className="kpi-card-value" style={{ color: 'var(--accent-danger)' }}>
            {formatCurrency(totalMetrics.pendente)}
          </div>
          <p className="kpi-card-subtitle">Faturas pendentes no período</p>
        </div>

        {isFromOctoberOnwards ? (
          <div
            className="kpi-card clickable"
            style={{ borderTopColor: '#7c65b8' }}
            onClick={() => setShowInvestimentosModal(true)}
            title="Ver detalhamento de investimentos"
          >
            <div className="kpi-card-header">
              <span className="kpi-card-title">
                <PiggyBank size={15} style={{ color: '#7c65b8' }} />
                Investimentos
              </span>
              <ArrowUpRight size={15} className="kpi-card-arrow" />
            </div>
            <div className="kpi-card-value">{formatCurrency(weeklyInvestment)}</div>
            <p className="kpi-card-subtitle">
              20% na semana · Mês:{' '}
              <strong style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                {formatCurrency(monthlyAccumulatedInvestment)}
              </strong>
            </p>
          </div>
        ) : (
          <div
            className="kpi-card clickable"
            style={{ borderTopColor: '#7c65b8' }}
            onClick={() => setShowZenklubModal(true)}
            title="Ver detalhamento de sessões Zenklub"
          >
            <div className="kpi-card-header">
              <span className="kpi-card-title">
                <Sparkles size={15} style={{ color: '#7c65b8' }} />
                Zenklub (Ciclo)
              </span>
              <ArrowUpRight size={15} className="kpi-card-arrow" />
            </div>
            <div className="kpi-card-value">{formatCurrency(zenklubTotalFaturado)}</div>
            <p className="kpi-card-subtitle">Ciclo: {zenklubCyclePeriodLabel}</p>
          </div>
        )}

        <div className="kpi-card" style={{ borderTopColor: 'var(--accent-warning)' }}>
          <div className="kpi-card-header">
            <span className="kpi-card-title">
              <Building2 size={15} style={{ color: 'var(--accent-warning)' }} />
              Custo de Consultório
            </span>
          </div>
          <div className="kpi-card-value">{formatCurrency(rentTotalPaid)}</div>
          <p className="kpi-card-subtitle">Sublocação no mês vigente</p>
        </div>
      </section>

      <div className="dashboard-bottom-grid">
        <Card title="Próximas Sessões da Semana">
          {loadingUpcomingSessions && loadingSessions ? (
            <p style={{ color: 'var(--text-muted)' }}>Carregando agenda...</p>
          ) : (
            (() => {
              const today = new Date();
              const dayOfWeek = today.getDay();
              const saturdayStart = new Date(today);
              let diffToSaturday = 0;
              if (dayOfWeek === 6) {
                diffToSaturday = 0;
              } else if (dayOfWeek === 0) {
                diffToSaturday = -1;
              } else {
                diffToSaturday = -(dayOfWeek + 1);
              }
              saturdayStart.setDate(today.getDate() + diffToSaturday);

              const fmtIso = (d: Date) => {
                const y = d.getFullYear();
                const m = String(d.getMonth() + 1).padStart(2, '0');
                const dd = String(d.getDate()).padStart(2, '0');
                return `${y}-${m}-${dd}`;
              };

              const todayStr = fmtIso(today);

              // Combina sessões carregadas sem duplicar
              const mergedSessionsMap = new Map<string, Session>();
              [...(sessions || []), ...(upcomingSessions || [])].forEach((s) => {
                if (!s.date) return;
                if (s.isCancelled && !s.isCharged) return;
                const key = s.id || `${s.patientName}-${s.date}`;
                mergedSessionsMap.set(key, s);
              });
              const allValidWeekPool = Array.from(mergedSessionsMap.values());

              const weekDays = [
                { offset: 2, short: 'SEG', full: 'Segunda-feira' },
                { offset: 3, short: 'TER', full: 'Terça-feira' },
                { offset: 4, short: 'QUA', full: 'Quarta-feira' },
                { offset: 5, short: 'QUI', full: 'Quinta-feira' },
                { offset: 6, short: 'SEX', full: 'Sexta-feira' },
              ].map((wd) => {
                const d = new Date(saturdayStart);
                d.setDate(saturdayStart.getDate() + wd.offset);
                const dateStr = fmtIso(d);
                const [, mm, dd] = dateStr.split('-');
                const daySessions = allValidWeekPool
                  .filter((s) => s.date === dateStr)
                  .sort((a, b) => a.patientName.localeCompare(b.patientName));

                return {
                  ...wd,
                  dateStr,
                  dayNum: dd,
                  monthNum: mm,
                  formattedDate: `${dd}/${mm}/${d.getFullYear()}`,
                  isToday: dateStr === todayStr,
                  daySessions,
                };
              });

              const totalWeeklyCount = weekDays.reduce((acc, wd) => acc + wd.daySessions.length, 0);

              return (
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
                  {/* Resumo da Carga Semanal */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: 'rgba(56, 189, 248, 0.08)',
                      border: '1px solid rgba(56, 189, 248, 0.25)',
                      borderRadius: '8px',
                      padding: '0.45rem 0.75rem',
                      marginBottom: '0.75rem',
                      fontSize: '0.8rem',
                      color: 'var(--accent-primary)',
                      fontWeight: 600,
                    }}
                  >
                    <span>📅 Carga Semanal:</span>
                    <strong>{totalWeeklyCount} {totalWeeklyCount === 1 ? 'sessão programada' : 'sessões programadas'} nesta semana</strong>
                  </div>

                  <div
                    className="dashboard-scrollable-content"
                    style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}
                  >
                    {weekDays.map((day) => (
                      <div
                        key={day.dateStr}
                        style={{
                          display: 'flex',
                          alignItems: 'stretch',
                          background: day.isToday ? 'rgba(56, 189, 248, 0.06)' : 'var(--bg-main)',
                          borderRadius: '10px',
                          border: day.isToday
                            ? '1px solid var(--accent-primary)'
                            : '1px solid var(--border-color)',
                          overflow: 'hidden',
                          flexShrink: 0,
                        }}
                      >
                        {/* Folha de Calendário Lateral (Dia da Semana + Data) */}
                        <div
                          style={{
                            width: '68px',
                            minWidth: '68px',
                            background: day.isToday
                              ? 'rgba(56, 189, 248, 0.16)'
                              : 'rgba(255, 255, 255, 0.03)',
                            borderRight: day.isToday
                              ? '1px solid rgba(56, 189, 248, 0.35)'
                              : '1px solid var(--border-color)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '0.5rem 0.35rem',
                            textAlign: 'center',
                          }}
                        >
                          <span
                            style={{
                              fontSize: '0.65rem',
                              fontWeight: 800,
                              letterSpacing: '0.06em',
                              color: day.isToday ? 'var(--accent-primary)' : 'var(--text-muted)',
                              textTransform: 'uppercase',
                            }}
                          >
                            {day.short}
                          </span>
                          <span
                            style={{
                              fontSize: '1.25rem',
                              fontWeight: 800,
                              lineHeight: 1.15,
                              color: day.isToday ? 'var(--accent-primary)' : 'var(--text-primary)',
                            }}
                          >
                            {day.dayNum}
                          </span>
                        </div>

                        {/* Conteúdo do Dia: Cabeçalho + Nomes dos Pacientes */}
                        <div
                          style={{
                            flex: 1,
                            padding: '0.55rem 0.75rem',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            gap: '0.4rem',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                              paddingBottom: '0.25rem',
                            }}
                          >
                            <span
                              style={{
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                color: day.isToday ? 'var(--accent-primary)' : 'var(--text-secondary)',
                              }}
                            >
                              {day.full} • Dia {day.dayNum}
                            </span>
                            {day.isToday && (
                              <span
                                style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 800,
                                  padding: '0.1rem 0.4rem',
                                  borderRadius: '999px',
                                  background: 'rgba(56, 189, 248, 0.2)',
                                  color: 'var(--accent-primary)',
                                  textTransform: 'uppercase',
                                }}
                              >
                                Hoje
                              </span>
                            )}
                          </div>

                          {day.daySessions.length === 0 ? (
                            <span
                              style={{
                                fontSize: '0.75rem',
                                color: 'var(--text-muted)',
                                fontStyle: 'italic',
                              }}
                            >
                              Sem sessões agendadas
                            </span>
                          ) : (
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: '0.35rem',
                              }}
                            >
                              {day.daySessions.map((s, idx) => {
                                const isPresencial = (s.modality || '').toLowerCase().includes('presencial');
                                return (
                                  <span
                                    key={s.id || `${s.patientName}-${idx}`}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.3rem',
                                      background: 'rgba(255, 255, 255, 0.05)',
                                      border: '1px solid var(--border-color)',
                                      borderRadius: '6px',
                                      padding: '0.2rem 0.5rem',
                                      fontSize: '0.78rem',
                                    }}
                                    title={`Modalidade: ${isPresencial ? 'Presencial (Consultório)' : 'Online'}`}
                                  >
                                    <span style={{ fontSize: '0.72rem' }}>{isPresencial ? '🏢' : '🌐'}</span>
                                    {renderPatientLink(s.patientName, {
                                      fontSize: '0.78rem',
                                      textDecoration: 'none',
                                    })}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()
          )}
        </Card>

        <Card title={`Saldo a Receber na Semana (${formatCurrency(weekSessionsTotal)})`}>
          {loadingSessions ? (
            <p style={{ color: 'var(--text-muted)' }}>Carregando sessões...</p>
          ) : weekSessionsToReceive.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Nenhum atendimento de Segunda a Sexta nesta semana.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              
              <div className="dashboard-scrollable-content" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {/* Mês Vigente */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.4rem', marginBottom: '0.6rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--accent-primary)', textTransform: 'uppercase' }}>
                      Mês Vigente ({selectedMonth})
                    </span>
                    <strong style={{ fontSize: '0.85rem', color: 'var(--accent-success)' }}>
                      Subtotal: {formatCurrency(totalVigente)}
                    </strong>
                  </div>
                  {sessionsVigente.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.8rem', margin: '0.5rem 0' }}>Nenhum atendimento neste mês.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {sessionsVigente.map((s) => (
                        <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-main)', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <div>
                            {renderPatientLink(s.patientName, { fontSize: '0.85rem' })}
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                              {s.patientName === 'Zenklub' ? (
                                'Total consolidado da semana'
                              ) : (
                                `${getWeekdayName(s.date)} (${s.date.split('-')[2]}/${s.date.split('-')[1]})`
                              )}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <strong style={{ fontSize: '0.85rem', color: 'var(--accent-success)' }}>
                              {formatCurrency(s.value)}
                            </strong>
                            {onMarkSessionsPaid && s.id && s.patientName !== 'Zenklub' && (
                              <button
                                type="button"
                                disabled={markingPaidKey === s.id}
                                onClick={async () => {
                                  setMarkingPaidKey(s.id!);
                                  try {
                                    await onMarkSessionsPaid([s.id!], s.patientName);
                                  } finally {
                                    setMarkingPaidKey(null);
                                  }
                                }}
                                title="Marcar sessão como paga"
                                style={{
                                  background: 'rgba(16, 185, 129, 0.14)',
                                  border: '1px solid rgba(16, 185, 129, 0.4)',
                                  color: 'var(--accent-success)',
                                  borderRadius: '5px',
                                  padding: '0.12rem 0.48rem',
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  cursor: markingPaidKey === s.id ? 'wait' : 'pointer',
                                  opacity: markingPaidKey === s.id ? 0.6 : 1,
                                  fontFamily: 'inherit',
                                }}
                              >
                                {markingPaidKey === s.id ? '...' : 'Pago'}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mês Anterior */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.4rem', marginBottom: '0.6rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      Mês Anterior ({previousMonthName})
                    </span>
                    <strong style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      Subtotal: {formatCurrency(totalAnterior)}
                    </strong>
                  </div>
                  {sessionsAnterior.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.8rem', margin: '0.5rem 0' }}>Nenhum atendimento pendente do mês anterior.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {sessionsAnterior.map((s) => (
                        <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-main)', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <div>
                            {renderPatientLink(s.patientName, { fontSize: '0.85rem' })}
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                              {s.patientName === 'Zenklub' ? (
                                'Total consolidado da semana'
                              ) : (
                                `${getWeekdayName(s.date)} (${s.date.split('-')[2]}/${s.date.split('-')[1]})`
                              )}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <strong style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                              {formatCurrency(s.value)}
                            </strong>
                            {onMarkSessionsPaid && s.id && s.patientName !== 'Zenklub' && (
                              <button
                                type="button"
                                disabled={markingPaidKey === s.id}
                                onClick={async () => {
                                  setMarkingPaidKey(s.id!);
                                  try {
                                    await onMarkSessionsPaid([s.id!], s.patientName);
                                  } finally {
                                    setMarkingPaidKey(null);
                                  }
                                }}
                                title="Marcar sessão como paga"
                                style={{
                                  background: 'rgba(16, 185, 129, 0.14)',
                                  border: '1px solid rgba(16, 185, 129, 0.4)',
                                  color: 'var(--accent-success)',
                                  borderRadius: '5px',
                                  padding: '0.12rem 0.48rem',
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  cursor: markingPaidKey === s.id ? 'wait' : 'pointer',
                                  opacity: markingPaidKey === s.id ? 0.6 : 1,
                                  fontFamily: 'inherit',
                                }}
                              >
                                {markingPaidKey === s.id ? '...' : 'Pago'}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Total Geral da Semana */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', marginTop: '0.75rem', flexShrink: 0 }}>
                <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>Total Geral da Semana:</strong>
                <strong style={{ fontSize: '1rem', color: 'var(--accent-success)' }}>{formatCurrency(weekSessionsTotal)}</strong>
              </div>

            </div>
          )}
        </Card>

        <Card title="Origem dos Analisandos Ativos">
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
            <div className="dashboard-scrollable-content" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
              {(isFromDecember2026Onwards
                ? [
                    { key: 'particular', label: 'Particular' },
                    { key: 'social_clinic', label: 'Clínica Social' },
                    { key: 'training_student', label: 'Aluno em Formação' },
                    { key: 'supervision', label: 'Supervisão' }
                  ]
                : [
                    { key: 'particular', label: 'Particular' },
                    { key: 'social_clinic', label: 'Clínica Social' },
                    { key: 'integrando_ser', label: 'Integrando Ser' },
                    { key: 'training_student', label: 'Aluno em Formação' },
                    { key: 'supervision', label: 'Supervisão' }
                  ]
              ).map((item) => {
                const activeCount = patients.filter(p => p.status === 'active').length;
                const count = patients.filter(
                  p => getEffectivePatientOrigin(p, isFromDecember2026Onwards) === item.key && p.status === 'active'
                ).length;
                const pct = activeCount > 0 ? (count / activeCount) * 100 : 0;
                return (
                  <div key={item.key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        {item.label}
                      </span>
                      <strong>{count} ({Math.round(pct)}%)</strong>
                    </div>
                    <div style={{ background: 'var(--bg-main)', height: '8px', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, background: 'var(--accent-primary-gradient)', height: '100%', borderRadius: '4px' }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', marginTop: '0.75rem', flexShrink: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                <span>Total de Supervisão:</span>
                <strong>{patients.filter(p => p.origin === 'supervision' && p.status === 'active').length}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 'bold' }}>
                <span>Total das Outras Categorias:</span>
                <strong>{patients.filter(p => p.origin !== 'supervision' && p.status === 'active').length}</strong>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Card Pequeno: Pacientes Ativos Há 1 Ano ou Mais Sem Reajuste */}
      <div style={{ marginTop: '1.25rem' }}>
        <div
          className="card"
          style={{
            padding: '1rem 1.25rem',
            minHeight: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid var(--border-color)',
              paddingBottom: '0.5rem',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <h3
              style={{
                fontSize: '0.95rem',
                fontWeight: 700,
                color: 'var(--text-secondary)',
                margin: 0,
              }}
            >
              Pacientes Ativos Há 1 Ano ou Mais Sem Reajuste
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              {onAddManualReadjustment && (
                <button
                  type="button"
                  onClick={() => {
                    setReadjustmentSearchTerm('');
                    setShowAddReadjustmentModal(true);
                  }}
                  title="Buscar e adicionar manualmente um paciente à lista de reajuste"
                  style={{
                    background: 'rgba(56, 189, 248, 0.14)',
                    border: '1px solid rgba(56, 189, 248, 0.4)',
                    color: 'var(--accent-primary)',
                    borderRadius: '999px',
                    padding: '0.18rem 0.65rem',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    transition: 'var(--transition-smooth)',
                  }}
                >
                  + Adicionar paciente
                </button>
              )}
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '0.15rem 0.5rem',
                  borderRadius: '999px',
                  background:
                    overdueReadjustmentPatients.length > 0
                      ? 'rgba(245, 158, 11, 0.15)'
                      : 'rgba(16, 185, 129, 0.15)',
                  color:
                    overdueReadjustmentPatients.length > 0
                      ? 'var(--accent-warning)'
                      : 'var(--accent-success)',
                  border: `1px solid ${
                    overdueReadjustmentPatients.length > 0
                      ? 'var(--accent-warning)'
                      : 'var(--accent-success)'
                  }`,
                }}
              >
                {overdueReadjustmentPatients.length}{' '}
                {overdueReadjustmentPatients.length === 1
                  ? 'paciente'
                  : 'pacientes'}
              </span>
            </div>
          </div>

          {overdueReadjustmentPatients.length === 0 ? (
            <p
              style={{
                color: 'var(--text-muted)',
                fontStyle: 'italic',
                fontSize: '0.82rem',
                margin: 0,
              }}
            >
              Nenhum paciente ativo completou 1 ano ou mais sem reajuste até hoje.
            </p>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fill, minmax(min(320px, 100%), 1fr))',
                gap: '0.6rem',
                maxHeight: '210px',
                overflowY: 'auto',
                paddingRight: '0.25rem',
              }}
            >
              {overdueReadjustmentPatients.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '0.5rem 0.75rem',
                    gap: '0.5rem',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      {renderPatientLink(item.name, { fontSize: '0.85rem' })}
                      {item.isManual && !item.isOneYearOrMore && (
                        <span
                          style={{
                            background: 'rgba(56, 189, 248, 0.14)',
                            border: '1px solid rgba(56, 189, 248, 0.35)',
                            color: 'var(--accent-primary)',
                            borderRadius: '5px',
                            padding: '0.08rem 0.4rem',
                            fontSize: '0.64rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                          }}
                        >
                          Manual
                        </span>
                      )}
                      {onAckReadjustmentReminder && item.patientId && (
                        <button
                          type="button"
                          onClick={() => onAckReadjustmentReminder(item.patientId!)}
                          title="Retirar da lista e lembrar novamente daqui a 1 ano"
                          style={{
                            background: 'rgba(16, 185, 129, 0.14)',
                            border: '1px solid rgba(16, 185, 129, 0.4)',
                            color: 'var(--accent-success)',
                            borderRadius: '5px',
                            padding: '0.1rem 0.45rem',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            textTransform: 'uppercase',
                            fontFamily: 'inherit',
                          }}
                        >
                          OK
                        </button>
                      )}
                      {item.isManual && !item.isOneYearOrMore && onRemoveManualReadjustment && item.patientId && (
                        <button
                          type="button"
                          onClick={() => onRemoveManualReadjustment(item.patientId!)}
                          title="Remover da lista manual sem reiniciar a contagem de 1 ano"
                          style={{
                            background: 'rgba(239, 68, 68, 0.12)',
                            border: '1px solid rgba(239, 68, 68, 0.35)',
                            color: 'var(--accent-danger)',
                            borderRadius: '5px',
                            padding: '0.1rem 0.45rem',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            textTransform: 'uppercase',
                            fontFamily: 'inherit',
                          }}
                        >
                          Remover
                        </button>
                      )}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {item.lastReadjustmentDate
                        ? `Último reajuste: ${fmtDateBr(item.lastReadjustmentDate)}`
                        : item.firstSessionDate || item.referenceDate
                          ? `Sem reajuste (1ª sessão: ${fmtDateBr(item.firstSessionDate || item.referenceDate)})`
                          : 'Sem reajuste registrado'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                    {onUpdateSuggestedReadjustmentValue && item.patientId && (
                      <div style={{ textAlign: 'right' }}>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            color: 'var(--accent-primary)',
                            display: 'block',
                            marginBottom: '0.1rem',
                          }}
                        >
                          Sugestão
                        </span>
                        {hideValues ? (
                          <strong style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>R$ ••••</strong>
                        ) : (
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.2rem',
                              background: 'var(--bg-surface)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '6px',
                              padding: '0.12rem 0.35rem',
                            }}
                          >
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>R$</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="—"
                              title="Valor sugerido para reajuste (apenas rascunho no dashboard)"
                              value={
                                suggestedValueDrafts[item.patientId] !== undefined
                                  ? suggestedValueDrafts[item.patientId]
                                  : item.suggestedReadjustmentValue !== undefined
                                    ? String(item.suggestedReadjustmentValue).replace('.', ',')
                                    : ''
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                if (/^[0-9]*[.,]?[0-9]{0,2}$/.test(val)) {
                                  setSuggestedValueDrafts(prev => ({
                                    ...prev,
                                    [item.patientId!]: val,
                                  }));
                                }
                              }}
                              onBlur={() =>
                                commitSuggestedReadjustmentValue(
                                  item.patientId!,
                                  item.suggestedReadjustmentValue
                                )
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.currentTarget.blur();
                                } else if (e.key === 'Escape') {
                                  setSuggestedValueDrafts(prev => {
                                    const next = { ...prev };
                                    delete next[item.patientId!];
                                    return next;
                                  });
                                  e.currentTarget.blur();
                                }
                              }}
                              style={{
                                width: '56px',
                                background: 'transparent',
                                border: 'none',
                                outline: 'none',
                                color: 'var(--accent-primary)',
                                fontSize: '0.82rem',
                                fontWeight: 700,
                                textAlign: 'right',
                                fontFamily: 'inherit',
                              }}
                            />
                          </div>
                        )}
                      </div>
                    )}
                    <div style={{ textAlign: 'right' }}>
                      <span
                        style={{
                          fontSize: '0.68rem',
                          color: 'var(--text-muted)',
                          display: 'block',
                        }}
                      >
                        Sessão
                      </span>
                      <strong
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {formatCurrency(item.currentRate)}
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <AnnualEvolutionCard
        selectedYear={selectedYear}
        selectedMonth={selectedMonth}
        patients={patients}
        sessions={sessions}
        formatCurrency={formatCurrency}
        getSessionValueHelper={getSessionValueHelper}
      />
      <DashboardModals
        showInvestimentosModal={showInvestimentosModal}
        onCloseInvestimentosModal={() => setShowInvestimentosModal(false)}
        showZenklubModal={showZenklubModal}
        onCloseZenklubModal={() => setShowZenklubModal(false)}
        showReceitaModal={showReceitaModal}
        onCloseReceitaModal={() => setShowReceitaModal(false)}
        showPendenteModal={showPendenteModal}
        onClosePendenteModal={() => setShowPendenteModal(false)}
        showPrevistaModal={showPrevistaModal}
        onClosePrevistaModal={() => setShowPrevistaModal(false)}
        showAddReadjustmentModal={showAddReadjustmentModal}
        onCloseAddReadjustmentModal={() => setShowAddReadjustmentModal(false)}
        readjustmentSearchTerm={readjustmentSearchTerm}
        onChangeReadjustmentSearchTerm={setReadjustmentSearchTerm}
        markingPaidKey={markingPaidKey}
        onSetMarkingPaidKey={setMarkingPaidKey}
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
        prefix={prefix}
        isFromOctoberOnwards={isFromOctoberOnwards}
        patients={patients}
        sessions={sessions}
        totalMetrics={totalMetrics}
        weekPaidSessions={weekPaidSessions}
        weekReceivedTotal={weekReceivedTotal}
        weeklyInvestment={weeklyInvestment}
        monthlyAccumulatedInvestment={monthlyAccumulatedInvestment}
        zenklubCyclePeriodLabel={zenklubCyclePeriodLabel}
        zenklubSessionsForDetail={zenklubSessionsForDetail}
        zenklubTotalFaturado={zenklubTotalFaturado}
        previstaList={previstaList}
        totalPrevistaCalculated={totalPrevistaCalculated}
        availablePatientsForManualReadjustment={availablePatientsForManualReadjustment}
        formatCurrency={formatCurrency}
        fmtDateBr={fmtDateBr}
        getSessionValueHelper={getSessionValueHelper}
        renderPatientLink={renderPatientLink}
        onMarkSessionsPaid={onMarkSessionsPaid}
        onAddManualReadjustment={onAddManualReadjustment}
      />
    </div>
  );
}
