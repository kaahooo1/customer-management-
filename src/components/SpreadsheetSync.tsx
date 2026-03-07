import { useState, useCallback } from 'react'
import { loadCustomers, createCustomer, updateCustomer, findCustomerByNameAndDate } from '../lib/storage'
import { mapCSVToImportRows, type ImportRow } from '../lib/csvImport'
import './SpreadsheetSync.css'

const SYNC_URL_KEY = 'customer-management-sync-url'
const SPREADSHEET_ID_KEY = 'customer-management-spreadsheet-id'
const USE_PROXY_KEY = 'customer-management-sync-use-proxy'
const CORS_PROXY = 'https://api.allorigins.win/raw?url='

function getStoredSyncUrl(): string {
  return localStorage.getItem(SYNC_URL_KEY) ?? ''
}

function setStoredSyncUrl(url: string): void {
  if (url.trim()) localStorage.setItem(SYNC_URL_KEY, url.trim())
  else localStorage.removeItem(SYNC_URL_KEY)
}

function getUseProxy(): boolean {
  return localStorage.getItem(USE_PROXY_KEY) === '1'
}

function setUseProxy(use: boolean): void {
  localStorage.setItem(USE_PROXY_KEY, use ? '1' : '0')
}

function getStoredSpreadsheetId(): string {
  return localStorage.getItem(SPREADSHEET_ID_KEY) ?? ''
}

function setStoredSpreadsheetId(id: string): void {
  const v = id.trim()
  if (v) localStorage.setItem(SPREADSHEET_ID_KEY, v)
  else localStorage.removeItem(SPREADSHEET_ID_KEY)
}

/** 同期用URLを /exec で終わる形にそろえる（/dev は /exec に変換） */
function normalizeSyncUrl(url: string): string {
  const u = url.trim()
  if (!u.includes('script.google.com/macros/s/')) return u
  const withoutQuery = u.split('?')[0]
  if (withoutQuery.endsWith('/dev')) return withoutQuery.slice(0, -4) + 'exec' + (u.includes('?') ? u.slice(u.indexOf('?')) : '')
  if (!withoutQuery.endsWith('/exec')) return withoutQuery.replace(/\/?$/, '/exec') + (u.includes('?') ? u.slice(u.indexOf('?')) : '')
  return u
}

/** スプレッドシートIDをURLに付与する */
function appendSpreadsheetId(url: string, spreadsheetId: string): string {
  const id = spreadsheetId.trim()
  if (!id) return url
  const sep = url.includes('?') ? '&' : '?'
  return url + sep + 'spreadsheetId=' + encodeURIComponent(id)
}

interface SpreadsheetSyncProps {
  onClose: () => void
  onSynced: () => void
}

