import { fetchSheetData } from './sheetFetch'
import { mapCSVToImportRows, getMappedFields } from './csvImport'
import { syncImportRows, type SyncResult } from './syncCustomers'
import { loadSyncSettings, saveSyncSettings, type SyncSettings } from './syncSettings'

/** 起動時の自動同期の間隔（これより短い間隔では同期しない。複数の端末・スタッフが同時に開いても重ならないように） */
const AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000

let running: Promise<SyncResult> | null = null

/** スプレッドシートを読み込み、顧客データに反映する */
export async function runSheetSync(
  settings: Pick<SyncSettings, 'syncUrl' | 'spreadsheetId' | 'useProxy'>,
  onProgress?: (done: number, total: number) => void
): Promise<SyncResult> {
  if (running) return running
  running = (async () => {
    if (!settings.syncUrl.trim()) throw new Error('同期用URLが設定されていません。')
    const json = await fetchSheetData(settings.syncUrl, settings.spreadsheetId, settings.useProxy)
    if (json.error) throw new Error(json.error)
    const headers = json.headers ?? []
    const rows = json.rows ?? []
    if (headers.length === 0 || rows.length === 0) {
      throw new Error('スプレッドシートにデータがありません。1行目が見出し、2行目以降がデータであることを確認してください。')
    }
    const result = await syncImportRows(mapCSVToImportRows(headers, rows), getMappedFields(headers), onProgress)
    await saveSyncSettings({
      lastSyncAt: new Date().toISOString(),
      lastSyncMessage: `新規 ${result.added} 件、更新 ${result.updated} 件`,
    })
    return result
  })()
  try {
    return await running
  } finally {
    running = null
  }
}

/**
 * 起動時の自動同期。同期用URLが設定されていて、前回の同期から一定時間たっていれば実行する。
 * 実行しなかったときは null を返す。
 */
export async function autoSyncIfDue(onProgress?: (done: number, total: number) => void): Promise<SyncResult | null> {
  const settings = await loadSyncSettings()
  if (!settings.syncUrl.trim()) return null
  const last = settings.lastSyncAt ? Date.parse(settings.lastSyncAt) : 0
  if (Date.now() - last < AUTO_SYNC_INTERVAL_MS) return null
  // 先に時刻を記録して、ほかの端末と同時に同期が走らないようにする
  await saveSyncSettings({ lastSyncAt: new Date().toISOString() })
  return runSheetSync(settings, onProgress)
}
