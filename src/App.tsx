import { useState, useMemo, useCallback, useEffect } from 'react'
import {
  loadCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  subscribeCustomers,
  useFirestore,
} from './lib/storageAdapter'
import type { Customer, CustomerInput } from './types/customer'
import { CustomerList } from './components/CustomerList'
import { CustomerForm } from './components/CustomerForm'
import { ImportCSV } from './components/ImportCSV'
import { SpreadsheetSync } from './components/SpreadsheetSync'
import { MonthlyView } from './components/MonthlyView'
import { DedupeDialog } from './components/DedupeDialog'
import { findDuplicates } from './lib/dedupe'
import { LoginScreen } from './components/LoginScreen'
import { StaffManager } from './components/StaffManager'
import { watchAuth, signOut, type User } from './lib/auth'
import { autoSyncIfDue } from './lib/runSync'
import { getMissingFirebaseEnvKeys } from './lib/firebase'
import { normalizeForSearch, searchableText, sortByDiagnosisDate, computeVisits, type SortOrder } from './lib/search'
import './App.css'

const refreshCustomers = (setCustomers: (c: Customer[]) => void) => {
  loadCustomers().then(setCustomers)
}

export default function App() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [cloudSubscribeError, setCloudSubscribeError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Customer | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [showSync, setShowSync] = useState(false)
  const [showDedupe, setShowDedupe] = useState(false)
  const [sortOrder, setSortOrder] = useState<SortOrder>(
    () => (localStorage.getItem('customer-management-sort-order') === 'desc' ? 'desc' : 'asc')
  )
  const changeSortOrder = useCallback((order: SortOrder) => {
    setSortOrder(order)
    localStorage.setItem('customer-management-sort-order', order)
  }, [])
  const [viewMode, setViewMode] = useState<'list' | 'month'>('list')

  const isCloud = useFirestore()
  // クラウド利用時は Google ログインが必要（undefined = 確認中）
  const [user, setUser] = useState<User | null | undefined>(isCloud ? undefined : null)
  const [deniedEmail, setDeniedEmail] = useState<string | null>(null)
  const [showStaff, setShowStaff] = useState(false)
  const [autoSync, setAutoSync] = useState<{ state: 'running' | 'done' | 'error'; message: string } | null>(null)

  useEffect(() => {
    if (!isCloud) return
    return watchAuth((u) => {
      setUser(u)
      setDeniedEmail(null)
    })
  }, [isCloud])

  const canUseData = !isCloud || !!user

  useEffect(() => {
    if (!canUseData) return
    if (isCloud) {
      setLoading(true)
      setCloudSubscribeError(null)
      const unsub = subscribeCustomers(
        (list) => {
          setCustomers(list)
          setLoading(false)
          setCloudSubscribeError(null)
        },
        (message, code) => {
          if (code === 'permission-denied' && user?.email) {
            setDeniedEmail(user.email)
          } else {
            setCloudSubscribeError(message)
          }
          setLoading(false)
        }
      )
      return unsub
    }
    setCloudSubscribeError(null)
    loadCustomers()
      .then(setCustomers)
      .finally(() => setLoading(false))
  }, [canUseData, user])

  // 起動時（ログイン後）に、スプレッドシートと自動で同期する
  useEffect(() => {
    if (!canUseData || loading || deniedEmail) return
    let cancelled = false
    setAutoSync(null)
    autoSyncIfDue((done, total) => {
      if (!cancelled) setAutoSync({ state: 'running', message: `スプレッドシートと同期中… ${done} / ${total} 件` })
    })
      .then((r) => {
        if (cancelled || !r) return
        refreshCustomers(setCustomers)
        setAutoSync({
          state: 'done',
          message:
            r.added + r.updated > 0
              ? `スプレッドシートと同期しました（新規 ${r.added} 件、更新 ${r.updated} 件）`
              : 'スプレッドシートと同期しました（変更なし）',
        })
        window.setTimeout(() => !cancelled && setAutoSync(null), 6000)
      })
      .catch((e) => {
        if (cancelled) return
        setAutoSync({ state: 'error', message: `自動同期できませんでした: ${e instanceof Error ? e.message : String(e)}` })
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUseData, loading, deniedEmail])

  const visits = useMemo(() => computeVisits(customers), [customers])
  const duplicates = useMemo(() => findDuplicates(customers), [customers])

  const filtered = useMemo(() => {
    const q = normalizeForSearch(search)
    const hit = q ? customers.filter((c) => searchableText(c).includes(q)) : customers
    return sortByDiagnosisDate(hit, sortOrder)
  }, [customers, search, sortOrder])

  const handleSave = useCallback(
    async (data: CustomerInput) => {
      if (editing) {
        const updated = await updateCustomer(editing.id, data)
        if (updated) {
          refreshCustomers(setCustomers)
          setEditing(null)
          setShowForm(false)
        }
      } else {
        await createCustomer(data)
        refreshCustomers(setCustomers)
        setShowForm(false)
      }
    },
    [editing]
  )

  const handleEdit = useCallback((customer: Customer) => {
    setEditing(customer)
    setShowForm(true)
  }, [])

  const handleDelete = useCallback(async (id: string) => {
    if (!window.confirm('この顧客を削除してもよろしいですか？')) return
    await deleteCustomer(id)
    refreshCustomers(setCustomers)
    if (editing?.id === id) {
      setEditing(null)
      setShowForm(false)
    }
  }, [editing?.id])

  const handleCloseForm = useCallback(() => {
    setShowForm(false)
    setEditing(null)
  }, [])

  if (isCloud && user === undefined) {
    return <p className="loading">読み込み中...</p>
  }
  if (isCloud && (!user || deniedEmail)) {
    return <LoginScreen deniedEmail={deniedEmail ?? undefined} />
  }

  return (
    <div className="app">
      <header className="header">
        <div className="title-block">
          <h1 className="title">顧客管理システム</h1>
          <p
            className={`storage-mode ${isCloud ? 'is-cloud' : 'is-local'}`}
            role="status"
            title={
              isCloud
                ? `Firebase プロジェクト: ${import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '（不明）'}`
                : 'VITE_FIREBASE_* がビルドに含まれていません。Vercel の環境変数と再デプロイを確認してください。'
            }
          >
            {isCloud
              ? '保存先: Firebase（クラウド）・他端末と自動同期'
              : '保存先: このブラウザのみ（ローカル）'}
          </p>
        </div>
        <div className="header-actions">
          <input
            type="search"
            className="search"
            placeholder="お名前・診断日（例: 2024/03）などで検索..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="view-toggle">
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'list' ? 'is-active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              一覧
            </button>
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'month' ? 'is-active' : ''}`}
              onClick={() => setViewMode('month')}
            >
              月別
            </button>
          </div>
          {duplicates.length > 0 && (
            <button type="button" className="btn btn-warning" onClick={() => setShowDedupe(true)}>
              重複を整理（{duplicates.reduce((n, g) => n + g.remove.length, 0)}件）
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowSync(true)}
          >
            スプレッドシートと同期
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowImport(true)}
          >
            CSV取り込み
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditing(null)
              setShowForm(true)
            }}
          >
            新規登録
          </button>
          {isCloud && user && (
            <div className="user-menu">
              <button type="button" className="btn btn-secondary" onClick={() => setShowStaff(true)}>
                スタッフ管理
              </button>
              <span className="user-email" title={user.email ?? ''}>
                {user.displayName || user.email}
              </span>
              <button type="button" className="btn-link" onClick={() => void signOut()}>
                ログアウト
              </button>
            </div>
          )}
        </div>
      </header>

      {autoSync && (
        <div className={`banner-auto-sync is-${autoSync.state}`} role="status">
          <span>{autoSync.message}</span>
          {autoSync.state !== 'running' && (
            <button type="button" className="btn-link" onClick={() => setAutoSync(null)}>
              閉じる
            </button>
          )}
        </div>
      )}

      {cloudSubscribeError && (
        <div className="banner-cloud-error" role="alert">
          <strong>クラウド接続エラー:</strong> {cloudSubscribeError}
        </div>
      )}

      {!isCloud && import.meta.env.PROD && (
        <div className="banner-env-hint" role="status">
          <strong>本番に Firebase の環境変数がビルドに含まれていません（「ローカル」表示のまま）。</strong>
          不足している変数:{' '}
          <code className="banner-env-code">
            {getMissingFirebaseEnvKeys().join(', ') || '（不明）'}
          </code>
          。Vercel の Settings → Environment Variables を確認し、Deployments から Redeploy。それでも直らない場合は
          <strong> この修正を含む最新コードを Git に push </strong>
          してから再デプロイしてください。
        </div>
      )}

      <main className="main">
        {loading ? (
          <p className="loading">読み込み中...</p>
        ) : viewMode === 'list' ? (
          <CustomerList
            customers={filtered}
            totalCount={customers.length}
            sortOrder={sortOrder}
            onChangeSortOrder={changeSortOrder}
            visits={visits}
            onSearchName={setSearch}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onAdd={() => setShowForm(true)}
          />
        ) : (
          <MonthlyView customers={filtered} />
        )}
      </main>

      {showForm && (
        <CustomerForm
          initial={editing ?? undefined}
          onSave={handleSave}
          onClose={handleCloseForm}
        />
      )}

      {showImport && (
        <ImportCSV
          onClose={() => setShowImport(false)}
          onImported={() => refreshCustomers(setCustomers)}
        />
      )}

      {showDedupe && (
        <DedupeDialog
          groups={duplicates}
          onClose={() => setShowDedupe(false)}
          onDone={() => refreshCustomers(setCustomers)}
        />
      )}

      {showStaff && user && (
        <StaffManager currentEmail={user.email ?? ''} onClose={() => setShowStaff(false)} />
      )}

      {showSync && (
        <SpreadsheetSync
          onClose={() => setShowSync(false)}
          onSynced={() => refreshCustomers(setCustomers)}
        />
      )}
    </div>
  )
}
