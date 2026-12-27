import { useState, useEffect, useCallback } from 'react';
import {
  getPatients,
  addPatient,
  updatePatient,
  deletePatient,
  updatePatientNameInRelatedDocs,
  getSessions,
  addSession,
  updateSession,
  deleteSession,
  getUpcomingSessions,
  getSupervisionWeekStatuses,
  saveSupervisionWeekStatus
} from './services/firebase/firestoreService';
import type { Session, Patient, RateReadjustment, PatientSupervision } from './types';
import { LayoutDashboard, Users, Landmark, ClipboardCheck } from 'lucide-react';
import { enviarTransacaoParaGastos } from './services/integrationService';
import {
  createGoogleCalendarEvent as createGCalEvent,
  updateGoogleCalendarEvent as updateGCalEvent,
  deleteGoogleCalendarEvent as deleteGCalEvent,
} from './services/googleCalendarService';
import { AuthLoadingScreen, LoginScreen } from './components/auth/LoginScreen';
import { AppHeader } from './components/layout/AppHeader';
import { computeFinancialSummary } from './utils/financialMetrics';
import { useAppAuth } from './hooks/useAppAuth';
import { useAppPreferences } from './hooks/useAppPreferences';

// Importações dos Componentes Refatorados (Modulares e Responsivos)
import { PatientModal } from './components/modals/PatientModal';
import { SessionModal } from './components/modals/SessionModal';
import { DashboardTab } from './components/dashboard/DashboardTab';
import { PatientsTab } from './components/patients/PatientsTab';
import { PatientDashboard } from './components/patients/PatientDashboard';
import { TransfersTab } from './components/transfers/TransfersTab';
import { SupervisionTab } from './components/supervision/SupervisionTab';
import { ConfirmModal } from './components/ui/ConfirmModal';
import {
  INTEGRANDO_SER_CUTOFF_DATE,
  isDateFromDecember2026Onwards,
  getEffectivePatientOrigin,
  getEffectiveSessionPatientType,
  getLatestActiveReadjustmentRate,
  getEffectivePatientRateForDate
} from './utils/patientOrigin';



