import React, { useState } from 'react';
import type { Patient, Session } from '../../types';

export interface PrevistaItem {
  patientName: string;
  sessionsCount: number;
  expectedValue: number;
}

export interface ReadjustmentCandidate {
  id: string;
  patientId?: string;
  name: string;
  currentRate: number;
  lastReadjustmentDate: string | null;
  firstSessionDate: string;
}

interface DashboardModalsProps {
  showInvestimentosModal: boolean;
  onCloseInvestimentosModal: () => void;
  showZenklubModal: boolean;
  onCloseZenklubModal: () => void;
  showReceitaModal: boolean;
  onCloseReceitaModal: () => void;
  showPendenteModal: boolean;
  onClosePendenteModal: () => void;
  showPrevistaModal: boolean;
  onClosePrevistaModal: () => void;
  showAddReadjustmentModal: boolean;
  onCloseAddReadjustmentModal: () => void;
  readjustmentSearchTerm: string;
  onChangeReadjustmentSearchTerm: (value: string) => void;
  markingPaidKey: string | null;
  onSetMarkingPaidKey: (key: string | null) => void;
  selectedMonth: string;
  selectedYear: number;
  prefix: string;
  isFromOctoberOnwards: boolean;
  patients: Patient[];
  sessions: Session[];
  totalMetrics: { faturado: number; recebido: number; pendente: number };
  weekPaidSessions: Session[];
  weekReceivedTotal: number;
  weeklyInvestment: number;
  monthlyAccumulatedInvestment: number;
  zenklubCyclePeriodLabel: string;
  zenklubSessionsForDetail: { patientName: string; date: string; value: number }[];
  zenklubTotalFaturado: number;
  previstaList: PrevistaItem[];
  totalPrevistaCalculated: number;
  availablePatientsForManualReadjustment: ReadjustmentCandidate[];
  formatCurrency: (val: number) => string;
  fmtDateBr: (dStr: string) => string;
  getSessionValueHelper: (s: Session) => number;
  renderPatientLink: (name: string, defaultStyle?: React.CSSProperties) => React.ReactNode;
  onMarkSessionsPaid?: (sessionIds: string[], patientName?: string) => Promise<void> | void;
  onAddManualReadjustment?: (patientId: string) => Promise<void> | void;
}

