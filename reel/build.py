import subprocess, os, glob, sys
from PIL import Image, ImageFilter

SALON = os.environ.get("SALON", "MUNI")
BOOK = os.environ.get("BOOK", "ご予約・ご相談はプロフィールのリンクから")
S = "/tmp/claude-0/s/531160220645/scratchpad"
U = "/root/.claude/uploads/ebc2d9dd-c21b-5dbe-98d6-fb4dc2a3076c"
OUT = sys.argv[1]
W = os.path.join(S, "work"); os.makedirs(W, exist_ok=True)
src = {k: glob.glob(f"{U}/{p}-*.mp4")[0] for k, p in
       dict(A="db391fce", B="cbd967a2", C="6094073e", D="33683c18").items()}
FONT = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Medium.ttc"
FONT_B = "/usr/share/fonts/opentype/noto/NotoSerifCJK-SemiBold.ttc"
IVORY = "0xFFF8EC"

def run(cmd):
    subprocess.run(cmd, check=True)

# (source, start, dur, crop_x for 1280x720 sources or None, pan direction)
shots = [  # all windows chosen from low-shake sections, no faces
    ("D", 50.6, 3.0, None, 1, 0.8),  # 0-3   頭皮・分け目アップ
    ("D", 40.5, 3.0, None, -1),      # 3-6   髪をかき分ける
    ("C", 20.5, 3.0, 400, 1),        # 6-9   頭頂部アップ
    ("C", 0.1, 3.0, 300, -1),        # 9-12  施術前の頭皮
    ("D", 9.0, 2.0, None, 1),        # 12-14 機械を使った施術
    ("B", 14.0, 2.0, None, -1),      # 14-16
    ("C", 25.0, 2.0, 380, 1),        # 16-18 丁寧な施術
    ("B", 16.5, 2.0, None, -1),      # 18-20
    ("B", 23.0, 2.5, None, 1),       # 20-22.5 少し引き
    ("D", 31.0, 2.5, None, -1),      # 22.5-25
]
grade = "eq=brightness=0.02:contrast=1.02:saturation=0.93,colorbalance=rs=0.03:gs=0.01:bs=-0.03"
parts = []
for i, (k, ss, d, cx, dirn, *sp) in enumerate(shots):
    sp = sp[0] if sp else 1.0
    pre = f"crop=405:720:{cx}:0," if cx is not None else ""
    xexpr = f"(iw-1080)*t/{d}" if dirn > 0 else f"(iw-1080)*(1-t/{d})"
    vf = f"setpts=PTS/{sp},{pre}deshake=edge=mirror,scale=1146:2038:flags=lanczos,crop=1080:1920:'{xexpr}':'(ih-1920)/2',{grade},fps=30,setsar=1"
    if i == 0:
        vf += ",fade=in:st=0:d=0.6"
    if i == len(shots) - 1:
        vf += f",fade=out:st={d-0.45}:d=0.45"
    p = f"{W}/s{i:02d}.mp4"
    run(["ffmpeg", "-v", "error", "-y", "-ss", str(ss), "-i", src[k], "-t", str(d), "-an",
         "-vf", vf, "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p", p])
    parts.append(p)

# end card: blurred, warm, soft still from the clean parting shot
run(["ffmpeg", "-v", "error", "-y", "-ss", "49.5", "-i", src["D"], "-frames:v", "1", f"{W}/still.png"])
im = Image.open(f"{W}/still.png").convert("RGB").resize((1080, 1920), Image.LANCZOS)
im = im.filter(ImageFilter.GaussianBlur(28))
tint = Image.new("RGB", im.size, (70, 55, 45))
im = Image.blend(im, tint, 0.45)
im.save(f"{W}/endbg.png")
p = f"{W}/s99.mp4"
run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-i", f"{W}/endbg.png", "-t", "5",
     "-vf", "fps=30,format=yuv420p,fade=in:st=0:d=0.6,setsar=1", "-c:v", "libx264", "-preset", "fast",
     "-crf", "16", p])
parts.append(p)