export default function App() {
  const { activeTab, setActiveTab, hideValues, setHideValues, formatCurrency } = useAppPreferences();

  const {
    user,
    googleAccessToken,
    setGoogleAccessToken,
    checkingAuth,
    handleLoginWithGoogle,
    handleLogout,
  } = useAppAuth({
    onError: (msg) => setErrorMsg(msg),
    onLogoutSuccess: () =>
      showConfirm("Logout efetuado com sucesso.", () => {}, { isAlert: true, title: "Logout" }),
  });

  const calendarOpts = {
    accessToken: googleAccessToken,
    onAuthExpired: () => {
      setErrorMsg("Sua conexão com o Google Agenda expirou. Faça login novamente.");
      localStorage.removeItem('google_access_token');
      setGoogleAccessToken(null);
    },
  };

  const createGoogleCalendarEvent = (session: Omit<Session, 'id'> | Session) => createGCalEvent(session, calendarOpts);
  const updateGoogleCalendarEvent = (eventId: string, session: Partial<Session>) => updateGCalEvent(eventId, session, calendarOpts);
  const deleteGoogleCalendarEvent = (eventId: string) => deleteGCalEvent(eventId, calendarOpts);

  // States de Dados
  // States de Dados
  const [patients, setPatients] = useState<Patient[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<Session[]>([]);

  // Loading & Errors
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [loadingUpcomingSessions, setLoadingUpcomingSessions] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Custom Confirmation / Alert Modal State
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    isAlert?: boolean;
    onConfirm: () => void;
    onCancel?: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const showConfirm = useCallback((
    message: string,
    onConfirm: () => void | Promise<void>,
    options?: {
      title?: string;
      confirmText?: string;
      cancelText?: string;
      isAlert?: boolean;
      onCancel?: () => void;
    }
  ) => {
    setConfirmModal({
      isOpen: true,
      title: options?.title || (options?.isAlert ? 'Aviso' : 'Confirmação'),
      message,
      confirmText: options?.confirmText,
      cancelText: options?.cancelText,
      isAlert: options?.isAlert,
      onConfirm: async () => {
        await onConfirm();
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
      },
      onCancel: () => {
        if (options?.onCancel) options.onCancel();
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
      }
    });
  }, []);

  // Toast flutuante para avisos de sucesso discretos
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => prev === msg ? null : prev);
    }, 3000);
  }, []);

  // Obter data atual do sistema para inicialização dinâmica
  const initDate = new Date();
  const currentYear = initDate.getFullYear();
  const currentMonthName = [
    'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
    'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
  ][initDate.getMonth()];

  // Filtros
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthName);
  
  // Modais de Criação / Edição
  const [showPatientModal, setShowPatientModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [patientForm, setPatientForm] = useState<Omit<Patient, 'id'>>({
    name: '',
    origin: 'particular',
    format: 'online',
    defaultRate: 150,
    status: 'active',
    phone: '',
    email: '',
    notes: '',
    packageSize: 4
  });

  const [showSessionModal, setShowSessionModal] = useState(false);
  const [editingSession, setEditingSession] = useState<Session | null>(null);
  const [sessionForm, setSessionForm] = useState<Omit<Session, 'id'>>({
    patientName: '',
    date: new Date().toISOString().split('T')[0],
    paymentInfo: '',
    duration: 1.0,
    modality: 'online',
    patientType: 'particular',
    sessionValue: 150,
    isPaid: false,
    isPackage: false
  });

  const [savingPatient, setSavingPatient] = useState(false);
  const [savingSession, setSavingSession] = useState(false);

  // States do Prontuário / Dashboard do Paciente
  const [selectedPatientForDashboard, setSelectedPatientForDashboard] = useState<Patient | null>(() => {
    const saved = localStorage.getItem('selected_patient_dashboard');
    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (selectedPatientForDashboard) {
      localStorage.setItem('selected_patient_dashboard', JSON.stringify(selectedPatientForDashboard));
    } else {
      localStorage.removeItem('selected_patient_dashboard');
    }
  }, [selectedPatientForDashboard]);
  const [patientDashboardSessions, setPatientDashboardSessions] = useState<Session[]>([]);
  const [loadingDashboardSessions, setLoadingDashboardSessions] = useState(false);
  const [generalNotesText, setGeneralNotesText] = useState('');
  const [generalPhoneText, setGeneralPhoneText] = useState('');
  const [generalEmailText, setGeneralEmailText] = useState('');
  const [generalOriginText, setGeneralOriginText] = useState<'particular' | 'social_clinic' | 'zenklub' | 'integrando_ser' | 'training_student' | 'supervision'>('particular');
  const [generalDefaultRate, setGeneralDefaultRate] = useState<number>(0);
  const [savingNotes, setSavingNotes] = useState(false);

  // States para Repasses & Supervisão e Abas de Pacientes
  const [patientStatusFilterTab, setPatientStatusFilterTab] = useState<'active' | 'paused' | 'ended'>('active');

  const [allSessions, setAllSessions] = useState<Session[]>([]);
  const [numSupervisions, setNumSupervisions] = useState(2);
  const [costPerSupervision, setCostPerSupervision] = useState(180);
  const [supervisionWeeksStatus, setSupervisionWeeksStatus] = useState<Record<string, { isPaid?: boolean; isCancelled?: boolean }>>(() => {
    try {
      const saved = localStorage.getItem('supervision_weeks_status');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem('supervision_weeks_status', JSON.stringify(supervisionWeeksStatus));
  }, [supervisionWeeksStatus]);

  const loadSupervisionWeeksStatus = useCallback(async () => {
    try {
      const remote = await getSupervisionWeekStatuses();
      if (remote && Object.keys(remote).length > 0) {
        setSupervisionWeeksStatus(prev => ({ ...prev, ...remote }));
      }
    } catch {
      // Fallback para localStorage caso a coleção ainda não tenha permissão ou esteja offline
    }
  }, []);

  const handleToggleSupervisionPaid = async (dateStr: string, currentVal: boolean) => {
    const newVal = !currentVal;
    const updatedEntry = { ...supervisionWeeksStatus[dateStr], isPaid: newVal };
    setSupervisionWeeksStatus(prev => ({
      ...prev,
      [dateStr]: updatedEntry
    }));
    try {
      await saveSupervisionWeekStatus(dateStr, updatedEntry);
    } catch {
      // Mantém salvo no localStorage
    }
  };

  const handleToggleSupervisionCancelled = async (dateStr: string, currentVal: boolean) => {
    const newVal = !currentVal;
    const updatedEntry = { ...supervisionWeeksStatus[dateStr], isCancelled: newVal };
    setSupervisionWeeksStatus(prev => ({
      ...prev,
      [dateStr]: updatedEntry
    }));
    try {
      await saveSupervisionWeekStatus(dateStr, updatedEntry);
    } catch {
      // Mantém salvo no localStorage
    }
  };

  const loadAllSessionsForSelectedMonth = useCallback(async () => {
    setLoadingSessions(true);
    try {
      // Busca todas as sessões para filtro local (limite de 2000)
      const result = await getSessions({
        pageSize: 2000
      });

      // Migra sessões de outubro/2026 em diante que estavam com patientType === 'zenklub' para 'social_clinic'
      const octZenklubSessions = result.data.filter(
        s => s.date && s.date >= '2026-10-01' && s.patientType === 'zenklub'
      );
      if (octZenklubSessions.length > 0) {
        await Promise.all(
          octZenklubSessions.map(s => {
            s.patientType = 'social_clinic';
            return s.id ? updateSession(s.id, { patientType: 'social_clinic' }) : Promise.resolve();
          })
        );
      }

      // Migra sessões de dezembro/2026 em diante que estavam com patientType === 'integrando_ser' para 'social_clinic'
      const decIntegrandoSessions = result.data.filter(
        s => s.date && s.date >= INTEGRANDO_SER_CUTOFF_DATE && s.patientType === 'integrando_ser'
      );
      if (decIntegrandoSessions.length > 0) {
        await Promise.all(
          decIntegrandoSessions.map(s => {
            s.patientType = 'social_clinic';
            return s.id ? updateSession(s.id, { patientType: 'social_clinic' }) : Promise.resolve();
          })
        );
      }

      setAllSessions(result.data);
    } catch (err: any) {
      console.error("Erro ao carregar sessões globais:", err);
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadAllSessionsForSelectedMonth();
      loadSupervisionWeeksStatus();
    }
  }, [user, loadAllSessionsForSelectedMonth, loadSupervisionWeeksStatus]);

  const loadPatientDashboardSessions = useCallback(async (patientName: string) => {
    setLoadingDashboardSessions(true);
    try {
      const result = await getSessions({
        patientName,
        pageSize: 100
      });
      setPatientDashboardSessions(result.data);
    } catch (err: any) {
      setErrorMsg("Erro ao buscar histórico de sessões do prontuário: " + err.message);
    } finally {
      setLoadingDashboardSessions(false);
    }
  }, []);

  useEffect(() => {
    if (patients.length === 0 || allSessions.length === 0) return;

    const toUpdate: { id: string; updates: Partial<Patient> }[] = [];

    patients.forEach(p => {
      if (!p.id) return;
      const pSessions = allSessions
        .filter(s => s.patientName === p.name && s.date && (!s.isCancelled || s.isCharged))
        .sort((a, b) => a.date.localeCompare(b.date));
      const earliest = pSessions[0];

      const computedFirstDate = p.firstSessionDate || earliest?.date || '';
      const computedInitialRate = p.initialRate !== undefined
        ? p.initialRate
        : (earliest?.sessionValue !== undefined && earliest.sessionValue > 0 ? earliest.sessionValue : p.defaultRate);

      const needsDateUpdate = !p.firstSessionDate && !!computedFirstDate;
      const needsRateUpdate = p.initialRate === undefined && computedInitialRate !== undefined;

      if (needsDateUpdate || needsRateUpdate) {
        toUpdate.push({
          id: p.id,
          updates: {
            ...(needsDateUpdate ? { firstSessionDate: computedFirstDate } : {}),
            ...(needsRateUpdate ? { initialRate: computedInitialRate } : {})
          }
        });
      }
    });

    if (toUpdate.length > 0) {
      setPatients(prev =>
        prev.map(p => {
          const match = toUpdate.find(u => u.id === p.id);
          return match ? { ...p, ...match.updates } : p;
        })
      );
      setSelectedPatientForDashboard(prev => {
        if (!prev?.id) return prev;
        const match = toUpdate.find(u => u.id === prev.id);
        return match ? { ...prev, ...match.updates } : prev;
      });
      Promise.all(toUpdate.map(u => updatePatient(u.id, u.updates))).catch(() => {});
    }
  }, [patients, allSessions]);

  // Garante que sessões de pacientes migrados do Integrando Ser preservem 'integrando_ser' até nov/2026
  // e recebam 'social_clinic' a partir de dez/2026
  useEffect(() => {
    if (patients.length === 0 || allSessions.length === 0) return;

    const integrandoNames = new Set(
      patients
        .filter(
          p =>
            p.origin === 'integrando_ser' ||
            (p.previousOrigin === 'integrando_ser' && p.originChangedAt === INTEGRANDO_SER_CUTOFF_DATE)
        )
        .map(p => p.name)
    );
    if (integrandoNames.size === 0) return;

    const sessionUpdates: { id: string; patientType: string }[] = [];
    allSessions.forEach(s => {
      if (!s.id || !s.date || !integrandoNames.has(s.patientName)) return;
      if (s.date < INTEGRANDO_SER_CUTOFF_DATE && !s.patientType) {
        sessionUpdates.push({ id: s.id, patientType: 'integrando_ser' });
      } else if (s.date >= INTEGRANDO_SER_CUTOFF_DATE && (!s.patientType || s.patientType === 'integrando_ser')) {
        sessionUpdates.push({ id: s.id, patientType: 'social_clinic' });
      }
    });

    if (sessionUpdates.length > 0) {
      const updatesById = new Map(sessionUpdates.map(u => [u.id, u.patientType]));
      setAllSessions(prev =>
        prev.map(s => (s.id && updatesById.has(s.id) ? { ...s, patientType: updatesById.get(s.id) } : s))
      );
      setPatientDashboardSessions(prev =>
        prev.map(s => (s.id && updatesById.has(s.id) ? { ...s, patientType: updatesById.get(s.id) } : s))
      );
      Promise.all(
        sessionUpdates.map(u => updateSession(u.id, { patientType: u.patientType }))
      ).catch(() => {});
    }
  }, [patients, allSessions]);

  useEffect(() => {
    if (selectedPatientForDashboard) {
      loadPatientDashboardSessions(selectedPatientForDashboard.name);
      setGeneralNotesText(selectedPatientForDashboard.notes || '');
      setGeneralPhoneText(selectedPatientForDashboard.phone || '');
      setGeneralEmailText(selectedPatientForDashboard.email || '');
      setGeneralOriginText(selectedPatientForDashboard.origin || 'particular');
      setGeneralDefaultRate(selectedPatientForDashboard.defaultRate || 0);
    } else {
      setPatientDashboardSessions([]);
    }
  }, [selectedPatientForDashboard, loadPatientDashboardSessions]);

  const handleSavePatientFicha = async (fichaData: { name: string; initialRate: number; firstSessionDate: string; packageSize?: number }) => {
    if (!selectedPatientForDashboard?.id || !fichaData.name.trim()) return;
    setSavingNotes(true);
    try {
      const oldName = selectedPatientForDashboard.name;
      const newName = fichaData.name.trim();
      if (oldName !== newName) {
        await updatePatientNameInRelatedDocs(oldName, newName);
      }
      const updates: Partial<Patient> = {
        name: newName,
        initialRate: fichaData.initialRate,
        firstSessionDate: fichaData.firstSessionDate,
        packageSize: fichaData.packageSize || 4
      };
      await updatePatient(selectedPatientForDashboard.id, updates);
      setSelectedPatientForDashboard(prev => prev ? { ...prev, ...updates } : null);
      loadPatientsData();
      loadAllSessionsForSelectedMonth();
      showToast("Ficha do analisando salva com sucesso!");
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar ficha do analisando: " + err.message);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleSaveGeneralPatientDetails = async () => {
    if (!selectedPatientForDashboard?.id) return;
    setSavingNotes(true);
    try {
      const updates = {
        notes: generalNotesText,
        phone: generalPhoneText,
        email: generalEmailText,
        origin: generalOriginText,
        defaultRate: generalDefaultRate
      };
      await updatePatient(selectedPatientForDashboard.id, updates);
      setSelectedPatientForDashboard(prev => prev ? { ...prev, ...updates } : null);
      loadPatientsData();
      showToast("Detalhes do paciente salvos com sucesso!");
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar ficha do analisando: " + err.message);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleQuickUpdatePatientStatus = async (status: 'active' | 'paused' | 'ended') => {
    if (!selectedPatientForDashboard?.id) return;
    try {
      await updatePatient(selectedPatientForDashboard.id, { status });
      setSelectedPatientForDashboard(prev => prev ? { ...prev, status } : null);
      loadPatientsData();
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar status do analisando: " + err.message);
    }
  };

  const handleUpdatePatientReadjustments = async (readjustments: RateReadjustment[]) => {
    if (!selectedPatientForDashboard?.id) return;
    try {
      const now = new Date();
      const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const latestActiveRate = getLatestActiveReadjustmentRate(readjustments, todayIso);
      const nextDefaultRate =
        latestActiveRate !== null
          ? latestActiveRate
          : (selectedPatientForDashboard.initialRate !== undefined
              ? selectedPatientForDashboard.initialRate
              : selectedPatientForDashboard.defaultRate);

      const updates: Partial<Patient> = {
        rateReadjustments: readjustments,
        defaultRate: nextDefaultRate
      };

      await updatePatient(selectedPatientForDashboard.id, updates);
      setSelectedPatientForDashboard(prev => prev ? { ...prev, ...updates } : null);
      setGeneralDefaultRate(nextDefaultRate);
      loadPatientsData();
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar histórico de reajustes: " + err.message);
      throw err;
    }
  };

  const handleUpdatePatientSupervisions = async (supervisions: PatientSupervision[]) => {
    if (!selectedPatientForDashboard?.id) return;
    try {
      await updatePatient(selectedPatientForDashboard.id, { supervisions });
      setSelectedPatientForDashboard(prev => prev ? { ...prev, supervisions } : null);
      loadPatientsData();
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar histórico de supervisões: " + err.message);
      throw err;
    }
  };

  const handleAddSupervisionForPatient = async (patientId: string, date: string) => {
    const targetPatient = patients.find(p => p.id === patientId);
    if (!targetPatient) return;

    const newEntry: PatientSupervision = {
      id: Date.now().toString(),
      date
    };
    const updatedSupervisions = [...(targetPatient.supervisions || []), newEntry];

    try {
      await updatePatient(patientId, { supervisions: updatedSupervisions });
      setPatients(prev =>
        prev.map(p => (p.id === patientId ? { ...p, supervisions: updatedSupervisions } : p))
      );
      setSelectedPatientForDashboard(prev =>
        prev && prev.id === patientId ? { ...prev, supervisions: updatedSupervisions } : prev
      );
      showToast(`Supervisão de ${targetPatient.name} registrada com sucesso!`);
    } catch (err: any) {
      setErrorMsg("Erro ao registrar supervisão: " + err.message);
      throw err;
    }
  };

  const handleMarkSupervisionSuggested = useCallback(async (patientIds: string[], monthKey: string) => {
    const toUpdate = patientIds.filter(id => {
      const p = patients.find(pat => pat.id === id);
      return p && p.lastSuggestedSupervisionMonth !== monthKey;
    });
    if (toUpdate.length === 0) return;

    setPatients(prev =>
      prev.map(p => (p.id && toUpdate.includes(p.id) ? { ...p, lastSuggestedSupervisionMonth: monthKey } : p))
    );
    setSelectedPatientForDashboard(prev =>
      prev && prev.id && toUpdate.includes(prev.id)
        ? { ...prev, lastSuggestedSupervisionMonth: monthKey }
        : prev
    );
    Promise.all(
      toUpdate.map(id => updatePatient(id, { lastSuggestedSupervisionMonth: monthKey }))
    ).catch(() => {});
  }, [patients]);

  const handleAckReadjustmentReminder = async (patientId: string) => {
    const targetPatient = patients.find(p => p.id === patientId);
    if (!targetPatient) return;

    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    try {
      await updatePatient(patientId, { readjustmentReminderAckDate: todayIso });
      setPatients(prev =>
        prev.map(p => (p.id === patientId ? { ...p, readjustmentReminderAckDate: todayIso } : p))
      );
      setSelectedPatientForDashboard(prev =>
        prev && prev.id === patientId ? { ...prev, readjustmentReminderAckDate: todayIso } : prev
      );
      showToast(`Lembrete de reajuste de ${targetPatient.name} reiniciado para 1 ano.`);
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar lembrete de reajuste: " + err.message);
    }
  };

  // ==========================================
  // FUNÇÕES DE DISPARO DE DADOS
  // ==========================================

  const loadUpcomingSessionsData = useCallback(async () => {
    setLoadingUpcomingSessions(true);
    try {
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

      const monday = new Date(saturdayStart);
      monday.setDate(saturdayStart.getDate() + 2);
      const friday = new Date(saturdayStart);
      friday.setDate(saturdayStart.getDate() + 6);

      const fmt = (d: Date) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${dd}`;
      };

      const data = await getUpcomingSessions(fmt(monday), fmt(friday));
      setUpcomingSessions(data);
    } catch (err: any) {
      console.error("Erro ao carregar próximas sessões:", err);
    } finally {
      setLoadingUpcomingSessions(false);
    }
  }, []);

  const loadPatientsData = useCallback(async () => {
    setLoadingPatients(true);
    try {
      const data = await getPatients();
      // Migra automaticamente todos os pacientes ativos da categoria Zenklub para Clínica Social
      const activeZenklub = data.filter(p => p.status === 'active' && p.origin === 'zenklub');
      if (activeZenklub.length > 0) {
        await Promise.all(
          activeZenklub.map(p => {
            p.origin = 'social_clinic';
            return p.id ? updatePatient(p.id, { origin: 'social_clinic' }) : Promise.resolve();
          })
        );
        setSelectedPatientForDashboard(prev =>
          prev && prev.status === 'active' && prev.origin === 'zenklub'
            ? { ...prev, origin: 'social_clinic' }
            : prev
        );
      }

      // A partir de dezembro/2026, migra todos os pacientes da categoria Integrando Ser para Clínica Social
      // preservando previousOrigin e originChangedAt para manter o histórico até novembro/2026 intacto
      const now = new Date();
      const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      if (todayIso >= INTEGRANDO_SER_CUTOFF_DATE) {
        const integrandoPatientsToMigrate = data.filter(p => p.origin === 'integrando_ser');
        if (integrandoPatientsToMigrate.length > 0) {
          await Promise.all(
            integrandoPatientsToMigrate.map(p => {
              p.origin = 'social_clinic';
              p.previousOrigin = 'integrando_ser';
              p.originChangedAt = INTEGRANDO_SER_CUTOFF_DATE;
              return p.id
                ? updatePatient(p.id, {
                    origin: 'social_clinic',
                    previousOrigin: 'integrando_ser',
                    originChangedAt: INTEGRANDO_SER_CUTOFF_DATE
                  })
                : Promise.resolve();
            })
          );
          setSelectedPatientForDashboard(prev =>
            prev && prev.origin === 'integrando_ser'
              ? {
                  ...prev,
                  origin: 'social_clinic',
                  previousOrigin: 'integrando_ser',
                  originChangedAt: INTEGRANDO_SER_CUTOFF_DATE
                }
              : prev
          );
        }
      }
      setPatients(data);
    } catch (err: any) {
      setErrorMsg("Erro ao buscar analisandos: " + err.message);
    } finally {
      setLoadingPatients(false);
    }
  }, []);

  // Inicializa dados
  useEffect(() => {
    if (user) {
      loadPatientsData();
      loadUpcomingSessionsData();
    }
  }, [user, loadPatientsData, loadUpcomingSessionsData]);



  // ==========================================
  // OPERAÇÕES CRUD - PATIENTS (ANALISANDOS)
  // ==========================================

  const handleOpenPatientModal = (patient?: Patient) => {
    if (patient) {
      setEditingPatient(patient);
      setPatientForm({
        name: patient.name,
        origin: patient.origin,
        format: patient.format,
        defaultRate: patient.defaultRate,
        initialRate: patient.initialRate ?? patient.defaultRate,
        firstSessionDate: patient.firstSessionDate || '',
        status: patient.status,
        phone: patient.phone || '',
        email: patient.email || '',
        notes: patient.notes || '',
        packageSize: patient.packageSize || 4
      });
    } else {
      setEditingPatient(null);
      setPatientForm({
        name: '',
        origin: 'particular',
        format: 'online',
        defaultRate: 150,
        initialRate: 150,
        firstSessionDate: '',
        status: 'active',
        phone: '',
        email: '',
        notes: '',
        packageSize: 4
      });
    }
    setShowPatientModal(true);
  };

  const handleSavePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientForm.name || savingPatient) return;

    setSavingPatient(true);
    try {
      if (editingPatient?.id) {
        // Bug fix: se o nome mudou, propagar para sessões e faturas
        const oldName = editingPatient.name;
        const newName = patientForm.name;
        if (oldName !== newName) {
          await updatePatientNameInRelatedDocs(oldName, newName);
        }
        await updatePatient(editingPatient.id, patientForm);
        // Atualiza também o selectedPatientForDashboard se era o paciente editado
        if (selectedPatientForDashboard?.id === editingPatient.id) {
          setSelectedPatientForDashboard(prev => prev ? { ...prev, ...patientForm, id: prev.id } : null);
        }
      } else {
        await addPatient(patientForm as Patient);
      }
      setShowPatientModal(false);
      await loadPatientsData();
      await loadAllSessionsForSelectedMonth();
    } catch (err: any) {
      setErrorMsg("Erro ao salvar analisando: " + err.message);
    } finally {
      setSavingPatient(false);
    }
  };

  const handleDeletePatient = (id: string) => {
    showConfirm(
      "Deseja realmente excluir este analisando? Todos os atendimentos futuros precisarão ser gerenciados manualmente.",
      async () => {
        try {
          await deletePatient(id);
          loadPatientsData();
        } catch (err: any) {
          setErrorMsg("Erro ao excluir analisando: " + err.message);
        }
      }
    );
  };

  // ==========================================
  // OPERAÇÕES CRUD - SESSIONS (SESSÕES)
  // ==========================================

  const handleOpenSessionModal = (session?: Session) => {
    if (session) {
      setEditingSession(session);
      const matchedPatient = patients.find(p => p.name === session.patientName);
      setSessionForm({
        patientName: session.patientName,
        date: session.date,
        paymentInfo: session.paymentInfo || '',
        duration: session.duration,
        modality: (session.modality === 'presencial' || session.modality === 'online') ? session.modality : (matchedPatient?.format || 'online'),
        patientType: getEffectiveSessionPatientType(session, matchedPatient),
        sessionValue: session.sessionValue !== undefined ? session.sessionValue : 0,
        isPaid: session.isPaid !== undefined ? session.isPaid : false,
        isPackage: session.isPackage !== undefined ? session.isPackage : false,
        packageSessionIndex: session.packageSessionIndex,
        packageTotalSessions: session.packageTotalSessions
      });
    } else {
      const activePatientsList = patients
        .filter(p => p.status === 'active')
        .sort((a, b) => a.name.localeCompare(b.name));
      const firstPat = selectedPatientForDashboard || activePatientsList[0] || patients[0];
      const defaultDate = new Date().toISOString().split('T')[0];
      setEditingSession(null);
      setSessionForm({
        patientName: firstPat?.name || '',
        date: defaultDate,
        paymentInfo: '',
        duration: 1.0,
        modality: firstPat?.format || 'online',
        patientType: firstPat ? getEffectivePatientOrigin(firstPat, isDateFromDecember2026Onwards(defaultDate)) : 'particular',
        sessionValue: firstPat ? getEffectivePatientRateForDate(firstPat, defaultDate) : 150,
        isPaid: false,
        isPackage: false,
        packageTotalSessions: undefined,
        packageSessionIndex: undefined
      });
    }
    setShowSessionModal(true);
  };

  // Autopreenchimento de modalidade e valor padrão baseado no paciente escolhido
  const handleSessionPatientChange = (name: string) => {
    const matched = patients.find(p => p.name === name);
    setSessionForm(prev => ({
      ...prev,
      patientName: name,
      modality: matched ? matched.format : 'online',
      patientType: matched ? getEffectivePatientOrigin(matched, isDateFromDecember2026Onwards(prev.date)) : 'particular',
      sessionValue: matched ? getEffectivePatientRateForDate(matched, prev.date) : 150
    }));
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionForm.patientName || savingSession) return;

    setSavingSession(true);
    try {
      // Cria payload limpo sem chaves undefined que o Firestore não aceita
      const payload: Record<string, any> = {};
      Object.entries(sessionForm).forEach(([key, val]) => {
        if (val !== undefined) {
          payload[key] = val;
        }
      });

      if (editingSession?.id) {
        // EDIÇÃO: atualiza no Firestore e sincroniza com Google Calendar
        await updateSession(editingSession.id, payload as Partial<Session>);

        // Se a sessão tem um eventId vinculado, atualiza o evento no Google
        if (googleAccessToken && editingSession.googleEventId) {
          await updateGoogleCalendarEvent(editingSession.googleEventId, payload as Session);
        }
      } else {
        // CRIAÇÃO: salva no Firestore e cria evento no Google Calendar
        const newSessionData = payload as Session;
        const firestoreId = await addSession(newSessionData);

        if (googleAccessToken) {
          const eventId = await createGoogleCalendarEvent(newSessionData);
          if (eventId && firestoreId) {
            // Vincula o eventId do Google ao registro no Firestore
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
    showConfirm(
      "Deseja excluir este registro de sessão?",
      async () => {
        try {
          // Busca a sessão para verificar se tem eventId vinculado ao Google
          const sessionToDelete = allSessions.find(s => s.id === id);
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
      }
    );
  };

  const handleToggleSessionPaymentStatus = async (session: Session) => {
    if (!session.id) return;
    try {
      let updates: Partial<Session> = {};

      if (!session.isPaid && !session.isPackage) {
        if (session.packageTotalSessions && session.packageTotalSessions > 0) {
          // Sessão de pacote pré-configurada não paga → Pacote (paga)
          updates = {
            isPaid: false,
            isPackage: true,
            packageTotalSessions: session.packageTotalSessions,
            packageSessionIndex: session.packageSessionIndex || 1
          };
        } else {
          // Sessão comum não paga → Paga
          updates = { isPaid: true, isPackage: false };
        }
      } else if (session.isPaid && !session.isPackage) {
        // Pago → Pacote
        const patientSessions = patientDashboardSessions
          .filter(s => (!s.isCancelled || s.isCharged) && s.date && s.date <= session.date)
          .sort((a, b) => a.date.localeCompare(b.date));
        const prevPackageCount = patientSessions.filter(s => s.isPackage && s.id !== session.id).length;
        const total = session.packageTotalSessions || selectedPatientForDashboard?.packageSize || 4;
        const index = session.packageSessionIndex || ((prevPackageCount % total) + 1);

        updates = {
          isPaid: false,
          isPackage: true,
          packageTotalSessions: total,
          packageSessionIndex: index
        };
      } else {
        // Pacote (pago) → Não Pago (preservando contadores do pacote caso tenha sido configurado)
        updates = {
          isPaid: false,
          isPackage: false
        };
      }

      await updateSession(session.id, updates);

      // Atualiza o estado das sessões no dashboard (otimista)
      setPatientDashboardSessions(prev =>
        prev.map(s => s.id === session.id ? { ...s, ...updates } : s)
      );

      loadAllSessionsForSelectedMonth();
      loadUpcomingSessionsData();
    } catch (err: any) {
      setErrorMsg("Erro ao alterar status de pagamento da sessão: " + err.message);
    }
  };

  const handleToggleSessionCancellation = async (session: Session) => {
    if (!session.id) return;
    try {
      const newCancelled = !session.isCancelled;
      const updates: Partial<Session> = {
        isCancelled: newCancelled,
        isCharged: false
      };

      await updateSession(session.id, updates);

      setPatientDashboardSessions(prev =>
        prev.map(s => s.id === session.id ? { ...s, isCancelled: newCancelled, isCharged: false } : s)
      );

      loadAllSessionsForSelectedMonth();
      loadUpcomingSessionsData();
    } catch (err: any) {
      setErrorMsg("Erro ao alterar status de cancelamento da sessão: " + err.message);
    }
  };

  const handleToggleSessionCharge = async (session: Session) => {
    if (!session.id) return;
    try {
      const newCharged = !session.isCharged;
      const updates: Partial<Session> = {
        isCharged: newCharged
      };

      await updateSession(session.id, updates);

      setPatientDashboardSessions(prev =>
        prev.map(s => s.id === session.id ? { ...s, ...updates } : s)
      );

      loadAllSessionsForSelectedMonth();
      loadUpcomingSessionsData();
    } catch (err: any) {
      setErrorMsg("Erro ao alterar status de cobrança da sessão: " + err.message);
    }
  };

  const handleUpdateSessionValue = async (sessionId: string, value: number) => {
    try {
      await updateSession(sessionId, { sessionValue: value });

      setPatientDashboardSessions(prev =>
        prev.map(s => s.id === sessionId ? { ...s, sessionValue: value } : s)
      );

      loadAllSessionsForSelectedMonth();
      loadUpcomingSessionsData();
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar valor da sessão: " + err.message);
    }
  };

  const handleUpdateSessionNotes = async (sessionId: string, notes: string) => {
    try {
      await updateSession(sessionId, { notes });

      setPatientDashboardSessions(prev =>
        prev.map(s => s.id === sessionId ? { ...s, notes } : s)
      );

      loadAllSessionsForSelectedMonth();
      loadUpcomingSessionsData();
      showToast("Anotações da sessão salvas com sucesso!");
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar anotações da sessão: " + err.message);
    }
  };

  const handleUpdateSessionDate = async (sessionId: string, date: string) => {
    try {
      await updateSession(sessionId, { date });

      setPatientDashboardSessions(prev =>
        prev.map(s => s.id === sessionId ? { ...s, date } : s)
      );

      loadAllSessionsForSelectedMonth();
      loadUpcomingSessionsData();
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar data da sessão: " + err.message);
    }
  };

  const handleUpdateSessionModality = async (sessionId: string, modality: string) => {
    try {
      await updateSession(sessionId, { modality });

      setPatientDashboardSessions(prev =>
        prev.map(s => s.id === sessionId ? { ...s, modality } : s)
      );

      loadAllSessionsForSelectedMonth();
      loadUpcomingSessionsData();
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar modalidade da sessão: " + err.message);
    }
  };

  const handleUpdateSessionPatientType = async (sessionId: string, patientType: string) => {
    try {
      await updateSession(sessionId, { patientType });

      setPatientDashboardSessions(prev =>
        prev.map(s => s.id === sessionId ? { ...s, patientType } : s)
      );

      loadAllSessionsForSelectedMonth();
      loadUpcomingSessionsData();
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar tipo de paciente da sessão: " + err.message);
    }
  };

  const handleToggleSessionRentCancelled = async (sessionId: string, currentVal: boolean) => {
    try {
      const newVal = !currentVal;
      await updateSession(sessionId, { isRentCancelled: newVal });

      setAllSessions(prev =>
        prev.map(s => s.id === sessionId ? { ...s, isRentCancelled: newVal } : s)
      );

      setPatientDashboardSessions(prev =>
        prev.map(s => s.id === sessionId ? { ...s, isRentCancelled: newVal } : s)
      );

            loadAllSessionsForSelectedMonth();
      loadUpcomingSessionsData();
    } catch (err: any) {
      setErrorMsg("Erro ao alterar cancelamento do aluguel da sessão: " + err.message);
    }
  };

  const handleToggleSessionRentPaid = async (sessionId: string, currentVal: boolean) => {
    try {
      const newVal = !currentVal;
      await updateSession(sessionId, { isRentPaid: newVal });

      setAllSessions(prev =>
        prev.map(s => s.id === sessionId ? { ...s, isRentPaid: newVal } : s)
      );

      setPatientDashboardSessions(prev =>
        prev.map(s => s.id === sessionId ? { ...s, isRentPaid: newVal } : s)
      );

            loadAllSessionsForSelectedMonth();
      loadUpcomingSessionsData();

      // INTEGRAÇÃO: Se o aluguel foi marcado como pago, envia o gasto para o controle-de-gastos
      if (newVal) {
        const session = allSessions.find(s => s.id === sessionId);
        if (session) {
          enviarTransacaoParaGastos({
            tipo: 'gasto',
            descricao: `Aluguel Consultório - ${session.patientName}`,
            valor: 30.00,
            categoria: 'Aluguel Consultório',
            metodoPagamento: 'Dinheiro',
            pago: true,
            data: session.date
          });
        }
      }
    } catch (err: any) {
      setErrorMsg("Erro ao alterar status de pagamento do aluguel da sessão: " + err.message);
    }
  };

  const {
    zenklubTotalFaturado,
    zenklubCyclePeriodLabel,
    zenklubSessionsForDetail,
    totalMetrics,
    isFromDecember2026Onwards,
    integrandoRows,
    integrandoTotalSessions,
    integrandoTotalGross,
    integrandoTotalRepasse,
    presencialRows,
    presencialTotalSessions,
    presencialTotalRent,
    presencialTotalRentPaid,
    presencialTotalNet,
    privateRows,
    supervisionWeeks,
    privateTotalSessions,
    privateTotalSupervision,
    privateTotalNet,
    supervisionTarget,
    privateActivePatients,
    privateSessionsCount,
    suggestedSavePerSession,
    suggestedSavePerPatientMonthly,
    suggestedSavePerSessionAssumingFour,
    salaryMonth,
    salaryTotalRepasses,
    salarioLiquidoPrevisto,
    salarioLiquidoRecebido,
    annualBruto,
    annualLiquido,
    previousMonthName,
    weekSessionsToReceive,
    weekSessionsTotal,
  } = computeFinancialSummary({
    patients,
    allSessions,
    selectedYear,
    selectedMonth,
    supervisionWeeksStatus,
  });

  if (checkingAuth) return <AuthLoadingScreen />;
  if (!user) return <LoginScreen errorMsg={errorMsg} onLogin={handleLoginWithGoogle} />;

  return (
    <div>
      <AppHeader
        selectedYear={selectedYear}
        selectedMonth={selectedMonth}
        hideValues={hideValues}
        user={user}
        googleAccessToken={googleAccessToken}
        onYearChange={setSelectedYear}
        onMonthChange={setSelectedMonth}
        onOpenNewPatient={() => handleOpenPatientModal()}
        onOpenNewSession={() => handleOpenSessionModal()}
        onToggleHideValues={() => setHideValues((prev) => !prev)}
        onReconnectGoogle={handleLoginWithGoogle}
        onLogout={handleLogout}
      />

      <div className="container">
        {/* Sistema de Abas (Tabs) */}
            <nav className="tab-navigation">
              <button className={`tab-btn ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => { setSelectedPatientForDashboard(null); setActiveTab('dashboard'); }} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <LayoutDashboard size={16} /> Dashboard
              </button>
              <button className={`tab-btn ${activeTab === 'patients' ? 'active' : ''}`} onClick={() => { setSelectedPatientForDashboard(null); setActiveTab('patients'); }} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Users size={16} /> Analisandos ({patients.length})
              </button>
              <button className={`tab-btn ${activeTab === 'transfers' ? 'active' : ''}`} onClick={() => { setSelectedPatientForDashboard(null); setActiveTab('transfers'); }} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Landmark size={16} /> Repasses
              </button>
              <button className={`tab-btn ${activeTab === 'supervision' ? 'active' : ''}`} onClick={() => { setSelectedPatientForDashboard(null); setActiveTab('supervision'); }} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <ClipboardCheck size={16} /> Supervisão
              </button>
            </nav>

            {errorMsg && (
              <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid var(--accent-danger)', color: 'var(--accent-danger)', padding: '1rem', borderRadius: '10px', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{errorMsg}</span>
                <button onClick={() => setErrorMsg(null)} style={{ background: 'none', border: 'none', color: 'var(--accent-danger)', cursor: 'pointer', fontWeight: 'bold' }}>X</button>
              </div>
            )}

            {/* ABA 1: DASHBOARD */}
            {activeTab === 'dashboard' && (
              <div key="dashboard" className="tab-content-fade">
                <DashboardTab
                  hideValues={hideValues}
                  totalMetrics={totalMetrics}
                  rentTotalPaid={presencialTotalRentPaid}
                  patients={patients}
                  upcomingSessions={upcomingSessions}
                  loadingUpcomingSessions={loadingUpcomingSessions}
                  loadingSessions={loadingSessions}
                  zenklubTotalFaturado={zenklubTotalFaturado}
                  weekSessionsToReceive={weekSessionsToReceive}
                  weekSessionsTotal={weekSessionsTotal}
                  formatCurrency={formatCurrency}
                  zenklubSessionsForDetail={zenklubSessionsForDetail}
                  zenklubCyclePeriodLabel={zenklubCyclePeriodLabel}
                  selectedMonth={selectedMonth}
                  previousMonthName={previousMonthName}
                  salarioLiquidoPrevisto={salarioLiquidoPrevisto}
                  salarioLiquidoRecebido={salarioLiquidoRecebido}
                  salaryTotalRepasses={salaryTotalRepasses}
                  annualBruto={annualBruto}
                  annualLiquido={annualLiquido}
                  salaryMonth={salaryMonth}
                  selectedYear={selectedYear}
                  sessions={allSessions}
                  onAckReadjustmentReminder={handleAckReadjustmentReminder}
                  onSelectPatientByName={(name) => {
                    const pat = patients.find(p => p.name === name);
                    if (pat) {
                      setSelectedPatientForDashboard(pat);
                      setActiveTab('patients');
                    }
                  }}
                />
              </div>
            )}

            {/* ABA 2: PACIENTES (CRUD) */}
            {activeTab === 'patients' && (
              <div key="patients" className="tab-content-fade">
                {selectedPatientForDashboard ? (
                  <PatientDashboard
                    hideValues={hideValues}
                    selectedPatient={selectedPatientForDashboard}
                    onBack={() => setSelectedPatientForDashboard(null)}
                    patientDashboardSessions={patientDashboardSessions}
                    loadingDashboardSessions={loadingDashboardSessions}
                    handleQuickUpdatePatientStatus={handleQuickUpdatePatientStatus}
                    generalPhoneText={generalPhoneText}
                    setGeneralPhoneText={setGeneralPhoneText}
                    generalEmailText={generalEmailText}
                    setGeneralEmailText={setGeneralEmailText}
                    generalDefaultRate={generalDefaultRate}
                    setGeneralDefaultRate={setGeneralDefaultRate}
                    generalNotesText={generalNotesText}
                    setGeneralNotesText={setGeneralNotesText}
                    generalOriginText={generalOriginText}
                    setGeneralOriginText={setGeneralOriginText}
                    handleSaveGeneralPatientDetails={handleSaveGeneralPatientDetails}
                    handleSavePatientFicha={handleSavePatientFicha}
                    savingNotes={savingNotes}
                    handleOpenSessionModal={handleOpenSessionModal}
                    handleDeleteSession={handleDeleteSession}
                    formatCurrency={formatCurrency}
                    handleUpdatePatientReadjustments={handleUpdatePatientReadjustments}
                    handleUpdatePatientSupervisions={handleUpdatePatientSupervisions}
                    handleToggleSessionPaymentStatus={handleToggleSessionPaymentStatus}
                    handleToggleSessionCancellation={handleToggleSessionCancellation}
                    handleToggleSessionCharge={handleToggleSessionCharge}
                    handleUpdateSessionValue={handleUpdateSessionValue}
                    handleUpdateSessionNotes={handleUpdateSessionNotes}
                    handleUpdateSessionDate={handleUpdateSessionDate}
                    handleUpdateSessionModality={handleUpdateSessionModality}
                    handleUpdateSessionPatientType={handleUpdateSessionPatientType}
                    showConfirm={showConfirm}
                    isFromDecember2026Onwards={isFromDecember2026Onwards}
                  />
                ) : (
                  <PatientsTab
                    hideValues={hideValues}
                    patients={patients}
                    loadingPatients={loadingPatients}
                    patientStatusFilterTab={patientStatusFilterTab}
                    setPatientStatusFilterTab={setPatientStatusFilterTab}
                    onSelectPatient={setSelectedPatientForDashboard}
                    onEditPatient={handleOpenPatientModal}
                    onDeletePatient={handleDeletePatient}
                    onAddPatient={() => handleOpenPatientModal()}
                    formatCurrency={formatCurrency}
                    isFromDecember2026Onwards={isFromDecember2026Onwards}
                  />
                )}
              </div>
            )}

            {/* ABA 3: REPASSES & SUPERVISÃO */}
            {activeTab === 'transfers' && (
              <div key="transfers" className="tab-content-fade">
                <TransfersTab
                  hideValues={hideValues}
                  selectedMonth={selectedMonth}
                  isFromDecember2026Onwards={isFromDecember2026Onwards}
                  integrandoTotalRepasse={integrandoTotalRepasse}
                  integrandoTotalSessions={integrandoTotalSessions}
                  integrandoTotalGross={integrandoTotalGross}
                  integrandoRows={integrandoRows}
                  presencialTotalRent={presencialTotalRent}
                  presencialTotalSessions={presencialTotalSessions}
                  presencialTotalNet={presencialTotalNet}
                  presencialRows={presencialRows}
                  privateRows={privateRows}
                  privateTotalSessions={privateTotalSessions}
                  privateTotalSupervision={privateTotalSupervision}
                  privateTotalNet={privateTotalNet}
                  numSupervisions={numSupervisions}
                  setNumSupervisions={setNumSupervisions}
                  costPerSupervision={costPerSupervision}
                  setSessionCostPerSupervision={setCostPerSupervision}
                  supervisionTarget={supervisionTarget}
                  privateActivePatientsCount={privateActivePatients.length}
                  privateSessionsCount={privateSessionsCount}
                  suggestedSavePerSession={suggestedSavePerSession}
                  suggestedSavePerPatientMonthly={suggestedSavePerPatientMonthly}
                  suggestedSavePerSessionAssumingFour={suggestedSavePerSessionAssumingFour}
                  formatCurrency={formatCurrency}
                  onToggleRentCancelled={handleToggleSessionRentCancelled}
                  onToggleRentPaid={handleToggleSessionRentPaid}
                  supervisionWeeks={supervisionWeeks}
                  onToggleSupervisionPaid={handleToggleSupervisionPaid}
                  onToggleSupervisionCancelled={handleToggleSupervisionCancelled}
                />
              </div>
            )}

            {/* ABA 4: SUPERVISÃO */}
            {activeTab === 'supervision' && (
              <div key="supervision" className="tab-content-fade">
                <SupervisionTab
                  hideValues={hideValues}
                  patients={patients}
                  sessions={allSessions}
                  selectedYear={selectedYear}
                  selectedMonth={selectedMonth}
                  onAddSupervisionForPatient={handleAddSupervisionForPatient}
                  onMarkSupervisionSuggested={handleMarkSupervisionSuggested}
                  onSelectPatientByName={(name) => {
                    const pat = patients.find(p => p.name === name);
                    if (pat) {
                      setSelectedPatientForDashboard(pat);
                      setActiveTab('patients');
                    }
                  }}
                />
              </div>
            )}
      </div>

      {/* ==========================================
          SISTEMA DE MODAIS (COMPONENTES MODULARES)
          ========================================== */}
      <PatientModal
        isOpen={showPatientModal}
        onClose={() => setShowPatientModal(false)}
        onSubmit={handleSavePatient}
        patientForm={patientForm}
        setPatientForm={setPatientForm as any}
        isEditing={!!editingPatient}
        isSaving={savingPatient}
        isFromDecember2026Onwards={isFromDecember2026Onwards}
      />

      <SessionModal
        isOpen={showSessionModal}
        onClose={() => setShowSessionModal(false)}
        onSubmit={handleSaveSession}
        sessionForm={sessionForm}
        setSessionForm={setSessionForm as any}
        patients={patients}
        isEditing={!!editingSession}
        onPatientChange={handleSessionPatientChange}
        isSaving={savingSession}
      />

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        cancelText={confirmModal.cancelText}
        isAlert={confirmModal.isAlert}
        onConfirm={confirmModal.onConfirm}
        onCancel={confirmModal.onCancel || (() => setConfirmModal(prev => ({ ...prev, isOpen: false })))}
      />

      {/* Toast flutuante de sucesso */}
      {toastMessage && (
        <div className="toast-notification">
          <span>✅</span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
