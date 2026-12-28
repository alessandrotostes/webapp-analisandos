import { Card } from '../ui/Card';
import type { Patient } from '../../types';
import { getEffectivePatientOrigin } from '../../utils/patientOrigin';

interface OriginDistributionCardProps {
  patients: Patient[];
  isFromDecember2026Onwards: boolean;
}

export function OriginDistributionCard({
  patients,
  isFromDecember2026Onwards,
}: OriginDistributionCardProps) {
  const categories = isFromDecember2026Onwards
    ? [
        { key: 'particular', label: 'Particular' },
        { key: 'social_clinic', label: 'Clínica Social' },
        { key: 'training_student', label: 'Aluno em Formação' },
        { key: 'supervision', label: 'Supervisão' },
      ]
    : [
        { key: 'particular', label: 'Particular' },
        { key: 'social_clinic', label: 'Clínica Social' },
        { key: 'integrando_ser', label: 'Integrando Ser' },
        { key: 'training_student', label: 'Aluno em Formação' },
        { key: 'supervision', label: 'Supervisão' },
      ];

  const activePatients = patients.filter((p) => p.status === 'active');
  const activeCount = activePatients.length;

  return (
    <Card title="Origem dos Analisandos Ativos">
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
        <div className="dashboard-scrollable-content" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
          {categories.map((item) => {
            const count = activePatients.filter(
              (p) => getEffectivePatientOrigin(p, isFromDecember2026Onwards) === item.key,
            ).length;
            const pct = activeCount > 0 ? (count / activeCount) * 100 : 0;
            return (
              <div key={item.key}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{item.label}</span>
                  <strong>{count} ({Math.round(pct)}%)</strong>
                </div>
                <div style={{ background: 'var(--bg-main)', height: '8px', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, background: 'var(--accent-primary-gradient)', height: '100%', borderRadius: '4px' }} />
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', marginTop: '0.75rem', flexShrink: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            <span>Total de Supervisão:</span>
            <strong>{activePatients.filter((p) => p.origin === 'supervision').length}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 'bold' }}>
            <span>Total das Outras Categorias:</span>
            <strong>{activePatients.filter((p) => p.origin !== 'supervision').length}</strong>
          </div>
        </div>
      </div>
    </Card>
  );
}
