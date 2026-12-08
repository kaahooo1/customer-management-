import type { Customer } from '../types/customer'
import { cleanDiagnosisDateText } from './diagnosisDateText'
import { normalizeBirthDateWestern } from './birthDateText'

const STORAGE_KEY = 'customer-management-customers'

const DEFAULT_FIELDS: Partial<Customer> = {
  applicationType: '',
  diagnosisDate: '',
  birthDate: '',
  occupation: '',
  isMarried: '',
  hasChildren: '',
  reasonForDiagnosis: '',
  desiredImage: '',
  favoriteBrandsStores: '',
  makeupConcerns: '',
  photoUpperBody: '',
  photoFullBody: '',
  photoExtra1: '',
  photoExtra2: '',
  paymentMethod: '',
  paymentCompleted: false,
  diagnosticianMemo: '',
  staff: '',
  address: '',
  bookingSource: '',
}

export function normalizeCustomer(raw: Record<string, unknown>): Customer {
  const c = raw as Partial<Customer> & { company?: string }
  return {
    id: typeof c.id === 'string' ? c.id : '',
    name: typeof c.name === 'string' ? c.name : '',
    staff: typeof c.staff === 'string' ? c.staff : '',
    address: typeof c.address === 'string' ? c.address : '',
    bookingSource: typeof c.bookingSource === 'string' ? c.bookingSource : '',
    applicationType: typeof c.applicationType === 'string' ? c.applicationType : (DEFAULT_FIELDS.applicationType ?? ''),
    diagnosisDate: cleanDiagnosisDateText(
      typeof c.diagnosisDate === 'string' ? c.diagnosisDate : (DEFAULT_FIELDS.diagnosisDate ?? '')
    ),
    birthDate: normalizeBirthDateWestern(
      typeof c.birthDate === 'string' ? c.birthDate : (DEFAULT_FIELDS.birthDate ?? '')
    ),
    occupation: typeof c.occupation === 'string' ? c.occupation : (DEFAULT_FIELDS.occupation ?? ''),
    isMarried: typeof c.isMarried === 'string' ? c.isMarried : (DEFAULT_FIELDS.isMarried ?? ''),
    hasChildren: typeof c.hasChildren === 'string' ? c.hasChildren : (DEFAULT_FIELDS.hasChildren ?? ''),
    reasonForDiagnosis: typeof c.reasonForDiagnosis === 'string' ? c.reasonForDiagnosis : (DEFAULT_FIELDS.reasonForDiagnosis ?? ''),
    desiredImage: typeof c.desiredImage === 'string' ? c.desiredImage : (DEFAULT_FIELDS.desiredImage ?? ''),
    favoriteBrandsStores: typeof c.favoriteBrandsStores === 'string' ? c.favoriteBrandsStores : (DEFAULT_FIELDS.favoriteBrandsStores ?? ''),
    makeupConcerns: typeof c.makeupConcerns === 'string' ? c.makeupConcerns : (DEFAULT_FIELDS.makeupConcerns ?? ''),
    photoUpperBody: typeof c.photoUpperBody === 'string' ? c.photoUpperBody : (DEFAULT_FIELDS.photoUpperBody ?? ''),
    photoFullBody: typeof c.photoFullBody === 'string' ? c.photoFullBody : (DEFAULT_FIELDS.photoFullBody ?? ''),
    photoExtra1: typeof c.photoExtra1 === 'string' ? c.photoExtra1 : (DEFAULT_FIELDS.photoExtra1 ?? ''),
    photoExtra2: typeof c.photoExtra2 === 'string' ? c.photoExtra2 : (DEFAULT_FIELDS.photoExtra2 ?? ''),
    paymentMethod: typeof c.paymentMethod === 'string' ? c.paymentMethod : (DEFAULT_FIELDS.paymentMethod ?? ''),
    paymentCompleted: typeof c.paymentCompleted === 'boolean' ? c.paymentCompleted : (DEFAULT_FIELDS.paymentCompleted ?? false),
    diagnosticianMemo: typeof c.diagnosticianMemo === 'string' ? c.diagnosticianMemo : (DEFAULT_FIELDS.diagnosticianMemo ?? ''),
    memo: typeof c.memo === 'string' ? c.memo : '',
    createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
    updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : new Date().toISOString(),
  }
}

export function loadCustomers(): Customer[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const data = JSON.parse(raw) as Record<string, unknown>[]
    return Array.isArray(data) ? data.map(normalizeCustomer) : []
  } catch {
    return []
  }
}

export function saveCustomers(customers: Customer[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(customers))
}

function generateId(): string {
  return crypto.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function createCustomer(input: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Customer {
  const now = new Date().toISOString()
  const customer = normalizeCustomer({
    ...(input as unknown as Record<string, unknown>),
    id: generateId(),
    createdAt: now,
    updatedAt: now,
  })
  const list = loadCustomers()
  list.push(customer)
  saveCustomers(list)
  return customer
}

export function updateCustomer(id: string, input: Partial<Customer>): Customer | null {
  const list = loadCustomers()
  const index = list.findIndex((c) => c.id === id)
  if (index === -1) return null
  const updated = normalizeCustomer({
    ...list[index],
    ...input,
    id: list[index].id,
    createdAt: list[index].createdAt,
    updatedAt: new Date().toISOString(),
  })
  list[index] = updated
  saveCustomers(list)
  return updated
}

export function deleteCustomer(id: string): boolean {
  const list = loadCustomers().filter((c) => c.id !== id)
  if (list.length === loadCustomers().length) return false
  saveCustomers(list)
  return true
}

export function getCustomer(id: string): Customer | null {
  return loadCustomers().find((c) => c.id === id) ?? null
}

/** お名前＋診断日で同一顧客を検索（スプレッドシート同期で使用） */
export function findCustomerByNameAndDate(name: string, diagnosisDate: string): Customer | null {
  const n = (name ?? '').trim()
  const d = (diagnosisDate ?? '').trim()
  return loadCustomers().find((c) => (c.name ?? '').trim() === n && (c.diagnosisDate ?? '').trim() === d) ?? null
}
