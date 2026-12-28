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
import { Button } from './components/ui/Button';
import type { Session, Patient, RateReadjustment, PatientSupervision } from './types';
import { LayoutDashboard, Users, Landmark, ClipboardCheck, Plus, Eye, EyeOff, LogOut, Sun, Moon } from 'lucide-react';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth } from './config/firebase-config';
import { enviarTransacaoParaGastos } from './services/integrationService';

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
  isPeriodFromDecember2026Onwards,
  getEffectivePatientOrigin,
  getEffectiveSessionPatientType,
  getLatestActiveReadjustmentRate,
  getEffectivePatientRateForDate
} from './utils/patientOrigin';



export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'patients' | 'sessions' | 'transfers' | 'supervision'>(() => {
    const saved = localStorage.getItem('active_tab') as any;
    return (saved && ['dashboard', 'patients', 'sessions', 'transfers', 'supervision'].includes(saved)) ? saved : 'dashboard';
  });

  const [hideValues, setHideValues] = useState<boolean>(() => {
    return localStorage.getItem('hide_values') === 'true';
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('app_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    localStorage.setItem('hide_values', String(hideValues));
  }, [hideValues]);

  useEffect(() => {
    localStorage.setItem('app_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const formatCurrency = (val: number) => {
    if (hideValues) {
      return 'R$ ••••';
    }
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(val);
  };

  useEffect(() => {
    localStorage.setItem('active_tab', activeTab);
  }, [activeTab]);

  // States de Autenticação e Google Agenda
  const [user, setUser] = useState<User | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(localStorage.getItem('google_access_token'));
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Monitoramento de estado de login
  useEffect(() => {
    // Garante a persistência no PWA/Mobile
    setPersistence(auth, browserLocalPersistence).catch(console.error);

    const unsubscribe = onAuthStateChanged(auth, (usr) => {
      if (usr && usr.email !== 'tauanapavanelli@gmail.com') {
        signOut(auth);
        setUser(null);
        localStorage.removeItem('google_access_token');
        setGoogleAccessToken(null);
        setCheckingAuth(false);
        return;
      }
      
      setUser(usr);
      setCheckingAuth(false);
      if (!usr) {
        localStorage.removeItem('google_access_token');
        setGoogleAccessToken(null);
      }
    });
    return unsubscribe;
  }, []);

  const handleLoginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/calendar.events');

    try {
      await setPersistence(auth, browserLocalPersistence);
      const result = await signInWithPopup(auth, provider);
      
      if (result.user.email !== 'tauanapavanelli@gmail.com') {
        await signOut(auth);
        setErrorMsg("Acesso negado. Usuário não autorizado.");
        return;
      }

      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;
      if (token) {
        localStorage.setItem('google_access_token', token);
        setGoogleAccessToken(token);
      }
    } catch (err: any) {
      setErrorMsg("Erro ao fazer login com o Google: " + err.message);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      localStorage.removeItem('google_access_token');
      setGoogleAccessToken(null);
      showConfirm(
        "Logout efetuado com sucesso.",
        () => {},
        { isAlert: true, title: 'Logout' }
      );
    } catch (err: any) {
      setErrorMsg("Erro ao efetuar logout: " + err.message);
    }
  };

  // ==========================================
  // GOOGLE CALENDAR — SYNC OUTGOING (Webapp → Google)
  // ==========================================

  /** Cria um evento no Google Calendar e retorna o eventId para vínculo */
  const createGoogleCalendarEvent = async (session: Omit<Session, 'id'> | Session): Promise<string | null> => {
    if (!googleAccessToken) return null;

    try {
      const defaultTime = "14:00:00";
      const startDateTime = `${session.date}T${defaultTime}`;
      const durationHours = session.duration || 1.0;

      const startMs = new Date(startDateTime).getTime();
      const endMs = startMs + durationHours * 60 * 60 * 1000;
      const endDateTime = new Date(endMs).toISOString().replace(/\.\d+Z$/, "");

      const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${googleAccessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          summary: `Sessão: ${session.patientName}`,
          description: `Atendimento registrado via Analisandos Core.\nModalidade: ${session.modality?.toUpperCase() || 'N/A'}\nStatus de pagamento: ${session.paymentInfo || 'Registrado'}`,
          start: { dateTime: startDateTime, timeZone: 'America/Sao_Paulo' },
          end: { dateTime: endDateTime, timeZone: 'America/Sao_Paulo' }
        })
      });

      if (response.ok) {
        const eventData = await response.json();
        console.log("Evento criado no Google Agenda:", eventData.id);
        return eventData.id as string;
      } else {
        if (response.status === 401) {
          setErrorMsg("Sua conexão com o Google Agenda expirou. Faça login novamente.");
          localStorage.removeItem('google_access_token');
          setGoogleAccessToken(null);
        }
        return null;
      }
    } catch (err) {
      console.error("Erro ao criar evento no Google Agenda:", err);
      return null;
    }
  };

  /** Atualiza um evento existente no Google Calendar (data, duração, nome) */
  const updateGoogleCalendarEvent = async (eventId: string, session: Partial<Session>): Promise<boolean> => {
    if (!googleAccessToken || !eventId) return false;

    try {
      const patchBody: any = {};

      if (session.patientName) {
        patchBody.summary = `Sessão: ${session.patientName}`;
      }

      if (session.date) {
        const defaultTime = "14:00:00";
        const startDateTime = `${session.date}T${defaultTime}`;
        const durationHours = session.duration || 1.0;
        const startMs = new Date(startDateTime).getTime();
        const endMs = startMs + durationHours * 60 * 60 * 1000;
        const endDateTime = new Date(endMs).toISOString().replace(/\.\d+Z$/, "");

        patchBody.start = { dateTime: startDateTime, timeZone: 'America/Sao_Paulo' };
        patchBody.end = { dateTime: endDateTime, timeZone: 'America/Sao_Paulo' };
      }

      if (session.modality || session.paymentInfo) {
        patchBody.description = `Atendimento registrado via Analisandos Core.\nModalidade: ${(session.modality || '').toUpperCase()}\nStatus de pagamento: ${session.paymentInfo || 'Registrado'}`;
      }

      const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${googleAccessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(patchBody)
      });

      if (response.ok) {
        console.log("Evento atualizado no Google Agenda:", eventId);
        return true;
      } else {
        if (response.status === 401) {
          setErrorMsg("Sua conexão com o Google Agenda expirou. Faça login novamente.");
          localStorage.removeItem('google_access_token');
          setGoogleAccessToken(null);
        }
        return false;
      }
    } catch (err) {
      console.error("Erro ao atualizar evento no Google Agenda:", err);
      return false;
    }
  };

  /** Remove um evento do Google Calendar */
  const deleteGoogleCalendarEvent = async (eventId: string): Promise<boolean> => {
    if (!googleAccessToken || !eventId) return false;

    try {
      const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${googleAccessToken}`
        }
      });

      if (response.ok || response.status === 204) {
        console.log("Evento removido do Google Agenda:", eventId);
        return true;
      } else {
        if (response.status === 401) {
          setErrorMsg("Sua conexão com o Google Agenda expirou. Faça login novamente.");
          localStorage.removeItem('google_access_token');
          setGoogleAccessToken(null);
        }
        return false;
      }
    } catch (err) {
      console.error("Erro ao remover evento do Google Agenda:", err);
      return false;
    }
  };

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
    } catch (e) {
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

      const addedNewReadjustment =
        readjustments.length > (selectedPatientForDashboard.rateReadjustments?.length || 0);

      const updates: Partial<Patient> = {
        rateReadjustments: readjustments,
        defaultRate: nextDefaultRate,
        ...(addedNewReadjustment && selectedPatientForDashboard.manualReadjustmentReminder
          ? { manualReadjustmentReminder: false }
          : {}),
        ...(addedNewReadjustment && selectedPatientForDashboard.suggestedReadjustmentValue !== undefined
          ? { suggestedReadjustmentValue: undefined }
          : {})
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

  const handleSkipSupervisionForMonth = async (patientId: string, monthKey: string) => {
    const targetPatient = patients.find(p => p.id === patientId);
    if (!targetPatient) return;

    try {
      await updatePatient(patientId, { skippedSupervisionMonth: monthKey });
      setPatients(prev =>
        prev.map(p => (p.id === patientId ? { ...p, skippedSupervisionMonth: monthKey } : p))
      );
      setSelectedPatientForDashboard(prev =>
        prev && prev.id === patientId ? { ...prev, skippedSupervisionMonth: monthKey } : prev
      );
      showToast(`${targetPatient.name} pulado(a) na sugestão deste mês.`);
    } catch (err: any) {
      setErrorMsg("Erro ao pular sugestão de supervisão: " + err.message);
    }
  };

  const handleAckReadjustmentReminder = async (patientId: string) => {
    const targetPatient = patients.find(p => p.id === patientId);
    if (!targetPatient) return;

    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    try {
      await updatePatient(patientId, {
        readjustmentReminderAckDate: todayIso,
        manualReadjustmentReminder: false,
        suggestedReadjustmentValue: undefined,
      });
      setPatients(prev =>
        prev.map(p =>
          p.id === patientId
            ? {
                ...p,
                readjustmentReminderAckDate: todayIso,
                manualReadjustmentReminder: false,
                suggestedReadjustmentValue: undefined,
              }
            : p
        )
      );
      setSelectedPatientForDashboard(prev =>
        prev && prev.id === patientId
          ? {
              ...prev,
              readjustmentReminderAckDate: todayIso,
              manualReadjustmentReminder: false,
              suggestedReadjustmentValue: undefined,
            }
          : prev
      );
      showToast(`Lembrete de reajuste de ${targetPatient.name} reiniciado para 1 ano.`);
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar lembrete de reajuste: " + err.message);
    }
  };

  const handleAddManualReadjustment = async (patientId: string) => {
    const targetPatient = patients.find(p => p.id === patientId);
    if (!targetPatient) return;

    try {
      await updatePatient(patientId, { manualReadjustmentReminder: true });
      setPatients(prev =>
        prev.map(p => (p.id === patientId ? { ...p, manualReadjustmentReminder: true } : p))
      );
      setSelectedPatientForDashboard(prev =>
        prev && prev.id === patientId ? { ...prev, manualReadjustmentReminder: true } : prev
      );
      showToast(`${targetPatient.name} adicionado(a) à lista de reajuste.`);
    } catch (err: any) {
      setErrorMsg("Erro ao adicionar paciente ao reajuste: " + err.message);
    }
  };

  const handleRemoveManualReadjustment = async (patientId: string) => {
    const targetPatient = patients.find(p => p.id === patientId);
    if (!targetPatient) return;

    try {
      await updatePatient(patientId, {
        manualReadjustmentReminder: false,
        suggestedReadjustmentValue: undefined,
      });
      setPatients(prev =>
        prev.map(p =>
          p.id === patientId
            ? { ...p, manualReadjustmentReminder: false, suggestedReadjustmentValue: undefined }
            : p
        )
      );
      setSelectedPatientForDashboard(prev =>
        prev && prev.id === patientId
          ? { ...prev, manualReadjustmentReminder: false, suggestedReadjustmentValue: undefined }
          : prev
      );
      showToast(`${targetPatient.name} removido(a) da lista de reajuste.`);
    } catch (err: any) {
      setErrorMsg("Erro ao remover paciente do reajuste: " + err.message);
    }
  };

  const handleUpdateSuggestedReadjustmentValue = async (
    patientId: string,
    value: number | undefined
  ) => {
    try {
      await updatePatient(patientId, { suggestedReadjustmentValue: value });
      setPatients(prev =>
        prev.map(p => (p.id === patientId ? { ...p, suggestedReadjustmentValue: value } : p))
      );
      setSelectedPatientForDashboard(prev =>
        prev && prev.id === patientId ? { ...prev, suggestedReadjustmentValue: value } : prev
      );
    } catch (err: any) {
      setErrorMsg("Erro ao salvar sugestão de valor de reajuste: " + err.message);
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
      } else {
        // Pago ou Pacote (pago) → volta direto para Não Pago com 1 clique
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

  const handleMarkSessionsPaidFromDashboard = async (sessionIds: string[], patientName?: string) => {
    const validIds = sessionIds.filter(Boolean);
    if (validIds.length === 0) return;

    try {
      const updatesById = new Map<string, Partial<Session>>();

      validIds.forEach((id) => {
        const session = allSessions.find(s => s.id === id);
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

      await Promise.all(
        validIds.map((id) => updateSession(id, updatesById.get(id)!))
      );

      setAllSessions(prev =>
        prev.map(s => (s.id && updatesById.has(s.id) ? { ...s, ...updatesById.get(s.id)! } : s))
      );
      setPatientDashboardSessions(prev =>
        prev.map(s => (s.id && updatesById.has(s.id) ? { ...s, ...updatesById.get(s.id)! } : s))
      );

      loadUpcomingSessionsData();

      if (validIds.length === 1) {
        showToast(patientName ? `Pagamento de ${patientName} confirmado!` : 'Pagamento confirmado!');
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

  // ==========================================
  // METRICAS FINANCEIRAS
  // ==========================================

  // Faturamento Zenklub de acordo com ciclo de faturamento (24 do mês anterior a 23 do atual) - Para exibição no Dashboard do mês selecionado
  const getZenklubSumForDashboard = (year: number, monthName: string) => {
    const monthNumMap: Record<string, number> = {
      'JANEIRO': 1, 'FEVEREIRO': 2, 'MARÇO': 3, 'ABRIL': 4,
      'MAIO': 5, 'JUNHO': 6, 'JULHO': 7, 'AGOSTO': 8,
      'SETEMBRO': 9, 'OUTUBRO': 10, 'NOVEMBRO': 11, 'DEZEMBRO': 12
    };
    const M = monthNumMap[monthName] || 1;
    if (year > 2026 || (year === 2026 && M >= 10)) return 0;

    // Ciclo do dashboard do mês M: de 24 do mês M-1 a 23 do mês M
    let endMonthIndex = M;
    let endYear = year;

    let startMonthIndex = M - 1;
    let startYear = year;
    if (startMonthIndex === 0) {
      startMonthIndex = 12;
      startYear = year - 1;
    }

    const startStr = `${startYear}-${String(startMonthIndex).padStart(2, '0')}-24`;
    const endStr = `${endYear}-${String(endMonthIndex).padStart(2, '0')}-23`;

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;

    const zenklubPatients = patients.filter(p => p.origin === 'zenklub');
    const zenklubPatientNames = new Set(zenklubPatients.map(p => p.name));

    const zenklubCycleSessions = allSessions.filter(s => {
      const isZenklub = s.patientType === 'zenklub' || (s.patientType === undefined && (zenklubPatientNames.has(s.patientName) || s.modality === 'zenklub'));
      return isZenklub && s.date >= startStr && s.date <= endStr && s.date <= todayStr;
    });

    return zenklubCycleSessions.reduce((sum, s) => {
      const p = patients.find(pat => pat.name === s.patientName);
      const rate = p ? p.defaultRate : (Number(s.paymentInfo) || 0);
      const value = s.sessionValue !== undefined ? s.sessionValue : rate;
      return sum + value;
    }, 0);
  };

  const getZenklubTotalFaturado = () => {
    if (!selectedMonth) return 0;
    return getZenklubSumForDashboard(selectedYear, selectedMonth);
  };

  const zenklubTotalFaturado = getZenklubTotalFaturado();

  const getZenklubCyclePeriodLabel = () => {
    if (!selectedMonth) return '';
    const monthNumMap: Record<string, number> = {
      'JANEIRO': 1, 'FEVEREIRO': 2, 'MARÇO': 3, 'ABRIL': 4,
      'MAIO': 5, 'JUNHO': 6, 'JULHO': 7, 'AGOSTO': 8,
      'SETEMBRO': 9, 'OUTUBRO': 10, 'NOVEMBRO': 11, 'DEZEMBRO': 12
    };
    const M = monthNumMap[selectedMonth] || 1;

    // Ciclo do dashboard do mês M: de 24 do mês M-1 a 23 do mês M
    let endMonthIndex = M;
    let endYear = selectedYear;

    let startMonthIndex = M - 1;
    let startYear = selectedYear;
    if (startMonthIndex === 0) {
      startMonthIndex = 12;
      startYear = selectedYear - 1;
    }

    const startFormatted = `24/${String(startMonthIndex).padStart(2, '0')}/${startYear}`;
    const endFormatted = `23/${String(endMonthIndex).padStart(2, '0')}/${endYear}`;
    return `${startFormatted} a ${endFormatted}`;
  };

  const zenklubCyclePeriodLabel = getZenklubCyclePeriodLabel();

  const getZenklubSessionsForDetail = () => {
    if (!selectedMonth) return [];

    const monthNumMap: Record<string, number> = {
      'JANEIRO': 1, 'FEVEREIRO': 2, 'MARÇO': 3, 'ABRIL': 4,
      'MAIO': 5, 'JUNHO': 6, 'JULHO': 7, 'AGOSTO': 8,
      'SETEMBRO': 9, 'OUTUBRO': 10, 'NOVEMBRO': 11, 'DEZEMBRO': 12
    };
    const M = monthNumMap[selectedMonth] || 1;

    // Ciclo do dashboard do mês M: de 24 do mês M-1 a 23 do mês M
    let endMonthIndex = M;
    let endYear = selectedYear;

    let startMonthIndex = M - 1;
    let startYear = selectedYear;
    if (startMonthIndex === 0) {
      startMonthIndex = 12;
      startYear = selectedYear - 1;
    }

    const startStr = `${startYear}-${String(startMonthIndex).padStart(2, '0')}-24`;
    const endStr = `${endYear}-${String(endMonthIndex).padStart(2, '0')}-23`;

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;

    const zenklubPatientsLocal = patients.filter(p => p.origin === 'zenklub');
    const zenklubPatientNamesLocal = new Set(zenklubPatientsLocal.map(p => p.name));

    const zenklubCycleSessions = allSessions.filter(s => {
      const isZenklub = s.patientType === 'zenklub' || (s.patientType === undefined && (zenklubPatientNamesLocal.has(s.patientName) || s.modality === 'zenklub'));
      return isZenklub && s.date >= startStr && s.date <= endStr && s.date <= todayStr;
    });

    return zenklubCycleSessions.map(s => {
      const p = patients.find(pat => pat.name === s.patientName);
      const rate = p ? p.defaultRate : (Number(s.paymentInfo) || 0);
      const value = s.sessionValue !== undefined ? s.sessionValue : rate;
      return {
        patientName: s.patientName,
        date: s.date,
        value
      };
    }).sort((a, b) => a.date.localeCompare(b.date));
  };

  const zenklubSessionsForDetail = getZenklubSessionsForDetail();

  const getSessionValue = (s: Session) => {
    if (s.sessionValue !== undefined && s.sessionValue !== null) return s.sessionValue;
    const p = patients.find(pat => pat.name === s.patientName);
    return p ? p.defaultRate : (Number(s.paymentInfo) || 150);
  };

  const zenklubPatients = patients.filter(p => p.origin === 'zenklub');
  const zenklubPatientNames = new Set(zenklubPatients.map(p => p.name));

  const monthNumMap: Record<string, string> = {
    'JANEIRO': '01', 'FEVEREIRO': '02', 'MARÇO': '03', 'ABRIL': '04',
    'MAIO': '05', 'JUNHO': '06', 'JULHO': '07', 'AGOSTO': '08',
    'SETEMBRO': '09', 'OUTUBRO': '10', 'NOVEMBRO': '11', 'DEZEMBRO': '12'
  };

  const selectedMonthNum = selectedMonth ? monthNumMap[selectedMonth] : undefined;
  const selectedMonthPrefix = selectedMonthNum ? `${selectedYear}-${selectedMonthNum}` : null;

  const nonZenklubMonthSessions = allSessions.filter(s => {
    const isBeforeOct2026 = !s.date || s.date < '2026-10-01';
    const isZenklub = isBeforeOct2026 && (s.patientType === 'zenklub' || (s.patientType === undefined && (zenklubPatientNames.has(s.patientName) || s.modality === 'zenklub')));
    if (isZenklub) return false;
    return selectedMonthPrefix ? s.date && s.date.startsWith(selectedMonthPrefix) && (!s.isCancelled || s.isCharged) : false;
  });

  const totalMetrics = {
    faturado: nonZenklubMonthSessions.reduce((sum, s) => sum + getSessionValue(s), 0),
    recebido: nonZenklubMonthSessions.filter(s => s.isPaid === true || s.isPackage === true).reduce((sum, s) => sum + getSessionValue(s), 0),
    pendente: nonZenklubMonthSessions.filter(s => s.isPaid !== true && !s.isPackage).reduce((sum, s) => sum + getSessionValue(s), 0)
  };



  // Mês vigente e sessões correspondentes para aba de repasses
  const currentRepasseMonthName = (() => {
    const months = [
      'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
      'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
    ];
    return selectedMonth || months[new Date().getMonth()];
  })();

  const monthNumForRepasse = {
    'JANEIRO': '01', 'FEVEREIRO': '02', 'MARÇO': '03', 'ABRIL': '04',
    'MAIO': '05', 'JUNHO': '06', 'JULHO': '07', 'AGOSTO': '08',
    'SETEMBRO': '09', 'OUTUBRO': '10', 'NOVEMBRO': '11', 'DEZEMBRO': '12'
  }[currentRepasseMonthName];

  const isFromDecember2026Onwards = isPeriodFromDecember2026Onwards(selectedYear, selectedMonth);

  const repasseSessions = allSessions.filter(s => {
    const [yearStr, monthStr] = s.date.split('-');
    return Number(yearStr) === selectedYear && monthStr === monthNumForRepasse;
  });

  // Cálculos para Repasse Integrando Ser (Engloba pausados/encerrados — apenas até novembro/2026)
  const integrandoRows = isFromDecember2026Onwards
    ? []
    : (() => {
        const grouped = new Map<string, { date: string; value: number; discount: number }[]>();
        repasseSessions.forEach(s => {
          if (s.isCancelled && !s.isCharged) return;
          const matchedPatient = patients.find(pat => pat.name === s.patientName);
          if (getEffectiveSessionPatientType(s, matchedPatient) !== 'integrando_ser') return;
          const value = s.sessionValue !== undefined ? s.sessionValue : (matchedPatient ? matchedPatient.defaultRate : (Number(s.paymentInfo) || 0));
          const discount = value * 0.25;
          const list = grouped.get(s.patientName) || [];
          list.push({ date: s.date, value, discount });
          grouped.set(s.patientName, list);
        });

        return Array.from(grouped.entries())
          .map(([name, rawSessions]) => {
            const sessions = rawSessions.sort((a, b) => a.date.localeCompare(b.date));
            const sessionsCount = sessions.length;
            const gross = sessions.reduce((sum, s) => sum + s.value, 0);
            const repasse = sessions.reduce((sum, s) => sum + s.discount, 0);
            return {
              name,
              sessionsCount,
              gross,
              repasse,
              sessions
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));
      })();

  const integrandoTotalSessions = integrandoRows.reduce((sum, r) => sum + r.sessionsCount, 0);
  const integrandoTotalGross = integrandoRows.reduce((sum, r) => sum + r.gross, 0);
  const integrandoTotalRepasse = integrandoRows.reduce((sum, r) => sum + r.repasse, 0);

  // Cálculos para Repasse Consultório (Presencial - Engloba pausados/encerrados)
  const presencialPatients = patients.filter(p => p.format === 'presencial');
  const presencialRows = presencialPatients.map(p => {
    const pSessions = repasseSessions.filter(s => 
      s.patientName === p.name && 
      (!s.isCancelled || s.isCharged) && 
      (s.modality || '').toLowerCase() === 'presencial'
    );
    const sessions = pSessions.map(s => {
      const value = s.sessionValue !== undefined ? s.sessionValue : p.defaultRate;
      const discount = s.isRentCancelled ? 0.00 : 30.00;
      return {
        id: s.id,
        date: s.date,
        value,
        discount,
        isRentCancelled: s.isRentCancelled || false,
        isRentPaid: s.isRentPaid || false
      };
    }).sort((a, b) => a.date.localeCompare(b.date));

    const sessionsCount = sessions.length;
    const gross = sessions.reduce((sum, s) => sum + s.value, 0);
    const rent = sessions.reduce((sum, s) => sum + s.discount, 0);
    const netTotal = gross - rent;
    return {
      name: p.name,
      sessionsCount,
      gross,
      rent,
      netTotal,
      sessions
    };
  }).filter(r => r.sessionsCount > 0); // Exibe apenas se teve sessão no mês

  const presencialTotalSessions = presencialRows.reduce((sum, r) => sum + r.sessionsCount, 0);
  const presencialTotalRent = presencialRows.reduce((sum, r) => sum + r.rent, 0);
  const presencialTotalRentPaid = presencialRows.reduce((sum, r) => {
    const paidRentForPat = r.sessions
      .filter((s: any) => !s.isRentCancelled && s.isRentPaid)
      .reduce((sSum: number, s: any) => sSum + s.discount, 0);
    return sum + paidRentForPat;
  }, 0);
  const presencialTotalNet = presencialRows.reduce((sum, r) => sum + r.netTotal, 0);

  // Cálculos para Repasse Supervisão (Particular - Engloba pausados/encerrados)
  // Utilize apenas os pacientes particulares online para fazer o calculo do repasse para supervisao
  const privatePatientsForRows = patients.filter(p => p.origin === 'particular' && p.format === 'online');
  const privateRows = privatePatientsForRows.map(p => {
    const pSessions = repasseSessions.filter(s => s.patientName === p.name && (!s.isCancelled || s.isCharged));
    const sessionsCount = pSessions.length;
    const rate = p.defaultRate;
    const gross = sessionsCount * rate;
    return {
      name: p.name,
      sessionsCount,
      rate,
      gross
    };
  }).filter(r => r.sessionsCount > 0); // Exibe apenas se teve sessão no mês

  // Sextas-feiras do mês vigente para a Reserva de Supervisão (360,00 dividido por 4 ou 5 semanas)
  const supervisionWeeks = (() => {
    const mNum = Number(monthNumForRepasse || '10');
    const daysInMonth = new Date(selectedYear, mNum, 0).getDate();
    const fridays: string[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(selectedYear, mNum - 1, day, 12, 0, 0);
      if (d.getDay() === 5) {
        const mm = String(mNum).padStart(2, '0');
        const dd = String(day).padStart(2, '0');
        fridays.push(`${selectedYear}-${mm}-${dd}`);
      }
    }
    const perWeekValue = fridays.length > 0 ? 360.00 / fridays.length : 90.00;
    return fridays.map(dateStr => {
      const st = supervisionWeeksStatus[dateStr] || {};
      return {
        date: dateStr,
        value: perWeekValue,
        isPaid: !!st.isPaid,
        isCancelled: !!st.isCancelled
      };
    });
  })();

  const privateTotalSessions = privateRows.reduce((sum, r) => sum + r.sessionsCount, 0);
  const privateTotalSupervision = privateTotalSessions > 0
    ? supervisionWeeks.filter(w => !w.isCancelled).reduce((sum, w) => sum + w.value, 0)
    : 0.00;
  const privateTotalGross = privateRows.reduce((sum, r) => sum + r.gross, 0);
  const privateTotalNet = privateTotalGross - privateTotalSupervision;

  // Metas de Supervisão
  const supervisionTarget = 360.00;
  const privateActivePatients = patients.filter(p => p.origin === 'particular' && p.status === 'active' && p.format === 'online');
  const privateSessions = repasseSessions.filter(s => {
    const p = patients.find(pat => pat.name === s.patientName);
    return p?.origin === 'particular' && p?.status === 'active' && p?.format === 'online' && (!s.isCancelled || s.isCharged);
  });
  const privateSessionsCount = privateSessions.length;
  const suggestedSavePerSession = privateSessionsCount > 0 ? (supervisionTarget / privateSessionsCount) : 0;
  const suggestedSavePerPatientMonthly = privateActivePatients.length > 0 ? (supervisionTarget / privateActivePatients.length) : 0;
  const suggestedSavePerSessionAssumingFour = privateActivePatients.length > 0 ? (supervisionTarget / privateActivePatients.length / 4) : 0;

  // ==========================================
  // SALÁRIO LÍQUIDO & MÉTRICAS ANUAIS
  // ==========================================
  const monthsList = [
    'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
    'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
  ];
  const salaryMonth = selectedMonth || monthsList[new Date().getMonth()];

  const salaryMetrics = {
    faturado: totalMetrics.faturado,
    recebido: totalMetrics.recebido
  };

  const salaryTotalRepasses = integrandoTotalRepasse + presencialTotalRent + privateTotalSupervision;
  const salarioLiquidoPrevisto = salaryMetrics.faturado - salaryTotalRepasses;
  const salarioLiquidoRecebido = salaryMetrics.recebido - salaryTotalRepasses;

  const calculateAnnualRepasses = () => {
    let totalIntegrandoRepasse = 0;
    let totalPresencialRent = 0;
    let totalPrivateSupervision = 0;

    const activeMonthIndex = monthsList.indexOf(salaryMonth);
    monthsList.slice(0, activeMonthIndex + 1).forEach((_, mIdx) => {
      const mNum = String(mIdx + 1).padStart(2, '0');
      const mSessions = allSessions.filter(s => {
        const [yearStr, monthStr] = s.date.split('-');
        return Number(yearStr) === selectedYear && monthStr === mNum;
      });

      // Integrando (apenas até novembro/2026)
      const isMonthFromDec2026 = selectedYear > 2026 || (selectedYear === 2026 && (mIdx + 1) >= 12);
      if (!isMonthFromDec2026) {
        mSessions.forEach(s => {
          if (s.isCancelled && !s.isCharged) return;
          const matchedPatient = patients.find(pat => pat.name === s.patientName);
          if (getEffectiveSessionPatientType(s, matchedPatient) !== 'integrando_ser') return;
          const val = s.sessionValue !== undefined ? s.sessionValue : (matchedPatient ? matchedPatient.defaultRate : (Number(s.paymentInfo) || 0));
          totalIntegrandoRepasse += val * 0.25;
        });
      }

      // Presencial (aluguel)
      const presencialPats = patients.filter(p => p.format === 'presencial');
      presencialPats.forEach(p => {
        const matchingSessions = mSessions.filter(s => 
          s.patientName === p.name && 
          (!s.isCancelled || s.isCharged) && 
          (s.modality || '').toLowerCase() === 'presencial'
        );
        matchingSessions.forEach(s => {
          if (!s.isRentCancelled) {
            totalPresencialRent += 30.00;
          }
        });
      });

      // Particular online (supervisão)
      const privatePats = patients.filter(p => p.origin === 'particular' && p.format === 'online');
      let hasPrivateOnline = false;
      privatePats.forEach(p => {
        const count = mSessions.filter(s => s.patientName === p.name && (!s.isCancelled || s.isCharged)).length;
        if (count > 0) hasPrivateOnline = true;
      });
      if (hasPrivateOnline) {
        totalPrivateSupervision += 360.00;
      }
    });

    return totalIntegrandoRepasse + totalPresencialRent + totalPrivateSupervision;
  };

  const annualRepasses = calculateAnnualRepasses();

  const getAnnualMetrics = () => {
    const activeMonthIndex = monthsList.indexOf(salaryMonth);
    const monthsToIncludeNums = new Set(monthsList.slice(0, activeMonthIndex + 1).map(m => monthNumMap[m]));

    const nonZenklubAnnualPaidSessions = allSessions.filter(s => {
      if (!s.date) return false;
      const [yearStr, monthStr] = s.date.split('-');
      const isBeforeOct2026 = s.date < '2026-10-01';
      const isZenklub = isBeforeOct2026 && (s.patientType === 'zenklub' || (s.patientType === undefined && (zenklubPatientNames.has(s.patientName) || s.modality === 'zenklub')));
      if (isZenklub) return false;
      return Number(yearStr) === selectedYear && monthsToIncludeNums.has(monthStr) && (s.isPaid === true || s.isPackage === true) && (!s.isCancelled || s.isCharged);
    });

    const nonZenklubPaid = nonZenklubAnnualPaidSessions.reduce((sum, s) => sum + getSessionValue(s), 0);

    let zenklubAnnualSum = 0;
    monthsList.slice(0, activeMonthIndex + 1).forEach((mName) => {
      const sum = getZenklubSumForDashboard(selectedYear, mName);
      const yyyy = new Date().getFullYear();
      const mm = String(new Date().getMonth() + 1).padStart(2, '0');
      const dd = String(new Date().getDate()).padStart(2, '0');
      const todayStr = `${yyyy}-${mm}-${dd}`;
      const mNum = monthNumMap[mName] || '01';
      const paymentDateStr = `${selectedYear}-${mNum}-06`;
      const isPaid = todayStr >= paymentDateStr;
      if (isPaid && sum > 0) {
        zenklubAnnualSum += sum;
      }
    });

    return nonZenklubPaid + zenklubAnnualSum;
  };

  const annualBruto = getAnnualMetrics();
  const annualLiquido = annualBruto - annualRepasses;

  const getPreviousMonthName = (): string => {
    if (!selectedMonth) return '';
    const months = [
      'DEZEMBRO', 'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL',
      'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO'
    ];
    const monthNumMap: Record<string, number> = {
      'JANEIRO': 1, 'FEVEREIRO': 2, 'MARÇO': 3, 'ABRIL': 4,
      'MAIO': 5, 'JUNHO': 6, 'JULHO': 7, 'AGOSTO': 8,
      'SETEMBRO': 9, 'OUTUBRO': 10, 'NOVEMBRO': 11, 'DEZEMBRO': 12
    };
    const M = monthNumMap[selectedMonth] || 1;
    return months[M - 1];
  };

  const previousMonthName = getPreviousMonthName();

  // Saldo a receber de segunda a sexta da semana atual
  const getWeekSessionsToReceive = () => {
    const today = new Date();
    const day = today.getDay();
    const saturdayStart = new Date(today);

    let diffToSaturday = 0;
    if (day === 6) {
      diffToSaturday = 0;
    } else if (day === 0) {
      diffToSaturday = -1;
    } else {
      diffToSaturday = -(day + 1);
    }

    saturdayStart.setDate(today.getDate() + diffToSaturday);
    saturdayStart.setHours(0, 0, 0, 0);

    const saturdayEnd = new Date(saturdayStart);
    saturdayEnd.setDate(saturdayStart.getDate() + 7);
    saturdayEnd.setHours(23, 59, 59, 999);

    const formatDate = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayStr = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${dayStr}`;
    };

    const startStr = formatDate(saturdayStart);
    const endStr = formatDate(saturdayEnd);

    const zenklubPatientsLocal = patients.filter(p => p.origin === 'zenklub');
    const zenklubPatientNamesLocal = new Set(zenklubPatientsLocal.map(p => p.name));

    const monthNumMap: Record<string, number> = {
      'JANEIRO': 1, 'FEVEREIRO': 2, 'MARÇO': 3, 'ABRIL': 4,
      'MAIO': 5, 'JUNHO': 6, 'JULHO': 7, 'AGOSTO': 8,
      'SETEMBRO': 9, 'OUTUBRO': 10, 'NOVEMBRO': 11, 'DEZEMBRO': 12
    };

    const currentYear = today.getFullYear();
    const M = monthNumMap[selectedMonth] || 1;

    // Calcular prefixo do mês anterior
    let prevM = M - 1;
    let prevYear = currentYear;
    if (prevM === 0) {
      prevM = 12;
      prevYear = currentYear - 1;
    }
    const prevMonthPrefix = `${prevYear}-${String(prevM).padStart(2, '0')}`;
    const currentMonthPrefix = `${currentYear}-${String(M).padStart(2, '0')}`;

    // Filtrar sessões alvo
    const targetSessions = allSessions.filter(s => {
      // Excluir Zenklub apenas antes de outubro/2026
      const isBeforeOct2026 = !s.date || s.date < '2026-10-01';
      const isZenklub = isBeforeOct2026 && (s.patientType === 'zenklub' || (s.patientType === undefined && zenklubPatientNamesLocal.has(s.patientName)));
      if (isZenklub) return false;

      // Excluir sessões canceladas não cobradas
      if (s.isCancelled && !s.isCharged) return false;

      // Apenas sessões não pagas e não pacote
      if (s.isPaid === true) return false;
      if (s.isPackage) return false;

      // Mes anterior completo
      const isPrevMonth = s.date.startsWith(prevMonthPrefix);

      // Semana do mes vigente (sabado a sabado)
      const isWeekVigente = s.date >= startStr && s.date <= endStr && s.date.startsWith(currentMonthPrefix);

      return isPrevMonth || isWeekVigente;
    });

    const items: { id?: string; patientName: string; date: string; value: number; type: 'vigente' | 'anterior' }[] = [];

    targetSessions.forEach(s => {
      const p = patients.find(pat => pat.name === s.patientName);
      const rate = p ? p.defaultRate : (Number(s.paymentInfo) || 150);
      const value = s.sessionValue !== undefined ? s.sessionValue : rate;

      const sMonth = Number(s.date.split('-')[1]);
      const type: 'vigente' | 'anterior' = (sMonth === M) ? 'vigente' : 'anterior';

      items.push({
        id: s.id,
        patientName: s.patientName,
        date: s.date,
        value,
        type
      });
    });

    const sortedItems = items.sort((a, b) => a.date.localeCompare(b.date));
    return sortedItems;
  };

  const weekSessionsToReceive = getWeekSessionsToReceive();
  const weekSessionsTotal = weekSessionsToReceive.reduce((sum, s) => sum + s.value, 0);

  if (checkingAuth) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: 'var(--bg-main)', color: 'var(--text-primary)' }}>
        <p style={{ fontSize: '1.2rem', fontWeight: '600' }}>Carregando autenticação...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: 'radial-gradient(circle at top right, rgba(56, 189, 248, 0.08), transparent), var(--bg-main)', padding: '2rem' }}>
        <div className="card" style={{ width: '100%', maxWidth: '440px', padding: '2.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '1.5rem', boxShadow: 'var(--shadow-glow)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
          <div>
            <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>🔒</span>
            <h1 style={{ fontSize: '1.75rem', fontWeight: '800', margin: 0, background: 'var(--accent-primary-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Sistema de Gestão - Clínica de Psicanálise</h1>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>Acesso Restrito</p>
          </div>

          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.6', margin: 0 }}>
            Efetue login com sua conta autorizada para acessar o sistema.
          </p>

          {errorMsg && (
            <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid var(--accent-danger)', color: 'var(--accent-danger)', padding: '0.75rem', borderRadius: '8px', fontSize: '0.8rem' }}>
              {errorMsg}
            </div>
          )}

          <Button variant="primary" onClick={handleLoginWithGoogle} style={{ padding: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', fontSize: '0.95rem' }}>
            <svg width="18" height="18" viewBox="0 0 18 18">
              <path fill="#ea4335" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.909c1.702-1.567 2.683-3.874 2.683-6.615z" />
              <path fill="#4285f4" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.909-2.258c-.806.54-1.837.86-3.047.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" />
              <path fill="#fbbc05" d="M3.964 10.707A5.386 5.386 0 0 1 3.68 9c0-.593.1-1.17.284-1.707V4.961H.957A8.997 8.997 0 0 0 0 9c0 1.41.328 2.747.957 3.961l3.007-2.254z" />
              <path fill="#34a853" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.894 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" />
            </svg>
            Entrar com o Google
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Barra Superior Premium */}
      <header className="header-banner">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 className="header-title">Sistema de Gestão - Clínica de Psicanálise</h1>
            <p className="header-subtitle">Controle Clínico e Financeiro</p>
          </div>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', background: 'rgba(255,255,255,0.08)', padding: '0.25rem 0.5rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.1)' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'white', marginRight: '0.25rem' }}>Período:</span>
                <select className="filter-select" value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} style={{ minWidth: '95px', background: 'transparent', border: 'none', color: 'white', padding: '0.25rem 1.5rem 0.25rem 0.4rem', cursor: 'pointer', outline: 'none' }}>
                  {(() => {
                    const currentYear = Math.max(new Date().getFullYear(), 2026);
                    const startYear = 2025;
                    const endYear = currentYear + 1;
                    const years: number[] = [];
                    for (let y = startYear; y <= endYear; y++) {
                      years.push(y);
                    }
                    return years.map(y => (
                      <option key={y} value={y} style={{ color: 'black' }}>{y}</option>
                    ));
                  })()}
                </select>
                <select className="filter-select" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} style={{ minWidth: '125px', background: 'transparent', border: 'none', color: 'white', padding: '0.25rem 1.6rem 0.25rem 0.4rem', cursor: 'pointer', outline: 'none' }}>
                  <option value="" style={{ color: 'black' }}>Ano Inteiro</option>
                  <option value="JANEIRO" style={{ color: 'black' }}>Janeiro</option>
                  <option value="FEVEREIRO" style={{ color: 'black' }}>Fevereiro</option>
                  <option value="MARÇO" style={{ color: 'black' }}>Março</option>
                  <option value="ABRIL" style={{ color: 'black' }}>Abril</option>
                  <option value="MAIO" style={{ color: 'black' }}>Maio</option>
                  <option value="JUNHO" style={{ color: 'black' }}>Junho</option>
                  <option value="JULHO" style={{ color: 'black' }}>Julho</option>
                  <option value="AGOSTO" style={{ color: 'black' }}>Agosto</option>
                  <option value="SETEMBRO" style={{ color: 'black' }}>Setembro</option>
                  <option value="OUTUBRO" style={{ color: 'black' }}>Outubro</option>
                  <option value="NOVEMBRO" style={{ color: 'black' }}>Novembro</option>
                  <option value="DEZEMBRO" style={{ color: 'black' }}>Dezembro</option>
                </select>
              </div>
              <Button variant="primary" onClick={() => handleOpenPatientModal()} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Plus size={16} /> Novo Analisando
              </Button>
              <Button variant="success" onClick={() => handleOpenSessionModal()} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Plus size={16} /> Registrar Sessão
              </Button>
              <button
                type="button"
                onClick={() => setTheme(prev => (prev === 'light' ? 'dark' : 'light'))}
                style={{
                  background: 'rgba(255, 255, 255, 0.12)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  color: 'white',
                  padding: '0.4rem 0.75rem',
                  borderRadius: '20px',
                  fontSize: '0.75rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  transition: 'var(--transition-smooth)',
                  fontFamily: 'inherit'
                }}
                title={theme === 'light' ? 'Alternar para tema escuro' : 'Alternar para tema claro'}
              >
                {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
                <span>{theme === 'light' ? 'Escuro' : 'Claro'}</span>
              </button>
              <button
                type="button"
                onClick={() => setHideValues(prev => !prev)}
                style={{
                  background: hideValues ? 'rgba(56, 189, 248, 0.15)' : 'rgba(255, 255, 255, 0.05)',
                  border: `1px solid ${hideValues ? 'var(--accent-primary)' : 'rgba(255,255,255,0.1)'}`,
                  color: hideValues ? 'var(--accent-primary)' : 'rgba(255, 255, 255, 0.8)',
                  padding: '0.4rem 0.8rem',
                  borderRadius: '20px',
                  fontSize: '0.75rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  transition: 'var(--transition-smooth)',
                  fontFamily: 'inherit'
                }}
                title={hideValues ? "Exibir valores financeiros" : "Ocultar valores financeiros"}
              >
                {hideValues ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
              {user && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(255,255,255,0.08)', padding: '0.25rem 0.75rem 0.25rem 0.25rem', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
                  {user.photoURL ? (
                    <img src={user.photoURL} alt={user.displayName || 'User'} style={{ width: '28px', height: '28px', borderRadius: '50%', border: '1px solid rgba(255,255,255,0.2)' }} />
                  ) : (
                    <span style={{ fontSize: '1.2rem', padding: '0.2rem' }}>👤</span>
                  )}
                  <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'white', maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: '0.5rem' }}>
                    {user.displayName?.split(' ')[0]}
                  </span>
                  {!googleAccessToken && (
                    <button
                      onClick={handleLoginWithGoogle}
                      style={{
                        background: 'rgba(56, 189, 248, 0.2)',
                        border: '1px solid var(--accent-primary)',
                        color: 'var(--accent-primary)',
                        fontSize: '0.75rem',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        padding: '0.25rem 0.5rem',
                        borderRadius: '10px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem',
                        marginRight: '0.5rem'
                      }}
                      title="Seu token do Google Agenda expirou. Clique para reconectar."
                    >
                      Reconectar Agenda
                    </button>
                  )}
                  <button
                    onClick={handleLogout}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--accent-danger)',
                      fontSize: '0.75rem',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      padding: '0.25rem 0.5rem',
                      borderRadius: '10px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem'
                    }}
                  >
                    Sair <LogOut size={12} />
                  </button>
                </div>
              )}
            </div>
        </div>
      </header>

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
                  onAddManualReadjustment={handleAddManualReadjustment}
                  onRemoveManualReadjustment={handleRemoveManualReadjustment}
                  onUpdateSuggestedReadjustmentValue={handleUpdateSuggestedReadjustmentValue}
                  onMarkSessionsPaid={handleMarkSessionsPaidFromDashboard}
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
                  onSkipSupervisionForMonth={handleSkipSupervisionForMonth}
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
