import React, { useState } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import type { Patient, PatientSupervision } from '../../types';
import { Button } from '../ui/Button';

interface PatientSupervisionCardProps {
  selectedPatient: Patient;
  hideValues?: boolean;
  formatDate: (dateStr: string) => string;
  handleUpdatePatientSupervisions?: (supervisions: PatientSupervision[]) => Promise<void>;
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
}

export function PatientSupervisionCard({
  selectedPatient,
  hideValues,
  formatDate,
  handleUpdatePatientSupervisions,
  showConfirm,
}: PatientSupervisionCardProps) {
  const [newSupervisionDate, setNewSupervisionDate] = useState(new Date().toISOString().split('T')[0]);
  const [showSupervisionsModal, setShowSupervisionsModal] = useState(false);
  const [savingSupervision, setSavingSupervision] = useState(false);

  useEscapeKey(showSupervisionsModal, () => setShowSupervisionsModal(false));

  const sortedSupervisions = [...(selectedPatient.supervisions || [])].sort(
    (a, b) => b.date.localeCompare(a.date),
  );
  const lastTwoSupervisions = sortedSupervisions.slice(0, 2);

  const handleAddSupervision = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!newSupervisionDate || savingSupervision) {
      if (!newSupervisionDate) {
        showConfirm('Por favor, selecione a data da supervisão.', () => {}, { isAlert: true, title: 'Aviso' });
      }
      return;
    }

    setSavingSupervision(true);
    const newEntry: PatientSupervision = {
      id: Date.now().toString(),
      date: newSupervisionDate,
    };

    const updatedList = [...(selectedPatient.supervisions || []), newEntry];

    try {
      await handleUpdatePatientSupervisions?.(updatedList);
      showConfirm('Supervisão adicionada com sucesso!', () => {}, { isAlert: true, title: 'Sucesso' });
    } catch {
      // erro tratado no pai
    } finally {
      setSavingSupervision(false);
    }
  };

  const handleDeleteSupervision = (id: string) => {
    showConfirm('Deseja realmente excluir este registro de supervisão?', async () => {
      const updatedList = (selectedPatient.supervisions || []).filter((s) => s.id !== id);
      try {
        await handleUpdatePatientSupervisions?.(updatedList);
      } catch {
        // erro tratado no pai
      }
    });
  };

  return (
    <>
      <div
        className="card"
        onClick={() => setShowSupervisionsModal(true)}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
          padding: '1.15rem',
          minHeight: 'auto',
          cursor: 'pointer',
        }}
        title="Clique no card para ver todas as supervisões deste analisando"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.45rem' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: '700', margin: 0 }}>
            Supervisão
          </h3>
          <span style={{ fontSize: '0.72rem', color: 'var(--accent-primary)', fontWeight: '600' }}>
            Ver todas ({sortedSupervisions.length})
          </span>
        </div>

        <form
          onSubmit={handleAddSupervision}
          onClick={(e) => e.stopPropagation()}
          style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-end', flexWrap: 'wrap' }}
        >
          <div className="filter-group" style={{ flex: '1 1 160px' }}>
            <label className="filter-label">Data da Última Supervisão</label>
            <input
              type="date"
              className="filter-input"
              value={newSupervisionDate}
              onChange={(e) => setNewSupervisionDate(e.target.value)}
              required
            />
          </div>
          <Button type="submit" variant="success" disabled={savingSupervision} style={{ padding: '0.55rem 0.9rem' }}>
            {savingSupervision ? 'Adicionando...' : '+ Adicionar'}
          </Button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.65rem' }}>
          {lastTwoSupervisions.length === 0 ? (
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontStyle: 'italic', padding: '0.25rem 0' }}>
              Nenhuma supervisão registrada.
            </span>
          ) : (
            lastTwoSupervisions.map((sup, index) => (
              <div
                key={sup.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: index === 0 ? 'rgba(56, 189, 248, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '8px',
                  border: index === 0 ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid var(--border-color)',
                  fontSize: '0.85rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <strong style={{ color: index === 0 ? 'var(--accent-primary)' : 'var(--text-primary)' }}>
                    📅 {formatDate(sup.date)}
                  </strong>
                  {index === 0 && (
                    <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', background: 'rgba(56, 189, 248, 0.15)', color: 'var(--accent-primary)', padding: '0.1rem 0.4rem', borderRadius: '4px', fontWeight: '700' }}>
                      Última
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteSupervision(sup.id);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent-danger)',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    padding: '0.15rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '4px',
                  }}
                  title="Excluir Supervisão"
                >
                  🗑️
                </button>
              </div>
            ))
          )}
          {sortedSupervisions.length > 2 && (
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-primary)', textAlign: 'center', marginTop: '0.2rem', fontWeight: '600' }}>
              Clique para ver todas as {sortedSupervisions.length} supervisões →
            </span>
          )}
        </div>
      </div>

      {showSupervisionsModal && (
        <div className="modal-overlay" onClick={() => setShowSupervisionsModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px', width: '90%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: '700', margin: 0 }}>
                Histórico de Supervisões - {hideValues ? 'Analisando Oculto' : selectedPatient.name}
              </h3>
              <button
                onClick={() => setShowSupervisionsModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.5rem', cursor: 'pointer' }}
              >
                &times;
              </button>
            </div>

            {sortedSupervisions.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', padding: '1rem 0' }}>
                Nenhuma supervisão registrada para este analisando.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '360px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                {sortedSupervisions.map((sup, index) => (
                  <div
                    key={sup.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: index === 0 ? 'rgba(56, 189, 248, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      border: index === 0 ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid var(--border-color)',
                      fontSize: '0.9rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <strong style={{ color: index === 0 ? 'var(--accent-primary)' : 'var(--text-primary)' }}>
                        📅 {formatDate(sup.date)}
                      </strong>
                      {index === 0 && (
                        <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', background: 'rgba(56, 189, 248, 0.15)', color: 'var(--accent-primary)', padding: '0.1rem 0.4rem', borderRadius: '4px', fontWeight: '700' }}>
                          Última
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSupervision(sup.id)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent-danger)',
                        cursor: 'pointer',
                        fontSize: '0.9rem',
                        padding: '0.2rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: '4px',
                      }}
                      title="Excluir Supervisão"
                    >
                      🗑️
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
              <Button variant="secondary" onClick={() => setShowSupervisionsModal(false)}>
                Fechar
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
