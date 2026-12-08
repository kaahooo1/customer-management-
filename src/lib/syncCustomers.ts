import type { Customer } from '../types/customer'
import type { ImportRow } from './csvImport'
import { loadCustomers, createCustomer, updateCustomer } from './storageAdapter'
import { normalizeForSearch, parseDiagnosisDate } from './search'
import { cleanDiagnosisDateText } from './diagnosisDateText'
import { normalizeBirthDateWestern } from './birthDateText'

/** 「お名前＋診断日」で同じ行かを判定するキー（空白・日付の書式ゆれを無視） */
function matchKey(name: string, diagnosisDate: string): string {
  const d = parseDiagnosisDate(diagnosisDate)
  const dateKey = d
    ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
    : normalizeForSearch(diagnosisDate)
  return `${normalizeForSearch(name)}|${dateKey}`
}

/** 保存時と同じ整形をしてから比較する */
function normalizeValue(field: keyof ImportRow, value: unknown): unknown {
  if (field === 'diagnosisDate') return cleanDiagnosisDateText(String(value ?? ''))
  if (field === 'birthDate') return normalizeBirthDateWestern(String(value ?? ''))
  return value ?? ''
}

export interface SyncResult {
  added: number
  updated: number
  unchanged: number
}

/**
 * スプレッドシートの行を顧客データに反映する。
 * - 既存データは最初に1回だけ読み込む（行ごとに全件を読み直さない）
 * - 「お名前＋診断日」が同じなら更新、なければ追加
 * - 更新はスプレッドシートに列がある項目だけ。振込済み・診断士メモ・追加写真などシステム側の入力は保持
 * - 内容が変わっていない行は書き込まない
 */
export async function syncImportRows(
  rows: ImportRow[],
  mappedFields: (keyof ImportRow)[],
  onProgress?: (done: number, total: number) => void
): Promise<SyncResult> {
  const existing = await loadCustomers()
  const byKey = new Map<string, Customer>()
  for (const c of existing) byKey.set(matchKey(c.name, c.diagnosisDate), c)

  const fields = mappedFields.filter((f) => f !== 'paymentCompleted')
  const result: SyncResult = { added: 0, updated: 0, unchanged: 0 }
  const targets = rows.filter((r) => r.name.trim() !== '')

  for (let i = 0; i < targets.length; i++) {
    const row = targets[i]
    const key = matchKey(row.name, row.diagnosisDate)
    const current = byKey.get(key)
    if (current) {
      const patch: Partial<Customer> = {}
      for (const f of fields) {
        const next = normalizeValue(f, row[f])
        if (next !== (current as unknown as Record<string, unknown>)[f]) {
          ;(patch as Record<string, unknown>)[f] = row[f]
        }
      }
      if (Object.keys(patch).length > 0) {
        const saved = await updateCustomer(current.id, patch)
        if (saved) byKey.set(key, saved)
        result.updated++
      } else {
        result.unchanged++
      }
    } else {
      const created = await createCustomer({ ...row, paymentCompleted: false })
      byKey.set(key, created)
      result.added++
    }
    onProgress?.(i + 1, targets.length)
  }
  return result
}
