import { useState, useCallback, useEffect } from 'react'
import { loadSyncSettings, saveSyncSettings, type SyncSettings } from '../lib/syncSettings'
import { runSheetSync } from '../lib/runSync'
import { normalizeSyncUrl } from '../lib/sheetFetch'
import type { SyncResult } from '../lib/syncCustomers'
import './SpreadsheetSync.css'

interface SpreadsheetSyncProps {
  onClose: () => void
  onSynced: () => void
}

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function SpreadsheetSync({ onClose, onSynced }: SpreadsheetSyncProps) {
  const [settings, setSettings] = useState<SyncSettings | null>(null)
  const [syncUrl, setSyncUrl] = useState('')
  const [spreadsheetId, setSpreadsheetId] = useState('')
  const [useProxy, setUseProxy] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [result, setResult] = useState<SyncResult | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  useEffect(() => {
    loadSyncSettings()
      .then((s) => {
        setSettings(s)
        setSyncUrl(s.syncUrl)
        setSpreadsheetId(s.spreadsheetId)
        setUseProxy(s.useProxy)
      })
      .catch((e) => setError(`同期の設定を読み込めませんでした: ${e instanceof Error ? e.message : String(e)}`))
  }, [])

  const currentSettings = useCallback(
    () => ({ syncUrl: normalizeSyncUrl(syncUrl), spreadsheetId: spreadsheetId.trim(), useProxy }),
    [syncUrl, spreadsheetId, useProxy]
  )

  const handleSaveUrl = useCallback(async () => {
    setError(null)
    setResult(null)
    try {
      const next = currentSettings()
      await saveSyncSettings(next)
      setSyncUrl(next.syncUrl)
      setSaved(true)
    } catch (e) {
      setError(`保存できませんでした: ${e instanceof Error ? e.message : String(e)}`)
    }
  }, [currentSettings])

  const handleSync = useCallback(async () => {
    const next = currentSettings()
    if (!next.syncUrl) {
      setError('同期用URLを入力するか、スプレッドシートにスクリプトを設定してください。')
      return
    }
    setError(null)
    setResult(null)
    setSaved(false)
    setProgress(null)
    setSyncing(true)
    try {
      await saveSyncSettings(next)
      const r = await runSheetSync(next, (done, total) => setProgress({ done, total }))
      setResult(r)
      setSettings(await loadSyncSettings())
      onSynced()
    } catch (e) {
      setError(
        `${e instanceof Error ? e.message : String(e)}（途中まで反映されている場合は、もう一度「今すぐ同期」を押すと続きから反映されます。重複はしません）`
      )
      onSynced()
    } finally {
      setSyncing(false)
    }
  }, [currentSettings, onSynced])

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
            ここで保存した設定は<strong>すべての端末・スタッフで共通</strong>です。顧客管理システムを開いたときにも自動で同期します（5分以内に同期済みなら省略）。
          </p>
          {settings?.lastSyncAt && (
            <p className="sync-desc-sub">
              前回の同期: {formatDateTime(settings.lastSyncAt)}
              {settings.lastSyncMessage ? `（${settings.lastSyncMessage}）` : ''}
            </p>
          )}
          {saved && <p className="sync-result">設定を保存しました。</p>}
          {error && <p className="sync-error">{error}</p>}
          {result && (
            <p className="sync-result">
              <strong>{result.added + result.updated} 件</strong>を反映しました（新規 {result.added} 件、更新 {result.updated} 件、変更なし {result.unchanged} 件）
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
                設定を保存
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
              onChange={(e) => setSpreadsheetId(e.target.value)}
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
              {syncing ? (progress ? `同期中… ${progress.done} / ${progress.total} 件` : '同期中…') : '今すぐ同期'}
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
