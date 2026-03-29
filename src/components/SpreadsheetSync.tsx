import { useState, useCallback } from 'react'
import { createCustomer, updateCustomer, findCustomerByNameAndDate } from '../lib/storageAdapter'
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

function persistUseProxy(use: boolean): void {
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

/** allorigins 経由で Apps Script（callback なし JSON）を取得 */
async function fetchSheetJsonViaAllorigins(plainUrl: string): Promise<{
  headers?: string[]
  rows?: string[][]
  error?: string
}> {
  const proxyUrl = CORS_PROXY + encodeURIComponent(plainUrl)
  const res = await fetch(proxyUrl)
  if (!res.ok) {
    if (res.status === 408 || res.status === 504) {
      throw new Error(
        'タイムアウト（408/504）。行数が多いと時間がかかります。CSV取り込みをご利用ください。'
      )
    }
    throw new Error(`HTTP ${res.status}`)
  }
  const text = await res.text()
  const trimmed = text.trim()
  if (trimmed.startsWith('<')) {
    throw new Error('HTML が返りました（許可画面の可能性）。ブラウザで同期用URL＋spreadsheetId を開き、許可してください。')
  }
  try {
    return JSON.parse(trimmed) as { headers?: string[]; rows?: string[][]; error?: string }
  } catch {
    throw new Error('JSON の解析に失敗しました')
  }
}

/** スプレッドシートIDをURLに付与する（既存の spreadsheetId は上書きし、二重付与を防ぐ） */
function appendSpreadsheetId(url: string, spreadsheetId: string): string {
  const id = spreadsheetId.trim()
  if (!id) return url
  try {
    const u = new URL(url)
    u.searchParams.delete('spreadsheetId')
    u.searchParams.delete('id')
    u.searchParams.set('spreadsheetId', id)
    return u.toString()
  } catch {
    const sep = url.includes('?') ? '&' : '?'
    return url + sep + 'spreadsheetId=' + encodeURIComponent(id)
  }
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
    persistUseProxy(v)
  }, [])

  const processSyncData = useCallback(
    async (json: { headers?: string[]; rows?: string[][]; error?: string }) => {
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
      try {
        for (const row of withName) {
          const existing = await findCustomerByNameAndDate(row.name, row.diagnosisDate)
          const input: ImportRow = { ...row, paymentCompleted: existing?.paymentCompleted ?? false }
          if (existing) {
            await updateCustomer(existing.id, input)
            updated++
          } else {
            await createCustomer(input)
            added++
          }
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        setError(
          `Firestore への保存でエラーになりました: ${msg}。Firebase のルール・ネットワーク・件数（一度に多すぎる場合は CSV 取り込みで分割）を確認してください。`
        )
        setSyncing(false)
        return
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
    const normalized = normalizeSyncUrl(rawUrl)
    if (normalized !== rawUrl) setSyncUrl(normalized)
    const plainUrl = appendSpreadsheetId(normalized, spreadsheetId)

    setError(null)
    setResult(null)
    setSyncing(true)

    // Vercel 本番など: 同じオリジンの /api があればサーバー経由で JSON を取得（JSONP より確実）
    if (!useProxy) {
      try {
        const proxyRes = await fetch(`/api/spreadsheet-proxy?url=${encodeURIComponent(plainUrl)}`)
        if (proxyRes.ok) {
          const json = (await proxyRes.json()) as { headers?: string[]; rows?: string[][]; error?: string }
          await processSyncData(json)
          return
        }
        if (proxyRes.status !== 404) {
          let errMsg = `同期の取得に失敗しました（${proxyRes.status}）`
          try {
            const errBody = (await proxyRes.json()) as { error?: string }
            if (errBody.error) errMsg = errBody.error
          } catch {
            /* ignore */
          }
          if (proxyRes.status === 408 || proxyRes.status === 504) {
            errMsg =
              '取得がタイムアウトしました（408/504）。スプレッドシートの行数が多いと Google の応答が遅くなります。「Load failed のときはプロキシ経由」のチェックを外して再試行するか、数分おいてから再度お試しください。改善しない場合はスプレッドシートを CSV でダウンロードし、「CSV取り込み」で取り込んでください。'
          }
          setError(errMsg)
          setSyncing(false)
          return
        }
      } catch {
        /* ローカル開発など API なし → 下の JSONP へ */
      }
    }

    if (useProxy) {
      try {
        const json = await fetchSheetJsonViaAllorigins(plainUrl)
        await processSyncData(json)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'プロキシ経由の取得に失敗しました。URLを確認してください。')
        setSyncing(false)
      }
      return
    }

    const callbackName = `__syncCallback_${Date.now()}`
    const separator = plainUrl.includes('?') ? '&' : '?'
    const scriptUrl = `${plainUrl}${separator}callback=${encodeURIComponent(callbackName)}`

    const timeoutId = window.setTimeout(() => {
      if ((window as unknown as Record<string, unknown>)[callbackName]) {
        (window as unknown as Record<string, unknown>)[callbackName] = null
        const scriptEl = document.getElementById(`sync-script-${callbackName}`)
        if (scriptEl) scriptEl.remove()
        void (async () => {
          try {
            const json = await fetchSheetJsonViaAllorigins(plainUrl)
            await processSyncData(json)
          } catch {
            setError(
              'タイムアウトしました（20秒）。JSONP が応答しませんでした。プロキシ経由を試しても失敗した場合は、行数が多い可能性があります。CSV取り込みをご利用ください。'
            )
            setSyncing(false)
          }
        })()
      }
    }, 20000)

    const resolve = async (data: { headers?: string[]; rows?: string[][] }) => {
      window.clearTimeout(timeoutId)
      const win = window as unknown as Record<string, unknown>
      if (win[callbackName]) {
        win[callbackName] = null
        const script = document.getElementById(`sync-script-${callbackName}`)
        if (script) script.remove()
        await processSyncData(data)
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
      // JSONP がブロックされる環境では、自動でプロキシ経由（JSON）を試す
      void (async () => {
        try {
          const json = await fetchSheetJsonViaAllorigins(plainUrl)
          await processSyncData(json)
        } catch (fallbackErr) {
          const detail = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)
          setError(
            `読み込みに失敗しました（Load failed）。別経路の再試行も失敗: ${detail}。同期用URL（/exec）とスプレッドシートIDを確認するか、下の「プロキシ経由」にチェックを入れて再試行、Vercel の本番URLで開く、または「CSV取り込み」をご利用ください。`
          )
          setSyncing(false)
        }
      })()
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
            <p className="sync-url-hint">
              ※ <strong>/exec</strong> で終わるURLを使ってください（Apps Script の「デプロイを管理」→「ウェブアプリ」の<strong>コピー</strong>で取ったもの）。説明用の{' '}
              <code>xxxx</code> や <code>1AbC</code> のような<strong>例の文字</strong>は入れず、コピーしたそのままを貼ってください。
            </p>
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
