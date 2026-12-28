import { describe, expect, it } from 'vitest';
import type { Patient } from '../../types';
import {
  addMonthsToMonthKey,
  buildMonthlySupervisionSchedule,
  computePatientSupervisionMetrics,
  diffMonths,
  formatDateBr,
  formatDurationMonths,
} from '../supervisionSchedule';

const makePatient = (overrides: Partial<Patient>): Patient => ({
  id: 'p1',
  name: 'Paciente Teste',
  origin: 'particular',
  format: 'online',
  defaultRate: 200,
  status: 'active',
  ...overrides,
});

describe('supervisionSchedule', () => {
  it('formata datas e durações em português corretamente', () => {
    expect(formatDateBr('2026-05-09')).toBe('09/05/2026');
    expect(formatDateBr(null)).toBe('—');
    expect(diffMonths('2025-01-15', '2026-03-20')).toBe(14);
    expect(diffMonths('2026-03-20', '2025-01-15')).toBe(0);
    expect(formatDurationMonths(0)).toBe('menos de 1 mês');
    expect(formatDurationMonths(1)).toBe('1 mês');
    expect(formatDurationMonths(14)).toBe('1 ano e 2 meses');
    expect(addMonthsToMonthKey('2026-11', 3)).toBe('2027-02');
  });

  it('filtra apenas ativos fora da categoria supervision e rotaciona 2 por mês em 3 meses', () => {
    const patients: Patient[] = [
      makePatient({ id: 'p1', name: 'Ana', firstSessionDate: '2024-01-10' }),
      makePatient({ id: 'p2', name: 'Bruno', firstSessionDate: '2024-06-10' }),
      makePatient({ id: 'p3', name: 'Carla', firstSessionDate: '2025-01-10' }),
      makePatient({ id: 'p4', name: 'Diego', firstSessionDate: '2025-06-10' }),
      makePatient({ id: 'p5', name: 'Inativo', status: 'ended', firstSessionDate: '2023-01-01' }),
      makePatient({ id: 'p6', name: 'Supervisor', origin: 'supervision', firstSessionDate: '2023-01-01' }),
    ];

    const metrics = computePatientSupervisionMetrics(patients, [], '2026-10-15');
    expect(metrics.map((m) => m.patient.name)).toEqual(['Ana', 'Bruno', 'Carla', 'Diego']);

    const plan = buildMonthlySupervisionSchedule(metrics, 2026, 'OUTUBRO');
    expect(plan).toHaveLength(3);
    expect(plan[0].monthKey).toBe('2026-10');
    expect(plan[0].picks.map((p) => p.metrics.patient.name)).toEqual(['Ana', 'Bruno']);
    // No mês seguinte rotaciona para os próximos da fila sem repetir o par
    expect(plan[1].picks.map((p) => p.metrics.patient.name)).toEqual(['Carla', 'Diego']);
  });

  it('adia paciente pulado manualmente (skippedSupervisionMonth) para o final da fila', () => {
    const patients: Patient[] = [
      makePatient({ id: 'p1', name: 'Ana', firstSessionDate: '2024-01-10', skippedSupervisionMonth: '2026-10' }),
      makePatient({ id: 'p2', name: 'Bruno', firstSessionDate: '2024-06-10' }),
      makePatient({ id: 'p3', name: 'Carla', firstSessionDate: '2025-01-10' }),
    ];

    const metrics = computePatientSupervisionMetrics(patients, [], '2026-10-15');
    const plan = buildMonthlySupervisionSchedule(metrics, 2026, 'OUTUBRO');
    expect(plan[0].picks.map((p) => p.metrics.patient.name)).toEqual(['Bruno', 'Carla']);
  });
});
