import { useState } from 'react'
import { signInWithGoogle, signOut } from '../lib/auth'
import './LoginScreen.css'

interface LoginScreenProps {
  /** ログイン済みだが許可されていないアカウントのメールアドレス */
  deniedEmail?: string
}

export function LoginScreen({ deniedEmail }: LoginScreenProps) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleLogin = async () => {
    setBusy(true)
    setError(null)
    try {
      await signInWithGoogle()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <h1 className="title">顧客管理システム</h1>
        {deniedEmail ? (
          <>
            <p className="login-denied">
              <strong>{deniedEmail}</strong> はまだ利用が許可されていません。
            </p>
            <p className="login-desc">管理者に、このメールアドレスを「スタッフ管理」に追加してもらってください。別のアカウントでログインし直すこともできます。</p>
            <button type="button" className="btn btn-secondary" onClick={() => void signOut()}>
              別のアカウントでログイン
            </button>
          </>
        ) : (
          <>
            <p className="login-desc">お客様の情報を守るため、許可された Google アカウントでログインしてください。</p>
            {error && <p className="login-error">{error}</p>}
            <button type="button" className="btn btn-primary login-btn" onClick={handleLogin} disabled={busy}>
              {busy ? 'ログイン中…' : 'Google でログイン'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
