import { useState } from 'react';
import type { Patient, Session, RateReadjustment, PatientSupervision } from '../../types';
import { Button } from '../ui/Button';
import { getEffectivePatientOrigin } from '../../utils/patientOrigin';
import { PatientSessionsList } from './PatientSessionsList';
import { PatientPendingSessionsCard } from './PatientPendingSessionsCard';
import { PatientReadjustmentsCard } from './PatientReadjustmentsCard';
import { PatientSupervisionCard } from './PatientSupervisionCard';

interface PatientDashboardProps {
  hideValues?: boolean;
  selectedPatient: Patient;
  onBack: () => void;
  patientDashboardSessions: Session[];
  loadingDashboardSessions: boolean;
  handleQuickUpdatePatientStatus: (status: 'active' | 'paused' | 'ended') => void;
  generalPhoneText: string;
  setGeneralPhoneText: (txt: string) => void;
  generalEmailText: string;
  setGeneralEmailText: (txt: string) => void;
  generalDefaultRate: number;
  setGeneralDefaultRate: (rate: number) => void;
  generalNotesText: string;
  setGeneralNotesText: (txt: string) => void;
  handleSaveGeneralPatientDetails: () => void;
  handleSavePatientFicha?: (fichaData: { name: string; initialRate: number; firstSessionDate: string; packageSize?: number }) => Promise<void>;
  savingNotes: boolean;
  handleOpenSessionModal: (session?: Session) => void;
  handleDeleteSession: (id: string) => void;
  formatCurrency: (val: number) => string;
  handleUpdatePatientReadjustments: (readjustments: RateReadjustment[]) => Promise<void>;
  handleUpdatePatientSupervisions?: (supervisions: PatientSupervision[]) => Promise<void>;
  handleToggleSessionPaymentStatus: (session: Session) => Promise<void>;
  handleToggleSessionCancellation: (session: Session) => Promise<void>;
  handleToggleSessionCharge: (session: Session) => Promise<void>;
  handleUpdateSessionValue: (sessionId: string, value: number) => Promise<void>;
  handleUpdateSessionNotes: (sessionId: string, notes: string) => Promise<void>;
  handleUpdateSessionDate: (sessionId: string, date: string) => Promise<void>;
  handleUpdateSessionModality: (sessionId: string, modality: string) => Promise<void>;
  handleUpdateSessionPatientType: (sessionId: string, patientType: string) => Promise<void>;
  generalOriginText: 'particular' | 'social_clinic' | 'zenklub' | 'integrando_ser' | 'training_student' | 'supervision';
  setGeneralOriginText: (origin: 'particular' | 'social_clinic' | 'zenklub' | 'integrando_ser' | 'training_student' | 'supervision') => void;
  showConfirm: (
    message: string,
    onConfirm: () => void | Promise<void>,
    options?: {
      title?: string;
      confirmText?: string;
      cancelText?: string;
      isAlert?: boolean;
      onCancel?: () => void;
    },
  ) => void;
  isFromDecember2026Onwards?: boolean;
}

