"""RE-MIX 拍照打卡手拿板（A3）產生器。

輸出單位為 mm。成品尺寸 297 x 420 mm，四邊各加 3 mm 出血。
中央的「鏤空窗」是拍照時露出臉的區域，印刷時沿洋紅色刀模線裁掉。

用法：python3 build_svg.py  ->  產生 board.svg（含刀模線）與 board_nocut.svg
"""
import math
import random

W, H, BLEED = 297.0, 420.0, 3.0

# ---- 配色（取自策展論述展板）----
BLUE_DEEP = "#4C66B3"
BLUE = "#5A79C8"
BLUE_LIGHT = "#8C9ED6"
LAVENDER = "#B7BDE6"
NAVY = "#2B3170"
YELLOW = "#F2C14E"
CREAM = "#F3EDDC"
PALE = "#DCE2F5"
CUT = "#EC008C"  # 刀模線

# ---- 版面 ----
WIN = dict(x=56.0, y=64.0, w=185.0, h=222.0, r=7.0)  # 鏤空窗
CARD = dict(x=18.0, y=298.0, w=261.0, h=112.0, r=4.0, chamfer=16.0)

rnd = random.Random(1804)  # 1804：提花織布機誕生的年份
out = []


def add(s):
    out.append(s)


def f(v):
    return f"{v:.2f}".rstrip("0").rstrip(".")


# ------------------------------------------------------------------ 背景
def background():
    add(f"""
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="{BLUE_LIGHT}"/>
      <stop offset="0.45" stop-color="{BLUE}"/>
      <stop offset="1" stop-color="{BLUE_DEEP}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.12" cy="0.55" r="0.6">
      <stop offset="0" stop-color="#A9B8E6" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#A9B8E6" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3A4290"/>
      <stop offset="1" stop-color="{NAVY}"/>
    </linearGradient>
  </defs>
  <rect x="{-BLEED}" y="{-BLEED}" width="{W + 2 * BLEED}" height="{H + 2 * BLEED}" fill="url(#bg)"/>
  <rect x="{-BLEED}" y="{-BLEED}" width="{W + 2 * BLEED}" height="{H + 2 * BLEED}" fill="url(#glow)"/>""")


def binary_waves():
    """0 與 1 組成的數位波浪（呼應展板右下角）。"""
    add('<g font-family="DejaVu Sans Mono" font-weight="bold">')
    waves = [
        # base_y, amp, wavelength, phase, color, size, step, opacity
        (404, 9, 210, 0.0, YELLOW, 2.6, 2.3, 0.95),
        (410, 7, 170, 1.4, PALE, 2.3, 2.1, 0.75),
        (416, 6, 240, 2.6, YELLOW, 2.2, 2.0, 0.6),
        (398, 11, 260, 3.6, PALE, 2.0, 1.9, 0.45),
        (421, 5, 150, 0.8, LAVENDER, 2.0, 1.9, 0.6),
    ]
    for base, amp, lam, ph, col, size, step, op in waves:
        x = -BLEED
        while x < W + BLEED:
            y = base + amp * math.sin(2 * math.pi * x / lam + ph)
            dy = amp * 2 * math.pi / lam * math.cos(2 * math.pi * x / lam + ph)
            ang = math.degrees(math.atan(dy))
            ch = rnd.choice("01")
            o = op * rnd.uniform(0.55, 1)
            add(f'<text x="{f(x)}" y="{f(y)}" font-size="{size}" fill="{col}" '
                f'fill-opacity="{f(o)}" transform="rotate({f(ang)} {f(x)} {f(y)})">{ch}</text>')
            x += step
    # 左右側邊上升的細碎數字
    for side_x0, side_x1 in ((-BLEED, 16), (281, W + BLEED)):
        for _ in range(130):
            x = rnd.uniform(side_x0, side_x1)
            y = rnd.uniform(60, 300)
            o = rnd.uniform(0.25, 0.75) * (y - 40) / 260
            col = rnd.choice((PALE, PALE, YELLOW))
            add(f'<text x="{f(x)}" y="{f(y)}" font-size="2.1" fill="{col}" '
                f'fill-opacity="{f(o)}">{rnd.choice("01")}</text>')
    add("</g>")


