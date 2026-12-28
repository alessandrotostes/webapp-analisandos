import React from 'react';
import type { Patient } from '../../types';
import { Card } from '../ui/Card';
import {
  formatDateBr,
  formatDurationMonths,
  type MonthlySupervisionBlock,
} from '../../utils/supervisionSchedule';

interface SupervisionMonthlyPlanCardProps {
  hasPatients: boolean;
  monthlySchedule: MonthlySupervisionBlock[];
  renderPatientName: (patient: Patient) => React.ReactNode;
  renderRegisterButton: (patient: Patient, options?: { label?: string; tone?: 'success' | 'subtle' }) => React.ReactNode;
  onSkipSupervisionForMonth?: (patientId: string, monthKey: string) => Promise<void>;
}

export function SupervisionMonthlyPlanCard({
  hasPatients,
  monthlySchedule,
  renderPatientName,
  renderRegisterButton,
  onSkipSupervisionForMonth,
}: SupervisionMonthlyPlanCardProps) {
  return (
    <Card title="Próximos 3 Meses — 2 Analisandos por Mês">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', maxHeight: '720px', overflowY: 'auto', paddingRight: '0.25rem' }}>
        {!hasPatients ? (
          <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem', textAlign: 'center', margin: '2rem 0' }}>
            Nenhum analisando ativo encontrado para o planejamento de supervisão.
          </p>
        ) : (
          monthlySchedule.map((monthBlock, mIdx) => {
            const doneInBlockCount = monthBlock.picks.filter((p) => !!p.alreadyDoneInMonth).length;
            return (
              <div
                key={monthBlock.monthKey}
                style={{
                  padding: '0.9rem',
                  borderRadius: '10px',
                  border: mIdx === 0 ? '1px solid rgba(56, 189, 248, 0.5)' : '1px dashed var(--border-color)',
                  background: mIdx === 0 ? 'rgba(56, 189, 248, 0.06)' : 'var(--bg-main)',
                  opacity: mIdx === 0 ? 1 : 0.78,
                  transition: 'var(--transition-smooth)',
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
                          border: `1px solid ${doneInBlockCount >= 2 ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.35)'}`,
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
                        flexWrap: 'wrap',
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
                                border: '1px solid rgba(16, 185, 129, 0.35)',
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
                            border: '1px solid var(--border-color)',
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
                                  fontFamily: 'inherit',
                                }}
                              >
                                Pular
                              </button>
                            )}
                            {renderRegisterButton(metrics.patient, {
                              label: alreadyDoneInMonth ? '+ Nova data' : '+ Registrar',
                              tone: alreadyDoneInMonth ? 'subtle' : 'success',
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
  );
}
