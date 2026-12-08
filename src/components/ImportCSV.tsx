import { useState, useCallback } from 'react'
import { parseCSV, mapCSVToImportRows, readFileAsText, getMappedFields, type ImportRow } from '../lib/csvImport'
import { syncImportRows } from '../lib/syncCustomers'
import './ImportCSV.css'

interface ImportCSVProps {
  onClose: () => void
  onImported: () => void
}

export function ImportCSV({ onClose, onImported }: ImportCSVProps) {
  const [step, setStep] = useState<'select' | 'preview'>('select')
  const [rows, setRows] = useState<ImportRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [headers, setHeaders] = useState<string[]>([])

  const handleFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    setError(null)
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('CSVファイルを選択してください。')
      return
    }
    try {
      const text = await readFileAsText(file)
      const { headers, rows: rawRows } = parseCSV(text)
      if (headers.length === 0 || rawRows.length === 0) {
        setError('有効なデータが含まれていません。1行目は見出し、2行目以降がデータであるCSVを用意してください。')
        return
      }
      const mapped = mapCSVToImportRows(headers, rawRows)
      const withName = mapped.filter((r) => r.name.trim() !== '')
      if (withName.length === 0) {
        setError('「お名前」に相当する列が見つからないか、名前が入力された行がありません。列の見出しに「お名前」「名前」などを含めてください。')
        return
      }
      setHeaders(headers)
      setRows(withName)
      setStep('preview')
    } catch (err) {
      setError('ファイルの読み込みに失敗しました。')
    }
  }, [])

  const handleImport = useCallback(async () => {
    setImporting(true)
    try {
      // すでに登録済みの「お名前＋診断日」は追加せず更新する（重複登録を防ぐ）
      const r = await syncImportRows(rows, getMappedFields(headers))
      onImported()
      alert(`取り込みました（新規 ${r.added} 件、更新 ${r.updated} 件、変更なし ${r.unchanged} 件）`)
      onClose()
    } catch (e) {
      setError(`取り込み中にエラーになりました: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setImporting(false)
    }
  }, [rows, headers, onImported, onClose])

  const handleBack = useCallback(() => {
    setStep('select')
    setRows([])
    setError(null)
  }, [])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal import-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Googleフォーム（CSV）から取り込み</h2>
          <button type="button" className="btn-close" onClick={onClose} aria-label="閉じる">
            ×
          </button>
        </div>
        <div className="import-body">
          {step === 'select' && (
            <>
              <p className="import-desc">
                Googleフォームの回答はスプレッドシートに保存されます。スプレッドシートで
                <strong>「ファイル」→「ダウンロード」→「カンマ区切り形式（.csv）」</strong>
                でCSVをダウンロードし、以下で選択してください。
              </p>
              <p className="import-desc import-desc-sub">
                「上半身の顔写真」「全身のお写真」の列がある場合、スプレッドシートに保存されている画像リンク（GoogleドライブのURL）もそのまま取り込み、一覧・編集画面で表示されます。ドライブのファイルは<strong>「リンクを知っている全員が閲覧可」</strong>にしておくと表示されます。
              </p>
              {error && <p className="import-error">{error}</p>}
              <label className="file-label">
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFile}
                  className="file-input"
                />
                CSVファイルを選択
              </label>
            </>
          )}
          {step === 'preview' && (
            <>
              <p className="import-preview-desc">
                <strong>{rows.length} 件</strong>のデータを読み込みました。名前が空の行は除いています。すでに登録済みのお客様（お名前＋診断日が同じ）は重複せず、内容が更新されます。
              </p>
              {error && <p className="import-error">{error}</p>}
              <div className="preview-table-wrap">
                <table className="preview-table">
                  <thead>
                    <tr>
                      <th>お名前</th>
                      <th>申し込み項目</th>
                      <th>診断日</th>
                      <th>ご職業</th>
                      <th>支払い方法</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 10).map((r, i) => (
                      <tr key={i}>
                        <td>{r.name || '—'}</td>
                        <td>{r.applicationType || '—'}</td>
                        <td>{r.diagnosisDate || '—'}</td>
                        <td>{r.occupation || '—'}</td>
                        <td>{r.paymentMethod || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > 10 && (
                  <p className="preview-more">… 他 {rows.length - 10} 件</p>
                )}
              </div>
              <div className="import-actions">
                <button type="button" className="btn btn-secondary" onClick={handleBack}>
                  別のファイルを選ぶ
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleImport}
                  disabled={importing}
                >
                  {importing ? '取り込み中…' : `${rows.length} 件を取り込む`}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
