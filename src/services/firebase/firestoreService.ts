import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  doc,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  startAfter,
  deleteField
} from 'firebase/firestore';
import type {
  DocumentData,
  QueryDocumentSnapshot
} from 'firebase/firestore';
import { db } from '../../config/firebase-config';
import type { RentLog, Session, Patient } from '../../types';
import { getE2EMockStore, isE2EMockEnabled } from './e2eMock';

// Helper para remover campos com valor undefined (que o Firestore rejeita com erro)
function sanitizeForFirestore<T extends Record<string, any>>(obj: T, forUpdate = false): Record<string, any> {
  const result: Record<string, any> = {};
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val === undefined) {
      if (forUpdate) {
        result[key] = deleteField();
      }
    } else {
      result[key] = val;
    }
  }
  return result;
}

// ==========================================
// SERVIÇO GERAL DE SEED (CARGA INICIAL)
// ==========================================

export async function isDatabaseSeeded(): Promise<boolean> {
  const sessionsRef = collection(db, 'sessions');
  const q = query(sessionsRef, limit(1));
  const querySnapshot = await getDocs(q);
  return !querySnapshot.empty;
}

export async function seedCollectionInBatches<T extends DocumentData>(
  collectionName: string,
  dataList: T[]
): Promise<void> {
  if (dataList.length === 0) return;

  const BATCH_LIMIT = 450;
  let batch = writeBatch(db);
  let count = 0;

  for (const item of dataList) {
    const docRef = doc(collection(db, collectionName));
    batch.set(docRef, item);
    count++;

    if (count >= BATCH_LIMIT) {
      await batch.commit();
      batch = writeBatch(db);
      count = 0;
    }
  }

  if (count > 0) {
    await batch.commit();
  }
}

// ==========================================
// SERVIÇOS DE PACIENTES (PATIENTS - CRUD)
// ==========================================

export async function getPatients(): Promise<Patient[]> {
  if (isE2EMockEnabled()) {
    return [...getE2EMockStore().patients].sort((a, b) => a.name.localeCompare(b.name));
  }
  const patientsRef = collection(db, 'patients');
  const q = query(patientsRef, orderBy('name', 'asc'));
  const snapshot = await getDocs(q);
  
  return snapshot.docs.map((docSnapshot) => ({
    id: docSnapshot.id,
    ...(docSnapshot.data() as Omit<Patient, 'id'>)
  }));
}

export async function addPatient(patient: Patient): Promise<string> {
  if (isE2EMockEnabled()) {
    const store = getE2EMockStore();
    const id = `p-${++store.seq}`;
    store.patients.push({ ...patient, id });
    return id;
  }
  const patientsRef = collection(db, 'patients');
  const sanitized = sanitizeForFirestore(patient, false);
  const docRef = await addDoc(patientsRef, sanitized);
  return docRef.id;
}

export async function updatePatient(id: string, updates: Partial<Patient>): Promise<void> {
  if (isE2EMockEnabled()) {
    const store = getE2EMockStore();
    store.patients = store.patients.map((p) => (p.id === id ? { ...p, ...updates } : p));
    return;
  }
  const docRef = doc(db, 'patients', id);
  const sanitized = sanitizeForFirestore(updates, true);
  await updateDoc(docRef, sanitized as DocumentData);
}

export async function deletePatient(id: string): Promise<void> {
  if (isE2EMockEnabled()) {
    const store = getE2EMockStore();
    store.patients = store.patients.filter((p) => p.id !== id);
    return;
  }
  const docRef = doc(db, 'patients', id);
  await deleteDoc(docRef);
}

// Propaga a alteração de nome do paciente para sessões e faturas relacionadas
export async function updatePatientNameInRelatedDocs(
  oldName: string,
  newName: string
): Promise<void> {
  if (oldName === newName) return;

  const BATCH_LIMIT = 450;
  let batch = writeBatch(db);
  let count = 0;

  // Atualiza sessões com o nome antigo
  const sessionsRef = collection(db, 'sessions');
  const sessionsQuery = query(sessionsRef, where('patientName', '==', oldName));
  const sessionsSnapshot = await getDocs(sessionsQuery);

  for (const docSnapshot of sessionsSnapshot.docs) {
    batch.update(docSnapshot.ref, { patientName: newName });
    count++;
    if (count >= BATCH_LIMIT) {
      await batch.commit();
      batch = writeBatch(db);
      count = 0;
    }
  }

  if (count > 0) {
    await batch.commit();
  }
}

// ==========================================
// SERVIÇOS DE SESSÕES (SESSIONS - CRUD)
// ==========================================

export interface GetSessionsParams {
  patientName?: string | string[];
  modality?: string;
  pageSize?: number;
  lastVisible?: QueryDocumentSnapshot<DocumentData>;
}

