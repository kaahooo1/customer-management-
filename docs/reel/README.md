# エステサロン リール動画「分け目」— 制作キット

縦型 9:16（1080×1920）／全体 約27秒／AIパート 約14秒＋施術映像 約13秒

## 1. タイムライン（ナレーション・テロップ）

| # | 時間 | 映像 | 素材 | ナレーション／テロップ |
|---|------|------|------|------|
| ① | 0.0–3.0 | カフェで友達とスマホで自撮り。笑顔 | AI | 友達と撮った写真。 |
| ② | 3.0–6.5 | 帰宅後ソファでスマホの写真を拡大。表情が曇る | AI | 楽しそうな自分よりも、／分け目の薄さが気になった。 |
| ③ | 6.5–9.5 | 洗面所の鏡の前で分け目を指でかき分ける | AI | （テロップなし） |
| ④ | 9.5–14.0 | 鏡越しのアップ。手を止め、小さくため息 | AI | いつからだろう。／髪型よりも、分け目を気にするようになったのは。 |
| ⑤ | 14.0–18.0 | 頭皮ケア施術（スコープ診断・ヘッドスパ等） | 実写 | お肌をケアするように、／頭皮にもケアを。 |
| ⑥ | 18.0–23.0 | 施術〜仕上がり、鏡の前で微笑む | 実写 | 何歳になっても、／自分の髪でおしゃれを楽しみたいから。 |
| ⑦ | 23.0–27.0 | ロゴ・サロン名・予約導線 | 実写/静止画 | 今から始める、大人の育毛ケア。 |

> 注意：ナレーションを自然な速さで読むと「いつからだろう〜」まででAIパートは約14秒になります（当初案の8〜9秒には収まりません）。
> 9秒に収めたい場合は「昔は髪が多いことが〜」「いつからだろう〜」をテロップのみにし、施術映像の上に流す形にしてください。

## 2. 人物の統一（重要）

4カットで同じ女性に見せるため、**先に人物の基準画像を1枚作り → Kling の Element（被写体）に登録 → 各シーンの1枚目の画像をその被写体で作る → 画像から動画化** の順で作ります。

### 人物基準画像プロンプト（text_to_image / kling-image-v4_0 / 9:16）
```
Photorealistic portrait of a Japanese woman in her early 50s, natural elegant look,
shoulder-length dark brown hair with a center part, the parting line slightly visible
and a little thin on top (subtle, realistic, not exaggerated), light natural makeup,
soft beige knit sweater, warm gentle expression, soft window light,
cinematic Japanese TV drama look, 35mm film tone, shallow depth of field, 9:16
```

## 3. シーン別プロンプト（image_to_video / 9:16）

共通スタイル（各プロンプトの最後に付ける）：
`cinematic Japanese drama scene, natural soft light, muted warm color grading, subtle film grain, realistic skin texture, handheld but stable camera, no text, no subtitles`

**① カフェ（3秒）**
```
The same Japanese woman in her 50s sits at a bright stylish cafe table by the window
with a female friend of the same age. They lean in together and take a smiling selfie
with a smartphone, laughing naturally. Latte cups on the table, afternoon sunlight.
```
**② 帰宅後（3.5秒）**
```
Evening at home, the same woman sits alone on a sofa under a warm lamp, looking at the
selfie on her smartphone. She pinches to zoom in on her own head; her smile slowly
fades into a quiet, worried expression. Close-up on her face lit by the phone screen.
```
**③ 鏡の前（3秒）**
```
In a clean bathroom, the same woman stands in front of a mirror and gently parts her
hair with her fingertips, tilting her head down to check the parting line on top.
Over-the-shoulder shot showing her reflection.
```
**④ 鏡のアップ（4.5秒）**
```
Close-up of the same woman's reflection in the mirror. Her fingers stop at her
parting, she lowers her hand and lets out a small sigh, gazing at herself with a
quiet, wistful expression. Slow push-in.
```

ネガティブ（指定できるモデルの場合）：`bald, wig, exaggerated hair loss, distorted hands, extra fingers, young woman, western face, text, watermark`

> 薄毛表現は「ほんの少し分け目が気になる」程度に抑えるのがポイント。強く出すと不安を煽る表現になり、広告審査（Meta）でも不利です。

## 4. 編集の書き出し

素材をこのフォルダの `clips/` に置き、`./build_reel.sh` を実行すると、テロップ入りの `reel_final.mp4` が書き出されます。

```
clips/01_cafe.mp4  02_phone.mp4  03_mirror.mp4  04_mirror_close.mp4   ← AI生成
clips/05_treatment.mp4  06_finish.mp4  07_logo.mp4                     ← 施術の実写
narration.mp3（任意） bgm.mp3（任意）
```

各素材は自動で9:16にトリミングされ、上の表の秒数に切りそろえられます。テロップの位置・文字は `subtitles.ass` を編集してください。

## 5. 広告表現の注意（薬機法・あはき法）

- エステの施術で「発毛」「育毛効果」「薄毛が治る」等の効果をうたうのは NG になりやすい表現です。
- ナレーションの「大人の育毛ケア」は、投稿文やテロップで **「頭皮環境を整えるケア」** などの補足を入れると安全です。
- ビフォーアフター写真の使用、「必ず」「〇回で」等の断定表現は避けてください。

## 6. 今回の制作メモ（2026-12-04）

- AI映像①〜④：Kling（人物基準画像 → kling-image-v4_0 で各シーン画像 → kling-video-v3_0_turbo で動画化）。無料プランのため右下に「KlingAI」、左上に「AI」の透かしあり。
- 実写⑤〜⑦：サロン提供の施術動画から切り出し
  - ⑤ 頭頂部への施術（真上から）… 素材3の 0:03〜
  - ⑥ 横からの施術 … 素材1の 0:03〜
  - ⑦ 締めのコピー背景 … 素材3の 0:49〜
- 声・BGMなし（テロップのみ）。テロップは IPA明朝。「昔は髪が多いことが〜」は削除。
- 文字なし版: `NO_SUBS=1 OUT=reel_no_text.mp4 ./build_reel.sh`
- 動画ファイル（clips/・reel_final.mp4）はサイズが大きくお客様の映像を含むため、リポジトリには含めていません。
