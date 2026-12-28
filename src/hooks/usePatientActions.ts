// src/hooks/usePatientActions.ts
// Operações CRUD, prontuário, reajustes e supervisões de analisandos extraídas de App.tsx.
import { useCallback, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import {
  addPatient,
  deletePatient,
  updatePatient,
  updatePatientNameInRelatedDocs,
} from "../services/firebase/firestoreService";
import { getLatestActiveReadjustmentRate } from "../utils/patientOrigin";
import type { Patient, PatientSupervision, RateReadjustment } from "../types";

export interface UsePatientActionsParams {
  patients: Patient[];
  setPatients: Dispatch<SetStateAction<Patient[]>>;
  selectedPatientForDashboard: Patient | null;
  setSelectedPatientForDashboard: Dispatch<SetStateAction<Patient | null>>;
  generalNotesText: string;
  generalPhoneText: string;
  generalEmailText: string;
  generalOriginText: Patient["origin"];
  generalDefaultRate: number;
  setGeneralDefaultRate: Dispatch<SetStateAction<number>>;
  loadPatientsData: () => Promise<void>;
  loadAllSessionsForSelectedMonth: () => Promise<void>;
  showConfirm: (message: string, onConfirm: () => void, options?: { title?: string; isAlert?: boolean }) => void;
  showToast: (msg: string) => void;
  setErrorMsg: (msg: string | null) => void;
}

const EMPTY_PATIENT_FORM: Omit<Patient, "id"> = {
  name: "",
  origin: "particular",
  format: "online",
  defaultRate: 150,
  initialRate: 150,
  firstSessionDate: "",
  status: "active",
  phone: "",
  email: "",
  notes: "",
  packageSize: 4,
};

function todayYMD(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function usePatientActions(params: UsePatientActionsParams) {
  const {
    patients,
    setPatients,
    selectedPatientForDashboard,
    setSelectedPatientForDashboard,
    generalNotesText,
    generalPhoneText,
    generalEmailText,
    generalOriginText,
    generalDefaultRate,
    setGeneralDefaultRate,
    loadPatientsData,
    loadAllSessionsForSelectedMonth,
    showConfirm,
    showToast,
    setErrorMsg,
  } = params;

  const [showPatientModal, setShowPatientModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [savingPatient, setSavingPatient] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [patientForm, setPatientForm] = useState<Omit<Patient, "id">>(EMPTY_PATIENT_FORM);

  const patchPatientLocallyAndRemote = async (
    patientId: string,
    updates: Partial<Patient>,
    errorPrefix: string,
    toastMsg?: string
  ) => {
    try {
      await updatePatient(patientId, updates);
      setPatients((prev) => prev.map((p) => (p.id === patientId ? { ...p, ...updates } : p)));
      setSelectedPatientForDashboard((prev) => (prev && prev.id === patientId ? { ...prev, ...updates } : prev));
      if (toastMsg) showToast(toastMsg);
    } catch (err: any) {
      setErrorMsg(`${errorPrefix}: ${err.message}`);
    }
  };

  const handleOpenPatientModal = (patient?: Patient) => {
    if (patient) {
      setEditingPatient(patient);
      setPatientForm({
        name: patient.name,
        origin: patient.origin,
        format: patient.format,
        defaultRate: patient.defaultRate,
        initialRate: patient.initialRate ?? patient.defaultRate,
        firstSessionDate: patient.firstSessionDate || "",
        status: patient.status,
        phone: patient.phone || "",
        email: patient.email || "",
        notes: patient.notes || "",
        packageSize: patient.packageSize || 4,
      });
    } else {
      setEditingPatient(null);
      setPatientForm({ ...EMPTY_PATIENT_FORM });
    }
    setShowPatientModal(true);
  };

  const handleSavePatient = async (e: FormEvent) => {
    e.preventDefault();
    if (!patientForm.name || savingPatient) return;

    setSavingPatient(true);
    try {
      if (editingPatient?.id) {
        if (editingPatient.name !== patientForm.name) {
          await updatePatientNameInRelatedDocs(editingPatient.name, patientForm.name);
        }
        await updatePatient(editingPatient.id, patientForm);
        if (selectedPatientForDashboard?.id === editingPatient.id) {
          setSelectedPatientForDashboard((prev) => (prev ? { ...prev, ...patientForm, id: prev.id } : null));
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

  const handleSavePatientFicha = async (fichaData: {
    name: string;
    initialRate: number;
    firstSessionDate: string;
    packageSize?: number;
  }) => {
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
        packageSize: fichaData.packageSize || 4,
      };
      await updatePatient(selectedPatientForDashboard.id, updates);
      setSelectedPatientForDashboard((prev) => (prev ? { ...prev, ...updates } : null));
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
      const updates: Partial<Patient> = {
        notes: generalNotesText,
        phone: generalPhoneText,
        email: generalEmailText,
        origin: generalOriginText,
        defaultRate: generalDefaultRate,
      };
      await updatePatient(selectedPatientForDashboard.id, updates);
      setSelectedPatientForDashboard((prev) => (prev ? { ...prev, ...updates } : null));
      loadPatientsData();
      showToast("Detalhes do paciente salvos com sucesso!");
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar ficha do analisando: " + err.message);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleQuickUpdatePatientStatus = async (status: "active" | "paused" | "ended") => {
    if (!selectedPatientForDashboard?.id) return;
    try {
      await updatePatient(selectedPatientForDashboard.id, { status });
      setSelectedPatientForDashboard((prev) => (prev ? { ...prev, status } : null));
      loadPatientsData();
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar status do analisando: " + err.message);
    }
  };

  const handleUpdatePatientReadjustments = async (readjustments: RateReadjustment[]) => {
    if (!selectedPatientForDashboard?.id) return;
    try {
      const latestActiveRate = getLatestActiveReadjustmentRate(readjustments, todayYMD());
      const nextDefaultRate =
        latestActiveRate !== null
          ? latestActiveRate
          : selectedPatientForDashboard.initialRate !== undefined
            ? selectedPatientForDashboard.initialRate
            : selectedPatientForDashboard.defaultRate;

      const addedNew = readjustments.length > (selectedPatientForDashboard.rateReadjustments?.length || 0);
      const updates: Partial<Patient> = {
        rateReadjustments: readjustments,
        defaultRate: nextDefaultRate,
        ...(addedNew && selectedPatientForDashboard.manualReadjustmentReminder
          ? { manualReadjustmentReminder: false }
          : {}),
        ...(addedNew && selectedPatientForDashboard.suggestedReadjustmentValue !== undefined
          ? { suggestedReadjustmentValue: undefined }
          : {}),
      };

      await updatePatient(selectedPatientForDashboard.id, updates);
      setSelectedPatientForDashboard((prev) => (prev ? { ...prev, ...updates } : null));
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
      setSelectedPatientForDashboard((prev) => (prev ? { ...prev, supervisions } : null));
      loadPatientsData();
    } catch (err: any) {
      setErrorMsg("Erro ao atualizar histórico de supervisões: " + err.message);
      throw err;
    }
  };

  const handleAddSupervisionForPatient = async (patientId: string, date: string) => {
    const target = patients.find((p) => p.id === patientId);
    if (!target) return;
    const updatedSupervisions = [...(target.supervisions || []), { id: Date.now().toString(), date }];
    try {
      await updatePatient(patientId, { supervisions: updatedSupervisions });
      setPatients((prev) => prev.map((p) => (p.id === patientId ? { ...p, supervisions: updatedSupervisions } : p)));
      setSelectedPatientForDashboard((prev) =>
        prev && prev.id === patientId ? { ...prev, supervisions: updatedSupervisions } : prev
      );
      showToast(`Supervisão de ${target.name} registrada com sucesso!`);
    } catch (err: any) {
      setErrorMsg("Erro ao registrar supervisão: " + err.message);
      throw err;
    }
  };

  const handleMarkSupervisionSuggested = useCallback(
    async (patientIds: string[], monthKey: string) => {
      const toUpdate = patientIds.filter((id) => {
        const p = patients.find((pat) => pat.id === id);
        return p && p.lastSuggestedSupervisionMonth !== monthKey;
      });
      if (toUpdate.length === 0) return;

      setPatients((prev) =>
        prev.map((p) => (p.id && toUpdate.includes(p.id) ? { ...p, lastSuggestedSupervisionMonth: monthKey } : p))
      );
      setSelectedPatientForDashboard((prev) =>
        prev && prev.id && toUpdate.includes(prev.id)
          ? { ...prev, lastSuggestedSupervisionMonth: monthKey }
          : prev
      );
      Promise.all(toUpdate.map((id) => updatePatient(id, { lastSuggestedSupervisionMonth: monthKey }))).catch(() => {});
    },
    [patients, setPatients, setSelectedPatientForDashboard]
  );

  const handleSkipSupervisionForMonth = async (patientId: string, monthKey: string) => {
    const target = patients.find((p) => p.id === patientId);
    if (!target) return;
    await patchPatientLocallyAndRemote(
      patientId,
      { skippedSupervisionMonth: monthKey },
      "Erro ao pular sugestão de supervisão",
      `${target.name} pulado(a) na sugestão deste mês.`
    );
  };

  const handleAckReadjustmentReminder = async (patientId: string) => {
    const target = patients.find((p) => p.id === patientId);
    if (!target) return;
    await patchPatientLocallyAndRemote(
      patientId,
      {
        readjustmentReminderAckDate: todayYMD(),
        manualReadjustmentReminder: false,
        suggestedReadjustmentValue: undefined,
      },
      "Erro ao atualizar lembrete de reajuste",
      `Lembrete de reajuste de ${target.name} reiniciado para 1 ano.`
    );
  };

  const handleAddManualReadjustment = async (patientId: string) => {
    const target = patients.find((p) => p.id === patientId);
    if (!target) return;
    await patchPatientLocallyAndRemote(
      patientId,
      { manualReadjustmentReminder: true },
      "Erro ao adicionar paciente ao reajuste",
      `${target.name} adicionado(a) à lista de reajuste.`
    );
  };

  const handleRemoveManualReadjustment = async (patientId: string) => {
    const target = patients.find((p) => p.id === patientId);
    if (!target) return;
    await patchPatientLocallyAndRemote(
      patientId,
      { manualReadjustmentReminder: false, suggestedReadjustmentValue: undefined },
      "Erro ao remover paciente do reajuste",
      `${target.name} removido(a) da lista de reajuste.`
    );
  };

  const handleUpdateSuggestedReadjustmentValue = async (patientId: string, value: number | undefined) => {
    await patchPatientLocallyAndRemote(
      patientId,
      { suggestedReadjustmentValue: value },
      "Erro ao salvar sugestão de valor de reajuste"
    );
  };

  return {
    showPatientModal,
    setShowPatientModal,
    editingPatient,
    savingPatient,
    savingNotes,
    patientForm,
    setPatientForm,
    handleOpenPatientModal,
    handleSavePatient,
    handleDeletePatient,
    handleSavePatientFicha,
    handleSaveGeneralPatientDetails,
    handleQuickUpdatePatientStatus,
    handleUpdatePatientReadjustments,
    handleUpdatePatientSupervisions,
    handleAddSupervisionForPatient,
    handleMarkSupervisionSuggested,
    handleSkipSupervisionForMonth,
    handleAckReadjustmentReminder,
    handleAddManualReadjustment,
    handleRemoveManualReadjustment,
    handleUpdateSuggestedReadjustmentValue,
  };
}
