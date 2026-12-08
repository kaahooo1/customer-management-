export interface Customer {
  id: string
  name: string
  /** 担当 */
  staff: string
  /** ご住所 */
  address: string
  /** ご予約きっかけ */
  bookingSource: string
  /** 申し込み項目 */
  applicationType: string
  /** 診断日 */
  diagnosisDate: string
  /** 生年月日 */
  birthDate: string
  /** ご職業 */
  occupation: string
  /** ご結婚されていますか？ */
  isMarried: string
  /** お子様はいらっしゃいますか？ */
  hasChildren: string
  /** 診断受けたいとおもった理由 */
  reasonForDiagnosis: string
  /** なりたいイメージ */
  desiredImage: string
  /** お好きなブランドやよく買うお店はありますか？ */
  favoriteBrandsStores: string
  /** メイクのお悩みはございますか？ */
  makeupConcerns: string
  /** 上半身の顔写真（data URL） */
  photoUpperBody: string
  /** 全身のお写真（data URL） */
  photoFullBody: string
  /** 追加写真1（data URL） */
  photoExtra1: string
  /** 追加写真2（data URL） */
  photoExtra2: string
  /** 支払い方法 */
  paymentMethod: string
  /** 振り込み済みか */
  paymentCompleted: boolean
  /** 診断士からのメモ */
  diagnosticianMemo: string
  memo: string
  createdAt: string
  updatedAt: string
}

export type CustomerInput = Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>
