# 顧客管理システム

顧客の登録・編集・削除・検索ができるシンプルなWebアプリです。データは**ローカルストレージ**（1台の端末のみ）か、**Firebase Firestore**（複数端末で共有）のどちらかで保存できます。

## 機能

- **一覧表示** … 登録済み顧客を表形式で表示
- **検索** … 名前・会社名・メール・電話・メモでリアルタイム検索
- **新規登録** … 名前（必須）、会社名、メール、電話、メモを入力して登録
- **編集** … 既存顧客の情報を更新
- **削除** … 確認後に顧客を削除
- **CSV取り込み** … Googleフォームの回答をスプレッドシートからCSVでエクスポートし、一括登録
- **スプレッドシートと同期** … スプレッドシートにスクリプトを設定すると、「今すぐ同期」で入力した内容をそのまま反映できる

### スプレッドシートの入力内容を反映する（同期）

スプレッドシートに入力したタイミングで、顧客管理システムに反映したい場合は**「スプレッドシートと同期」**を使います。スプレッドシートに1回だけスクリプトを設定すると、あとは**「今すぐ同期」**ボタンを押すだけで、スプレッドシートの内容が顧客管理システムに取り込まれます。

1. フォームの回答が保存されている**同じスプレッドシート**を開く
2. **拡張機能** → **Apps Script** を開く
3. このプロジェクトの **`docs/SpreadsheetSync.gs`** の内容をすべてコピーし、Apps Script に貼り付けて保存
4. **デプロイ** → **新しいデプロイ** → 種類で **ウェブアプリ** を選択  
   - 「次のユーザーとして実行」: 自分  
   - 「誰がアクセスできるか」: **全員**  
   → デプロイし、表示された**ウェブアプリのURL**をコピー
5. 顧客管理システムで **「スプレッドシートと同期」** を開き、**同期用URL**にそのURLを貼り付けて「URLを保存」
6. **「Load failed」が出る場合** … ブラウザのセキュリティ制限を避けるため、同期は JSONP で行います。`docs/SpreadsheetSync.gs` の**最新の内容**を Apps Script に貼り直し、**もう一度「新しいデプロイ」**を作成して、新しいURLを同期用URLに設定してください。
6. 以降、スプレッドシートに追記や修正をしたら、顧客管理システムで **「今すぐ同期」** を押すと反映されます

同じ「お名前＋診断日」の行があれば**更新**、なければ**新規追加**されます。振り込み済みフラグは顧客管理システム側の値が保持されます。

### Googleフォームの回答を取り込む手順（CSV）

1. Googleフォームの回答先のスプレッドシートを開く
2. **ファイル** → **ダウンロード** → **カンマ区切り形式（.csv）** でCSVを保存
3. 顧客管理システムの **CSV取り込み** ボタンから、そのCSVファイルを選択
4. プレビューを確認し **〇件を登録** で反映

CSVの1行目は見出し（列名）にしてください。「名前」「氏名」「メール」「会社名」「電話」「メモ」などに対応する列名があれば自動でマッピングされます。

## セットアップ

Node.js がインストールされている環境で、プロジェクト直下で以下を実行してください。

```bash
npm install
npm run dev
```

ブラウザで表示されたURL（通常は http://localhost:5173）を開くとアプリが起動します。

## ビルド

```bash
npm run build
```

`dist` フォルダに本番用の静的ファイルが出力されます。任意のWebサーバーで配信できます。

## インターネットで公開する（外出先からも開く）

**GitHub** にコードを上げて **Vercel**（無料）でデプロイすると、インターネットから開けるURLが発行されます。サーバー契約は不要です。

---

### ステップ1：GitHub の準備

