import React, { useState } from 'react';

export interface OverdueReadjustmentPatient {
  id: string;
  patientId?: string;
  name: string;
  currentRate: number;
  lastReadjustmentDate: string | null;
  firstSessionDate: string;
  referenceDate: string;
  isOneYearOrMore: boolean;
  isManual: boolean;
  suggestedReadjustmentValue?: number;
}

interface ReadjustmentsCardProps {
  overdueReadjustmentPatients: OverdueReadjustmentPatient[];
  hideValues?: boolean;
  formatCurrency: (val: number) => string;
  fmtDateBr: (dStr: string) => string;
  renderPatientLink: (name: string, defaultStyle?: React.CSSProperties) => React.ReactNode;
  onOpenAddModal?: () => void;
  onAckReadjustmentReminder?: (patientId: string) => Promise<void> | void;
  onRemoveManualReadjustment?: (patientId: string) => Promise<void> | void;
  onUpdateSuggestedReadjustmentValue?: (patientId: string, value: number | undefined) => Promise<void> | void;
}

export function ReadjustmentsCard({
  overdueReadjustmentPatients,
  hideValues,
  formatCurrency,
  fmtDateBr,
  renderPatientLink,
  onOpenAddModal,
  onAckReadjustmentReminder,
  onRemoveManualReadjustment,
  onUpdateSuggestedReadjustmentValue,
}: ReadjustmentsCardProps) {
  const [suggestedValueDrafts, setSuggestedValueDrafts] = useState<Record<string, string>>({});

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
        setSuggestedValueDrafts((prev) => {
          const next = { ...prev };
          delete next[patientId];
          return next;
        });
        return;
      }
      parsed = num;
    }

    setSuggestedValueDrafts((prev) => {
      const next = { ...prev };
      delete next[patientId];
      return next;
    });

    if (parsed === savedValue) return;
    onUpdateSuggestedReadjustmentValue(patientId, parsed);
  };

  return (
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
            {onOpenAddModal && (
              <button
                type="button"
                onClick={onOpenAddModal}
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
              {overdueReadjustmentPatients.length === 1 ? 'paciente' : 'pacientes'}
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
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(320px, 100%), 1fr))',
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
                                setSuggestedValueDrafts((prev) => ({
                                  ...prev,
                                  [item.patientId!]: val,
                                }));
                              }
                            }}
                            onBlur={() =>
                              commitSuggestedReadjustmentValue(
                                item.patientId!,
                                item.suggestedReadjustmentValue,
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.currentTarget.blur();
                              } else if (e.key === 'Escape') {
                                setSuggestedValueDrafts((prev) => {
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
  );
}
