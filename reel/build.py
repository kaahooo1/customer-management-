import subprocess, os, glob, sys
from PIL import Image, ImageFilter

SALON = os.environ.get("SALON", "サロン名")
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
shots = [
    ("D", 50.9, 3.0, None, 1, 0.7),   # 0-3   頭皮・分け目アップ
    ("D", 39.6, 3.0, None, -1),  # 3-6   髪をかき分ける
    ("C", 17.5, 3.0, 400, 1),    # 6-9   頭頂部アップ
    ("C", 0.3, 3.0, 300, -1),   # 9-12  施術前の頭皮
    ("D", 4.0, 2.0, None, 1),    # 12-14 機械を使った施術
    ("B", 2.3, 2.0, None, -1),   # 14-16
    ("A", 0.2, 2.0, 170, 1),     # 16-18 丁寧な施術
    ("B", 13.0, 2.0, None, -1),  # 18-20
    ("B", 0.3, 2.5, None, 1),    # 20-22.5 少し引き
    ("D", 0.3, 2.5, None, -1),   # 22.5-25
]
grade = "eq=brightness=0.02:contrast=1.02:saturation=0.93,colorbalance=rs=0.03:gs=0.01:bs=-0.03"
parts = []
for i, (k, ss, d, cx, dirn, *sp) in enumerate(shots):
    sp = sp[0] if sp else 1.0
    pre = f"crop=405:720:{cx}:0," if cx is not None else ""
    xexpr = f"(iw-1080)*t/{d}" if dirn > 0 else f"(iw-1080)*(1-t/{d})"
    vf = f"setpts=PTS/{sp},{pre}scale=1146:2038:flags=lanczos,crop=1080:1920:'{xexpr}':'(ih-1920)/2',{grade},fps=30,setsar=1"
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

# bottom gradient for legibility (only under captions, not end card)
g = Image.new("RGBA", (1080, 1920), (0, 0, 0, 0))
px = g.load()
for y in range(1920):
    a = 0
    if 950 <= y <= 1650:
        c = 1 - abs(y - 1300) / 350
        a = int(120 * max(0, c) ** 0.8)
    for x in range(1080):
        px[x, y] = (20, 12, 8, a)
g.save(f"{W}/grad.png")

# captions: (start, end, [(text, size, font, y)])
L = lambda t, s=60, f=FONT: (t, s, f)
caps = [
    (0.4, 2.95, [L("年齢のせい", 118, FONT_B), L("だと諦めていませんか？", 64)]),
    (3.2, 5.9, [L("最近、分け目が"), L("目立つようになった。")]),
    (6.2, 8.9, [L("髪のボリュームが"), L("減ってきた。")]),
    (9.2, 11.9, [L("年齢を重ねるとともに"), L("変化する髪や頭皮。")]),
    (12.2, 15.9, [L("だからこそ、"), L("今から始める頭皮ケアが"), L("大切です。")]),
    (16.2, 19.9, [L("健やかな髪を育むための"), L("頭皮環境づくり。")]),
    (20.2, 24.7, [L("何歳になっても、"), L("自分の髪に"), L("自信を持ってほしいから。")]),
]
end = (25.6, 30.0, [L("諦める前に、", 66), L("まずはご相談ください。", 66)])

filters = []
def add(t0, t1, lines, center_y, gap=1.45, fade=0.45):
    tot = sum(s * gap for _, s, _ in lines)
    y = center_y - tot / 2
    alpha = (f"if(lt(t,{t0}),0,if(lt(t,{t0+fade}),(t-{t0})/{fade},"
             f"if(lt(t,{t1-fade}),1,if(lt(t,{t1}),({t1}-t)/{fade},0))))")
    for i, (txt, size, font) in enumerate(lines):
        tf = f"{W}/t_{len(filters)}.txt"
        open(tf, "w", encoding="utf-8").write(txt)
        filters.append(
            f"drawtext=fontfile={font}:textfile={tf}:fontsize={size}:fontcolor={IVORY}:"
            f"shadowcolor=0x000000@0.55:shadowx=0:shadowy=3:"
            f"x=(w-text_w)/2:y={int(y + (size*gap - size)/2)}:alpha='{alpha}':enable='between(t,{t0},{t1})'")
        y += size * gap

for t0, t1, lines in caps:
    add(t0, t1, lines, 1300)
add(end[0], end[1], end[2], 820, fade=0.6)
add(26.4, 30.0, [L("─  " + SALON + "  ─", 56, FONT_B)], 1080, fade=0.6)
add(26.9, 30.0, [L(BOOK, 38)], 1200, fade=0.6)

vf = f"[0:v][1:v]overlay=0:0:enable='lt(t,25)'[b];[b]" + ",".join(filters) + ",fade=out:st=29.4:d=0.6[v]"
run(["python3", f"{S}/bgm.py", f"{W}/bgm.wav"])
run(["ffmpeg", "-v", "error", "-y", "-i", f"{W}/cut.mp4", "-loop", "1", "-i", f"{W}/grad.png",
     "-i", f"{W}/bgm.wav", "-filter_complex", vf + ";[2:a]volume=0.9,afade=out:st=28:d=2[a]",
     "-map", "[v]", "-map", "[a]", "-t", "30", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
     "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", OUT])
print("done", OUT)
