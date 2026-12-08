import { useEffect, useState } from 'react'
import { addStaff, removeStaff, subscribeStaff, type StaffMember } from '../lib/staff'
import './ImportCSV.css'
import './SpreadsheetSync.css'

interface StaffManagerProps {
  currentEmail: string
  onClose: () => void
}

function friendlyError(e: unknown): string {
  const code = (e as { code?: string }).code
  if (code === 'permission-denied') return 'スタッフの追加・削除は管理者だけができます。'
  return e instanceof Error ? e.message : String(e)
}

export function StaffManager({ currentEmail, onClose }: StaffManagerProps) {
  const [list, setList] = useState<StaffMember[]>([])
  const [error, setError] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<StaffMember['role']>('staff')
  const [busy, setBusy] = useState(false)

  useEffect(() => subscribeStaff(setList, (m) => setError(m)), [])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await addStaff(email, name, role, currentEmail)
      setEmail('')
      setName('')
      setRole('staff')
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = async (m: StaffMember) => {
    if (m.email === currentEmail.toLowerCase()) {
      if (!window.confirm('自分自身を削除すると、次回からログインできなくなる可能性があります。削除しますか？')) return
    } else if (!window.confirm(`${m.name || m.email} さんを削除しますか？この人は顧客管理システムを使えなくなります。`)) {
      return
    }
    setError(null)
    try {
      await removeStaff(m.email)
    } catch (err) {
      setError(friendlyError(err))
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal sync-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>スタッフ管理</h2>
          <button type="button" className="btn-close" onClick={onClose} aria-label="閉じる">
            ×
          </button>
        </div>
        <div className="sync-body">
          <p className="sync-desc">
            ここに登録した Google アカウントだけが、顧客管理システムにログインできます。スタッフには
            <strong>顧客管理システムのURL</strong>を伝え、登録したメールアドレスの Google アカウントでログインしてもらってください。
          </p>
          <p className="sync-desc-sub">「管理者」はスタッフの追加・削除ができます。「スタッフ」は顧客情報の閲覧・編集だけできます。</p>
          {error && <p className="sync-error">{error}</p>}

          <form onSubmit={handleAdd} className="staff-form">
            <div className="field">
              <label htmlFor="staff-email">Google アカウントのメールアドレス</label>
              <input
                id="staff-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@gmail.com"
                required
                className="sync-url-input"
              />
            </div>
            <div className="staff-form-row">
              <div className="field">
                <label htmlFor="staff-name">名前（任意）</label>
                <input id="staff-name" type="text" value={name} onChange={(e) => setName(e.target.value)} className="sync-url-input" />
              </div>
              <div className="field">
                <label htmlFor="staff-role">権限</label>
                <select id="staff-role" value={role} onChange={(e) => setRole(e.target.value as StaffMember['role'])}>
                  <option value="staff">スタッフ</option>
                  <option value="admin">管理者</option>
                </select>
              </div>
            </div>
            <div className="dedupe-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                追加
              </button>
            </div>
          </form>

          <div className="dedupe-list">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>名前</th>
                  <th>メールアドレス</th>
                  <th>権限</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.length === 0 && (
                  <tr>
                    <td colSpan={4}>まだ登録されていません。</td>
                  </tr>
                )}
                {list.map((m) => (
                  <tr key={m.email}>
                    <td>{m.name || '—'}</td>
                    <td>{m.email}</td>
                    <td>{m.role === 'admin' ? '管理者' : 'スタッフ'}</td>
                    <td>
                      <button type="button" className="btn btn-sm btn-delete" onClick={() => handleRemove(m)}>
                        削除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
