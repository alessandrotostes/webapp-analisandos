import { useState } from 'react';
import { Edit2 } from 'lucide-react';
import type { Patient, Session } from '../../types';
import { Button } from '../ui/Button';
import {
  isDateFromDecember2026Onwards,
  getEffectiveSessionPatientType,
} from '../../utils/patientOrigin';

interface PatientSessionsListProps {
  selectedPatient: Patient;
  sessionsList: Session[];
  sessionFilter: 'all' | 'notes' | 'cancelled';
  setSessionFilter: (filter: 'all' | 'notes' | 'cancelled') => void;
  formatDate: (dateStr: string) => string;
  formatCurrency: (val: number) => string;
  handleOpenSessionModal: (session?: Session) => void;
  handleDeleteSession: (id: string) => void;
  handleToggleSessionPaymentStatus: (session: Session) => Promise<void>;
  handleToggleSessionCancellation: (session: Session) => Promise<void>;
  handleToggleSessionCharge: (session: Session) => Promise<void>;
  handleUpdateSessionValue: (sessionId: string, value: number) => Promise<void>;
  handleUpdateSessionNotes: (sessionId: string, notes: string) => Promise<void>;
  handleUpdateSessionDate: (sessionId: string, date: string) => Promise<void>;
  handleUpdateSessionModality: (sessionId: string, modality: string) => Promise<void>;
  handleUpdateSessionPatientType: (sessionId: string, patientType: string) => Promise<void>;
}

