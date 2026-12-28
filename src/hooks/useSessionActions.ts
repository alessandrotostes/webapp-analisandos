// src/hooks/useSessionActions.ts
// Operações CRUD e atualizações inline de sessões extraídas de App.tsx.
import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { addSession, deleteSession, updateSession } from "../services/firebase/firestoreService";
import { enviarTransacaoParaGastos } from "../services/integrationService";
import {
  getEffectivePatientOrigin,
  getEffectivePatientRateForDate,
  getEffectiveSessionPatientType,
  isDateFromDecember2026Onwards,
} from "../utils/patientOrigin";
import type { Patient, Session } from "../types";

export interface UseSessionActionsParams {
  patients: Patient[];
  allSessions: Session[];
  setAllSessions: Dispatch<SetStateAction<Session[]>>;
  setPatientDashboardSessions: Dispatch<SetStateAction<Session[]>>;
  selectedPatientForDashboard: Patient | null;
  googleAccessToken: string | null;
  createGoogleCalendarEvent: (session: Omit<Session, "id"> | Session) => Promise<string | null>;
  updateGoogleCalendarEvent: (eventId: string, session: Partial<Session>) => Promise<boolean>;
  deleteGoogleCalendarEvent: (eventId: string) => Promise<boolean>;
  loadAllSessionsForSelectedMonth: () => Promise<void>;
  loadUpcomingSessionsData: () => Promise<void>;
  loadPatientDashboardSessions: (name: string) => Promise<void>;
  showConfirm: (message: string, onConfirm: () => void, options?: { title?: string; isAlert?: boolean }) => void;
  showToast: (msg: string) => void;
  setErrorMsg: (msg: string | null) => void;
}