export async function getSessions({
  patientName,
  modality,
  pageSize = 30,
  lastVisible
}: GetSessionsParams = {}) {
  if (isE2EMockEnabled()) {
    let data = [...getE2EMockStore().sessions];
    if (patientName) {
      const names = Array.isArray(patientName) ? new Set(patientName) : new Set([patientName]);
      data = data.filter((s) => names.has(s.patientName));
    }
    if (modality) data = data.filter((s) => s.modality === modality);
    data.sort((a, b) => b.date.localeCompare(a.date));
    return { data: data.slice(0, pageSize), lastDoc: null, empty: data.length === 0 };
  }
  const sessionsRef = collection(db, 'sessions');
  const constraints: any[] = [];

  const isSearch = !!patientName;

  if (patientName) {
    if (Array.isArray(patientName)) {
      if (patientName.length > 0) {
        constraints.push(where('patientName', 'in', patientName));
      } else {
        constraints.push(where('patientName', '==', '__non_existent__'));
      }
    } else {
      constraints.push(where('patientName', '==', patientName));
    }
  }
  if (modality) constraints.push(where('modality', '==', modality));

  if (!isSearch) {
    constraints.push(orderBy('date', 'desc'));
    if (lastVisible) {
      constraints.push(startAfter(lastVisible));
    }
    constraints.push(limit(pageSize));
  } else {
    // Se for busca, traz tudo correspondente sem limite estrito para que apareça tudo na tela
    constraints.push(limit(1000));
  }

  const q = query(sessionsRef, ...constraints);
  const snapshot = await getDocs(q);

  let data = snapshot.docs.map((docSnapshot) => ({
    id: docSnapshot.id,
    ...(docSnapshot.data() as Omit<Session, 'id'>)
  }));

  if (isSearch) {
    // Ordena por data decrescente
    data.sort((a, b) => b.date.localeCompare(a.date));
  }

  return {
    data,
    lastDoc: snapshot.docs[snapshot.docs.length - 1] || null,
    empty: snapshot.empty
  };
}

export async function addSession(session: Session): Promise<string> {
  if (isE2EMockEnabled()) {
    const store = getE2EMockStore();
    const id = `s-${++store.seq}`;
    store.sessions.push({ ...session, id });
    return id;
  }
  const sessionsRef = collection(db, 'sessions');
  const sanitized = sanitizeForFirestore(session, false);
  const docRef = await addDoc(sessionsRef, sanitized);
  return docRef.id;
}

export async function updateSession(id: string, updates: Partial<Session>): Promise<void> {
  if (isE2EMockEnabled()) {
    const store = getE2EMockStore();
    store.sessions = store.sessions.map((s) => (s.id === id ? { ...s, ...updates } : s));
    return;
  }
  const docRef = doc(db, 'sessions', id);
  const sanitized = sanitizeForFirestore(updates, true);
  await updateDoc(docRef, sanitized as DocumentData);
}

export async function deleteSession(id: string): Promise<void> {
  if (isE2EMockEnabled()) {
    const store = getE2EMockStore();
    store.sessions = store.sessions.filter((s) => s.id !== id);
    return;
  }
  const docRef = doc(db, 'sessions', id);
  await deleteDoc(docRef);
}

// ==========================================
// SERVIÇOS DE ALUGUEL (RENT LOGS)
// ==========================================

export async function getRentLogs() {
  const rentLogsRef = collection(db, 'rent_logs');
  const q = query(rentLogsRef, orderBy('valuePaid', 'desc'));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((docSnapshot) => ({
    id: docSnapshot.id,
    ...(docSnapshot.data() as Omit<RentLog, 'id'>)
  }));
}

export async function getUpcomingSessions(todayStr: string, nextWeekStr: string): Promise<Session[]> {
  if (isE2EMockEnabled()) {
    return getE2EMockStore()
      .sessions.filter((s) => s.date >= todayStr && s.date <= nextWeekStr)
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  const sessionsRef = collection(db, 'sessions');
  const q = query(
    sessionsRef,
    where('date', '>=', todayStr),
    where('date', '<=', nextWeekStr),
    orderBy('date', 'asc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnapshot) => ({
    id: docSnapshot.id,
    ...(docSnapshot.data() as Omit<Session, 'id'>)
  }));
}

// ==========================================
// SERVIÇOS DE RESERVA DE SUPERVISÃO SEMANAL
// ==========================================

export async function getSupervisionWeekStatuses(): Promise<Record<string, { isPaid?: boolean; isCancelled?: boolean }>> {
  if (isE2EMockEnabled()) {
    return { ...getE2EMockStore().supervisionStatuses };
  }
  const ref = collection(db, 'supervision_logs');
  const snapshot = await getDocs(ref);
  const result: Record<string, { isPaid?: boolean; isCancelled?: boolean }> = {};
  snapshot.docs.forEach((d) => {
    result[d.id] = d.data() as { isPaid?: boolean; isCancelled?: boolean };
  });
  return result;
}

export async function saveSupervisionWeekStatus(
  dateStr: string,
  status: { isPaid?: boolean; isCancelled?: boolean }
): Promise<void> {
  if (isE2EMockEnabled()) {
    const store = getE2EMockStore();
    store.supervisionStatuses[dateStr] = { ...store.supervisionStatuses[dateStr], ...status };
    return;
  }
  const docRef = doc(db, 'supervision_logs', dateStr);
  await setDoc(docRef, status, { merge: true });
}
