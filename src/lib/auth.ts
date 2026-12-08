import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth'
import { getFirebaseAuth } from './firebase'

export type { User }

export function watchAuth(cb: (user: User | null) => void): () => void {
  const auth = getFirebaseAuth()
  if (!auth) {
    cb(null)
    return () => {}
  }
  return onAuthStateChanged(auth, cb)
}

export async function signInWithGoogle(): Promise<void> {
  const auth = getFirebaseAuth()
  if (!auth) throw new Error('Firebase が設定されていません')
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    await signInWithPopup(auth, provider)
  } catch (e) {
    const code = (e as { code?: string }).code
    // ポップアップがブロックされる環境（一部のスマホブラウザ）は画面遷移でログイン
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider)
      return
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        `このURL（${location.hostname}）からのログインが Firebase で許可されていません。Firebase コンソールの Authentication → 設定 → 承認済みドメイン に追加してください。`
      )
    }
    if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
      throw new Error('Firebase で Google ログインが有効になっていません。Authentication → Sign-in method で Google を有効にしてください。')
    }
    throw e
  }
}

export async function signOut(): Promise<void> {
  const auth = getFirebaseAuth()
  if (auth) await fbSignOut(auth)
}