export function SpreadsheetSync({ onClose, onSynced }: SpreadsheetSyncProps) {
  const [syncUrl, setSyncUrl] = useState(getStoredSyncUrl())
  const [spreadsheetId, setSpreadsheetId] = useState(getStoredSpreadsheetId())
  const [useProxy, setUseProxyState] = useState(getUseProxy())
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ added: number; updated: number } | null>(null)

  const setUseProxy = useCallback((v: boolean) => {
    setUseProxyState(v)
    setUseProxy(v)
  }, [])

  const processSyncData = useCallback(
    (json: { headers?: string[]; rows?: string[][]; error?: string }) => {
      if (json.error) {
        setError(json.error)
        setSyncing(false)
        return
      }
      const headers = json.headers ?? []
      const rows = json.rows ?? []
      if (headers.length === 0 || rows.length === 0) {
        setError('スプレッドシートにデータがありません。1行目が見出し、2行目以降がデータであることを確認してください。')
        setSyncing(false)
        return
      }
      const mapped = mapCSVToImportRows(headers, rows)
      const withName = mapped.filter((r) => r.name.trim() !== '')
      let added = 0
      let updated = 0
      for (const row of withName) {
        const existing = findCustomerByNameAndDate(row.name, row.diagnosisDate)
        const input: ImportRow = { ...row, paymentCompleted: existing?.paymentCompleted ?? false }
        if (existing) {
          updateCustomer(existing.id, input)
          updated++
        } else {
          createCustomer(input)
          added++
        }
      }
      setStoredSyncUrl(syncUrl.trim())
      setResult({ added, updated })
      onSynced()
      setSyncing(false)
    },
    [syncUrl, onSynced]
  )

  const handleSync = useCallback(async () => {
    const rawUrl = syncUrl.trim()
    if (!rawUrl) {
      setError('同期用URLを入力するか、スプレッドシートにスクリプトを設定してください。')
      return
    }
    let url = normalizeSyncUrl(rawUrl)
    url = appendSpreadsheetId(url, spreadsheetId)
    if (url !== rawUrl && url !== normalizeSyncUrl(rawUrl)) setSyncUrl(normalizeSyncUrl(rawUrl))
    setError(null)
    setResult(null)
    setSyncing(true)

    if (useProxy) {
      try {
        const proxyUrl = CORS_PROXY + encodeURIComponent(url)
        const res = await fetch(proxyUrl)
        if (!res.ok) throw new Error(`取得に失敗しました（${res.status}）`)
        const text = await res.text()
        const trimmed = text.trim()
        if (trimmed.startsWith('<')) {
          setError('サーバーがHTMLを返しました（JSONではありません）。「Load failed のときはプロキシ経由で取得」のチェックを外し、まずブラウザで同期用URL（＋?spreadsheetId=スプレッドシートID）を開いて [Advanced] → [Go to … (unsafe)] で許可してから、もう一度「今すぐ同期」を試してください。')
          setSyncing(false)
          return
        }
        let json: { headers?: string[]; rows?: string[][]; error?: string }
        try {
          json = JSON.parse(text) as { headers?: string[]; rows?: string[][]; error?: string }
        } catch (parseErr) {
          setError('応答の解析に失敗しました（JSON Parse error）。同期用URL・スプレッドシートIDを確認し、ブラウザでそのURLを開いて認証画面なら [Advanced] → 進む で許可してから再度お試しください。')
          setSyncing(false)
          return
        }
        processSyncData(json)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'プロキシ経由の取得に失敗しました。URLを確認するか、プロキシなしで試してください。')
        setSyncing(false)
      }
      return
    }

    const callbackName = `__syncCallback_${Date.now()}`
    const separator = url.includes('?') ? '&' : '?'
    const scriptUrl = `${url}${separator}callback=${encodeURIComponent(callbackName)}`

    const timeoutId = window.setTimeout(() => {
      if ((window as unknown as Record<string, unknown>)[callbackName]) {
        (window as unknown as Record<string, unknown>)[callbackName] = null
        const script = document.getElementById(`sync-script-${callbackName}`)
        if (script) script.remove()
        setError('タイムアウトしました。「Load failed のときはプロキシ経由で取得」にチェックを入れて再度お試しください。')
        setSyncing(false)
      }
    }, 20000)

    const resolve = (data: { headers?: string[]; rows?: string[][] }) => {
      window.clearTimeout(timeoutId)
      const win = window as unknown as Record<string, unknown>
      if (win[callbackName]) {
        win[callbackName] = null
        const script = document.getElementById(`sync-script-${callbackName}`)
        if (script) script.remove()
        processSyncData(data)
      }
    }

    ;(window as unknown as Record<string, (data: { headers?: string[]; rows?: string[][]; error?: string }) => void>)[callbackName] = (data: { headers?: string[]; rows?: string[][]; error?: string }) => {
      resolve(data)
    }

    const script = document.createElement('script')
    script.id = `sync-script-${callbackName}`
    script.src = scriptUrl
    script.async = true
    script.onerror = () => {
      window.clearTimeout(timeoutId)
      ;(window as unknown as Record<string, unknown>)[callbackName] = null
      script.remove()
      setError('読み込みに失敗しました（Load failed）。下の「Load failed のときはプロキシ経由で取得」にチェックを入れて、もう一度「今すぐ同期」を押してください。')
      setSyncing(false)
    }
    document.body.appendChild(script)
  }, [syncUrl, spreadsheetId, useProxy, processSyncData])

  const handleSaveUrl = useCallback(() => {
    setStoredSyncUrl(syncUrl)
    setError(null)
    setResult(null)
  }, [syncUrl])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal sync-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>スプレッドシートと同期</h2>
          <button type="button" className="btn-close" onClick={onClose} aria-label="閉じる">
            ×
          </button>
        </div>
        <div className="sync-body">
          <p className="sync-desc">
            スプレッドシートに入力した内容を、この顧客管理システムに取り込みます。同じ「お名前＋診断日」の顧客がいれば更新、いなければ新規追加されます。
          </p>
          <p className="sync-desc-sub">
            初回はスプレッドシートにスクリプトを設定し、「同期用URL」を取得する必要があります。手順は下の「設定方法」を参照してください。
          </p>
          {error && <p className="sync-error">{error}</p>}
          {result && (
            <p className="sync-result">
              <strong>{result.added + result.updated} 件</strong>を反映しました（新規 {result.added} 件、更新 {result.updated} 件）
            </p>
          )}
          <div className="field">
            <label htmlFor="sync-url">同期用URL</label>
            <div className="sync-url-row">
              <input
                id="sync-url"
                type="url"
                value={syncUrl}
                onChange={(e) => setSyncUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/xxxxx/exec"
                className="sync-url-input"
              />
              <button type="button" className="btn btn-secondary" onClick={handleSaveUrl}>
                URLを保存
              </button>
            </div>
            <p className="sync-url-hint">※ <strong>/exec</strong> で終わるURLを使ってください。<strong>/dev</strong> で終わっている場合は、同期時に自動で /exec に変換します。</p>
          </div>
          <div className="field">
            <label htmlFor="spreadsheet-id">スプレッドシートID（必須）</label>
            <input
              id="spreadsheet-id"
              type="text"
              value={spreadsheetId}
              onChange={(e) => { setSpreadsheetId(e.target.value); setStoredSpreadsheetId(e.target.value); }}
              placeholder="1BD1YlE1qndsm9bTMEUQj9BpJz6dDK0eEmIVhiSyZnZk"
              className="sync-url-input"
            />
            <p className="sync-url-hint">※ スプレッドシートのURLの <strong>/d/</strong> と <strong>/edit</strong> のあいだの英数字。getActiveSheet エラーが出る場合はここを入力してください。</p>
          </div>
          <div className="field field-checkbox">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={useProxy}
                onChange={(e) => setUseProxy(e.target.checked)}
              />
              <span>Load failed のときはプロキシ経由で取得する</span>
            </label>
            <p className="sync-proxy-hint">読み込みに失敗する場合にオンにすると、別サーバー経由で取得を試みます。</p>
          </div>
          <div className="sync-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSync}
              disabled={syncing}
            >
              {syncing ? '同期中…' : '今すぐ同期'}
            </button>
          </div>
          <details className="sync-setup">
            <summary>設定方法（スプレッドシートにスクリプトを入れる）</summary>
            <ol className="sync-setup-steps">
              <li>フォームの回答が保存されているスプレッドシートを開く</li>
              <li>メニュー <strong>拡張機能</strong> → <strong>Apps Script</strong> を開く</li>
              <li>既存のコードを削除し、<code>docs/SpreadsheetSync.gs</code> の内容を<strong>すべて</strong>貼り付けて保存</li>
              <li><strong>デプロイ</strong> → <strong>新しいデプロイ</strong> → 種類で <strong>ウェブアプリ</strong> を選択</li>
              <li>「次のユーザーとして実行」を自分、「誰がアクセスできるか」を<strong>全員</strong>にし、デプロイ</li>
              <li>「Load failed」が出る場合は、スクリプトを<strong>最新の SpreadsheetSync.gs に差し替えてから、もう一度「新しいデプロイ」</strong>を作成してください</li>
              <li>表示された<strong>ウェブアプリのURL</strong>（<code>…/macros/s/〇〇〇/exec</code> の形）をコピーし、上の「同期用URL」に貼り付ける</li>
              <li>それでも Load failed になる場合は、<strong>「Load failed のときはプロキシ経由で取得する」にチェック</strong>を入れてから「今すぐ同期」を押す</li>
            </ol>
            <p className="sync-setup-note">
              スクリプトのコードはプロジェクトの <code>docs/SpreadsheetSync.gs</code> にあります。
            </p>
            <details className="sync-setup sync-setup-sub">
              <summary>/exec で終わっていない場合</summary>
              <ul className="sync-setup-steps">
                <li><strong>/dev で終わっているURL</strong> … テスト用のURLです。「今すぐ同期」を押すと自動で /exec に変換して使います。それでも失敗する場合は、<strong>デプロイ</strong> → <strong>デプロイを管理</strong> を開き、種類が「ウェブアプリ」の行の <strong>URLをコピー</strong>（…/exec で終わるもの）を貼り直してください。</li>
                <li><strong>編集画面のURL</strong>（…/projects/… や …/edit など）… これは使えません。必ず <strong>デプロイ</strong> → <strong>デプロイを管理</strong> → ウェブアプリの <strong>URLをコピー</strong> で取得したアドレスを使ってください。</li>
              </ul>
            </details>
          </details>
        </div>
      </div>
    </div>
  )
}