# ------------------------------------------------------------------ 十字繡飾帶
DIAMOND = [
    "....#....",
    "...#.#...",
    "..#.#.#..",
    ".#.###.#.",
    "#.##.##.#",
    ".#.###.#.",
    "..#.#.#..",
    "...#.#...",
    "....#....",
]
SMALL = [
    "#...#",
    ".#.#.",
    "..#..",
    ".#.#.",
    "#...#",
]


def pixel_motif(pattern, cx, cy, cell, color):
    rows, cols = len(pattern), len(pattern[0])
    x0 = cx - cols * cell / 2
    y0 = cy - rows * cell / 2
    for r, line in enumerate(pattern):
        for c, ch in enumerate(line):
            if ch == "#":
                add(f'<rect x="{f(x0 + c * cell + 0.08)}" y="{f(y0 + r * cell + 0.08)}" '
                    f'width="{f(cell - 0.16)}" height="{f(cell - 0.16)}" fill="{color}"/>')


def cross_marks(y, x0, x1, step=2.6, size=0.75, color=LAVENDER, op=0.75):
    x = x0
    d = []
    while x <= x1:
        d.append(f"M{f(x - size)} {f(y - size)}L{f(x + size)} {f(y + size)}"
                 f"M{f(x + size)} {f(y - size)}L{f(x - size)} {f(y + size)}")
        x += step
    add(f'<path d="{"".join(d)}" stroke="{color}" stroke-opacity="{op}" stroke-width="0.35" fill="none"/>')


