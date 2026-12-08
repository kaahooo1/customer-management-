import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  onSnapshot,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import type { Customer } from '../types/customer'
import { normalizeCustomer } from './storage'
import { cleanDiagnosisDateText } from './diagnosisDateText'
import { normalizeBirthDateWestern } from './birthDateText'
import { getFirestoreDb, getFirebaseInitError, isFirebaseConfigured } from './firebase'

const COLLECTION = 'customers'

function getCol(db: Firestore) {
  return collection(db, COLLECTION)
}

function toRecord(c: Customer): Record<string, unknown> {
  return {
    name: c.name,
    staff: c.staff,
    address: c.address,
    bookingSource: c.bookingSource,
    applicationType: c.applicationType,
    diagnosisDate: c.diagnosisDate,
    birthDate: c.birthDate,
    occupation: c.occupation,
    isMarried: c.isMarried,
    hasChildren: c.hasChildren,
    reasonForDiagnosis: c.reasonForDiagnosis,
    desiredImage: c.desiredImage,
    favoriteBrandsStores: c.favoriteBrandsStores,
    makeupConcerns: c.makeupConcerns,
    photoUpperBody: c.photoUpperBody,
    photoFullBody: c.photoFullBody,
    photoExtra1: c.photoExtra1,
    photoExtra2: c.photoExtra2,
    paymentMethod: c.paymentMethod,
    paymentCompleted: c.paymentCompleted,
    diagnosticianMemo: c.diagnosticianMemo,
    memo: c.memo,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }
}

function fromDoc(id: string, data: DocumentData): Customer {
  return normalizeCustomer({ id, ...data })
}

export async function loadCustomersFirestore(): Promise<Customer[]> {
  const db = getFirestoreDb()
  if (!db) return []
  const snap = await getDocs(getCol(db))
  const list = snap.docs.map((d: QueryDocumentSnapshot<DocumentData>) => fromDoc(d.id, d.data()))
  list.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''))
  return list
}

/** 顧客一覧をリアルタイム購読（他端末の同期・編集も自動反映） */
export function subscribeCustomersFirestore(
  onUpdate: (customers: Customer[]) => void,
  onError?: (message: string, code?: string) => void
): () => void {
  const db = getFirestoreDb()
  if (!db) {
    if (isFirebaseConfigured()) {
      onError?.(getFirebaseInitError() ?? 'Firestore に接続できません。環境変数と Firebase コンソールの設定を確認してください。')
    } else {
      onUpdate([])
    }
    return () => {}
  }
  return onSnapshot(
    getCol(db),
    (snap) => {
      try {
        const list = snap.docs.map((d: QueryDocumentSnapshot<DocumentData>) => fromDoc(d.id, d.data()))
        list.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''))
        onUpdate(list)
      } catch (e) {
        console.error('Firestore subscribe データ処理:', e)
        onError?.(e instanceof Error ? e.message : 'データの処理に失敗しました')
      }
    },
    (err) => {
      console.error('Firestore subscribe:', err)
      const code = (err as { code?: string }).code
      const hint =
        code === 'permission-denied'
          ? 'Firestore のセキュリティルールで read が拒否されています。Firebase コンソールで rules を公開（例: match /customers/{id} { allow read, write: if true; }）してください。'
          : ''
      onError?.([err.message, hint].filter(Boolean).join(' '), code)
    }
  )
}

export async function createCustomerFirestore(
  input: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Customer> {
  const db = getFirestoreDb()
  if (!db) throw new Error('Firestore が設定されていません')
  const now = new Date().toISOString()
  const customer: Customer = {
    id: '',
    ...input,
    diagnosisDate: cleanDiagnosisDateText(input.diagnosisDate ?? ''),
    birthDate: normalizeBirthDateWestern(input.birthDate ?? ''),
    createdAt: now,
    updatedAt: now,
  }
  const ref = await addDoc(getCol(db), {
    ...toRecord(customer),
    createdAt: now,
    updatedAt: now,
  })
  return { ...customer, id: ref.id }
}

export async function updateCustomerFirestore(
  id: string,
  input: Partial<Customer>
): Promise<Customer | null> {
  const db = getFirestoreDb()
  if (!db) throw new Error('Firestore が設定されていません')
  const ref = doc(db, COLLECTION, id)
  const snap = await getDoc(ref)
  if (!snap.exists()) return null
  const existing = fromDoc(snap.id, snap.data())
  const updated = normalizeCustomer({
    ...existing,
    ...input,
    id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  })
  await updateDoc(ref, {
    ...toRecord(updated),
    updatedAt: updated.updatedAt,
  })
  return updated
}

export async function deleteCustomerFirestore(id: string): Promise<boolean> {
  const db = getFirestoreDb()
  if (!db) throw new Error('Firestore が設定されていません')
  const ref = doc(db, COLLECTION, id)
  const snap = await getDoc(ref)
  if (!snap.exists()) return false
  await deleteDoc(ref)
  return true
}

export async function getCustomerFirestore(id: string): Promise<Customer | null> {
  const db = getFirestoreDb()
  if (!db) return null
  const snap = await getDoc(doc(db, COLLECTION, id))
  if (!snap.exists()) return null
  return fromDoc(snap.id, snap.data())
}

export async function findCustomerByNameAndDateFirestore(
  name: string,
  diagnosisDate: string
): Promise<Customer | null> {
  const list = await loadCustomersFirestore()
  const n = (name ?? '').trim()
  const d = (diagnosisDate ?? '').trim()
  return list.find((c) => (c.name ?? '').trim() === n && (c.diagnosisDate ?? '').trim() === d) ?? null
}
