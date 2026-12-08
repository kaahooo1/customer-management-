import { doc, getDoc, setDoc } from 'firebase/firestore'
import { getFirestoreDb, isFirebaseConfigured } from './firebase'

/**
 * 同期の設定。クラウド（Firestore）利用時は settings/sync に保存し、
 * スマホ・スタッフの端末など、どの端末からでも同じ設定で同期できるようにする。
 */
export interface SyncSettings {
  syncUrl: string
  spreadsheetId: string
  useProxy: boolean
  /** 最後に同期した日時（ISO） */
  lastSyncAt: string
  /** 最後の同期の結果メッセージ */
  lastSyncMessage: string
}

const EMPTY: SyncSettings = { syncUrl: '', spreadsheetId: '', useProxy: false, lastSyncAt: '', lastSyncMessage: '' }

// 旧バージョン（このブラウザだけに保存）のキー
const LS_URL = 'customer-management-sync-url'
const LS_ID = 'customer-management-spreadsheet-id'
const LS_PROXY = 'customer-management-sync-use-proxy'
const LS_LOCAL = 'customer-management-sync-settings'

function fromLegacyLocalStorage(): Partial<SyncSettings> {
  return {
    syncUrl: localStorage.getItem(LS_URL) ?? '',
    spreadsheetId: localStorage.getItem(LS_ID) ?? '',
    useProxy: localStorage.getItem(LS_PROXY) === '1',
  }
}

function settingsRef() {
  const db = getFirestoreDb()
  return db ? doc(db, 'settings', 'sync') : null
}

export async function loadSyncSettings(): Promise<SyncSettings> {
  const ref = isFirebaseConfigured() ? settingsRef() : null
  if (!ref) {
    try {
      const saved = JSON.parse(localStorage.getItem(LS_LOCAL) ?? '{}') as Partial<SyncSettings>
      return { ...EMPTY, ...fromLegacyLocalStorage(), ...saved }
    } catch {
      return { ...EMPTY, ...fromLegacyLocalStorage() }
    }
  }
  const snap = await getDoc(ref)
  const data = (snap.exists() ? snap.data() : {}) as Partial<SyncSettings>
  const merged = { ...EMPTY, ...data }
  // 以前このブラウザにだけ保存していた同期用URLがあれば、共有の設定に移す
  if (!merged.syncUrl) {
    const legacy = fromLegacyLocalStorage()
    if (legacy.syncUrl) {
      const next = { ...merged, ...legacy } as SyncSettings
      await setDoc(ref, next, { merge: true })
      return next
    }
  }
  return merged
}

export async function saveSyncSettings(patch: Partial<SyncSettings>): Promise<void> {
  const ref = isFirebaseConfigured() ? settingsRef() : null
  if (!ref) {
    const current = await loadSyncSettings()
    localStorage.setItem(LS_LOCAL, JSON.stringify({ ...current, ...patch }))
    return
  }
  await setDoc(ref, patch, { merge: true })
}