def stitch_band(cy, x0, x1, cell=1.05):
    cross_marks(cy - 8.2, x0, x1)
    cross_marks(cy + 8.2, x0, x1)
    add(f'<line x1="{f(x0)}" y1="{f(cy)}" x2="{f(x1)}" y2="{f(cy)}" stroke="{YELLOW}" stroke-width="0.55"/>')
    period = 30.0
    n = int((x1 - x0) // period)
    start = (x0 + x1) / 2 - n * period / 2
    for i in range(n + 1):
        x = start + i * period
        pixel_motif(DIAMOND, x, cy, cell, YELLOW)
        if i < n:
            pixel_motif(SMALL, x + period / 2, cy, cell * 0.85, YELLOW)


# ------------------------------------------------------------------ 織布機
def loom():
    # 陰影
    add(f'<g fill="#1E2358" fill-opacity="0.28">'
        f'<rect x="16" y="33" width="269" height="12" rx="2"/>'
        f'<rect x="20.5" y="44" width="8" height="256"/>'
        f'<rect x="270.5" y="44" width="8" height="256"/></g>')
    # 立柱
    add(f'<rect x="18" y="40" width="8" height="260" fill="{NAVY}"/>')
    add(f'<rect x="271" y="40" width="8" height="260" fill="{NAVY}"/>')
    add(f'<rect x="19.2" y="40" width="1.4" height="260" fill="#4750A0"/>')
    add(f'<rect x="272.2" y="40" width="1.4" height="260" fill="#4750A0"/>')
    # 上橫樑
    add(f'<rect x="13" y="30" width="271" height="12" rx="1.8" fill="url(#beam)"/>')
    add(f'<rect x="13" y="30" width="271" height="1.6" rx="0.8" fill="#5560B5"/>')
    # 吊線（經線吊鉤）
    d = []
    x = 32.0
    while x <= 265.0:
        d.append(f"M{f(x)} 42V54.5")
        x += 4.6
    add(f'<path d="{"".join(d)}" stroke="{PALE}" stroke-width="0.45"/>')
    # 布軸
    add(f'<rect x="27" y="53.5" width="243" height="4.5" rx="2.25" fill="{CREAM}"/>')
    add(f'<rect x="27" y="56.6" width="243" height="1.4" rx="0.7" fill="#D9CFB4"/>')
    # 布卷（右端，呈現捲起的布）
    add(f'<g transform="translate(35 52.5)">'
        f'<circle r="6.2" fill="{CREAM}" stroke="#D9CFB4" stroke-width="0.5"/>'
        f'<circle r="4.3" fill="none" stroke="#D9CFB4" stroke-width="0.45"/>'
        f'<circle r="2.5" fill="none" stroke="#D9CFB4" stroke-width="0.45"/>'
        f'<circle r="0.9" fill="#D9CFB4"/></g>')


def drape(x0, x1, mirror):
    """垂墜的經線布條：像被綁起的布幕，於中段收束、下方散開。"""
    colors = [CREAM, LAVENDER, YELLOW, NAVY, CREAM, "#7F93D6", YELLOW]
    n = len(colors)
    full = x1 - x0
    top, tie, bottom = 58.0, 168.0, 291.0

    def width(y):
        if y <= tie:
            t = (y - top) / (tie - top)
            return full - (full - 7.5) * (1 - math.cos(t * math.pi / 2))
        t = (y - tie) / (bottom - tie)
        return 7.5 + (full - 7.5) * math.sin(t * math.pi / 2) ** 1.3

    def xpos(u, y):
        w = width(y)
        sway = 0.8 * math.sin(y / 9.0 + u * 3)
        return (x1 - u * w if mirror else x0 + u * w) + sway * (w / full)

    ends = [bottom - rnd.uniform(0, 7) for _ in range(n)]
    steps = 70
    for i, col in enumerate(colors):
        u0, u1 = i / n, (i + 1) / n + 0.01
        end = ends[i]
        ys = [top + (end - top) * k / steps for k in range(steps + 1)]
        left = [(xpos(u0, y), y) for y in ys]
        right = [(xpos(u1, y), y) for y in ys]
        path = "M" + " L".join(f"{f(px)} {f(py)}" for px, py in left)
        lx, ly = right[-1]
        rx, ry = left[-1]
        path += f" Q{f((lx + rx) / 2)} {f(ly + 2.4)} {f(lx)} {f(ly)}"
        path += " L" + " L".join(f"{f(px)} {f(py)}" for px, py in reversed(right)) + " Z"
        add(f'<path d="{path}" fill="{col}"/>')
        # 布紋細線
        mid = [(xpos((u0 + u1) / 2, y), y) for y in ys]
        add(f'<path d="M' + " L".join(f"{f(px)} {f(py)}" for px, py in mid) +
            f'" fill="none" stroke="#000" stroke-opacity="0.07" stroke-width="0.3"/>')
    # 布面上緣陰影
    add(f'<rect x="{f(x0)}" y="58" width="{f(full)}" height="2.5" fill="#000" fill-opacity="0.12"/>')
    # 綁帶（十字繡紋）
    bx = x0 - 1.5 if not mirror else x1 - 7.5 - 1.5
    add(f'<rect x="{f(bx)}" y="{f(tie - 3.5)}" width="10.5" height="7" rx="1.4" fill="{YELLOW}" '
        f'stroke="{NAVY}" stroke-width="0.5"/>')
    pixel_motif(SMALL, bx + 5.25, tie, 0.9, NAVY)


def window_frame():
    x, y, w, h, r = WIN["x"], WIN["y"], WIN["w"], WIN["h"], WIN["r"]
    # 米白邊框
    add(f'<rect x="{f(x - 6)}" y="{f(y - 6)}" width="{f(w + 12)}" height="{f(h + 12)}" '
        f'rx="{f(r + 6)}" fill="{CREAM}" stroke="{YELLOW}" stroke-width="1"/>')
    # 縫線
    add(f'<rect x="{f(x - 3)}" y="{f(y - 3)}" width="{f(w + 6)}" height="{f(h + 6)}" '
        f'rx="{f(r + 3)}" fill="none" stroke="{NAVY}" stroke-width="0.55" '
        f'stroke-dasharray="2.2 1.6" stroke-linecap="round"/>')
    pixel_motif(DIAMOND, x + w / 2, y - 3, 0.62, NAVY)
    pixel_motif(DIAMOND, x + w / 2, y + h + 3, 0.62, NAVY)
    # 左右打孔卡圓點
    for cx, cy in ((x - 3, y + h / 2), (x + w + 3, y + h / 2)):
        for k in range(-2, 3):
            fill = NAVY if k % 2 == 0 else BLUE
            add(f'<rect x="{f(cx - 1)}" y="{f(cy + k * 5 - 1.8)}" width="2" height="3.6" rx="1" fill="{fill}"/>')


def window_path():
    x, y, w, h, r = WIN["x"], WIN["y"], WIN["w"], WIN["h"], WIN["r"]
    return (f"M{f(x + r)} {f(y)}H{f(x + w - r)}A{f(r)} {f(r)} 0 0 1 {f(x + w)} {f(y + r)}"
            f"V{f(y + h - r)}A{f(r)} {f(r)} 0 0 1 {f(x + w - r)} {f(y + h)}"
            f"H{f(x + r)}A{f(r)} {f(r)} 0 0 1 {f(x)} {f(y + h - r)}"
            f"V{f(y + r)}A{f(r)} {f(r)} 0 0 1 {f(x + r)} {f(y)}Z")


# ------------------------------------------------------------------ 打卡貼紙
def sticker():
    add(f'<g transform="translate(259 41) rotate(10)">')
    add(f'<circle r="15.5" fill="#1E2358" fill-opacity="0.3" cx="1" cy="1.6"/>')
    add(f'<circle r="15.5" fill="{YELLOW}"/>')
    add(f'<circle r="13.4" fill="none" stroke="{NAVY}" stroke-width="0.5" stroke-dasharray="1.2 1.2"/>')
    add(f'<g font-family="Noto Sans CJK TC" text-anchor="middle" fill="{NAVY}">'
        f'<text y="-4.8" font-size="3.4" font-weight="bold" letter-spacing="0.6">一起來</text>'
        f'<text y="2.6" font-size="6.2" font-weight="900" font-family="DejaVu Sans Mono" letter-spacing="-0.3">RE-MIX</text>'
        f'<text y="8.6" font-size="3.2" font-weight="bold" letter-spacing="0.5">拍張照吧！</text></g>')
    add("</g>")


# ------------------------------------------------------------------ 點陣字 RE-MIX
GLYPHS = {
    "R": ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
    "E": ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
    "-": ["...", "...", "...", "###", "...", "...", "..."],
    "M": ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
    "I": ["###", ".#.", ".#.", ".#.", ".#.", ".#.", "###"],
    "X": ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
}


def dot_title(text, cx, top, pitch):
    cols = []
    for i, ch in enumerate(text):
        g = GLYPHS[ch]
        for c in range(len(g[0])):
            cols.append([g[r][c] for r in range(7)])
        if i < len(text) - 1:
            cols.append(["."] * 7)
    x0 = cx - (len(cols) - 1) * pitch / 2
    rad = pitch * 0.36
    for c, col in enumerate(cols):
        for r, v in enumerate(col):
            x, y = x0 + c * pitch, top + r * pitch
            if v == "#":
                roll = rnd.random()
                if roll < 0.16:
                    add(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(rad)}" fill="{YELLOW}" '
                        f'stroke="{NAVY}" stroke-width="0.6"/>')
                elif roll < 0.32:
                    add(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(rad)}" fill="{BLUE}"/>')
                else:
                    add(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(rad)}" fill="{NAVY}"/>')
            else:
                add(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(rad * 0.55)}" fill="{LAVENDER}" fill-opacity="0.45"/>')


