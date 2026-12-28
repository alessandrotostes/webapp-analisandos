import React, { useMemo, useState } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useMarkSupervisionSuggested } from '../../hooks/useSupervisionSync';
import type { Patient, Session } from '../../types';
import { Button } from '../ui/Button';
import {
  buildMonthlySupervisionSchedule,
  computePatientSupervisionMetrics,
} from '../../utils/supervisionSchedule';
import { SupervisionMonthlyPlanCard } from './SupervisionMonthlyPlanCard';
import { SupervisionRankingCard } from './SupervisionRankingCard';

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

export function SupervisionTab({
  hideValues,
  patients,
  sessions,
  selectedYear,
  selectedMonth,
  onSelectPatientByName,
  onAddSupervisionForPatient,
  onMarkSupervisionSuggested,
  onSkipSupervisionForMonth,
}: SupervisionTabProps) {
  const [doneModalPatient, setDoneModalPatient] = useState<Patient | null>(null);
  const [doneDate, setDoneDate] = useState<string>('');
  const [savingDone, setSavingDone] = useState(false);

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const currentMonthKey = todayStr.slice(0, 7);

  useEscapeKey(Boolean(doneModalPatient) && !savingDone, () => setDoneModalPatient(null));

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

  const patientMetrics = useMemo(
    () => computePatientSupervisionMetrics(patients, sessions, todayStr),
    [patients, sessions, todayStr],
  );

  const monthlySchedule = useMemo(
    () => buildMonthlySupervisionSchedule(patientMetrics, selectedYear, selectedMonth),
    [patientMetrics, selectedYear, selectedMonth],
  );

  const currentMonthIdsToMark = useMemo(() => {
    const currentMonthBlock = monthlySchedule.find((b) => b.monthKey === currentMonthKey);
    if (!currentMonthBlock) return [];
    return currentMonthBlock.picks
      .map((p) => p.metrics.patient.id)
      .filter((id): id is string => !!id);
  }, [monthlySchedule, currentMonthKey]);

  useMarkSupervisionSuggested(currentMonthIdsToMark, currentMonthKey, onMarkSupervisionSuggested);

  const neverSupervisedCount = patientMetrics.filter((m) => m.supervisionsCount === 0).length;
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
          fontFamily: 'inherit',
        }}
        title={`Abrir prontuário de ${displayName}`}
      >
        {displayName}
      </button>
    );
  };

  const renderRegisterButton = (
    patient: Patient,
    options: { label?: string; tone?: 'success' | 'subtle' } = {},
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
          whiteSpace: 'nowrap',
        }}
        title={`Registrar supervisão realizada para ${displayName}`}
      >
        {label}
      </button>
    );
  };

  return (
    <div>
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

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(360px, 100%), 1fr))', gap: '1.5rem', alignItems: 'start' }}>
        <SupervisionMonthlyPlanCard
          hasPatients={patientMetrics.length > 0}
          monthlySchedule={monthlySchedule}
          renderPatientName={renderPatientName}
          renderRegisterButton={renderRegisterButton}
          onSkipSupervisionForMonth={onSkipSupervisionForMonth}
        />

        <SupervisionRankingCard
          patientMetrics={patientMetrics}
          neverSupervisedCount={neverSupervisedCount}
          currentMonthKey={currentMonthKey}
          renderPatientName={renderPatientName}
          renderRegisterButton={renderRegisterButton}
        />
      </div>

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
