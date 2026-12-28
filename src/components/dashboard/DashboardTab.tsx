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
import { AnnualEvolutionCard } from './AnnualEvolutionCard';
import { DashboardModals } from './DashboardModals';
import { WeeklyScheduleCard } from './WeeklyScheduleCard';
import { WeeklyReceivablesCard } from './WeeklyReceivablesCard';
import { OriginDistributionCard } from './OriginDistributionCard';
import { ReadjustmentsCard } from './ReadjustmentsCard';
import type { Session, Patient } from '../../types';
import { isPeriodFromDecember2026Onwards } from '../../utils/patientOrigin';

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
        <WeeklyScheduleCard
          loadingUpcomingSessions={loadingUpcomingSessions}
          loadingSessions={loadingSessions}
          sessions={sessions}
          upcomingSessions={upcomingSessions}
          renderPatientLink={renderPatientLink}
        />

        <WeeklyReceivablesCard
          loadingSessions={loadingSessions}
          weekSessionsToReceive={weekSessionsToReceive}
          weekSessionsTotal={weekSessionsTotal}
          sessionsVigente={sessionsVigente}
          sessionsAnterior={sessionsAnterior}
          totalVigente={totalVigente}
          totalAnterior={totalAnterior}
          selectedMonth={selectedMonth}
          previousMonthName={previousMonthName}
          markingPaidKey={markingPaidKey}
          onSetMarkingPaidKey={setMarkingPaidKey}
          formatCurrency={formatCurrency}
          getWeekdayName={getWeekdayName}
          renderPatientLink={renderPatientLink}
          onMarkSessionsPaid={onMarkSessionsPaid}
        />

        <OriginDistributionCard
          patients={patients}
          isFromDecember2026Onwards={isFromDecember2026Onwards}
        />
      </div>

      <ReadjustmentsCard
        overdueReadjustmentPatients={overdueReadjustmentPatients}
        hideValues={hideValues}
        formatCurrency={formatCurrency}
        fmtDateBr={fmtDateBr}
        renderPatientLink={renderPatientLink}
        onOpenAddModal={
          onAddManualReadjustment
            ? () => {
                setReadjustmentSearchTerm('');
                setShowAddReadjustmentModal(true);
              }
            : undefined
        }
        onAckReadjustmentReminder={onAckReadjustmentReminder}
        onRemoveManualReadjustment={onRemoveManualReadjustment}
        onUpdateSuggestedReadjustmentValue={onUpdateSuggestedReadjustmentValue}
      />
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
