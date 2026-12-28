import type { Patient, Session } from '../../types';

interface PatientPendingSessionsCardProps {
  selectedPatient: Patient;
  patientDashboardSessions: Session[];
  loadingDashboardSessions: boolean;
  todayStr: string;
  formatDate: (dateStr: string) => string;
  formatCurrency: (val: number) => string;
  handleToggleSessionPaymentStatus: (session: Session) => Promise<void>;
}

export function PatientPendingSessionsCard({
  selectedPatient,
  patientDashboardSessions,
  loadingDashboardSessions,
  todayStr,
  formatDate,
  formatCurrency,
  handleToggleSessionPaymentStatus,
}: PatientPendingSessionsCardProps) {
  const currentMonthPrefix = todayStr.slice(0, 7);
  const validUpToToday = patientDashboardSessions.filter(
    (s) => s.date && s.date <= todayStr && (!s.isCancelled || s.isCharged),
  );
  const pendingUpToToday = validUpToToday
    .filter((s) => !s.isPaid && !s.isPackage)
    .sort((a, b) => a.date.localeCompare(b.date));

  const hasPending = pendingUpToToday.length > 0;
  const paidCurrentMonthUpToToday = validUpToToday
    .filter((s) => s.date.startsWith(currentMonthPrefix) && (s.isPaid || s.isPackage))
    .sort((a, b) => b.date.localeCompare(a.date));

  const displayList = hasPending ? pendingUpToToday : paidCurrentMonthUpToToday;

  const packageSize = selectedPatient.packageSize || 4;
  const sortedValidSessions = [...patientDashboardSessions]
    .filter((s) => (!s.isCancelled || s.isCharged) && s.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  let packageCounter = 0;
  const packageSessionInfoMap = new Map<string, { current: number; total: number; isLast: boolean }>();
  sortedValidSessions.forEach((s) => {
    if (s.packageSessionIndex !== undefined && s.packageTotalSessions !== undefined) {
      const current = s.packageSessionIndex;
      const total = s.packageTotalSessions;
      if (s.id) {
        packageSessionInfoMap.set(s.id, { current, total, isLast: current === total });
      }
    } else if (s.isPackage) {
      const currentNum = (packageCounter % packageSize) + 1;
      packageCounter++;
      const isLast = currentNum === packageSize;
      if (s.id) {
        packageSessionInfoMap.set(s.id, { current: currentNum, total: packageSize, isLast });
      }
    }
  });

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.15rem', minHeight: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.45rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: '700', margin: 0 }}>
          {hasPending ? 'Sessões Pendentes (Até Hoje)' : 'Sessões Pagas no Mês (Até Hoje)'}
        </h3>
        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: '600',
            padding: '0.15rem 0.45rem',
            borderRadius: '6px',
            background: hasPending ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
            color: hasPending ? 'var(--accent-danger)' : 'var(--accent-success)',
            border: `1px solid ${hasPending ? 'var(--accent-danger)' : 'var(--accent-success)'}`,
          }}
        >
          {hasPending ? `${pendingUpToToday.length} pendente(s)` : 'Em dia'}
        </span>
      </div>

      {loadingDashboardSessions ? (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>Carregando sessões...</p>
      ) : displayList.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem', padding: '0.5rem 0', margin: 0 }}>
          Nenhuma sessão pendente ou paga registrada até a data atual neste mês.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', overflowY: 'auto', maxHeight: '210px', paddingRight: '0.25rem' }}>
          {displayList.map((s) => {
            const pkgInfo = s.id ? packageSessionInfoMap.get(s.id) : null;
            return (
              <div
                key={s.id}
                style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '10px',
                  border: `1px solid ${hasPending ? 'rgba(239, 68, 68, 0.35)' : 'var(--border-color)'}`,
                  background: 'var(--bg-main)',
                  transition: 'var(--transition-smooth)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <strong style={{ fontSize: '0.85rem', color: hasPending ? 'var(--accent-danger)' : 'var(--text-primary)' }}>
                    {formatDate(s.date)}
                  </strong>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    <span>{(s.modality || '').toLowerCase().includes('presencial') ? '🏢' : '🌐'}</span>
                    <span>{s.modality.replace('_', ' ')}</span>
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>{formatCurrency(s.sessionValue !== undefined ? s.sessionValue : selectedPatient.defaultRate)}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleSessionPaymentStatus(s);
                    }}
                    style={{
                      background: s.isPackage ? 'rgba(139, 92, 246, 0.12)' : (s.isPaid ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)'),
                      border: `1px solid ${s.isPackage ? '#8b5cf6' : (s.isPaid ? 'var(--accent-success)' : 'var(--accent-danger)')}`,
                      color: s.isPackage ? '#8b5cf6' : (s.isPaid ? 'var(--accent-success)' : 'var(--accent-danger)'),
                      padding: '0.2rem 0.45rem',
                      borderRadius: '6px',
                      fontSize: '0.7rem',
                      fontWeight: '600',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      transition: 'var(--transition-smooth)',
                    }}
                    title="Clique para alternar entre Pago e Não Pago"
                  >
                    {s.isPackage ? (
                      pkgInfo ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                          <span>📦 Pacote ({pkgInfo.current}/{pkgInfo.total})</span>
                        </span>
                      ) : '📦 Pacote'
                    ) : s.isPaid ? (
                      '🟢 Pago'
                    ) : (
                      pkgInfo ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                          <span>🔴 Não Pago (Sessão {pkgInfo.current}/{pkgInfo.total})</span>
                        </span>
                      ) : (
                        '🔴 Não Pago'
                      )
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