1. [GitHub](https://github.com) にログイン（アカウントがない場合は **Sign up** で作成）
2. 右上の **＋** → **New repository** をクリック
3. **Repository name** に好きな名前を入力（例: `customer-management`）
4. **Public** を選択し、**Create repository** をクリック
5. 作成したページに表示される **「…or push an existing repository from the command line」** の欄にある、`git remote add origin https://github.com/あなたのユーザー名/リポジトリ名.git` のURLをメモ（あとで使います）

---

### ステップ2：プロジェクトを Git で管理して GitHub に上げる

ターミナル（または Cursor のターミナル）を開き、**顧客管理システムのフォルダ**に移動してから、次のコマンドを順に実行します。

```bash
# 顧客管理システムのフォルダにいることを確認してから実行
cd "/Users/kaho/顧客管理システム"

# Git の初期化
git init

# すべてのファイルを追加（node_modules は .gitignore で除外されます）
git add .

# 最初のコミット
git commit -m "Initial commit: 顧客管理システム"

# GitHub のリポジトリを「origin」として登録（URL はステップ1でメモしたものに置き換え）
git remote add origin https://github.com/あなたのユーザー名/リポジトリ名.git

# メインのブランチ名を main にする（既に main の場合はスキップしてOK）
git branch -M main

# GitHub にプッシュ
git push -u origin main
```

- `git remote add origin` の **URL は、ステップ1で作成したリポジトリのURLに必ず置き換えて**ください。
- プッシュ時に GitHub のユーザー名・パスワード（またはトークン）を聞かれたら入力します。

---

### ステップ3：Vercel でデプロイする

1. [Vercel](https://vercel.com) を開き、**Sign Up** または **Log In** で **GitHub でログイン**
2. ダッシュボードで **Add New…** → **Project** をクリック
3. **Import Git Repository** の一覧から、さきほどプッシュした **顧客管理システムのリポジトリ** を選ぶ  
   （一覧に出てこない場合は **Configure GitHub App** で Vercel にリポジトリへのアクセスを許可）
4. **Framework Preset** が **Vite** になっていることを確認
5. **Deploy** をクリック
6. 数十秒待つと **Congratulations!** と表示されるので、**Visit** をクリック

表示された **`https://〇〇〇.vercel.app`** が、顧客管理システムのURLです。ブックマークしておくと便利です。

---

### やり直す場合（もう一度デプロイしたいとき）

- コードを直したあと、同じフォルダで `git add .` → `git commit -m "メッセージ"` → `git push` すると、Vercel が自動で再デプロイします。
- 新しいURLは発行されず、同じ **〇〇〇.vercel.app** のまま内容だけ更新されます。

### データについて

- **Firebase を設定していない場合**  
  データは**ブラウザのローカルストレージ**に保存されます。同じブラウザ・同じ端末で開く限りデータは残りますが、別の端末や別のブラウザではデータは共有されません。

- **Firebase（Firestore）を設定した場合**  
  データは**クラウド（Firestore）**に保存され、**複数の端末・複数人で同じデータ**を参照・編集できます。タイトル横に「クラウド共有」と表示されます。

---

## データ共有（Firebase Firestore）の設定

複数の端末や複数人で同じ顧客データを使いたい場合は、**Firebase** を無料で利用できます。

### 1. Firebase プロジェクトの作成

1. [Firebase コンソール](https://console.firebase.google.com/) にアクセスし、Googleアカウントでログイン
2. **プロジェクトを追加** をクリックし、プロジェクト名（例: `customer-management`）を入力して作成
3. 作成したプロジェクトを開く

### 2. Firestore データベースの作成

1. 左メニュー **Build** → **Firestore Database** をクリック
2. **データベースを作成** をクリック
3. **本番モードで開始** を選び、リージョン（例: `asia-northeast1`）を選んで **有効にする**
4. 作成後、**ルール** タブを開き、`docs/firestore.rules` の内容を貼り付けて **公開** する（誰でも読み書きできるルールです。URLを共有しない限り、知っている人だけがアクセスできます）

### 3. アプリの登録と設定値の取得

1. 左メニュー **プロジェクトの概要** の横の歯車 → **プロジェクトの設定**
2. **マイアプリ** で **</>（ウェブ）** をクリック
3. アプリのニックネーム（例: `顧客管理`）を入力し **アプリを登録**
4. 表示される **firebaseConfig** の各値をメモする（`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`）

### 4. 環境変数の設定

**ローカルで開発する場合**

- プロジェクト直下に `.env` を作成し、次の形式で記述（値は Firebase で取得したものに置き換え）

```
VITE_FIREBASE_API_KEY=あなたのapiKey
VITE_FIREBASE_AUTH_DOMAIN=あなたのauthDomain
VITE_FIREBASE_PROJECT_ID=あなたのprojectId
VITE_FIREBASE_STORAGE_BUCKET=あなたのstorageBucket
VITE_FIREBASE_MESSAGING_SENDER_ID=あなたのmessagingSenderId
VITE_FIREBASE_APP_ID=あなたのappId
```

- `.env.example` をコピーして `.env` にリネームし、上記の値を入力しても構いません

**Vercel でデプロイしている場合**

1. Vercel のプロジェクト → **Settings** → **Environment Variables**
2. 上記 6 つの変数（`VITE_FIREBASE_*`）を **Name** と **Value** で追加
3. **Save** 後、**Deployments** から **Redeploy** して再デプロイ

環境変数を設定すると、アプリは自動で Firestore に接続し、タイトル横に「クラウド共有」と表示されます。同じ URL を開くすべての端末で、同じデータが表示・更新されます。

## 技術スタック

- React 18 + TypeScript
- Vite
- ローカルストレージ（Firebase 未設定時）
- Firebase Firestore（データ共有時）
