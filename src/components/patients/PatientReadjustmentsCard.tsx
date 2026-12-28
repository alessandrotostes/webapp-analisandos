import React, { useState } from 'react';
import type { Patient, RateReadjustment } from '../../types';
import { Button } from '../ui/Button';

interface PatientReadjustmentsCardProps {
  selectedPatient: Patient;
  sortedReadjustments: RateReadjustment[];
  formatDate: (dateStr: string) => string;
  formatCurrency: (val: number) => string;
  handleUpdatePatientReadjustments: (readjustments: RateReadjustment[]) => Promise<void>;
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

export function PatientReadjustmentsCard({
  selectedPatient,
  sortedReadjustments,
  formatDate,
  formatCurrency,
  handleUpdatePatientReadjustments,
  showConfirm,
}: PatientReadjustmentsCardProps) {
  const [newReadjustmentDate, setNewReadjustmentDate] = useState(new Date().toISOString().split('T')[0]);
  const [newReadjustmentValue, setNewReadjustmentValue] = useState<number | string>('');
  const [savingReadjustment, setSavingReadjustment] = useState(false);

  const handleAddReadjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReadjustmentDate || !newReadjustmentValue || savingReadjustment) {
      if (!newReadjustmentDate || !newReadjustmentValue) {
        showConfirm('Por favor, preencha a data e o valor do reajuste.', () => {}, { isAlert: true, title: 'Aviso' });
      }
      return;
    }

    setSavingReadjustment(true);
    const newReadjustment: RateReadjustment = {
      id: Date.now().toString(),
      date: newReadjustmentDate,
      value: Number(newReadjustmentValue),
    };

    const updatedList = [...(selectedPatient.rateReadjustments || []), newReadjustment];

    try {
      await handleUpdatePatientReadjustments(updatedList);
      setNewReadjustmentValue('');
      showConfirm('Reajuste adicionado com sucesso!', () => {}, { isAlert: true, title: 'Sucesso' });
    } catch {
      // erro tratado no pai
    } finally {
      setSavingReadjustment(false);
    }
  };

  const handleDeleteReadjustment = (id: string) => {
    showConfirm('Deseja realmente excluir este registro de reajuste?', async () => {
      const updatedList = (selectedPatient.rateReadjustments || []).filter((r) => r.id !== id);
      try {
        await handleUpdatePatientReadjustments(updatedList);
      } catch {
        // erro tratado no pai
      }
    });
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.15rem', minHeight: 'auto' }}>
      <h3 style={{ fontSize: '1.05rem', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.45rem', margin: 0 }}>
        Reajuste de Valor da Sessão
      </h3>

      <form onSubmit={handleAddReadjustment} style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div className="filter-group" style={{ flex: '1 1 130px' }}>
          <label className="filter-label">Data</label>
          <input
            type="date"
            className="filter-input"
            value={newReadjustmentDate}
            onChange={(e) => setNewReadjustmentDate(e.target.value)}
            required
          />
        </div>
        <div className="filter-group" style={{ flex: '1 1 120px' }}>
          <label className="filter-label">Valor do Reajuste (R$)</label>
          <input
            type="number"
            step="0.01"
            className="filter-input"
            value={newReadjustmentValue}
            onChange={(e) => setNewReadjustmentValue(e.target.value)}
            placeholder="Ex: 180"
            required
          />
        </div>
        <Button type="submit" variant="success" disabled={savingReadjustment} style={{ padding: '0.55rem 0.9rem' }}>
          {savingReadjustment ? 'Adicionando...' : '+ Adicionar'}
        </Button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', overflowY: 'auto', maxHeight: '190px', paddingRight: '0.25rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.65rem' }}>
        {sortedReadjustments.length === 0 ? (
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontStyle: 'italic', padding: '0.35rem 0' }}>
            Nenhum reajuste registrado.
          </span>
        ) : (
          sortedReadjustments.map((r, index) => (
            <div
              key={r.id}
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
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <span style={{ color: 'var(--text-secondary)', fontWeight: '500' }}>
                  📅 {formatDate(r.date)}
                </span>
                <strong style={{ color: index === 0 ? 'var(--accent-primary)' : 'var(--text-primary)', fontSize: '0.9rem' }}>
                  {formatCurrency(r.value)}
                </strong>
                {index === 0 && (
                  <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', background: 'rgba(56, 189, 248, 0.15)', color: 'var(--accent-primary)', padding: '0.1rem 0.4rem', borderRadius: '4px', fontWeight: '700' }}>
                    Último
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleDeleteReadjustment(r.id)}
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
                  transition: 'var(--transition-smooth)',
                }}
                title="Excluir Reajuste"
              >
                🗑️
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