# ------------------------------------------------------------------ 下方卡片
def card():
    x, y, w, h, r, c = (CARD[k] for k in ("x", "y", "w", "h", "r", "chamfer"))
    path = (f"M{f(x + c)} {f(y)}H{f(x + w - r)}Q{f(x + w)} {f(y)} {f(x + w)} {f(y + r)}"
            f"V{f(y + h - r)}Q{f(x + w)} {f(y + h)} {f(x + w - r)} {f(y + h)}"
            f"H{f(x + r)}Q{f(x)} {f(y + h)} {f(x)} {f(y + h - r)}V{f(y + c)}Z")
    add(f'<path d="{path}" fill="#1E2358" fill-opacity="0.3" transform="translate(1.5 2)"/>')
    add(f'<path d="{path}" fill="{CREAM}" stroke="{YELLOW}" stroke-width="1.1"/>')
    # 上緣藍線＋打孔卡列
    add(f'<line x1="{f(x + c + 4)}" y1="{f(y + 5)}" x2="{f(x + w - 8)}" y2="{f(y + 5)}" '
        f'stroke="{BLUE}" stroke-width="0.8"/>')
    px = x + c + 4
    i = 0
    while px < x + w - 10:
        filled = rnd.random() < 0.42
        if filled:
            add(f'<rect x="{f(px)}" y="{f(y + 8)}" width="2.2" height="4.4" rx="1.1" fill="{BLUE}"/>')
        else:
            add(f'<rect x="{f(px + 0.2)}" y="{f(y + 8.2)}" width="1.8" height="4" rx="0.9" fill="none" '
                f'stroke="#B9B39E" stroke-width="0.35"/>')
        px += 4.0
        i += 1
    # 左側點線
    for k in range(13):
        yy = y + 22 + k * 5.6
        big = k % 3 == 0
        add(f'<circle cx="{f(x + 7)}" cy="{f(yy)}" r="{0.75 if big else 0.5}" '
            f'fill="{BLUE if big else "#B9B39E"}"/>')
    for k in range(13):
        yy = y + 22 + k * 5.6
        big = k % 3 == 1
        add(f'<circle cx="{f(x + w - 7)}" cy="{f(yy)}" r="{0.75 if big else 0.5}" '
            f'fill="{BLUE if big else "#B9B39E"}"/>')

    dot_title("RE-MIX", W / 2, y + 24, 6.1)

    add(f'<text x="{f(W / 2)}" y="{f(y + 80)}" text-anchor="middle" font-family="Noto Sans CJK TC" '
        f'font-weight="bold" font-size="9.4" letter-spacing="1.4" fill="{NAVY}">編織數位時代的創造與想像</text>')
    # 分隔：十字小點線
    lx0, lx1 = W / 2 - 62, W / 2 + 62
    d = []
    xx = lx0
    while xx <= lx1:
        d.append(f"M{f(xx - 0.55)} {f(y + 86.5)}h1.1")
        xx += 2.4
    add(f'<path d="{"".join(d)}" stroke="{BLUE}" stroke-width="0.6" stroke-linecap="round"/>')
    pixel_motif(SMALL, W / 2, y + 86.5, 0.7, YELLOW)
    add(f'<text x="{f(W / 2)}" y="{f(y + 98)}" text-anchor="middle" font-family="Noto Sans CJK TC" '
        f'font-weight="bold" font-size="6.2" letter-spacing="2.4" fill="{NAVY}">中央大學通識中心</text>')


