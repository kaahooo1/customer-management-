import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'
import { getAuth, type Auth } from 'firebase/auth'
import type { FirebaseApp } from 'firebase/app'

const REQUIRED_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const

function envTrim(key: string): string {
  const raw = (import.meta.env as Record<string, string | undefined>)[key]
  return raw == null ? '' : String(raw).trim()
}

/** ビルドに含まれていない（空の）Firebase 用変数名。本番の切り分け用 */
export function getMissingFirebaseEnvKeys(): string[] {
  return REQUIRED_ENV_KEYS.filter((k) => envTrim(k) === '')
}

const config = {
  get apiKey() {
    return envTrim('VITE_FIREBASE_API_KEY')
  },
  get authDomain() {
    return envTrim('VITE_FIREBASE_AUTH_DOMAIN')
  },
  get projectId() {
    return envTrim('VITE_FIREBASE_PROJECT_ID')
  },
  get storageBucket() {
    return envTrim('VITE_FIREBASE_STORAGE_BUCKET')
  },
  get messagingSenderId() {
    return envTrim('VITE_FIREBASE_MESSAGING_SENDER_ID')
  },
  get appId() {
    return envTrim('VITE_FIREBASE_APP_ID')
  },
}

export function isFirebaseConfigured(): boolean {
  return getMissingFirebaseEnvKeys().length === 0
}

let firestoreInstance: ReturnType<typeof getFirestore> | null = null
let appInstance: FirebaseApp | null = null
let authInstance: Auth | null = null
let firebaseInitError: string | null = null

/** 設定はあるが initializeApp / getFirestore が失敗したときのメッセージ */
export function getFirebaseInitError(): string | null {
  return firebaseInitError
}

export function getFirestoreDb(): ReturnType<typeof getFirestore> | null {
  if (!isFirebaseConfigured()) return null
  if (firebaseInitError) return null
  if (!firestoreInstance) {
    try {
      const app = getFirebaseApp()
      if (!app) return null
      firestoreInstance = getFirestore(app)
    } catch (e) {
      firebaseInitError = e instanceof Error ? e.message : String(e)
      console.error('Firebase 初期化エラー:', e)
      return null
    }
  }
  return firestoreInstance
}

function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) return null
  if (!appInstance) {
    try {
      appInstance = initializeApp({
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        storageBucket: config.storageBucket,
        messagingSenderId: config.messagingSenderId,
        appId: config.appId,
      })
    } catch (e) {
      firebaseInitError = e instanceof Error ? e.message : String(e)
      console.error('Firebase 初期化エラー:', e)
      return null
    }
  }
  return appInstance
}

export function getFirebaseAuth(): Auth | null {
  if (authInstance) return authInstance
  const app = getFirebaseApp()
  if (!app) return null
  authInstance = getAuth(app)
  return authInstance
}
