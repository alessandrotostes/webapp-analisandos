import React, { useMemo, useState } from 'react';
import type { Patient } from '../../types';
import { Card } from '../ui/Card';
import {
  formatDateBr,
  formatDurationMonths,
  normalizeText,
  type PatientSupervisionMetrics,
} from '../../utils/supervisionSchedule';

interface SupervisionRankingCardProps {
  patientMetrics: PatientSupervisionMetrics[];
  neverSupervisedCount: number;
  currentMonthKey: string;
  renderPatientName: (patient: Patient) => React.ReactNode;
  renderRegisterButton: (patient: Patient, options?: { label?: string; tone?: 'success' | 'subtle' }) => React.ReactNode;
}

export function SupervisionRankingCard({
  patientMetrics,
  neverSupervisedCount,
  currentMonthKey,
  renderPatientName,
  renderRegisterButton,
}: SupervisionRankingCardProps) {
  const [rightSortMode, setRightSortMode] = useState<'by_tenure' | 'by_count' | 'never' | 'longest_wait'>('by_tenure');
  const [rightSearchTerm, setRightSearchTerm] = useState('');

  const filteredRightMetrics = useMemo(() => {
    const q = normalizeText(rightSearchTerm.trim());
    if (!q) return patientMetrics;
    return patientMetrics.filter((m) => normalizeText(m.patient.name).includes(q));
  }, [patientMetrics, rightSearchTerm]);

  const groupedByStartYear = useMemo(() => {
    const groups = new Map<string, PatientSupervisionMetrics[]>();

    filteredRightMetrics.forEach((m) => {
      const yearKey = m.firstSessionDate ? m.firstSessionDate.split('-')[0] : 'Sem data inicial';
      const list = groups.get(yearKey) || [];
      list.push(m);
      groups.set(yearKey, list);
    });

    return Array.from(groups.entries())
      .sort(([yearA], [yearB]) => {
        if (yearA === 'Sem data inicial') return 1;
        if (yearB === 'Sem data inicial') return -1;
        return yearA.localeCompare(yearB);
      })
      .map(([year, items]) => ({
        year,
        items: [...items].sort((a, b) => {
          if (b.supervisionsCount !== a.supervisionsCount) {
            return b.supervisionsCount - a.supervisionsCount;
          }
          const aFirst = a.firstSessionDate || '9999-12-31';
          const bFirst = b.firstSessionDate || '9999-12-31';
          if (aFirst !== bFirst) return aFirst.localeCompare(bFirst);
          return a.patient.name.localeCompare(b.patient.name);
        }),
      }));
  }, [filteredRightMetrics]);

  const rightFlatList = useMemo(() => {
    if (rightSortMode === 'never') {
      return filteredRightMetrics
        .filter((m) => m.supervisionsCount === 0)
        .sort((a, b) => {
          const aFirst = a.firstSessionDate || '9999-12-31';
          const bFirst = b.firstSessionDate || '9999-12-31';
          if (aFirst !== bFirst) return aFirst.localeCompare(bFirst);
          return a.patient.name.localeCompare(b.patient.name);
        });
    }
    if (rightSortMode === 'longest_wait') {
      return [...filteredRightMetrics].sort((a, b) => {
        const aWait = a.lastSupervisionDate || a.firstSessionDate || '9999-12-31';
        const bWait = b.lastSupervisionDate || b.firstSessionDate || '9999-12-31';
        if (aWait !== bWait) return aWait.localeCompare(bWait);
        if (a.supervisionsCount !== b.supervisionsCount) {
          return a.supervisionsCount - b.supervisionsCount;
        }
        return a.patient.name.localeCompare(b.patient.name);
      });
    }
    return [...filteredRightMetrics].sort((a, b) => {
      if (b.supervisionsCount !== a.supervisionsCount) {
        return b.supervisionsCount - a.supervisionsCount;
      }
      const aFirst = a.firstSessionDate || '9999-12-31';
      const bFirst = b.firstSessionDate || '9999-12-31';
      if (aFirst !== bFirst) return aFirst.localeCompare(bFirst);
      return a.patient.name.localeCompare(b.patient.name);
    });
  }, [filteredRightMetrics, rightSortMode]);

  const renderMetricRow = (m: PatientSupervisionMetrics, rankIndex?: number) => {
    const doneThisMonth = (m.patient.supervisions || []).some(
      (s) => s.date && s.date.startsWith(currentMonthKey),
    );
    return (
      <div
        key={m.patient.id || m.patient.name}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          padding: rankIndex !== undefined ? '0.65rem 0.85rem' : '0.55rem 0.75rem',
          borderRadius: '8px',
          background: rankIndex !== undefined ? 'var(--bg-main)' : 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {rankIndex !== undefined && (
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', minWidth: '24px' }}>
              #{rankIndex + 1}
            </span>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              {renderPatientName(m.patient)}
              {doneThisMonth && (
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
                  Feita este mês
                </span>
              )}
            </div>
            <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
              Início: <strong>{formatDateBr(m.firstSessionDate)}</strong>
              {m.firstSessionDate ? ` • ${formatDurationMonths(m.monthsInAnalysis)}` : ''}
            </span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {m.lastSupervisionDate
                ? `Última supervisão: ${formatDateBr(m.lastSupervisionDate)}`
                : 'Nenhuma supervisão registrada'}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 700,
              padding: '0.2rem 0.58rem',
              borderRadius: '999px',
              background: m.supervisionsCount > 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(255, 255, 255, 0.05)',
              color: m.supervisionsCount > 0 ? 'var(--accent-success)' : 'var(--text-muted)',
              border: `1px solid ${m.supervisionsCount > 0 ? 'rgba(16, 185, 129, 0.35)' : 'var(--border-color)'}`,
            }}
          >
            {m.supervisionsCount} {m.supervisionsCount === 1 ? 'supervisão' : 'supervisões'}
          </span>
          {renderRegisterButton(m.patient)}
        </div>
      </div>
    );
  };

  return (
    <Card title="Mais Supervisionados — Por Tempo em Análise">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <input
          type="text"
          value={rightSearchTerm}
          onChange={(e) => setRightSearchTerm(e.target.value)}
          placeholder="Buscar analisando pelo nome..."
          style={{
            width: '100%',
            padding: '0.5rem 0.8rem',
            borderRadius: '8px',
            border: '1px solid var(--border-color)',
            background: 'var(--bg-main)',
            color: 'var(--text-primary)',
            fontSize: '0.84rem',
            fontFamily: 'inherit',
            outline: 'none',
          }}
        />

        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {(
            [
              { id: 'by_tenure', label: 'Por Ano de Início' },
              { id: 'by_count', label: 'Mais Supervisões' },
              { id: 'never', label: `Nunca supervisionados (${neverSupervisedCount})` },
              { id: 'longest_wait', label: 'Mais tempo sem supervisão' },
            ] as const
          ).map((tab) => {
            const active = rightSortMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRightSortMode(tab.id)}
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  padding: '0.3rem 0.7rem',
                  borderRadius: '999px',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  border: active ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                  background: active ? 'rgba(56, 189, 248, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                  color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', maxHeight: '620px', overflowY: 'auto', paddingRight: '0.25rem' }}>
          {patientMetrics.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem', textAlign: 'center', margin: '2rem 0' }}>
              Nenhum analisando ativo encontrado.
            </p>
          ) : rightSortMode === 'by_tenure' ? (
            groupedByStartYear.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem', textAlign: 'center', margin: '1.5rem 0' }}>
                Nenhum analisando encontrado para "{rightSearchTerm}".
              </p>
            ) : (
              groupedByStartYear.map((group) => (
                <div
                  key={group.year}
                  style={{
                    padding: '0.85rem',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-main)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px dashed var(--border-color)', paddingBottom: '0.45rem', marginBottom: '0.6rem' }}>
                    <strong style={{ fontSize: '0.88rem', color: 'var(--accent-primary)' }}>
                      {group.year === 'Sem data inicial'
                        ? '🗓️ Sem data inicial cadastrada'
                        : `🗓️ Em análise desde ${group.year}`}
                    </strong>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      {group.items.length} {group.items.length === 1 ? 'analisando' : 'analisandos'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {group.items.map((m) => renderMetricRow(m))}
                  </div>
                </div>
              ))
            )
          ) : rightFlatList.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem', textAlign: 'center', margin: '1.5rem 0' }}>
              {rightSearchTerm.trim()
                ? `Nenhum analisando encontrado para "${rightSearchTerm}".`
                : 'Todos os analisandos ativos já tiveram pelo menos uma supervisão registrada.'}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {rightFlatList.map((m, idx) => renderMetricRow(m, idx))}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
