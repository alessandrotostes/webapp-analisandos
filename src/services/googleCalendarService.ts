// src/services/googleCalendarService.ts
// Sincronização outgoing (Webapp -> Google Calendar) extraída de App.tsx.
import type { Session } from "../types";

export interface CalendarClientOpts {
  accessToken: string | null;
  onAuthExpired: () => void;
}

function buildTimeRange(date: string, duration = 1.0) {
  const startDateTime = `${date}T14:00:00`;
  const startMs = new Date(startDateTime).getTime();
  const endMs = startMs + duration * 60 * 60 * 1000;
  const endDateTime = new Date(endMs).toISOString().replace(/\.\d+Z$/, "");
  return {
    start: { dateTime: startDateTime, timeZone: "America/Sao_Paulo" },
    end: { dateTime: endDateTime, timeZone: "America/Sao_Paulo" },
  };
}

export async function createGoogleCalendarEvent(
  session: Omit<Session, "id"> | Session,
  opts: CalendarClientOpts
): Promise<string | null> {
  if (!opts.accessToken) return null;
  try {
    const { start, end } = buildTimeRange(session.date, session.duration || 1.0);
    const response = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${opts.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: `Sessão: ${session.patientName}`,
        description: `Atendimento registrado via Analisandos Core.\nModalidade: ${session.modality?.toUpperCase() || "N/A"}\nStatus de pagamento: ${session.paymentInfo || "Registrado"}`,
        start,
        end,
      }),
    });

    if (response.ok) {
      const eventData = await response.json();
      return eventData.id as string;
    }
    if (response.status === 401) opts.onAuthExpired();
    return null;
  } catch (err) {
    console.error("Erro ao criar evento no Google Agenda:", err);
    return null;
  }
}

export async function updateGoogleCalendarEvent(
  eventId: string,
  session: Partial<Session>,
  opts: CalendarClientOpts
): Promise<boolean> {
  if (!opts.accessToken || !eventId) return false;
  try {
    const patchBody: Record<string, unknown> = {};
    if (session.patientName) patchBody.summary = `Sessão: ${session.patientName}`;
    if (session.date) {
      const { start, end } = buildTimeRange(session.date, session.duration || 1.0);
      patchBody.start = start;
      patchBody.end = end;
    }
    if (session.modality || session.paymentInfo) {
      patchBody.description = `Atendimento registrado via Analisandos Core.\nModalidade: ${(session.modality || "").toUpperCase()}\nStatus de pagamento: ${session.paymentInfo || "Registrado"}`;
    }

    const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${opts.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(patchBody),
    });

    if (response.ok) return true;
    if (response.status === 401) opts.onAuthExpired();
    return false;
  } catch (err) {
    console.error("Erro ao atualizar evento no Google Agenda:", err);
    return false;
  }
}

export async function deleteGoogleCalendarEvent(
  eventId: string,
  opts: CalendarClientOpts
): Promise<boolean> {
  if (!opts.accessToken || !eventId) return false;
  try {
    const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${opts.accessToken}` },
    });

    if (response.ok || response.status === 204) return true;
    if (response.status === 401) opts.onAuthExpired();
    return false;
  } catch (err) {
    console.error("Erro ao remover evento no Google Agenda:", err);
    return false;
  }
}
