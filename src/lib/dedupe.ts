import type { Customer } from '../types/customer'
import { matchKey } from './syncCustomers'
import { updateCustomer, deleteCustomer } from './storageAdapter'

export interface DuplicateGroup {
  key: string
  /** 残す1件 */
  keep: Customer
  /** 削除する残りの件 */
  remove: Customer[]
}

/** システム側で入力した情報（消したくない情報）がどれだけあるか */
function systemInfoScore(c: Customer): number {
  return (
    (c.paymentCompleted ? 4 : 0) +
    (c.diagnosticianMemo.trim() ? 4 : 0) +
    (c.photoExtra1 ? 2 : 0) +
    (c.photoExtra2 ? 2 : 0) +
    (c.memo.trim() ? 1 : 0)
  )
}

function filledCount(c: Customer): number {
  return Object.values(c).filter((v) => typeof v === 'string' && v.trim() !== '').length
}

/**
 * 「お名前＋診断日」が同じ顧客（名前の空白・日付の書式の違いは無視）をまとめる。
 * 残すのは、振込済み・診断士メモ・追加写真などシステム側の入力が多いもの → 項目が多く埋まっているもの → 古いもの。
 */
export function findDuplicates(customers: Customer[]): DuplicateGroup[] {
  const groups = new Map<string, Customer[]>()
  for (const c of customers) {
    // 診断日が空のものは別の来店の可能性があるので対象外
    if (!c.name.trim() || !c.diagnosisDate.trim()) continue
    const key = matchKey(c.name, c.diagnosisDate)
    const g = groups.get(key)
    if (g) g.push(c)
    else groups.set(key, [c])
  }
  const result: DuplicateGroup[] = []
  for (const [key, list] of groups) {
    if (list.length < 2) continue
    const sorted = [...list].sort(
      (a, b) =>
        systemInfoScore(b) - systemInfoScore(a) ||
        filledCount(b) - filledCount(a) ||
        (a.createdAt || '').localeCompare(b.createdAt || '')
    )
    result.push({ key, keep: sorted[0], remove: sorted.slice(1) })
  }
  return result
}

function joinUnique(values: string[]): string {
  const seen: string[] = []
  for (const v of values) {
    const t = v.trim()
    if (t && !seen.includes(t)) seen.push(t)
  }
  return seen.join('\n\n')
}

/** 削除する側にしかない情報を、残す1件に移す */
function mergedPatch(group: DuplicateGroup): Partial<Customer> {
  const all = [group.keep, ...group.remove]
  const patch: Partial<Customer> = {}
  const rec = patch as Record<string, unknown>
  const keep = group.keep as unknown as Record<string, unknown>

  // 空欄は、他の重複データに値があれば埋める
  for (const field of Object.keys(group.keep) as (keyof Customer)[]) {
    if (field === 'id' || field === 'createdAt' || field === 'updatedAt') continue
    if (field === 'diagnosticianMemo' || field === 'memo' || field === 'paymentCompleted') continue
    if (typeof keep[field] === 'string' && !(keep[field] as string).trim()) {
      const found = group.remove.find((c) => String(c[field] ?? '').trim())
      if (found) rec[field] = found[field]
    }
  }
  if (!group.keep.paymentCompleted && group.remove.some((c) => c.paymentCompleted)) {
    patch.paymentCompleted = true
  }
  const memo = joinUnique(all.map((c) => c.diagnosticianMemo))
  if (memo !== group.keep.diagnosticianMemo) patch.diagnosticianMemo = memo
  const note = joinUnique(all.map((c) => c.memo))
  if (note !== group.keep.memo) patch.memo = note
  return patch
}

/** 重複をまとめる（情報を1件に集めてから、残りを削除） */
export async function mergeDuplicates(
  groups: DuplicateGroup[],
  onProgress?: (done: number, total: number) => void
): Promise<number> {
  let removed = 0
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    const patch = mergedPatch(g)
    if (Object.keys(patch).length > 0) await updateCustomer(g.keep.id, patch)
    for (const c of g.remove) {
      await deleteCustomer(c.id)
      removed++
    }
    onProgress?.(i + 1, groups.length)
  }
  return removed
}