with open(f"{W}/list.txt", "w") as f:
    for p in parts:
        f.write(f"file '{p}'\n")
run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", f"{W}/list.txt",
     "-c", "copy", f"{W}/cut.mp4"])

# ---- captions: brush-style handwritten font, white, slightly slanted, centered ----
from PIL import ImageDraw, ImageFont
CAPFONT = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"  # bold Mincho (index 0 = JP)
SHEAR = 0.0

def caption_png(path, lines, center_y):
    """lines: [(text, size)] -> full-frame transparent PNG"""
    lay = Image.new("RGBA", (1080, 1920), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    fitted = []
    for txt, size in lines:
        ft = ImageFont.truetype(CAPFONT, size, index=0)
        w = d.textlength(txt, font=ft)
        if w > 960:
            size = int(size * 960 / w); ft = ImageFont.truetype(CAPFONT, size, index=0)
        fitted.append((txt, size, ft))
    gap = 1.32
    tot = sum(s * gap for _, s, _ in fitted)
    y = center_y - tot / 2
    for txt, s, ft in fitted:
        d.text((540, y + s * gap / 2), txt, font=ft, fill=(255, 255, 255, 255), anchor="mm",
               stroke_width=0)
        y += s * gap
    # slant around the text block's center line
    lay = lay.transform(lay.size, Image.AFFINE, (1, SHEAR, -SHEAR * center_y, 0, 1, 0), Image.BICUBIC)
    a = lay.split()[3]
    shadow = a.filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * 0.55))
    out = Image.new("RGBA", lay.size, (0, 0, 0, 0))
    out.paste((25, 15, 10, 255), (0, 5), shadow)
    out.alpha_composite(lay)
    out.save(path)

CY = 900  # mid-screen, clear of Reels UI
caps = [
    (0.4, 2.95, [("年齢のせい", 180), ("だと諦めていませんか？", 84)], CY),
    (3.2, 5.9, [("最近、分け目が", 104), ("目立つようになった。", 104)], CY),
    (6.2, 8.9, [("髪のボリュームが", 104), ("減ってきた。", 104)], CY),
    (9.2, 11.9, [("年齢を重ねるとともに", 96), ("変化する髪や頭皮。", 96)], CY),
    (12.2, 15.9, [("だからこそ、", 96), ("今から始める", 96), ("頭皮ケアが大切です。", 96)], CY),
    (16.2, 19.9, [("健やかな髪を育むための", 90), ("頭皮環境づくり。", 90)], CY),
    (20.2, 24.7, [("何歳になっても、", 92), ("自分の髪に", 92), ("自信を持ってほしいから。", 92)], CY),
    (25.6, 30.0, [("諦める前に、", 104), ("まずはご相談ください。", 104)], 760),
    (26.4, 30.0, [(SALON, 130)], 1070),
    (26.9, 30.0, [(BOOK, 46)], 1230),
]
inputs, chain, prev = [], [], "[0:v]"
for i, (t0, t1, lines, cy) in enumerate(caps):
    p = f"{W}/cap{i}.png"
    caption_png(p, lines, cy)
    inputs += ["-loop", "1", "-t", f"{t1 - t0:.2f}", "-i", p]
    fd = 0.45 if t0 < 25 else 0.6
    chain.append(f"[{i+1}:v]format=rgba,fade=in:st=0:d={fd}:alpha=1,"
                 f"fade=out:st={t1 - t0 - fd:.2f}:d={fd}:alpha=1,setpts=PTS+{t0}/TB[c{i}]")
    chain.append(f"{prev}[c{i}]overlay=0:0:eof_action=pass[o{i}]")
    prev = f"[o{i}]"
vf = ";".join(chain) + f";{prev}fade=out:st=29.4:d=0.6[v]"
run(["ffmpeg", "-v", "error", "-y", "-i", f"{W}/cut.mp4", *inputs,
     "-filter_complex", vf, "-map", "[v]", "-an", "-t", "30", "-c:v", "libx264", "-preset", "medium",
     "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT])
print("done", OUT)
