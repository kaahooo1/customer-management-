import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { getFirestoreDb } from './firebase'

/** 顧客管理システムを使えるスタッフ（Firestore の allowedUsers コレクション。ドキュメントIDがメールアドレス） */
export interface StaffMember {
  email: string
  name: string
  role: 'admin' | 'staff'
  addedAt: string
  addedBy: string
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function subscribeStaff(onUpdate: (list: StaffMember[]) => void, onError: (message: string) => void): () => void {
  const db = getFirestoreDb()
  if (!db) return () => {}
  return onSnapshot(
    collection(db, 'allowedUsers'),
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data() as Partial<StaffMember>
        return {
          email: d.id,
          name: data.name ?? '',
          role: data.role === 'admin' ? 'admin' : 'staff',
          addedAt: data.addedAt ?? '',
          addedBy: data.addedBy ?? '',
        } as StaffMember
      })
      list.sort((a, b) => a.email.localeCompare(b.email))
      onUpdate(list)
    },
    (err) => onError(err.message)
  )
}

export async function addStaff(email: string, name: string, role: StaffMember['role'], addedBy: string): Promise<void> {
  const db = getFirestoreDb()
  if (!db) throw new Error('Firestore が設定されていません')
  const id = normalizeEmail(email)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)) throw new Error('メールアドレスの形式が正しくありません。')
  await setDoc(doc(db, 'allowedUsers', id), { name: name.trim(), role, addedAt: new Date().toISOString(), addedBy })
}

export async function removeStaff(email: string): Promise<void> {
  const db = getFirestoreDb()
  if (!db) throw new Error('Firestore が設定されていません')
  await deleteDoc(doc(db, 'allowedUsers', normalizeEmail(email)))
}
