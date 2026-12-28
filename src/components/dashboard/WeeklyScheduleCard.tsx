import React from 'react';
import { Card } from '../ui/Card';
import type { Session } from '../../types';

interface WeeklyScheduleCardProps {
  loadingUpcomingSessions: boolean;
  loadingSessions: boolean;
  sessions: Session[];
  upcomingSessions: Session[];
  renderPatientLink: (name: string, defaultStyle?: React.CSSProperties) => React.ReactNode;
}

export function WeeklyScheduleCard({
  loadingUpcomingSessions,
  loadingSessions,
  sessions,
  upcomingSessions,
  renderPatientLink,
}: WeeklyScheduleCardProps) {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const saturdayStart = new Date(today);
  let diffToSaturday = 0;
  if (dayOfWeek === 6) {
    diffToSaturday = 0;
  } else if (dayOfWeek === 0) {
    diffToSaturday = -1;
  } else {
    diffToSaturday = -(dayOfWeek + 1);
  }
  saturdayStart.setDate(today.getDate() + diffToSaturday);

  const fmtIso = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  };

  const todayStr = fmtIso(today);

  const mergedSessionsMap = new Map<string, Session>();
  [...(sessions || []), ...(upcomingSessions || [])].forEach((s) => {
    if (!s.date) return;
    if (s.isCancelled && !s.isCharged) return;
    const key = s.id || `${s.patientName}-${s.date}`;
    mergedSessionsMap.set(key, s);
  });
  const allValidWeekPool = Array.from(mergedSessionsMap.values());

  const weekDays = [
    { offset: 2, short: 'SEG', full: 'Segunda-feira' },
    { offset: 3, short: 'TER', full: 'Terça-feira' },
    { offset: 4, short: 'QUA', full: 'Quarta-feira' },
    { offset: 5, short: 'QUI', full: 'Quinta-feira' },
    { offset: 6, short: 'SEX', full: 'Sexta-feira' },
  ].map((wd) => {
    const d = new Date(saturdayStart);
    d.setDate(saturdayStart.getDate() + wd.offset);
    const dateStr = fmtIso(d);
    const [, mm, dd] = dateStr.split('-');
    const daySessions = allValidWeekPool
      .filter((s) => s.date === dateStr)
      .sort((a, b) => a.patientName.localeCompare(b.patientName));

    return {
      ...wd,
      dateStr,
      dayNum: dd,
      monthNum: mm,
      formattedDate: `${dd}/${mm}/${d.getFullYear()}`,
      isToday: dateStr === todayStr,
      daySessions,
    };
  });

  const totalWeeklyCount = weekDays.reduce((acc, wd) => acc + wd.daySessions.length, 0);

  return (
    <Card title="Próximas Sessões da Semana">
      {loadingUpcomingSessions && loadingSessions ? (
        <p style={{ color: 'var(--text-muted)' }}>Carregando agenda...</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              borderRadius: '8px',
              padding: '0.45rem 0.75rem',
              marginBottom: '0.75rem',
              fontSize: '0.8rem',
              color: 'var(--accent-primary)',
              fontWeight: 600,
            }}
          >
            <span>📅 Carga Semanal:</span>
            <strong>{totalWeeklyCount} {totalWeeklyCount === 1 ? 'sessão programada' : 'sessões programadas'} nesta semana</strong>
          </div>

          <div
            className="dashboard-scrollable-content"
            style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}
          >
            {weekDays.map((day) => (
              <div
                key={day.dateStr}
                style={{
                  display: 'flex',
                  alignItems: 'stretch',
                  background: day.isToday ? 'rgba(56, 189, 248, 0.06)' : 'var(--bg-main)',
                  borderRadius: '10px',
                  border: day.isToday
                    ? '1px solid var(--accent-primary)'
                    : '1px solid var(--border-color)',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: '68px',
                    minWidth: '68px',
                    background: day.isToday
                      ? 'rgba(56, 189, 248, 0.16)'
                      : 'rgba(255, 255, 255, 0.03)',
                    borderRight: day.isToday
                      ? '1px solid rgba(56, 189, 248, 0.35)'
                      : '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.5rem 0.35rem',
                    textAlign: 'center',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.65rem',
                      fontWeight: 800,
                      letterSpacing: '0.06em',
                      color: day.isToday ? 'var(--accent-primary)' : 'var(--text-muted)',
                      textTransform: 'uppercase',
                    }}
                  >
                    {day.short}
                  </span>
                  <span
                    style={{
                      fontSize: '1.25rem',
                      fontWeight: 800,
                      lineHeight: 1.15,
                      color: day.isToday ? 'var(--accent-primary)' : 'var(--text-primary)',
                    }}
                  >
                    {day.dayNum}
                  </span>
                </div>

                <div
                  style={{
                    flex: 1,
                    padding: '0.55rem 0.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: '0.4rem',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                      paddingBottom: '0.25rem',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        color: day.isToday ? 'var(--accent-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      {day.full} • Dia {day.dayNum}
                    </span>
                    {day.isToday && (
                      <span
                        style={{
                          fontSize: '0.62rem',
                          fontWeight: 800,
                          padding: '0.1rem 0.4rem',
                          borderRadius: '999px',
                          background: 'rgba(56, 189, 248, 0.2)',
                          color: 'var(--accent-primary)',
                          textTransform: 'uppercase',
                        }}
                      >
                        Hoje
                      </span>
                    )}
                  </div>

                  {day.daySessions.length === 0 ? (
                    <span
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                        fontStyle: 'italic',
                      }}
                    >
                      Sem sessões agendadas
                    </span>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '0.35rem',
                      }}
                    >
                      {day.daySessions.map((s, idx) => {
                        const isPresencial = (s.modality || '').toLowerCase().includes('presencial');
                        return (
                          <span
                            key={s.id || `${s.patientName}-${idx}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              background: 'rgba(255, 255, 255, 0.05)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '6px',
                              padding: '0.2rem 0.5rem',
                              fontSize: '0.78rem',
                            }}
                            title={`Modalidade: ${isPresencial ? 'Presencial (Consultório)' : 'Online'}`}
                          >
                            <span style={{ fontSize: '0.72rem' }}>{isPresencial ? '🏢' : '🌐'}</span>
                            {renderPatientLink(s.patientName, {
                              fontSize: '0.78rem',
                              textDecoration: 'none',
                            })}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
