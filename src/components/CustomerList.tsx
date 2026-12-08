import type { Customer } from '../types/customer'
import type { VisitInfo, SortOrder } from '../lib/search'
import './CustomerList.css'

interface CustomerListProps {
  customers: Customer[]
  /** 検索前の全件数 */
  totalCount: number
  sortOrder: SortOrder
  onChangeSortOrder: (order: SortOrder) => void
  visits: Map<string, VisitInfo>
  /** 名前で絞り込む（来店回数バッジから） */
  onSearchName: (name: string) => void
  onEdit: (c: Customer) => void
  onDelete: (id: string) => void
  onAdd: () => void
}

export function CustomerList({ customers, totalCount, sortOrder, onChangeSortOrder, visits, onSearchName, onEdit, onDelete, onAdd }: CustomerListProps) {
  if (customers.length === 0 && totalCount > 0) {
    return (
      <div className="empty-state">
        <p>検索に一致するお客様が見つかりませんでした。</p>
      </div>
    )
  }

  if (customers.length === 0) {
    return (
      <div className="empty-state">
        <p>顧客がまだ登録されていません。</p>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          最初の顧客を登録
        </button>
      </div>
    )
  }

  return (
    <div className="customer-list-wrap">
      <div className="list-toolbar">
        <p className="list-count">
          {customers.length === totalCount ? `${totalCount} 件` : `${customers.length} 件 / 全 ${totalCount} 件`}
        </p>
        <div className="view-toggle" role="group" aria-label="並び順">
          <button
            type="button"
            className={`view-toggle-btn ${sortOrder === 'asc' ? 'is-active' : ''}`}
            onClick={() => onChangeSortOrder('asc')}
          >
            診断日の古い順
          </button>
          <button
            type="button"
            className={`view-toggle-btn ${sortOrder === 'desc' ? 'is-active' : ''}`}
            onClick={() => onChangeSortOrder('desc')}
          >
            新しい順
          </button>
        </div>
      </div>
      {/* スマホ用：1人1枚のカード */}
      <ul className="customer-cards">
        {customers.map((c) => {
          const visit = visits.get(c.id)
          return (
            <li key={c.id} className="customer-card">
              <div className="customer-card-head">
                <span className="customer-card-name">{c.name || '—'}</span>
                {visit && visit.total > 1 && (
                  <button
                    type="button"
                    className="visit-badge"
                    onClick={() => onSearchName(c.name.replace(/[（(].*?[）)]/g, ''))}
                  >
                    {visit.nth}回目 / 全{visit.total}回
                  </button>
                )}
              </div>
              <dl className="customer-card-body">
                <dt>診断日</dt>
                <dd className="cell-date">{c.diagnosisDate || '—'}</dd>
                <dt>申し込み</dt>
                <dd>{c.applicationType || '—'}</dd>
                {c.staff && (
                  <>
                    <dt>担当</dt>
                    <dd>{c.staff}</dd>
                  </>
                )}
                {c.diagnosticianMemo && (
                  <>
                    <dt>診断士メモ</dt>
                    <dd className="customer-card-memo">{c.diagnosticianMemo}</dd>
                  </>
                )}
              </dl>
              <div className="customer-card-actions">
                <span className={c.paymentCompleted ? 'badge badge-done' : 'badge badge-pending'}>
                  振込 {c.paymentCompleted ? '済' : '未'}
                </span>
                <button type="button" className="btn btn-sm btn-edit" onClick={() => onEdit(c)}>
                  詳細・編集
                </button>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="table-wrap">
        <table className="customer-table">
          <thead>
            <tr>
              <th>お名前</th>
              <th>診断日</th>
              <th>申し込み項目</th>
              <th>担当</th>
              <th>生年月日</th>
              <th>ご職業</th>
              <th>ご結婚</th>
              <th>お子様</th>
              <th>診断の理由</th>
              <th>なりたいイメージ</th>
              <th>ブランド・お店</th>
              <th>メイクのお悩み</th>
              <th>写真</th>
              <th>支払い方法</th>
              <th>振込</th>
              <th>診断士メモ</th>
              <th className="th-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => {
              const visit = visits.get(c.id)
              return (
              <tr key={c.id}>
                <td className="cell-name">
                  {c.name || '—'}
                  {visit && visit.total > 1 && (
                    <button
                      type="button"
                      className="visit-badge"
                      title={`診断日: ${visit.dates.join('、')}\nクリックでこのお客様の履歴だけ表示`}
                      onClick={() => onSearchName(c.name.replace(/[（(].*?[）)]/g, ''))}
                    >
                      {visit.nth}回目 / 全{visit.total}回
                    </button>
                  )}
                </td>
                <td className="cell-date">{c.diagnosisDate || '—'}</td>
                <td className="cell-clip">{c.applicationType || '—'}</td>
                <td>{c.staff || '—'}</td>
                <td>{c.birthDate || '—'}</td>
                <td>{c.occupation || '—'}</td>
                <td>{c.isMarried || '—'}</td>
                <td>{c.hasChildren || '—'}</td>
                <td className="cell-clip">{c.reasonForDiagnosis || '—'}</td>
                <td className="cell-clip">{c.desiredImage || '—'}</td>
                <td className="cell-clip">{c.favoriteBrandsStores || '—'}</td>
                <td className="cell-clip">{c.makeupConcerns || '—'}</td>
                <td className="cell-photos">
                  {c.photoUpperBody || c.photoFullBody || c.photoExtra1 || c.photoExtra2 ? (
                    <div className="photo-thumbnails">
                      {c.photoUpperBody && <img src={c.photoUpperBody} alt="上半身" className="photo-thumb" title="上半身の顔写真" />}
                      {c.photoFullBody && <img src={c.photoFullBody} alt="全身" className="photo-thumb" title="全身" />}
                      {c.photoExtra1 && <img src={c.photoExtra1} alt="追加1" className="photo-thumb" title="追加写真1" />}
                      {c.photoExtra2 && <img src={c.photoExtra2} alt="追加2" className="photo-thumb" title="追加写真2" />}
                    </div>
                  ) : (
                    '—'
                  )}
                </td>
                <td>{c.paymentMethod || '—'}</td>
                <td className="cell-payment-status">
                  <span className={c.paymentCompleted ? 'badge badge-done' : 'badge badge-pending'}>
                    {c.paymentCompleted ? '済' : '未'}
                  </span>
                </td>
                <td className="cell-clip">{c.diagnosticianMemo || '—'}</td>
                <td className="cell-actions">
                  <button type="button" className="btn btn-sm btn-edit" onClick={() => onEdit(c)}>
                    編集
                  </button>
                  <button type="button" className="btn btn-sm btn-delete" onClick={() => onDelete(c.id)}>
                    削除
                  </button>
                </td>
              </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