export function PatientDashboard({
  hideValues,
  selectedPatient,
  onBack,
  patientDashboardSessions,
  loadingDashboardSessions,
  handleQuickUpdatePatientStatus,
  handleSavePatientFicha,
  savingNotes,
  handleOpenSessionModal,
  handleDeleteSession,
  formatCurrency,
  handleUpdatePatientReadjustments,
  handleUpdatePatientSupervisions,
  handleToggleSessionPaymentStatus,
  handleToggleSessionCancellation,
  handleToggleSessionCharge,
  handleUpdateSessionValue,
  handleUpdateSessionNotes,
  handleUpdateSessionDate,
  handleUpdateSessionModality,
  handleUpdateSessionPatientType,
  showConfirm,
  isFromDecember2026Onwards = false,
}: PatientDashboardProps) {
  const [sessionFilter, setSessionFilter] = useState<'all' | 'notes' | 'cancelled'>('all');

  const earliestValidSession = [...patientDashboardSessions]
    .filter((s) => s.date && (!s.isCancelled || s.isCharged))
    .sort((a, b) => a.date.localeCompare(b.date))[0];

  const autoFirstSessionDate = selectedPatient.firstSessionDate || earliestValidSession?.date || '';
  const autoInitialRate =
    selectedPatient.initialRate !== undefined
      ? selectedPatient.initialRate
      : earliestValidSession?.sessionValue !== undefined && earliestValidSession.sessionValue > 0
        ? earliestValidSession.sessionValue
        : selectedPatient.defaultRate;

  const [fichaName, setFichaName] = useState(selectedPatient.name || '');
  const [fichaInitialRate, setFichaInitialRate] = useState<number>(autoInitialRate || 0);
  const [fichaFirstSessionDate, setFichaFirstSessionDate] = useState(autoFirstSessionDate);
  const [fichaPackageSize, setFichaPackageSize] = useState<number>(selectedPatient.packageSize || 4);

  const fichaSyncKey = `${selectedPatient.id ?? ''}|${selectedPatient.name}|${selectedPatient.packageSize ?? ''}|${autoInitialRate}|${autoFirstSessionDate}`;
  const [lastFichaSyncKey, setLastFichaSyncKey] = useState(fichaSyncKey);
  if (fichaSyncKey !== lastFichaSyncKey) {
    setLastFichaSyncKey(fichaSyncKey);
    setFichaName(selectedPatient.name || '');
    setFichaInitialRate(autoInitialRate || 0);
    setFichaFirstSessionDate(autoFirstSessionDate);
    setFichaPackageSize(selectedPatient.packageSize || 4);
  }

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
  };

  const sortedReadjustments = [...(selectedPatient.rateReadjustments || [])].sort(
    (a, b) => b.date.localeCompare(a.date),
  );
  const lastReadjustment = sortedReadjustments[0] || null;
  const effectiveOrigin = getEffectivePatientOrigin(selectedPatient, isFromDecember2026Onwards);
  const originLabels: Record<string, string> = {
    particular: 'Particular',
    social_clinic: 'Clínica Social',
    integrando_ser: 'Integrando Ser',
    training_student: 'Aluno em Formação',
    supervision: 'Supervisão',
    zenklub: 'Zenklub',
  };

  return (
    <div>
      {/* Header do Prontuário */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={onBack}>
            ← Voltar para Lista
          </Button>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: '800', color: 'var(--text-primary)', margin: 0 }}>
              Prontuário: {hideValues ? 'Analisando Oculto' : selectedPatient.name}
            </h2>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
              Origem:{' '}
              <span style={{ textTransform: 'uppercase', color: 'var(--accent-primary)', fontWeight: 'bold' }}>
                {originLabels[effectiveOrigin] || effectiveOrigin.replace('_', ' ')}
              </span>
              {' • '} Formato:{' '}
              <span style={{ textTransform: 'uppercase', color: 'var(--accent-primary)', fontWeight: 'bold' }}>
                {selectedPatient.format}
              </span>
              {' • '} Valor Padrão:{' '}
              <span style={{ color: 'var(--accent-success)', fontWeight: 'bold' }}>
                {formatCurrency(selectedPatient.defaultRate)}
              </span>
              {lastReadjustment && (
                <>
                  {' • '} Último Reajuste:{' '}
                  <span style={{ color: 'var(--accent-primary)', fontWeight: 'bold' }}>
                    {formatCurrency(lastReadjustment.value)}
                  </span>{' '}
                  em {formatDate(lastReadjustment.date)}
                </>
              )}
            </span>

            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ background: 'rgba(255,255,255,0.05)', padding: '0.25rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                ⏱️ <strong>Horas Feitas:</strong>{' '}
                {patientDashboardSessions.reduce((sum, s) => sum + ((s.isCancelled || s.date > todayStr) ? 0 : (s.duration || 1.0)), 0).toFixed(1)}h
              </span>
              <span style={{ background: 'rgba(255,255,255,0.05)', padding: '0.25rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                📅 <strong>Total de Sessões:</strong>{' '}
                {patientDashboardSessions.filter((s) => !s.isCancelled && s.date <= todayStr).length}
              </span>
            </div>
          </div>
        </div>
        <select
          className={`badge ${selectedPatient.status === 'active' ? 'badge-paid' : 'badge-pending'}`}
          value={selectedPatient.status}
          onChange={(e) => handleQuickUpdatePatientStatus(e.target.value as 'active' | 'paused' | 'ended')}
          style={{
            fontSize: '0.85rem',
            padding: '0.45rem 2.6rem 0.45rem 1rem',
            cursor: 'pointer',
            border: '1px solid var(--border-color)',
            outline: 'none',
            textAlign: 'center',
            fontWeight: '600',
            fontFamily: 'inherit',
            minWidth: '245px',
            appearance: 'none',
            WebkitAppearance: 'none',
            MozAppearance: 'none',
            backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='${selectedPatient.status === 'active' ? '%2310b981' : (selectedPatient.status === 'paused' ? '%23f59e0b' : '%23ef4444')}' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`,
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'calc(100% - 1.15rem) center',
            backgroundSize: '1.05rem',
          }}
        >
          <option value="active" style={{ color: 'black' }}>🟢 Em Acompanhamento</option>
          <option value="paused" style={{ color: 'black' }}>🟡 Pausado</option>
          <option value="ended" style={{ color: 'black' }}>🔴 Encerrado</option>
        </select>
      </div>

      {/* Layout Principal em 2 Colunas */}
      <div className="patient-dashboard-columns" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: '1.5rem', alignItems: 'start' }}>
        {/* COLUNA ESQUERDA: Histórico de Sessões */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '700', margin: 0 }}>Histórico de Sessões</h3>
            <Button variant="success" onClick={() => handleOpenSessionModal()} style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}>
              + Registrar Sessão
            </Button>
          </div>

          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginRight: '0.2rem' }}>Filtrar:</span>
            {([
              { key: 'all', label: 'Todas', accent: 'var(--accent-primary)', bg: 'rgba(56, 189, 248, 0.15)' },
              { key: 'notes', label: '📝 Com Anotações', accent: 'var(--accent-primary)', bg: 'rgba(56, 189, 248, 0.15)' },
              { key: 'cancelled', label: '⚠️ Faltas / Canceladas', accent: 'var(--accent-danger)', bg: 'rgba(239, 68, 68, 0.15)' },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSessionFilter(tab.key)}
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '0.2rem 0.55rem',
                  borderRadius: '999px',
                  cursor: 'pointer',
                  border: sessionFilter === tab.key ? `1px solid ${tab.accent}` : '1px solid var(--border-color)',
                  background: sessionFilter === tab.key ? tab.bg : 'transparent',
                  color: sessionFilter === tab.key ? tab.accent : 'var(--text-secondary)',
                  transition: 'var(--transition-smooth)',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {loadingDashboardSessions ? (
            <div style={{ minHeight: '924px' }}>
              <p style={{ color: 'var(--text-muted)' }}>Carregando sessões...</p>
            </div>
          ) : patientDashboardSessions.length === 0 ? (
            <div style={{ minHeight: '924px' }}>
              <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', padding: '1rem 0' }}>
                Nenhum atendimento registrado para este paciente.
              </p>
            </div>
          ) : (
            <PatientSessionsList
              selectedPatient={selectedPatient}
              sessionsList={patientDashboardSessions}
              sessionFilter={sessionFilter}
              setSessionFilter={setSessionFilter}
              formatDate={formatDate}
              formatCurrency={formatCurrency}
              handleOpenSessionModal={handleOpenSessionModal}
              handleDeleteSession={handleDeleteSession}
              handleToggleSessionPaymentStatus={handleToggleSessionPaymentStatus}
              handleToggleSessionCancellation={handleToggleSessionCancellation}
              handleToggleSessionCharge={handleToggleSessionCharge}
              handleUpdateSessionValue={handleUpdateSessionValue}
              handleUpdateSessionNotes={handleUpdateSessionNotes}
              handleUpdateSessionDate={handleUpdateSessionDate}
              handleUpdateSessionModality={handleUpdateSessionModality}
              handleUpdateSessionPatientType={handleUpdateSessionPatientType}
            />
          )}
        </div>

        {/* COLUNA DIREITA */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <PatientPendingSessionsCard
            selectedPatient={selectedPatient}
            patientDashboardSessions={patientDashboardSessions}
            loadingDashboardSessions={loadingDashboardSessions}
            todayStr={todayStr}
            formatDate={formatDate}
            formatCurrency={formatCurrency}
            handleToggleSessionPaymentStatus={handleToggleSessionPaymentStatus}
          />

          <PatientReadjustmentsCard
            selectedPatient={selectedPatient}
            sortedReadjustments={sortedReadjustments}
            formatDate={formatDate}
            formatCurrency={formatCurrency}
            handleUpdatePatientReadjustments={handleUpdatePatientReadjustments}
            showConfirm={showConfirm}
          />

          {/* Ficha do Analisando */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.15rem', minHeight: 'auto' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.45rem', margin: 0 }}>
              Ficha do Analisando
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div className="filter-group">
                <label className="filter-label">Nome Completo</label>
                <input
                  type="text"
                  className="filter-input"
                  value={fichaName}
                  onChange={(e) => setFichaName(e.target.value)}
                  placeholder="Nome completo do analisando"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
                <div className="filter-group">
                  <label className="filter-label">Valor da Sessão Inicial (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="filter-input"
                    value={fichaInitialRate !== undefined ? fichaInitialRate : ''}
                    onChange={(e) => setFichaInitialRate(Number(e.target.value))}
                    placeholder="Ex: 150.00"
                  />
                </div>

                <div className="filter-group">
                  <label className="filter-label">Primeira Sessão do Paciente</label>
                  <input
                    type="date"
                    className="filter-input"
                    value={fichaFirstSessionDate}
                    onChange={(e) => setFichaFirstSessionDate(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <Button
              variant="primary"
              onClick={() =>
                handleSavePatientFicha?.({
                  name: fichaName,
                  initialRate: fichaInitialRate,
                  firstSessionDate: fichaFirstSessionDate,
                  packageSize: fichaPackageSize,
                })
              }
              disabled={savingNotes}
              style={{ marginTop: '0.15rem' }}
            >
              {savingNotes ? 'Salvando...' : '💾 Salvar Ficha'}
            </Button>
          </div>

          <PatientSupervisionCard
            selectedPatient={selectedPatient}
            hideValues={hideValues}
            formatDate={formatDate}
            handleUpdatePatientSupervisions={handleUpdatePatientSupervisions}
            showConfirm={showConfirm}
          />
        </div>
      </div>
    </div>
  );
}
