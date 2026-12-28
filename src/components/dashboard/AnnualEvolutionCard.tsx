import React from 'react';
import { Card } from '../ui/Card';
import type { Patient, Session } from '../../types';

interface AnnualEvolutionCardProps {
  selectedYear: number;
  selectedMonth: string;
  patients: Patient[];
  sessions: Session[];
  formatCurrency: (val: number) => string;
  getSessionValueHelper: (s: Session) => number;
}

export const AnnualEvolutionCard: React.FC<AnnualEvolutionCardProps> = ({
  selectedYear,
  selectedMonth,
  patients,
  sessions,
  formatCurrency,
  getSessionValueHelper,
}) => (
      <div style={{ marginTop: '1.5rem' }}>
        <Card title={`Evolução da Clínica ao Longo do Ano (${selectedYear})`}>
          {(() => {
            const monthsInfo = [
              { num: '01', short: 'Jan', full: 'Janeiro' },
              { num: '02', short: 'Fev', full: 'Fevereiro' },
              { num: '03', short: 'Mar', full: 'Março' },
              { num: '04', short: 'Abr', full: 'Abril' },
              { num: '05', short: 'Mai', full: 'Maio' },
              { num: '06', short: 'Jun', full: 'Junho' },
              { num: '07', short: 'Jul', full: 'Julho' },
              { num: '08', short: 'Ago', full: 'Agosto' },
              { num: '09', short: 'Set', full: 'Setembro' },
              { num: '10', short: 'Out', full: 'Outubro' },
              { num: '11', short: 'Nov', full: 'Novembro' },
              { num: '12', short: 'Dez', full: 'Dezembro' }
            ];

            const zenklubPats = patients.filter(p => p.origin === 'zenklub');
            const zenklubNames = new Set(zenklubPats.map(p => p.name));
            const nowDate = new Date();
            const currentYearNum = nowDate.getFullYear();
            const currentMonthNum = nowDate.getMonth() + 1;

            const monthlyStats = monthsInfo.map((m, idx) => {
              const mPrefix = `${selectedYear}-${m.num}`;
              const isOctOrAfter = selectedYear > 2026 || (selectedYear === 2026 && idx + 1 >= 10);
              const isCurrentMonth = selectedYear === currentYearNum && idx + 1 === currentMonthNum;

              const validMonthSessions = (sessions || []).filter(s => {
                if (!s.date || !s.date.startsWith(mPrefix)) return false;
                return !s.isCancelled || s.isCharged;
              });

              const uniquePatients = new Set(validMonthSessions.map(s => s.patientName));
              if (isCurrentMonth) {
                patients
                  .filter(p => p.status === 'active')
                  .forEach(p => uniquePatients.add(p.name));
              }
              const patientsCount = uniquePatients.size;

              const nonZenklubValidSessions = validMonthSessions.filter(s => {
                const isZk = !isOctOrAfter && (s.patientType === 'zenklub' || (s.patientType === undefined && (zenklubNames.has(s.patientName) || s.modality === 'zenklub')));
                return !isZk;
              });

              const pendingCount = nonZenklubValidSessions.filter(
                s => !s.isPaid && !s.isPackage
              ).length;

              const nonZenklubPaidRevenue = nonZenklubValidSessions
                .filter(s => s.isPaid === true || s.isPackage === true)
                .reduce((sum, s) => sum + getSessionValueHelper(s), 0);

              let zenklubCycleRevenue = 0;
              if (!isOctOrAfter) {
                const M = idx + 1;
                let startMonthIndex = M - 1;
                let startYear = selectedYear;
                if (startMonthIndex === 0) {
                  startMonthIndex = 12;
                  startYear = selectedYear - 1;
                }
                const startStr = `${startYear}-${String(startMonthIndex).padStart(2, '0')}-24`;
                const endStr = `${selectedYear}-${m.num}-23`;
                const now = new Date();
                const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                const paymentDateStr = `${selectedYear}-${m.num}-06`;

                if (todayStr >= paymentDateStr) {
                  zenklubCycleRevenue = (sessions || [])
                    .filter(s => {
                      const isZk = s.patientType === 'zenklub' || (s.patientType === undefined && (zenklubNames.has(s.patientName) || s.modality === 'zenklub'));
                      return isZk && s.date >= startStr && s.date <= endStr && s.date <= todayStr && (!s.isCancelled || s.isCharged);
                    })
                    .reduce((sum, s) => sum + getSessionValueHelper(s), 0);
                }
              }

              return {
                ...m,
                patientsCount,
                pendingCount,
                revenue: nonZenklubPaidRevenue + zenklubCycleRevenue
              };
            });

            const maxPatients = Math.max(...monthlyStats.map(m => m.patientsCount), 0);
            const maxRevenue = Math.max(...monthlyStats.map(m => m.revenue), 0);

            const monthsWithPatients = monthlyStats.filter(m => m.patientsCount > 0);
            const minPatients = monthsWithPatients.length > 0
              ? Math.min(...monthsWithPatients.map(m => m.patientsCount))
              : 0;

            const monthsWithRevenueAndNoPending = monthlyStats.filter(
              m => m.revenue > 0 && m.pendingCount === 0
            );
            const minRevenue = monthsWithRevenueAndNoPending.length > 0
              ? Math.min(...monthsWithRevenueAndNoPending.map(m => m.revenue))
              : 0;

            const peakPatientMonths = maxPatients > 0
              ? monthlyStats.filter(m => m.patientsCount === maxPatients)
              : [];
            const lowPatientMonths = minPatients > 0
              ? monthsWithPatients.filter(m => m.patientsCount === minPatients)
              : [];

            const peakRevenueMonths = maxRevenue > 0
              ? monthlyStats.filter(m => m.revenue === maxRevenue)
              : [];
            const lowRevenueMonths = minRevenue > 0
              ? monthsWithRevenueAndNoPending.filter(m => m.revenue === minRevenue)
              : [];

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '0.5rem' }}>
                {/* Destaques do Ano: Maiores em Azul e Menores em Vermelho */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: '1rem' }}>
                  {/* Maior Quantidade de Pacientes (Azul) */}
                  <div style={{ background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: '10px', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>
                        Maior Qtd. de Pacientes
                      </span>
                      <strong style={{ fontSize: '0.95rem', color: 'var(--accent-primary)' }}>
                        {peakPatientMonths.length > 0 ? peakPatientMonths.map(m => m.full).join(', ') : 'Sem registros'}
                      </strong>
                    </div>
                    <strong style={{ fontSize: '1.1rem', color: 'var(--accent-primary)', whiteSpace: 'nowrap' }}>
                      {maxPatients} pac.
                    </strong>
                  </div>

                  {/* Maior Ganho Financeiro (Azul) */}
                  <div style={{ background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: '10px', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>
                        Maior Ganho Financeiro
                      </span>
                      <strong style={{ fontSize: '0.95rem', color: 'var(--accent-primary)' }}>
                        {peakRevenueMonths.length > 0 ? peakRevenueMonths.map(m => m.full).join(', ') : 'Sem registros'}
                      </strong>
                    </div>
                    <strong style={{ fontSize: '1.1rem', color: 'var(--accent-primary)', whiteSpace: 'nowrap' }}>
                      {formatCurrency(maxRevenue)}
                    </strong>
                  </div>

                  {/* Menor Quantidade de Pacientes (Vermelho) */}
                  <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '10px', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>
                        Menor Qtd. de Pacientes
                      </span>
                      <strong style={{ fontSize: '0.95rem', color: 'var(--accent-danger)' }}>
                        {lowPatientMonths.length > 0 ? lowPatientMonths.map(m => m.full).join(', ') : 'Sem registros'}
                      </strong>
                    </div>
                    <strong style={{ fontSize: '1.1rem', color: 'var(--accent-danger)', whiteSpace: 'nowrap' }}>
                      {minPatients} pac.
                    </strong>
                  </div>

                  {/* Menor Ganho Financeiro sem Pendências (Vermelho) */}
                  <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '10px', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>
                        Menor Ganho (Sem Pendências)
                      </span>
                      <strong style={{ fontSize: '0.95rem', color: 'var(--accent-danger)' }}>
                        {lowRevenueMonths.length > 0 ? lowRevenueMonths.map(m => m.full).join(', ') : 'Sem registros'}
                      </strong>
                    </div>
                    <strong style={{ fontSize: '1.1rem', color: 'var(--accent-danger)', whiteSpace: 'nowrap' }}>
                      {formatCurrency(minRevenue)}
                    </strong>
                  </div>
                </div>

                {/* Legenda */}
                <div style={{ display: 'flex', gap: '1.25rem', justifyContent: 'flex-end', fontSize: '0.75rem', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#cbd5e1', display: 'inline-block' }} />
                    Pacientes (Cinza Pastel)
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#86efac', display: 'inline-block' }} />
                    Ganho Financeiro (Verde Pastel)
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: 'var(--accent-primary)', display: 'inline-block' }} />
                    Mês de Alta (Azul)
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: 'var(--accent-danger)', display: 'inline-block' }} />
                    Mês de Baixa (Vermelho)
                  </span>
                </div>

                {/* Gráfico de Barras Simples (Jan a Dez) */}
                <div
                  style={{
                    overflowX: 'auto',
                    WebkitOverflowScrolling: 'touch',
                    background: 'var(--bg-main)',
                    borderRadius: '12px',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(12, minmax(68px, 1fr))',
                      gap: '0.5rem',
                      alignItems: 'end',
                      minHeight: '210px',
                      minWidth: 'max-content',
                      width: '100%',
                      padding: '1rem 0.5rem 0.75rem 0.5rem',
                    }}
                  >
                    {monthlyStats.map((m) => {
                      const patHeightPct = maxPatients > 0 ? Math.max((m.patientsCount / maxPatients) * 100, m.patientsCount > 0 ? 8 : 2) : 2;
                      const revHeightPct = maxRevenue > 0 ? Math.max((m.revenue / maxRevenue) * 100, m.revenue > 0 ? 8 : 2) : 2;
                      const isPeakPat = maxPatients > 0 && m.patientsCount === maxPatients;
                      const isLowPat = minPatients > 0 && minPatients < maxPatients && m.patientsCount === minPatients;
                      const isPeakRev = maxRevenue > 0 && m.revenue === maxRevenue;
                      const isLowRev = minRevenue > 0 && minRevenue < maxRevenue && m.pendingCount === 0 && m.revenue === minRevenue;
                      const isSelected = selectedMonth && m.full.toUpperCase() === selectedMonth.toUpperCase();

                      const patColor = isPeakPat
                        ? 'var(--accent-primary)'
                        : isLowPat
                          ? 'var(--accent-danger)'
                          : 'rgba(203, 213, 225, 0.75)';
                      const revColor = isPeakRev
                        ? 'var(--accent-primary)'
                        : isLowRev
                          ? 'var(--accent-danger)'
                          : 'rgba(134, 239, 172, 0.75)';

                      return (
                        <div
                          key={m.num}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.35rem 0.2rem',
                            borderRadius: '8px',
                            background: isSelected ? 'var(--surface-subtle-hover)' : 'transparent',
                            border: isSelected ? '1px solid var(--accent-primary)' : '1px solid transparent'
                          }}
                          title={`${m.full}/${selectedYear}: ${m.patientsCount} pacientes | ${formatCurrency(m.revenue)}${m.pendingCount > 0 ? ` (${m.pendingCount} pendente(s))` : ''}`}
                        >
                          {/* Valores no topo */}
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: '0.65rem', lineHeight: 1.2, minHeight: '26px', justifyContent: 'flex-end' }}>
                            <span style={{ color: isPeakPat ? 'var(--accent-primary)' : isLowPat ? 'var(--accent-danger)' : 'var(--text-secondary)', fontWeight: isPeakPat || isLowPat ? '700' : '500' }}>
                              {m.patientsCount} pac.
                            </span>
                            <span style={{ color: isPeakRev ? 'var(--accent-primary)' : isLowRev ? 'var(--accent-danger)' : 'var(--text-muted)', fontWeight: isPeakRev || isLowRev ? '700' : '500', whiteSpace: 'nowrap' }}>
                              {m.revenue > 0 ? formatCurrency(m.revenue) : 'R$ 0'}
                            </span>
                          </div>

                          {/* Barras */}
                          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: '5px', height: '120px', width: '100%' }}>
                            <div
                              style={{
                                width: '14px',
                                height: `${patHeightPct}%`,
                                background: patColor,
                                borderRadius: '4px 4px 0 0',
                                transition: 'height 0.3s ease',
                                boxShadow: isPeakPat ? '0 0 8px rgba(56, 189, 248, 0.45)' : isLowPat ? '0 0 8px rgba(239, 68, 68, 0.45)' : 'none'
                              }}
                            />
                            <div
                              style={{
                                width: '14px',
                                height: `${revHeightPct}%`,
                                background: revColor,
                                borderRadius: '4px 4px 0 0',
                                transition: 'height 0.3s ease',
                                boxShadow: isPeakRev ? '0 0 8px rgba(56, 189, 248, 0.45)' : isLowRev ? '0 0 8px rgba(239, 68, 68, 0.45)' : 'none'
                              }}
                            />
                          </div>

                          {/* Rótulo do Mês */}
                          <span style={{ fontSize: '0.75rem', fontWeight: isSelected || isPeakPat || isPeakRev || isLowPat || isLowRev ? '700' : '500', color: isPeakPat || isPeakRev ? 'var(--accent-primary)' : isLowPat || isLowRev ? 'var(--accent-danger)' : isSelected ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                            {m.short}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}
        </Card>
      </div>

);
