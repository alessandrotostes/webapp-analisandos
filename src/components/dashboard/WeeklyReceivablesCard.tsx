import React from 'react';
import { Card } from '../ui/Card';

interface ReceivableSessionItem {
  id?: string;
  patientName: string;
  date: string;
  value: number;
  type: 'vigente' | 'anterior';
}

interface WeeklyReceivablesCardProps {
  loadingSessions: boolean;
  weekSessionsToReceive: ReceivableSessionItem[];
  weekSessionsTotal: number;
  sessionsVigente: ReceivableSessionItem[];
  sessionsAnterior: ReceivableSessionItem[];
  totalVigente: number;
  totalAnterior: number;
  selectedMonth: string;
  previousMonthName: string;
  markingPaidKey: string | null;
  onSetMarkingPaidKey: (key: string | null) => void;
  formatCurrency: (val: number) => string;
  getWeekdayName: (dateStr: string) => string;
  renderPatientLink: (name: string, defaultStyle?: React.CSSProperties) => React.ReactNode;
  onMarkSessionsPaid?: (sessionIds: string[], patientName?: string) => Promise<void> | void;
}

export function WeeklyReceivablesCard({
  loadingSessions,
  weekSessionsToReceive,
  weekSessionsTotal,
  sessionsVigente,
  sessionsAnterior,
  totalVigente,
  totalAnterior,
  selectedMonth,
  previousMonthName,
  markingPaidKey,
  onSetMarkingPaidKey,
  formatCurrency,
  getWeekdayName,
  renderPatientLink,
  onMarkSessionsPaid,
}: WeeklyReceivablesCardProps) {
  const renderSection = (
    title: string,
    titleColor: string,
    subtotal: number,
    subtotalColor: string,
    items: ReceivableSessionItem[],
    emptyText: string,
    valueColor: string,
  ) => (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.4rem', marginBottom: '0.6rem' }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: titleColor, textTransform: 'uppercase' }}>
          {title}
        </span>
        <strong style={{ fontSize: '0.85rem', color: subtotalColor }}>
          Subtotal: {formatCurrency(subtotal)}
        </strong>
      </div>
      {items.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.8rem', margin: '0.5rem 0' }}>{emptyText}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {items.map((s) => (
            <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-main)', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div>
                {renderPatientLink(s.patientName, { fontSize: '0.85rem' })}
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                  {s.patientName === 'Zenklub'
                    ? 'Total consolidado da semana'
                    : `${getWeekdayName(s.date)} (${s.date.split('-')[2]}/${s.date.split('-')[1]})`}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <strong style={{ fontSize: '0.85rem', color: valueColor }}>
                  {formatCurrency(s.value)}
                </strong>
                {onMarkSessionsPaid && s.id && s.patientName !== 'Zenklub' && (
                  <button
                    type="button"
                    disabled={markingPaidKey === s.id}
                    onClick={async () => {
                      onSetMarkingPaidKey(s.id!);
                      try {
                        await onMarkSessionsPaid([s.id!], s.patientName);
                      } finally {
                        onSetMarkingPaidKey(null);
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
  );

  return (
    <Card title={`Saldo a Receber na Semana (${formatCurrency(weekSessionsTotal)})`}>
      {loadingSessions ? (
        <p style={{ color: 'var(--text-muted)' }}>Carregando sessões...</p>
      ) : weekSessionsToReceive.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Nenhum atendimento de Segunda a Sexta nesta semana.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="dashboard-scrollable-content" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {renderSection(
              `Mês Vigente (${selectedMonth})`,
              'var(--accent-primary)',
              totalVigente,
              'var(--accent-success)',
              sessionsVigente,
              'Nenhum atendimento neste mês.',
              'var(--accent-success)',
            )}
            {renderSection(
              `Mês Anterior (${previousMonthName})`,
              'var(--text-muted)',
              totalAnterior,
              'var(--text-muted)',
              sessionsAnterior,
              'Nenhum atendimento pendente do mês anterior.',
              'var(--text-muted)',
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', marginTop: '0.75rem', flexShrink: 0 }}>
            <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>Total Geral da Semana:</strong>
            <strong style={{ fontSize: '1rem', color: 'var(--accent-success)' }}>{formatCurrency(weekSessionsTotal)}</strong>
          </div>
        </div>
      )}
    </Card>
  );
}
