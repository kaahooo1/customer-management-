import { useState } from 'react'
import { mergeDuplicates, type DuplicateGroup } from '../lib/dedupe'
import './ImportCSV.css'
import './SpreadsheetSync.css'

interface DedupeDialogProps {
  groups: DuplicateGroup[]
  onClose: () => void
  onDone: () => void
}

export function DedupeDialog({ groups, onClose, onDone }: DedupeDialogProps) {
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [removed, setRemoved] = useState<number | null>(null)

  const removeCount = groups.reduce((n, g) => n + g.remove.length, 0)

  const handleMerge = async () => {
    if (!window.confirm(`重複している ${removeCount} 件を削除して、${groups.length} 人分を1件ずつにまとめます。よろしいですか？`)) return
    setRunning(true)
    setError(null)
    try {
      const n = await mergeDuplicates(groups, (done, total) => setProgress({ done, total }))
      setRemoved(n)
      onDone()
    } catch (e) {
      setError(
        `途中でエラーになりました: ${e instanceof Error ? e.message : String(e)}。もう一度「まとめる」を押すと続きから整理できます。`
      )
      onDone()
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={running ? undefined : onClose}>
      <div className="modal sync-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>重複データの整理</h2>
          <button type="button" className="btn-close" onClick={onClose} aria-label="閉じる" disabled={running}>
            ×
          </button>
        </div>
        <div className="sync-body">
          {removed !== null ? (
            <p className="sync-result">
              <strong>{removed} 件</strong>の重複を削除しました。
            </p>
          ) : (
            <>
              <p className="sync-desc">
                「お名前」と「診断日」が同じお客様が <strong>{groups.length} 人分</strong>、合計{' '}
                <strong>{removeCount} 件</strong>重複しています（名前の空白や日付の書き方の違いは同じとみなします）。
              </p>
              <p className="sync-desc-sub">
                1人1件にまとめます。振り込み済み・診断士メモ・追加写真など、どれか1件にしか入っていない情報も残す1件に集めるので消えません。
              </p>
              {error && <p className="sync-error">{error}</p>}
              <div className="dedupe-list">
                <table className="preview-table">
                  <thead>
                    <tr>
                      <th>お名前</th>
                      <th>診断日</th>
                      <th>件数</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((g) => (
                      <tr key={g.key}>
                        <td>{g.keep.name}</td>
                        <td>{g.keep.diagnosisDate}</td>
                        <td>{g.remove.length + 1} 件 → 1 件</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <div className="import-actions dedupe-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={running}>
              閉じる
            </button>
            {removed === null && (
              <button type="button" className="btn btn-primary" onClick={handleMerge} disabled={running}>
                {running ? `整理中… ${progress ? `${progress.done} / ${progress.total} 人` : ''}` : 'まとめる'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
