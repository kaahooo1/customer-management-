import type { Customer } from '../types/customer'
import { isFirebaseConfigured } from './firebase'
import {
  loadCustomersFirestore,
  subscribeCustomersFirestore,
  createCustomerFirestore,
  updateCustomerFirestore,
  deleteCustomerFirestore,
  getCustomerFirestore,
  findCustomerByNameAndDateFirestore,
} from './firestoreStorage'
import {
  loadCustomers as loadCustomersLocal,
  createCustomer as createCustomerLocal,
  updateCustomer as updateCustomerLocal,
  deleteCustomer as deleteCustomerLocal,
  getCustomer as getCustomerLocal,
  findCustomerByNameAndDate as findCustomerByNameAndDateLocal,
} from './storage'

export function useFirestore(): boolean {
  return isFirebaseConfigured()
}

export async function loadCustomers(): Promise<Customer[]> {
  if (useFirestore()) return loadCustomersFirestore()
  return Promise.resolve(loadCustomersLocal())
}

/** クラウド（Firestore）利用時のみ有効。他端末の変更をリアルタイムで反映する */
export function subscribeCustomers(
  onUpdate: (customers: Customer[]) => void,
  onError?: (message: string, code?: string) => void
): () => void {
  if (useFirestore()) return subscribeCustomersFirestore(onUpdate, onError)
  return () => {}
}

export async function createCustomer(input: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Promise<Customer> {
  if (useFirestore()) return createCustomerFirestore(input)
  return Promise.resolve(createCustomerLocal(input))
}

export async function updateCustomer(id: string, input: Partial<Customer>): Promise<Customer | null> {
  if (useFirestore()) return updateCustomerFirestore(id, input)
  return Promise.resolve(updateCustomerLocal(id, input))
}

export async function deleteCustomer(id: string): Promise<boolean> {
  if (useFirestore()) return deleteCustomerFirestore(id)
  return Promise.resolve(deleteCustomerLocal(id))
}

export async function getCustomer(id: string): Promise<Customer | null> {
  if (useFirestore()) return getCustomerFirestore(id)
  return Promise.resolve(getCustomerLocal(id))
}

export async function findCustomerByNameAndDate(name: string, diagnosisDate: string): Promise<Customer | null> {
  if (useFirestore()) return findCustomerByNameAndDateFirestore(name, diagnosisDate)
  return Promise.resolve(findCustomerByNameAndDateLocal(name, diagnosisDate))
}