# ------------------------------------------------------------------ 組合
def build(with_cut):
    out.clear()
    rnd.seed(1804)
    tw, th = W + 2 * BLEED, H + 2 * BLEED
    add(f'<svg xmlns="http://www.w3.org/2000/svg" width="{f(tw)}mm" height="{f(th)}mm" '
        f'viewBox="0 0 {f(tw)} {f(th)}">')
    add(f'<title>RE-MIX 拍照打卡手拿板 A3</title>')
    add(f'<defs><mask id="hole" maskUnits="userSpaceOnUse" x="{-BLEED}" y="{-BLEED}" '
        f'width="{tw}" height="{th}"><rect x="{-BLEED}" y="{-BLEED}" width="{tw}" height="{th}" fill="#fff"/>'
        f'<path d="{window_path()}" fill="#000"/></mask></defs>')
    add(f'<g transform="translate({BLEED} {BLEED})">')
    add('<g mask="url(#hole)">')
    background()
    binary_waves()
    stitch_band(17.5, 8, W - 8)
    loom()
    drape(27.5, 49.5, mirror=False)
    drape(247.5, 269.5, mirror=True)
    window_frame()
    card()
    sticker()
    add("</g>")
    if with_cut:
        add(f'<path id="cutline" d="{window_path()}" fill="none" stroke="{CUT}" stroke-width="0.25"/>')
    add("</g></svg>")
    return "\n".join(out)


if __name__ == "__main__":
    import pathlib
    here = pathlib.Path(__file__).parent
    (here / "board.svg").write_text(build(True), encoding="utf-8")
    (here / "board_nocut.svg").write_text(build(False), encoding="utf-8")
    print("ok")