export function DashboardModals({
  showInvestimentosModal,
  onCloseInvestimentosModal,
  showZenklubModal,
  onCloseZenklubModal,
  showReceitaModal,
  onCloseReceitaModal,
  showPendenteModal,
  onClosePendenteModal,
  showPrevistaModal,
  onClosePrevistaModal,
  showAddReadjustmentModal,
  onCloseAddReadjustmentModal,
  readjustmentSearchTerm,
  onChangeReadjustmentSearchTerm,
  markingPaidKey,
  onSetMarkingPaidKey,
  selectedMonth,
  selectedYear,
  prefix,
  isFromOctoberOnwards,
  patients,
  sessions,
  totalMetrics,
  weekPaidSessions,
  weekReceivedTotal,
  weeklyInvestment,
  monthlyAccumulatedInvestment,
  zenklubCyclePeriodLabel,
  zenklubSessionsForDetail,
  zenklubTotalFaturado,
  previstaList,
  totalPrevistaCalculated,
  availablePatientsForManualReadjustment,
  formatCurrency,
  fmtDateBr,
  getSessionValueHelper,
  renderPatientLink,
  onMarkSessionsPaid,
  onAddManualReadjustment,
}: DashboardModalsProps) {
  const [addingReadjustmentId, setAddingReadjustmentId] = useState<string | null>(null);

  return (
    <>
      {showInvestimentosModal && (
        <div className="modal-overlay" onClick={onCloseInvestimentosModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px', width: '90%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0 }}>
                Detalhamento - Investimentos (20%)
              </h3>
              <button
                onClick={onCloseInvestimentosModal}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.5rem', cursor: 'pointer' }}
              >
                &times;
              </button>
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              Reserva semanal de <strong>20%</strong> sobre a receita efetivada (valores recebidos) na semana vigente.
            </p>

            {weekPaidSessions.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', padding: '1rem 0' }}>
                Nenhum pagamento confirmado nesta semana até o momento.
              </p>
            ) : (
              <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                      <th style={{ padding: '0.75rem' }}>Analisando</th>
                      <th style={{ padding: '0.75rem' }}>Data</th>
                      <th style={{ padding: '0.75rem', textAlign: 'right' }}>Recebido</th>
                      <th style={{ padding: '0.75rem', textAlign: 'right' }}>Reserva (20%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weekPaidSessions.map((item, idx) => {
                      const val = getSessionValueHelper(item);
                      return (
                        <tr key={item.id || idx} style={{ borderBottom: idx < weekPaidSessions.length - 1 ? '1px solid var(--border-color)' : 'none' }}>
                          <td style={{ padding: '0.75rem', color: 'var(--text-primary)' }}>{renderPatientLink(item.patientName, { fontWeight: '600' })}</td>
                          <td style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>{item.date ? item.date.split('-').reverse().join('/') : ''}</td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--accent-success)' }}>{formatCurrency(val)}</td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--accent-primary)', fontWeight: 'bold' }}>{formatCurrency(val * 0.20)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  Total Recebido na Semana:
                </span>
                <strong style={{ fontSize: '1rem', color: 'var(--accent-success)' }}>
                  {formatCurrency(weekReceivedTotal)}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: '600' }}>
                  Valor a Reservar na Semana (20%):
                </span>
                <strong style={{ fontSize: '1.2rem', color: 'var(--accent-primary)' }}>
                  {formatCurrency(weeklyInvestment)}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.25rem', paddingTop: '0.5rem', borderTop: '1px dashed var(--border-color)' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Acumulado no Mês ({selectedMonth} / {selectedYear}):
                </span>
                <strong style={{ fontSize: '1rem', color: 'var(--accent-primary)' }}>
                  {formatCurrency(monthlyAccumulatedInvestment)}
                </strong>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
              <button
                className="btn btn-secondary"
                onClick={onCloseInvestimentosModal}
                style={{ padding: '0.5rem 1rem', borderRadius: '6px', cursor: 'pointer', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-primary)' }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {showZenklubModal && (
        <div className="modal-overlay" onClick={onCloseZenklubModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px', width: '90%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0 }}>
                Detalhamento Zenklub - Ciclo
              </h3>
              <button
                onClick={onCloseZenklubModal}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.5rem', cursor: 'pointer' }}
              >
                &times;
              </button>
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              Período de apuração: <strong>{zenklubCyclePeriodLabel}</strong>
            </p>

            {zenklubSessionsForDetail.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', padding: '1rem 0' }}>
                Nenhuma sessão registrada para analisandos Zenklub neste ciclo.
              </p>
            ) : (
              <div style={{ maxHeight: '350px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                      <th style={{ padding: '0.75rem' }}>Analisando</th>
                      <th style={{ padding: '0.75rem' }}>Data</th>
                      <th style={{ padding: '0.75rem', textAlign: 'right' }}>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {zenklubSessionsForDetail.map((item, idx) => (
                      <tr key={idx} style={{ borderBottom: idx < zenklubSessionsForDetail.length - 1 ? '1px solid var(--border-color)' : 'none' }}>
                        <td style={{ padding: '0.75rem', color: 'var(--text-primary)' }}>{renderPatientLink(item.patientName, { fontWeight: '600' })}</td>
                        <td style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>{item.date ? item.date.split('-').reverse().join('/') : ''}</td>
                        <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--accent-success)', fontWeight: 'bold' }}>{formatCurrency(item.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                Total Consolidado:
              </span>
              <strong style={{ fontSize: '1.2rem', color: 'var(--accent-primary)' }}>
                {formatCurrency(zenklubTotalFaturado)}
              </strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
              <button
                className="btn btn-secondary"
                onClick={onCloseZenklubModal}
                style={{ padding: '0.5rem 1rem', borderRadius: '6px', cursor: 'pointer', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-primary)' }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {showReceitaModal && (
        <div className="modal-overlay" onClick={onCloseReceitaModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px', width: '90%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0 }}>
                Detalhamento - Receita Efetivada
              </h3>
              <button
                onClick={onCloseReceitaModal}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.5rem', cursor: 'pointer' }}
              >
                &times;
              </button>
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              Período: <strong>{selectedMonth || 'Todos os meses'} / {selectedYear}</strong>
            </p>

            {(() => {
              const zenklubPatients = patients.filter(p => p.origin === 'zenklub');
              const zenklubPatientNames = new Set(zenklubPatients.map(p => p.name));

              const nonZenklubMonthSessions = (sessions || []).filter(s => {
                const isZenklub = !isFromOctoberOnwards && (s.patientType === 'zenklub' || (s.patientType === undefined && (zenklubPatientNames.has(s.patientName) || s.modality === 'zenklub')));
                if (isZenklub) return false;
                return s.date && s.date.startsWith(prefix) && (!s.isCancelled || s.isCharged);
              });

              const paidMap = new Map<string, number>();
              nonZenklubMonthSessions.filter(s => s.isPaid === true || s.isPackage === true).forEach(s => {
                const current = paidMap.get(s.patientName) || 0;
                paidMap.set(s.patientName, current + getSessionValueHelper(s));
              });

              const paidItems = Array.from(paidMap.entries())
                .map(([patientName, paidValue]) => ({
                  patientName,
                  month: selectedMonth,
                  year: selectedYear,
                  paidValue
                }))
                .sort((a, b) => a.patientName.localeCompare(b.patientName));

              if (paidItems.length === 0) {
                return (
                  <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', padding: '1rem 0' }}>
                    Nenhum pagamento registrado neste período.
                  </p>
                );
              }

              return (
                <div style={{ maxHeight: '350px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                        <th style={{ padding: '0.75rem' }}>Analisando</th>
                        <th style={{ padding: '0.75rem' }}>Referência</th>
                        <th style={{ padding: '0.75rem', textAlign: 'right' }}>Valor Pago</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paidItems.map((item, idx) => (
                        <tr key={item.patientName || idx} style={{ borderBottom: idx < paidItems.length - 1 ? '1px solid var(--border-color)' : 'none' }}>
                          <td style={{ padding: '0.75rem', color: 'var(--text-primary)' }}>{renderPatientLink(item.patientName, { fontWeight: '600' })}</td>
                          <td style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>{item.month} / {item.year}</td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--accent-success)', fontWeight: 'bold' }}>{formatCurrency(item.paidValue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                Total Efetivado:
              </span>
              <strong style={{ fontSize: '1.2rem', color: 'var(--accent-success)' }}>
                {formatCurrency(totalMetrics.recebido)}
              </strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
              <button
                className="btn btn-secondary"
                onClick={onCloseReceitaModal}
                style={{ padding: '0.5rem 1rem', borderRadius: '6px', cursor: 'pointer', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-primary)' }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {showPendenteModal && (
        <div className="modal-overlay" onClick={onClosePendenteModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px', width: '90%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0 }}>
                Detalhamento - Saldo Devedor
              </h3>
              <button
                onClick={onClosePendenteModal}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.5rem', cursor: 'pointer' }}
              >
                &times;
              </button>
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              Período: <strong>{selectedMonth || 'Todos os meses'} / {selectedYear}</strong>
            </p>

            {(() => {
              const zenklubPatients = patients.filter(p => p.origin === 'zenklub');
              const zenklubPatientNames = new Set(zenklubPatients.map(p => p.name));

              const nonZenklubMonthSessions = (sessions || []).filter(s => {
                const isZenklub = !isFromOctoberOnwards && (s.patientType === 'zenklub' || (s.patientType === undefined && (zenklubPatientNames.has(s.patientName) || s.modality === 'zenklub')));
                if (isZenklub) return false;
                return s.date && s.date.startsWith(prefix) && (!s.isCancelled || s.isCharged);
              });

              const pendingMap = new Map<string, { pendingValue: number; dates: string[]; sessionIds: string[] }>();
              nonZenklubMonthSessions.filter(s => s.isPaid !== true && !s.isPackage).forEach(s => {
                const current = pendingMap.get(s.patientName) || { pendingValue: 0, dates: [], sessionIds: [] };
                current.pendingValue += getSessionValueHelper(s);
                if (s.date) {
                  current.dates.push(s.date);
                }
                if (s.id) {
                  current.sessionIds.push(s.id);
                }
                pendingMap.set(s.patientName, current);
              });

              const pendingItems = Array.from(pendingMap.entries())
                .map(([patientName, data]) => {
                  const sortedDates = [...data.dates].sort((a, b) => a.localeCompare(b));
                  return {
                    patientName,
                    dates: sortedDates,
                    sessionIds: data.sessionIds,
                    oldestDate: sortedDates[0] || '9999-99-99',
                    pendingValue: data.pendingValue
                  };
                })
                .sort((a, b) => a.oldestDate.localeCompare(b.oldestDate) || a.patientName.localeCompare(b.patientName));

              if (pendingItems.length === 0) {
                return (
                  <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', padding: '1rem 0' }}>
                    Nenhum saldo pendente neste período.
                  </p>
                );
              }

              const now = new Date();
              const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

              return (
                <div style={{ maxHeight: '350px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                        <th style={{ padding: '0.75rem' }}>Analisando</th>
                        <th style={{ padding: '0.75rem' }}>Referência</th>
                        <th style={{ padding: '0.75rem', textAlign: 'right' }}>Valor Devido</th>
                        {onMarkSessionsPaid && <th style={{ padding: '0.75rem', textAlign: 'right' }}>Ação</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {pendingItems.map((item, idx) => {
                        const rowKey = `modal-${item.patientName}`;
                        return (
                          <tr key={item.patientName || idx} style={{ borderBottom: idx < pendingItems.length - 1 ? '1px solid var(--border-color)' : 'none' }}>
                            <td style={{ padding: '0.75rem', color: 'var(--text-primary)', fontWeight: '600' }}>
                              {renderPatientLink(item.patientName)}
                            </td>
                            <td style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>
                              {item.dates.map((d, dIdx) => {
                                const isPast = d < todayStr;
                                return (
                                  <span key={d + dIdx}>
                                    <span style={{ color: isPast ? 'var(--accent-danger)' : 'var(--text-secondary)', fontWeight: isPast ? '600' : '400' }}>
                                      {d.split('-').reverse().join('/')}
                                    </span>
                                    {dIdx < item.dates.length - 1 ? ', ' : ''}
                                  </span>
                                );
                              })}
                            </td>
                            <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--accent-danger)', fontWeight: 'bold' }}>{formatCurrency(item.pendingValue)}</td>
                            {onMarkSessionsPaid && (
                              <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                                {item.sessionIds.length > 0 && (
                                  <button
                                    type="button"
                                    disabled={markingPaidKey === rowKey}
                                    onClick={async () => {
                                      onSetMarkingPaidKey(rowKey);
                                      try {
                                        await onMarkSessionsPaid(item.sessionIds, item.patientName);
                                      } finally {
                                        onSetMarkingPaidKey(null);
                                      }
                                    }}
                                    title={
                                      item.sessionIds.length > 1
                                        ? `Marcar as ${item.sessionIds.length} sessões pendentes como pagas`
                                        : 'Marcar sessão como paga'
                                    }
                                    style={{
                                      background: 'rgba(16, 185, 129, 0.14)',
                                      border: '1px solid rgba(16, 185, 129, 0.4)',
                                      color: 'var(--accent-success)',
                                      borderRadius: '5px',
                                      padding: '0.18rem 0.55rem',
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      cursor: markingPaidKey === rowKey ? 'wait' : 'pointer',
                                      opacity: markingPaidKey === rowKey ? 0.6 : 1,
                                      fontFamily: 'inherit',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    {markingPaidKey === rowKey ? '...' : 'Pago'}
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                Total Pendente:
              </span>
              <strong style={{ fontSize: '1.2rem', color: 'var(--accent-danger)' }}>
                {formatCurrency(totalMetrics.pendente)}
              </strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
              <button
                className="btn btn-secondary"
                onClick={onClosePendenteModal}
                style={{ padding: '0.5rem 1rem', borderRadius: '6px', cursor: 'pointer', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-primary)' }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {showPrevistaModal && (
        <div className="modal-overlay" onClick={onClosePrevistaModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '650px', width: '95%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0 }}>
                Detalhamento - Receita Prevista
              </h3>
              <button
                onClick={onClosePrevistaModal}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.5rem', cursor: 'pointer' }}
              >
                &times;
              </button>
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              Período: <strong>{selectedMonth || 'Todos os meses'} / {selectedYear}</strong>
            </p>

            {previstaList.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', padding: '1rem 0' }}>
                Nenhum paciente ou atendimento registrado neste período.
              </p>
            ) : (
              <>
                <div style={{ maxHeight: '350px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                        <th style={{ padding: '0.75rem' }}>Analisando</th>
                        <th style={{ padding: '0.75rem', textAlign: 'center' }}>Sessões Previstas</th>
                        <th style={{ padding: '0.75rem', textAlign: 'right' }}>Valor Previsto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previstaList.map((item, idx) => (
                        <tr key={item.patientName || idx} style={{ borderBottom: idx < previstaList.length - 1 ? '1px solid var(--border-color)' : 'none' }}>
                          <td style={{ padding: '0.75rem' }}>
                            {renderPatientLink(item.patientName, { fontWeight: '600' })}
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                            {item.sessionsCount}
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--accent-primary)', fontWeight: 'bold' }}>
                            {formatCurrency(item.expectedValue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                    Total Previsto:
                  </span>
                  <strong style={{ fontSize: '1.2rem', color: 'var(--accent-primary)' }}>
                    {formatCurrency(totalPrevistaCalculated)}
                  </strong>
                </div>
              </>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
              <button
                className="btn btn-secondary"
                onClick={onClosePrevistaModal}
                style={{ padding: '0.5rem 1rem', borderRadius: '6px', cursor: 'pointer', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-primary)' }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddReadjustmentModal && (
        <div className="modal-overlay" onClick={onCloseAddReadjustmentModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '560px', width: '92%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '700', margin: 0 }}>
                Adicionar Paciente ao Reajuste
              </h3>
              <button
                type="button"
                onClick={onCloseAddReadjustmentModal}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.5rem', cursor: 'pointer' }}
              >
                &times;
              </button>
            </div>

            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.85rem' }}>
              Busque um paciente ativo pelo nome para incluí-lo na seção de reajuste, mesmo que ainda não tenha completado 1 ano sem reajuste.
            </p>

            <input
              type="text"
              autoFocus
              value={readjustmentSearchTerm}
              onChange={(e) => onChangeReadjustmentSearchTerm(e.target.value)}
              placeholder="Buscar paciente pelo nome..."
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-main)',
                color: 'var(--text-primary)',
                fontSize: '0.9rem',
                fontFamily: 'inherit',
                marginBottom: '0.85rem',
                outline: 'none',
              }}
            />

            {(() => {
              const normalizeText = (text: string) =>
                text
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .toLowerCase();

              const queryNorm = normalizeText(readjustmentSearchTerm.trim());
              const filteredCandidates = availablePatientsForManualReadjustment.filter((item) =>
                !queryNorm ? true : normalizeText(item.name).includes(queryNorm)
              );

              if (availablePatientsForManualReadjustment.length === 0) {
                return (
                  <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem', padding: '1rem 0', textAlign: 'center' }}>
                    Todos os pacientes ativos já estão na lista de reajuste.
                  </p>
                );
              }

              if (filteredCandidates.length === 0) {
                return (
                  <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem', padding: '1rem 0', textAlign: 'center' }}>
                    Nenhum paciente encontrado para "{readjustmentSearchTerm}".
                  </p>
                );
              }

              return (
                <div
                  style={{
                    maxHeight: '320px',
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                    paddingRight: '0.2rem',
                  }}
                >
                  {filteredCandidates.map((item) => {
                    const isSaving = addingReadjustmentId === item.patientId;
                    return (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.75rem',
                          background: 'var(--bg-main)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '8px',
                          padding: '0.6rem 0.8rem',
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: 0 }}>
                          <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                            {item.name}
                          </strong>
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            {item.lastReadjustmentDate
                              ? `Último reajuste: ${fmtDateBr(item.lastReadjustmentDate)}`
                              : item.firstSessionDate
                                ? `Sem reajuste (1ª sessão: ${fmtDateBr(item.firstSessionDate)})`
                                : 'Sem reajuste registrado'}
                            {' · '}
                            Sessão: {formatCurrency(item.currentRate)}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={async () => {
                            if (!item.patientId || !onAddManualReadjustment) return;
                            setAddingReadjustmentId(item.patientId);
                            try {
                              await onAddManualReadjustment(item.patientId);
                            } finally {
                              setAddingReadjustmentId(null);
                            }
                          }}
                          style={{
                            flexShrink: 0,
                            background: 'rgba(56, 189, 248, 0.16)',
                            border: '1px solid rgba(56, 189, 248, 0.45)',
                            color: 'var(--accent-primary)',
                            borderRadius: '6px',
                            padding: '0.35rem 0.75rem',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: isSaving ? 'wait' : 'pointer',
                            opacity: isSaving ? 0.65 : 1,
                            fontFamily: 'inherit',
                          }}
                        >
                          {isSaving ? 'Adicionando...' : 'Adicionar'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onCloseAddReadjustmentModal}
                style={{ padding: '0.5rem 1rem', borderRadius: '6px', cursor: 'pointer', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-primary)' }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