export function PatientSessionsList({
  selectedPatient,
  sessionsList,
  sessionFilter,
  setSessionFilter,
  formatDate,
  formatCurrency,
  handleOpenSessionModal,
  handleDeleteSession,
  handleToggleSessionPaymentStatus,
  handleToggleSessionCancellation,
  handleToggleSessionCharge,
  handleUpdateSessionValue,
  handleUpdateSessionNotes,
  handleUpdateSessionDate,
  handleUpdateSessionModality,
  handleUpdateSessionPatientType,
}: PatientSessionsListProps) {
  const [editingSessionValueId, setEditingSessionValueId] = useState<string | null>(null);
  const [tempSessionValue, setTempSessionValue] = useState<string>('');
  const [editingSessionDateId, setEditingSessionDateId] = useState<string | null>(null);
  const [tempSessionDate, setTempSessionDate] = useState<string>('');
  const [editingSessionModalityId, setEditingSessionModalityId] = useState<string | null>(null);
  const [tempSessionModality, setTempSessionModality] = useState<string>('');
  const [editingSessionPatientTypeId, setEditingSessionPatientTypeId] = useState<string | null>(null);
  const [tempSessionPatientType, setTempSessionPatientType] = useState<string>('');
  const [expandedNotesSessionId, setExpandedNotesSessionId] = useState<string | null>(null);
  const [tempNotesText, setTempNotesText] = useState<string>('');
  const [savingSessionNotes, setSavingSessionNotes] = useState(false);

    // Aplica o filtro de visualização do histórico
    const filteredSessions = sessionsList.filter((s) => {
      if (sessionFilter === 'notes') {
        const hasNotes = !!(s.notes && s.notes.trim());
        const hasPaymentText = !!(s.paymentInfo && isNaN(Number(s.paymentInfo.trim())) && s.paymentInfo.trim());
        return hasNotes || hasPaymentText;
      }
      if (sessionFilter === 'cancelled') {
        return !!s.isCancelled;
      }
      return true;
    });

    // Cálculo do ciclo de pacote:
    // Se a sessão já possui packageSessionIndex e packageTotalSessions gravados, usa esses valores.
    // Para sessões antigas que não possuem esses campos, calcula sequencialmente.
    const packageSize = selectedPatient.packageSize || 4;
    const sortedValidSessions = [...sessionsList]
      .filter(s => (!s.isCancelled || s.isCharged) && s.date)
      .sort((a, b) => a.date.localeCompare(b.date));

    let packageCounter = 0;
    const packageSessionInfoMap = new Map<string, { current: number; total: number; isLast: boolean }>();
    sortedValidSessions.forEach(s => {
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

    if (filteredSessions.length === 0) {
      return (
        <div style={{ minHeight: '924px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontStyle: 'italic', gap: '0.5rem' }}>
          <span>Nenhuma sessão encontrada para o filtro selecionado.</span>
          <Button variant="secondary" onClick={() => setSessionFilter('all')} style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem' }}>
            Limpar filtro
          </Button>
        </div>
      );
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', overflowY: 'auto', flex: 1, height: '924px', minHeight: '924px', maxHeight: '924px', paddingRight: '0.25rem' }}>
        {filteredSessions.map((s) => {
          const pkgInfo = s.id ? packageSessionInfoMap.get(s.id) : null;
          return (
            <div
              key={s.id}
              style={{
                padding: '0.85rem 1rem',
                minHeight: '144px',
                flexShrink: 0,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-main)',
                transition: 'var(--transition-smooth)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem', alignItems: 'center' }}>
                {editingSessionDateId === s.id ? (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }} onClick={(e) => e.stopPropagation()}>
                    <input
                      type="date"
                      value={tempSessionDate}
                      onChange={(e) => setTempSessionDate(e.target.value)}
                      style={{
                        fontSize: '0.8rem',
                        padding: '0.1rem 0.25rem',
                        border: '1px solid var(--accent-primary)',
                        borderRadius: '4px',
                        background: 'var(--bg-main)',
                        color: 'var(--text-primary)',
                        outline: 'none',
                        fontFamily: 'inherit'
                      }}
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (s.id) {
                          await handleUpdateSessionDate(s.id, tempSessionDate);
                          setEditingSessionDateId(null);
                        }
                      }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', padding: '0.1rem' }}
                      title="Salvar"
                    >
                      ✔️
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingSessionDateId(null)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', padding: '0.1rem' }}
                      title="Cancelar"
                    >
                      ❌
                    </button>
                  </div>
                ) : (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{formatDate(s.date)}</strong>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (s.id) {
                          setEditingSessionDateId(s.id);
                          setTempSessionDate(s.date);
                        }
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '0.75rem',
                        padding: '0.1rem',
                        opacity: 0.6,
                        transition: 'opacity 0.2s'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                      onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.6')}
                      title="Editar Data"
                    >
                      <Edit2 size={12} />
                    </button>
                  </span>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.2rem' }}>
                  {editingSessionModalityId === s.id ? (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }} onClick={(e) => e.stopPropagation()}>
                      <select
                        value={tempSessionModality}
                        onChange={(e) => setTempSessionModality(e.target.value)}
                        style={{
                          fontSize: '0.75rem',
                          padding: '0.1rem 1.4rem 0.1rem 0.35rem',
                          border: '1px solid var(--accent-primary)',
                          borderRadius: '4px',
                          background: 'var(--bg-main)',
                          color: 'var(--text-primary)',
                          outline: 'none',
                          fontFamily: 'inherit'
                        }}
                      >
                        <option value="online">Online</option>
                        <option value="presencial">Presencial</option>
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          if (s.id) {
                            await handleUpdateSessionModality(s.id, tempSessionModality);
                            setEditingSessionModalityId(null);
                          }
                        }}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', padding: '0.1rem' }}
                        title="Salvar"
                      >
                        ✔️
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSessionModalityId(null)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', padding: '0.1rem' }}
                        title="Cancelar"
                      >
                        ❌
                      </button>
                    </div>
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <span>{(s.modality || '').toLowerCase().includes('presencial') ? '🏢' : '🌐'}</span>
                        <span>{s.modality.replace('_', ' ')}</span>
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (s.id) {
                            setEditingSessionModalityId(s.id);
                            setTempSessionModality(s.modality === 'presencial' || s.modality === 'online' ? s.modality : 'online');
                          }
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '0.7rem',
                          padding: '0.1rem',
                          opacity: 0.6,
                          transition: 'opacity 0.2s'
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                        onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.6')}
                        title="Editar Formato"
                      >
                        <Edit2 size={10} />
                      </button>
                    </span>
                  )}

                  {editingSessionPatientTypeId === s.id ? (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }} onClick={(e) => e.stopPropagation()}>
                      <select
                        value={tempSessionPatientType}
                        onChange={(e) => setTempSessionPatientType(e.target.value)}
                        style={{
                          fontSize: '0.7rem',
                          padding: '0.1rem 1.4rem 0.1rem 0.35rem',
                          border: '1px solid var(--accent-primary)',
                          borderRadius: '4px',
                          background: 'var(--bg-main)',
                          color: 'var(--text-primary)',
                          outline: 'none',
                          fontFamily: 'inherit'
                        }}
                      >
                        <option value="particular">Particular</option>
                        <option value="social_clinic">Clínica Social</option>
                        {(!isDateFromDecember2026Onwards(s.date) || tempSessionPatientType === 'integrando_ser') && (
                          <option value="integrando_ser">Integrando Ser</option>
                        )}
                        <option value="training_student">Aluno</option>
                        <option value="supervision">Supervisão</option>
                        {tempSessionPatientType === 'zenklub' && <option value="zenklub">Zenklub</option>}
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          if (s.id) {
                            await handleUpdateSessionPatientType(s.id, tempSessionPatientType);
                            setEditingSessionPatientTypeId(null);
                          }
                        }}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', padding: '0.1rem' }}
                        title="Salvar"
                      >
                        ✔️
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSessionPatientTypeId(null)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', padding: '0.1rem' }}
                        title="Cancelar"
                      >
                        ❌
                      </button>
                    </div>
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <span style={{ fontSize: '0.65rem', color: 'var(--accent-primary)', textTransform: 'uppercase', fontWeight: 'bold' }}>
                        {(() => {
                          const effType = getEffectiveSessionPatientType(s, selectedPatient);
                          const labels: Record<string, string> = {
                            particular: 'Particular',
                            social_clinic: 'Clínica Social',
                            integrando_ser: 'Integrando Ser',
                            training_student: 'Aluno',
                            supervision: 'Supervisão',
                            zenklub: 'Zenklub'
                          };
                          return labels[effType] || effType.replace('_', ' ');
                        })()}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (s.id) {
                            setEditingSessionPatientTypeId(s.id);
                            setTempSessionPatientType(getEffectiveSessionPatientType(s, selectedPatient));
                          }
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '0.7rem',
                          padding: '0.1rem',
                          opacity: 0.6,
                          transition: 'opacity 0.2s'
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                        onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.6')}
                        title="Editar Tipo de Paciente"
                      >
                        <Edit2 size={10} />
                      </button>
                    </span>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{s.duration.toFixed(1)}h de sessão</span>
                  {s.paymentInfo && isNaN(Number(s.paymentInfo.trim())) && (
                    <div
                      style={{
                        background: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        padding: '0.25rem 0.6rem',
                        fontSize: '0.9rem',
                        color: 'var(--text-primary)',
                        fontWeight: 'bold',
                      }}
                    >
                      {s.paymentInfo}
                    </div>
                  )}
                  {s.notes && (
                    <div
                      style={{
                        background: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        padding: '0.25rem 0.6rem',
                        fontSize: '0.9rem',
                        color: 'var(--text-primary)',
                        fontWeight: 'bold',
                      }}
                    >
                      {s.notes}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (s.id) {
                        if (expandedNotesSessionId === s.id) {
                          setExpandedNotesSessionId(null);
                        } else {
                          setExpandedNotesSessionId(s.id);
                          setTempNotesText(s.notes || '');
                        }
                      }
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      color: s.notes ? 'var(--accent-success)' : 'var(--text-muted)',
                      fontWeight: s.notes ? '600' : 'normal',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem'
                    }}
                    title={s.notes ? `Evolução:\n${s.notes}\n\n(Clique para editar)` : "Clique para adicionar notas de evolução"}
                  >
                    {s.notes ? '📝 Com evolução' : '➕ Add Evolução'}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenSessionModal(s);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent-primary)',
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      padding: '0.25rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '4px',
                      transition: 'var(--transition-smooth)'
                    }}
                    title="Editar Atendimento Completo"
                  >
                    ✏️
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (s.id) handleDeleteSession(s.id);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent-danger)',
                      cursor: 'pointer',
                      fontSize: '0.8rem',
                      padding: '0.25rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '4px',
                      transition: 'var(--transition-smooth)'
                    }}
                    title="Excluir Sessão"
                  >
                    🗑️
                  </button>
                </div>
              </div>

              {/* Linha: Controles de Cancelamento, Cobrança e Pagamento */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem', borderTop: '1px dashed var(--border-color)', paddingTop: '0.5rem' }}>
                
                {/* Cancelar / Status da Sessão */}
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleSessionCancellation(s);
                    }}
                    style={{
                      background: s.isCancelled ? 'rgba(239, 68, 68, 0.12)' : 'rgba(255, 255, 255, 0.05)',
                      border: `1px solid ${s.isCancelled ? 'var(--accent-danger)' : 'var(--border-color)'}`,
                      color: s.isCancelled ? 'var(--accent-danger)' : 'var(--text-secondary)',
                      padding: '0.2rem 0.4rem',
                      borderRadius: '6px',
                      fontSize: '0.7rem',
                      fontWeight: '600',
                      cursor: 'pointer',
                      transition: 'var(--transition-smooth)'
                    }}
                    title="Clique para alternar entre Normal e Cancelada"
                  >
                    {s.isCancelled ? '❌ Cancelada' : '🗓️ Atendida'}
                  </button>

                  {/* Se cancelada, exibe opção de Cobrada / Não Cobrada */}
                  {s.isCancelled && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleSessionCharge(s);
                      }}
                      style={{
                        background: s.isCharged ? 'rgba(245, 158, 11, 0.12)' : 'rgba(255, 255, 255, 0.05)',
                        border: `1px solid ${s.isCharged ? '#f59e0b' : 'var(--border-color)'}`,
                        color: s.isCharged ? '#f59e0b' : 'var(--text-muted)',
                        padding: '0.2rem 0.4rem',
                        borderRadius: '6px',
                        fontSize: '0.7rem',
                        fontWeight: '600',
                        cursor: 'pointer',
                        transition: 'var(--transition-smooth)'
                      }}
                      title="Clique para alternar cobrança da sessão cancelada"
                    >
                      {s.isCharged ? '💰 Cobrada' : '💸 Não Cobrada'}
                    </button>
                  )}
                </div>

                {/* Valor e Pagamento */}
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    Valor:{' '}
                    {s.isCancelled && !s.isCharged ? (
                      <strong style={{ color: 'var(--text-primary)' }}>{formatCurrency(0)}</strong>
                    ) : editingSessionValueId === s.id ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="number"
                          step="0.01"
                          value={tempSessionValue}
                          onChange={(e) => setTempSessionValue(e.target.value)}
                          style={{
                            width: '65px',
                            fontSize: '0.75rem',
                            padding: '0.1rem 0.25rem',
                            border: '1px solid var(--accent-primary)',
                            borderRadius: '4px',
                            background: 'var(--bg-main)',
                            color: 'var(--text-primary)',
                            outline: 'none'
                          }}
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (s.id) {
                              await handleUpdateSessionValue(s.id, Number(tempSessionValue));
                              setEditingSessionValueId(null);
                            }
                          }}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', padding: '0.1rem' }}
                          title="Salvar"
                        >
                          ✔️
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSessionValueId(null)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', padding: '0.1rem' }}
                          title="Cancelar"
                        >
                          ❌
                        </button>
                      </div>
                    ) : (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <strong style={{ color: 'var(--text-primary)' }}>
                          {formatCurrency(s.sessionValue !== undefined ? s.sessionValue : selectedPatient.defaultRate)}
                        </strong>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (s.id) {
                              setEditingSessionValueId(s.id);
                              setTempSessionValue((s.sessionValue !== undefined ? s.sessionValue : selectedPatient.defaultRate).toString());
                            }
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '0.7rem',
                            padding: '0.1rem',
                            opacity: 0.6,
                            transition: 'opacity 0.2s'
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                          onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.6')}
                          title="Editar Valor"
                        >
                          <Edit2 size={12} />
                        </button>
                      </span>
                    )}
                  </span>
                  
                  {/* Apenas exibe status de pagamento se for Atendida OR se for Cancelada + Cobrada */}
                  {(!s.isCancelled || s.isCharged) && (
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
                        padding: '0.25rem 0.5rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: '600',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        transition: 'var(--transition-smooth)'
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
                  )}
                </div>
              </div>

              {/* Gaveta de Notas/Evolução expandida */}
              {expandedNotesSessionId === s.id && (
                <div
                  style={{
                    marginTop: '0.75rem',
                    background: 'rgba(255, 255, 255, 0.02)',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem'
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <label style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-secondary)' }}>
                    Evolução Clínica / Anotações da Sessão
                  </label>
                  <textarea
                    value={tempNotesText}
                    onChange={(e) => setTempNotesText(e.target.value)}
                    placeholder="Digite aqui as observações ou evolução clínica deste atendimento..."
                    rows={3}
                    style={{
                      width: '100%',
                      fontSize: '0.8rem',
                      padding: '0.4rem 0.5rem',
                      borderRadius: '6px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-main)',
                      color: 'var(--text-primary)',
                      outline: 'none',
                      resize: 'vertical'
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                    <Button
                      variant="secondary"
                      onClick={() => setExpandedNotesSessionId(null)}
                      disabled={savingSessionNotes}
                      style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                    >
                      Fechar
                    </Button>
                    <Button
                      variant="success"
                      onClick={async () => {
                        if (s.id && !savingSessionNotes) {
                          setSavingSessionNotes(true);
                          try {
                            await handleUpdateSessionNotes(s.id, tempNotesText);
                            setExpandedNotesSessionId(null);
                          } finally {
                            setSavingSessionNotes(false);
                          }
                        }
                      }}
                      disabled={savingSessionNotes}
                      style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                    >
                      {savingSessionNotes ? 'Salvando...' : '💾 Salvar Notas'}
                    </Button>
                  </div>
                </div>
              )}

            </div>
          );
        })}
      </div>
    );
}
