import { useState, useEffect, useRef } from 'react'
import type { Customer, CustomerInput } from '../types/customer'
import { compressImageFile } from '../lib/imageCompress'
import './CustomerForm.css'

interface CustomerFormProps {
  initial?: Customer
  onSave: (data: CustomerInput) => void
  onClose: () => void
}

const empty: CustomerInput = {
  name: '',
  staff: '',
  address: '',
  bookingSource: '',
  applicationType: '',
  diagnosisDate: '',
  birthDate: '',
  occupation: '',
  isMarried: '',
  hasChildren: '',
  reasonForDiagnosis: '',
  desiredImage: '',
  favoriteBrandsStores: '',
  makeupConcerns: '',
  photoUpperBody: '',
  photoFullBody: '',
  photoExtra1: '',
  photoExtra2: '',
  paymentMethod: '',
  paymentCompleted: false,
  diagnosticianMemo: '',
  memo: '',
}

export function CustomerForm({ initial, onSave, onClose }: CustomerFormProps) {
  const [form, setForm] = useState<CustomerInput>(empty)

  useEffect(() => {
    if (initial) {
      setForm({
        name: initial.name,
        staff: initial.staff,
        address: initial.address,
        bookingSource: initial.bookingSource,
        applicationType: initial.applicationType,
        diagnosisDate: initial.diagnosisDate,
        birthDate: initial.birthDate,
        occupation: initial.occupation,
        isMarried: initial.isMarried,
        hasChildren: initial.hasChildren,
        reasonForDiagnosis: initial.reasonForDiagnosis,
        desiredImage: initial.desiredImage,
        favoriteBrandsStores: initial.favoriteBrandsStores,
        makeupConcerns: initial.makeupConcerns,
        photoUpperBody: initial.photoUpperBody,
        photoFullBody: initial.photoFullBody,
        photoExtra1: initial.photoExtra1,
        photoExtra2: initial.photoExtra2,
        paymentMethod: initial.paymentMethod,
        paymentCompleted: initial.paymentCompleted,
        diagnosticianMemo: initial.diagnosticianMemo,
        memo: initial.memo,
      })
    } else {
      setForm(empty)
    }
  }, [initial])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) {
      alert('お名前を入力してください。')
      return
    }
    onSave({ ...form, name })
  }

  const update = (key: keyof CustomerInput, value: string) =>
    setForm((f) => ({ ...f, [key]: value }))

  const upperInputRef = useRef<HTMLInputElement>(null)
  const fullInputRef = useRef<HTMLInputElement>(null)
  const extra1InputRef = useRef<HTMLInputElement>(null)
  const extra2InputRef = useRef<HTMLInputElement>(null)

  type PhotoKey = 'photoUpperBody' | 'photoFullBody' | 'photoExtra1' | 'photoExtra2'
  const handlePhoto = async (key: PhotoKey, file: File | null) => {
    if (!file) {
      update(key, '')
      return
    }
    try {
      const dataUrl = await compressImageFile(file)
      update(key, dataUrl)
    } catch (err) {
      alert(err instanceof Error ? err.message : '画像の処理に失敗しました。')
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal customer-form-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{initial ? '顧客を編集' : '新規顧客登録'}</h2>
          <button type="button" className="btn-close" onClick={onClose} aria-label="閉じる">
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit} className="form form-scroll">
          <div className="form-section">
            <h3 className="form-section-title">基本</h3>
            <div className="field">
              <label htmlFor="name">お名前 <span className="required">*</span></label>
              <input id="name" type="text" value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="山田 花子" autoFocus />
            </div>
            <div className="field">
              <label htmlFor="applicationType">申し込み項目</label>
              <input id="applicationType" type="text" value={form.applicationType} onChange={(e) => update('applicationType', e.target.value)} placeholder="" />
            </div>
            <div className="field">
              <label htmlFor="diagnosisDate">診断日</label>
              <input id="diagnosisDate" type="text" value={form.diagnosisDate} onChange={(e) => update('diagnosisDate', e.target.value)} placeholder="2025/3/1" />
            </div>
            <div className="field">
              <label htmlFor="staff">担当</label>
              <input id="staff" type="text" value={form.staff} onChange={(e) => update('staff', e.target.value)} placeholder="" />
            </div>
            <div className="field">
              <label htmlFor="birthDate">生年月日</label>
              <input id="birthDate" type="text" value={form.birthDate} onChange={(e) => update('birthDate', e.target.value)} placeholder="1990/01/01" />
            </div>
            <div className="field">
              <label htmlFor="occupation">ご職業</label>
              <input id="occupation" type="text" value={form.occupation} onChange={(e) => update('occupation', e.target.value)} placeholder="" />
            </div>
            <div className="field">
              <label htmlFor="address">ご住所</label>
              <input id="address" type="text" value={form.address} onChange={(e) => update('address', e.target.value)} placeholder="" />
            </div>
            <div className="field">
              <label htmlFor="bookingSource">ご予約きっかけ</label>
              <input id="bookingSource" type="text" value={form.bookingSource} onChange={(e) => update('bookingSource', e.target.value)} placeholder="" />
            </div>
            <div className="field">
              <label htmlFor="isMarried">ご結婚されていますか？</label>
              <input id="isMarried" type="text" value={form.isMarried} onChange={(e) => update('isMarried', e.target.value)} placeholder="" />
            </div>
            <div className="field">
              <label htmlFor="hasChildren">お子様はいらっしゃいますか？</label>
              <input id="hasChildren" type="text" value={form.hasChildren} onChange={(e) => update('hasChildren', e.target.value)} placeholder="" />
            </div>
          </div>

          <div className="form-section">
            <h3 className="form-section-title">診断・イメージ</h3>
            <div className="field">
              <label htmlFor="reasonForDiagnosis">診断受けたいとおもった理由</label>
              <textarea id="reasonForDiagnosis" value={form.reasonForDiagnosis} onChange={(e) => update('reasonForDiagnosis', e.target.value)} placeholder="" rows={2} />
            </div>
            <div className="field">
              <label htmlFor="desiredImage">なりたいイメージ</label>
              <textarea id="desiredImage" value={form.desiredImage} onChange={(e) => update('desiredImage', e.target.value)} placeholder="" rows={2} />
            </div>
            <div className="field">
              <label htmlFor="favoriteBrandsStores">お好きなブランドやよく買うお店はありますか？</label>
              <textarea id="favoriteBrandsStores" value={form.favoriteBrandsStores} onChange={(e) => update('favoriteBrandsStores', e.target.value)} placeholder="" rows={2} />
            </div>
            <div className="field">
              <label htmlFor="makeupConcerns">メイクのお悩みはございますか？</label>
              <textarea id="makeupConcerns" value={form.makeupConcerns} onChange={(e) => update('makeupConcerns', e.target.value)} placeholder="" rows={2} />
            </div>
          </div>

          <div className="form-section">
            <h3 className="form-section-title">写真</h3>
            <div className="field">
              <label>上半身の顔写真</label>
              <input
                ref={upperInputRef}
                type="file"
                accept="image/*"
                className="file-input"
                onChange={(e) => handlePhoto('photoUpperBody', e.target.files?.[0] ?? null)}
              />
              <div className="photo-row">
                {form.photoUpperBody ? (
                  <>
                    <img src={form.photoUpperBody} alt="上半身" className="photo-preview" />
                    <button type="button" className="btn btn-sm btn-delete" onClick={() => update('photoUpperBody', '')}>
                      削除
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn btn-secondary btn-upload" onClick={() => upperInputRef.current?.click()}>
                    ファイルを選択
                  </button>
                )}
              </div>
            </div>
            <div className="field">
              <label>全身のお写真</label>
              <input
                ref={fullInputRef}
                type="file"
                accept="image/*"
                className="file-input"
                onChange={(e) => handlePhoto('photoFullBody', e.target.files?.[0] ?? null)}
              />
              <div className="photo-row">
                {form.photoFullBody ? (
                  <>
                    <img src={form.photoFullBody} alt="全身" className="photo-preview" />
                    <button type="button" className="btn btn-sm btn-delete" onClick={() => update('photoFullBody', '')}>
                      削除
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn btn-secondary btn-upload" onClick={() => fullInputRef.current?.click()}>
                    ファイルを選択
                  </button>
                )}
              </div>
            </div>
            <h4 className="form-subtitle">追加写真（後から2枚まで登録できます）</h4>
            <div className="field">
              <label>追加写真1</label>
              <input
                ref={extra1InputRef}
                type="file"
                accept="image/*"
                className="file-input"
                onChange={(e) => handlePhoto('photoExtra1', e.target.files?.[0] ?? null)}
              />
              <div className="photo-row">
                {form.photoExtra1 ? (
                  <>
                    <img src={form.photoExtra1} alt="追加1" className="photo-preview" />
                    <button type="button" className="btn btn-sm btn-delete" onClick={() => update('photoExtra1', '')}>
                      削除
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn btn-secondary btn-upload" onClick={() => extra1InputRef.current?.click()}>
                    ファイルを選択
                  </button>
                )}
              </div>
            </div>
            <div className="field">
              <label>追加写真2</label>
              <input
                ref={extra2InputRef}
                type="file"
                accept="image/*"
                className="file-input"
                onChange={(e) => handlePhoto('photoExtra2', e.target.files?.[0] ?? null)}
              />
              <div className="photo-row">
                {form.photoExtra2 ? (
                  <>
                    <img src={form.photoExtra2} alt="追加2" className="photo-preview" />
                    <button type="button" className="btn btn-sm btn-delete" onClick={() => update('photoExtra2', '')}>
                      削除
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn btn-secondary btn-upload" onClick={() => extra2InputRef.current?.click()}>
                    ファイルを選択
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3 className="form-section-title">支払い・メモ</h3>
            <div className="field">
              <label htmlFor="paymentMethod">支払い方法</label>
              <input id="paymentMethod" type="text" value={form.paymentMethod} onChange={(e) => update('paymentMethod', e.target.value)} placeholder="銀行振込・クレジットカードなど" />
            </div>
            <div className="field field-checkbox">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={form.paymentCompleted}
                  onChange={(e) => setForm((f) => ({ ...f, paymentCompleted: e.target.checked }))}
                />
                <span>振り込み済み</span>
              </label>
            </div>
            <div className="field">
              <label htmlFor="diagnosticianMemo">診断士からのメモ</label>
              <textarea id="diagnosticianMemo" value={form.diagnosticianMemo} onChange={(e) => update('diagnosticianMemo', e.target.value)} placeholder="診断時のメモや所見など" rows={3} />
            </div>
            <div className="field">
              <label htmlFor="memo">メモ</label>
              <textarea id="memo" value={form.memo} onChange={(e) => update('memo', e.target.value)} placeholder="備考" rows={2} />
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              キャンセル
            </button>
            <button type="submit" className="btn btn-primary">
              {initial ? '更新' : '登録'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