export function useSessionActions(params: UseSessionActionsParams) {
  const {
    patients,
    allSessions,
    setAllSessions,
    setPatientDashboardSessions,
    selectedPatientForDashboard,
    googleAccessToken,
    createGoogleCalendarEvent,
    updateGoogleCalendarEvent,
    deleteGoogleCalendarEvent,
    loadAllSessionsForSelectedMonth,
    loadUpcomingSessionsData,
    loadPatientDashboardSessions,
    showConfirm,
    showToast,
    setErrorMsg,
  } = params;

  const [showSessionModal, setShowSessionModal] = useState(false);
  const [editingSession, setEditingSession] = useState<Session | null>(null);
  const [savingSession, setSavingSession] = useState(false);
  const [sessionForm, setSessionForm] = useState<Omit<Session, "id">>({
    patientName: "",
    date: new Date().toISOString().split("T")[0],
    paymentInfo: "",
    duration: 1.0,
    modality: "online",
    patientType: "particular",
    sessionValue: 150,
    isPaid: false,
    isPackage: false,
    packageTotalSessions: undefined,
    packageSessionIndex: undefined,
  });

  const handleOpenSessionModal = (session?: Session) => {
    if (session) {
      setEditingSession(session);
      const matchedPatient = patients.find((p) => p.name === session.patientName);
      setSessionForm({
        patientName: session.patientName,
        date: session.date,
        paymentInfo: session.paymentInfo || "",
        duration: session.duration,
        modality:
          session.modality === "presencial" || session.modality === "online"
            ? session.modality
            : matchedPatient?.format || "online",
        patientType: getEffectiveSessionPatientType(session, matchedPatient),
        sessionValue: session.sessionValue !== undefined ? session.sessionValue : 0,
        isPaid: session.isPaid !== undefined ? session.isPaid : false,
        isPackage: session.isPackage !== undefined ? session.isPackage : false,
        packageSessionIndex: session.packageSessionIndex,
        packageTotalSessions: session.packageTotalSessions,
      });
    } else {
      const activePatientsList = patients
        .filter((p) => p.status === "active")
        .sort((a, b) => a.name.localeCompare(b.name));
      const firstPat = selectedPatientForDashboard || activePatientsList[0] || patients[0];
      const defaultDate = new Date().toISOString().split("T")[0];
      setEditingSession(null);
      setSessionForm({
        patientName: firstPat?.name || "",
        date: defaultDate,
        paymentInfo: "",
        duration: 1.0,
        modality: firstPat?.format || "online",
        patientType: firstPat
          ? getEffectivePatientOrigin(firstPat, isDateFromDecember2026Onwards(defaultDate))
          : "particular",
        sessionValue: firstPat ? getEffectivePatientRateForDate(firstPat, defaultDate) : 150,
        isPaid: false,
        isPackage: false,
        packageTotalSessions: undefined,
        packageSessionIndex: undefined,
      });
    }
    setShowSessionModal(true);
  };

  const handleSessionPatientChange = (name: string) => {
    const matched = patients.find((p) => p.name === name);
    setSessionForm((prev) => ({
      ...prev,
      patientName: name,
      modality: matched ? matched.format : "online",
      patientType: matched
        ? getEffectivePatientOrigin(matched, isDateFromDecember2026Onwards(prev.date))
        : "particular",
      sessionValue: matched ? getEffectivePatientRateForDate(matched, prev.date) : 150,
    }));
  };

  const handleSaveSession = async (e: FormEvent) => {
    e.preventDefault();
    if (!sessionForm.patientName || savingSession) return;

    setSavingSession(true);
    try {
      const payload: Record<string, any> = {};
      Object.entries(sessionForm).forEach(([key, val]) => {
        if (val !== undefined) payload[key] = val;
      });

      if (editingSession?.id) {
        await updateSession(editingSession.id, payload as Partial<Session>);
        if (googleAccessToken && editingSession.googleEventId) {
          await updateGoogleCalendarEvent(editingSession.googleEventId, payload as Session);
        }
      } else {
        const newSessionData = payload as Session;
        const firestoreId = await addSession(newSessionData);
        if (googleAccessToken) {
          const eventId = await createGoogleCalendarEvent(newSessionData);
          if (eventId && firestoreId) {
            await updateSession(firestoreId, { googleEventId: eventId });
          }
        }
      }
      setShowSessionModal(false);
      await loadAllSessionsForSelectedMonth();
      await loadUpcomingSessionsData();
      if (selectedPatientForDashboard) {
        await loadPatientDashboardSessions(selectedPatientForDashboard.name);
      }
    } catch (err: any) {
      setErrorMsg("Erro ao salvar sessão: " + err.message);
    } finally {
      setSavingSession(false);
    }
  };

  const handleDeleteSession = (id: string) => {
    showConfirm("Deseja excluir este registro de sessão?", async () => {
      try {
        const sessionToDelete = allSessions.find((s) => s.id === id);
        if (sessionToDelete?.googleEventId && googleAccessToken) {
          await deleteGoogleCalendarEvent(sessionToDelete.googleEventId);
        }
        await deleteSession(id);
        loadAllSessionsForSelectedMonth();
        loadUpcomingSessionsData();
        if (selectedPatientForDashboard) {
          loadPatientDashboardSessions(selectedPatientForDashboard.name);
        }
      } catch (err: any) {
        setErrorMsg("Erro ao excluir sessão: " + err.message);
      }
    });
  };

  const patchSessionInline = async (
    sessionId: string,
    updates: Partial<Session>,
    errorPrefix: string,
    opts?: { updateAllList?: boolean; toastMsg?: string }
  ) => {
    try {
      await updateSession(sessionId, updates);
      if (opts?.updateAllList) {
        setAllSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, ...updates } : s)));
      }
      setPatientDashboardSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, ...updates } : s)));
      loadAllSessionsForSelectedMonth();
      loadUpcomingSessionsData();
      if (opts?.toastMsg) showToast(opts.toastMsg);
    } catch (err: any) {
      setErrorMsg(`${errorPrefix}: ${err.message}`);
    }
  };

  const handleToggleSessionPaymentStatus = async (session: Session) => {
    if (!session.id) return;
    let updates: Partial<Session> = {};
    if (!session.isPaid && !session.isPackage) {
      if (session.packageTotalSessions && session.packageTotalSessions > 0) {
        updates = {
          isPaid: false,
          isPackage: true,
          packageTotalSessions: session.packageTotalSessions,
          packageSessionIndex: session.packageSessionIndex || 1,
        };
      } else {
        updates = { isPaid: true, isPackage: false };
      }
    } else {
      updates = { isPaid: false, isPackage: false };
    }
    await patchSessionInline(session.id, updates, "Erro ao alterar status de pagamento da sessão");
  };

  const handleMarkSessionsPaidFromDashboard = async (sessionIds: string[], patientName?: string) => {
    const validIds = sessionIds.filter(Boolean);
    if (validIds.length === 0) return;

    try {
      const updatesById = new Map<string, Partial<Session>>();
      validIds.forEach((id) => {
        const session = allSessions.find((s) => s.id === id);
        if (session?.packageTotalSessions && session.packageTotalSessions > 0) {
          updatesById.set(id, {
            isPaid: false,
            isPackage: true,
            packageTotalSessions: session.packageTotalSessions,
            packageSessionIndex: session.packageSessionIndex || 1,
          });
        } else {
          updatesById.set(id, { isPaid: true, isPackage: false });
        }
      });

      await Promise.all(validIds.map((id) => updateSession(id, updatesById.get(id)!)));

      setAllSessions((prev) =>
        prev.map((s) => (s.id && updatesById.has(s.id) ? { ...s, ...updatesById.get(s.id)! } : s))
      );
      setPatientDashboardSessions((prev) =>
        prev.map((s) => (s.id && updatesById.has(s.id) ? { ...s, ...updatesById.get(s.id)! } : s))
      );

      loadUpcomingSessionsData();
      if (validIds.length === 1) {
        showToast(patientName ? `Pagamento de ${patientName} confirmado!` : "Pagamento confirmado!");
      } else {
        showToast(
          patientName
            ? `${validIds.length} pagamentos de ${patientName} confirmados!`
            : `${validIds.length} pagamentos confirmados!`
        );
      }
    } catch (err: any) {
      setErrorMsg("Erro ao marcar pagamento da sessão: " + err.message);
    }
  };

  const handleToggleSessionCancellation = async (session: Session) => {
    if (!session.id) return;
    await patchSessionInline(
      session.id,
      { isCancelled: !session.isCancelled, isCharged: false },
      "Erro ao alterar status de cancelamento da sessão"
    );
  };

  const handleToggleSessionCharge = async (session: Session) => {
    if (!session.id) return;
    await patchSessionInline(
      session.id,
      { isCharged: !session.isCharged },
      "Erro ao alterar status de cobrança da sessão"
    );
  };

  const handleUpdateSessionValue = (sessionId: string, value: number) =>
    patchSessionInline(sessionId, { sessionValue: value }, "Erro ao atualizar valor da sessão");

  const handleUpdateSessionNotes = (sessionId: string, notes: string) =>
    patchSessionInline(sessionId, { notes }, "Erro ao atualizar anotações da sessão", {
      toastMsg: "Anotações da sessão salvas com sucesso!",
    });

  const handleUpdateSessionDate = (sessionId: string, date: string) =>
    patchSessionInline(sessionId, { date }, "Erro ao atualizar data da sessão");

  const handleUpdateSessionModality = (sessionId: string, modality: string) =>
    patchSessionInline(sessionId, { modality }, "Erro ao atualizar modalidade da sessão");

  const handleUpdateSessionPatientType = (sessionId: string, patientType: string) =>
    patchSessionInline(sessionId, { patientType }, "Erro ao atualizar tipo de paciente da sessão");

  const handleToggleSessionRentCancelled = (sessionId: string, currentVal: boolean) =>
    patchSessionInline(
      sessionId,
      { isRentCancelled: !currentVal },
      "Erro ao alterar cancelamento do aluguel da sessão",
      { updateAllList: true }
    );

  const handleToggleSessionRentPaid = async (sessionId: string, currentVal: boolean) => {
    const newVal = !currentVal;
    await patchSessionInline(
      sessionId,
      { isRentPaid: newVal },
      "Erro ao alterar status de pagamento do aluguel da sessão",
      { updateAllList: true }
    );
    if (newVal) {
      const session = allSessions.find((s) => s.id === sessionId);
      if (session) {
        enviarTransacaoParaGastos({
          tipo: "gasto",
          descricao: `Aluguel Consultório - ${session.patientName}`,
          valor: 30.0,
          categoria: "Aluguel Consultório",
          metodoPagamento: "Dinheiro",
          pago: true,
          data: session.date,
        });
      }
    }
  };

  return {
    showSessionModal,
    setShowSessionModal,
    editingSession,
    savingSession,
    sessionForm,
    setSessionForm,
    handleOpenSessionModal,
    handleSessionPatientChange,
    handleSaveSession,
    handleDeleteSession,
    handleToggleSessionPaymentStatus,
    handleMarkSessionsPaidFromDashboard,
    handleToggleSessionCancellation,
    handleToggleSessionCharge,
    handleUpdateSessionValue,
    handleUpdateSessionNotes,
    handleUpdateSessionDate,
    handleUpdateSessionModality,
    handleUpdateSessionPatientType,
    handleToggleSessionRentCancelled,
    handleToggleSessionRentPaid,
  };
}
