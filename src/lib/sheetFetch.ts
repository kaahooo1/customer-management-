/** スプレッドシート（Apps Script ウェブアプリ）から見出しと行を取得する */

export interface SheetJson {
  headers?: string[]
  rows?: string[][]
  error?: string
}

const CORS_PROXY = 'https://api.allorigins.win/raw?url='

/** 同期用URLを /exec で終わる形にそろえる（/dev は /exec に変換） */
export function normalizeSyncUrl(url: string): string {
  const u = url.trim()
  if (!u.includes('script.google.com/macros/s/')) return u
  const query = u.includes('?') ? u.slice(u.indexOf('?')) : ''
  const withoutQuery = u.split('?')[0]
  if (withoutQuery.endsWith('/dev')) return withoutQuery.slice(0, -3) + 'exec' + query
  if (!withoutQuery.endsWith('/exec')) return withoutQuery.replace(/\/?$/, '/exec') + query
  return u
}

/** スプレッドシートIDをURLに付与する（既存の spreadsheetId は上書き） */
export function appendSpreadsheetId(url: string, spreadsheetId: string): string {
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

async function viaAllorigins(plainUrl: string): Promise<SheetJson> {
  const res = await fetch(CORS_PROXY + encodeURIComponent(plainUrl))
  if (!res.ok) {
    if (res.status === 408 || res.status === 504) {
      throw new Error('タイムアウト（408/504）。行数が多いと時間がかかります。CSV取り込みをご利用ください。')
    }
    throw new Error(`HTTP ${res.status}`)
  }
  const trimmed = (await res.text()).trim()
  if (trimmed.startsWith('<')) {
    throw new Error('HTML が返りました（許可画面の可能性）。ブラウザで同期用URL＋spreadsheetId を開き、許可してください。')
  }
  try {
    return JSON.parse(trimmed) as SheetJson
  } catch {
    throw new Error('JSON の解析に失敗しました')
  }
}

function viaJsonp(plainUrl: string): Promise<SheetJson> {
  return new Promise((resolve, reject) => {
    const win = window as unknown as Record<string, unknown>
    const callbackName = `__syncCallback_${Date.now()}_${Math.floor(Math.random() * 1e6)}`
    const script = document.createElement('script')
    const cleanup = () => {
      window.clearTimeout(timeoutId)
      delete win[callbackName]
      script.remove()
    }
    const timeoutId = window.setTimeout(() => {
      cleanup()
      reject(new Error('タイムアウトしました（20秒）'))
    }, 20000)
    win[callbackName] = (data: SheetJson) => {
      cleanup()
      resolve(data)
    }
    script.src = `${plainUrl}${plainUrl.includes('?') ? '&' : '?'}callback=${encodeURIComponent(callbackName)}`
    script.async = true
    script.onerror = () => {
      cleanup()
      reject(new Error('Load failed'))
    }
    document.body.appendChild(script)
  })
}

/**
 * 取得の順番:
 * 1. 同じサイトの /api/spreadsheet-proxy（Vercel 本番）
 * 2. JSONP（ローカル開発など /api がない場合）
 * 3. 外部プロキシ（useProxy のとき、または 2 が失敗したとき）
 */
export async function fetchSheetData(syncUrl: string, spreadsheetId: string, useProxy: boolean): Promise<SheetJson> {
  const plainUrl = appendSpreadsheetId(normalizeSyncUrl(syncUrl), spreadsheetId)

  if (!useProxy) {
    let proxyRes: Response | null = null
    try {
      proxyRes = await fetch(`/api/spreadsheet-proxy?url=${encodeURIComponent(plainUrl)}`)
    } catch {
      proxyRes = null
    }
    if (proxyRes?.ok) return (await proxyRes.json()) as SheetJson
    if (proxyRes && proxyRes.status !== 404) {
      let errMsg = `同期の取得に失敗しました（${proxyRes.status}）`
      try {
        const errBody = (await proxyRes.json()) as { error?: string }
        if (errBody.error) errMsg = errBody.error
      } catch {
        /* ignore */
      }
      if (proxyRes.status === 408 || proxyRes.status === 504) {
        errMsg =
          '取得がタイムアウトしました。スプレッドシートの行数が多いと Google の応答が遅くなります。数分おいてから再度お試しください。改善しない場合はスプレッドシートを CSV でダウンロードし、「CSV取り込み」で取り込んでください。'
      }
      throw new Error(errMsg)
    }
    try {
      return await viaJsonp(plainUrl)
    } catch (jsonpErr) {
      try {
        return await viaAllorigins(plainUrl)
      } catch (fallbackErr) {
        const detail = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)
        throw new Error(
          `読み込みに失敗しました（${jsonpErr instanceof Error ? jsonpErr.message : 'Load failed'}）。別経路の再試行も失敗: ${detail}。同期用URL（/exec）とスプレッドシートIDを確認してください。`
        )
      }
    }
  }
  return viaAllorigins(plainUrl)
}
