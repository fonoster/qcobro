"""The widget's images. Standard library only: drawn by hand, so it needs nothing but python3.

  compact(n)            42 -> "42", 900 -> "900", 5000 -> "5k", 1200000 -> "1.2M"
  pill_b64(text, dark)  the menu bar pill: the Q mark and the text cut out, with or without the red dot
  mark_b64(dark)        the Q mark alone
  spark_b64(values)     the 14-day chart

The pill mirrors Fonoster's: its square corner is on the right, like the tail of the Q.
All at 144 dpi, so 2x on Retina. The design is designs/widget.pen.
"""
import base64
import struct
import zlib

H = 36            # pixels; 18 points on a Retina display
RADIUS = 16       # 18.3 / 41 of the height
SCALE = 2         # pixels per font dot
MARK = 20         # the Q mark, 10 points
MARK_GAP = 8
PAD = 10
PAD_RIGHT = 12
GREEN = bytes([0x39, 0xE1, 0x9E])  # the console's accent
SS = 4            # supersampling per axis, for smooth pill edges
# The red dot: 7pt, its top-left 4pt into the pill, aligned to its top.
DOT = 14
DOT_OVERLAP = 8
INK_DARK_BAR = bytes([0xFF, 0xFF, 0xFF])
INK_LIGHT_BAR = bytes([0x25, 0x25, 0x25])
DOT_DARK_BAR = bytes([0xFF, 0x45, 0x3A])
DOT_LIGHT_BAR = bytes([0xFF, 0x3B, 0x30])

# 5x7 dots per glyph, one string per row ('#' = dot).
FONT = {
    "0": "01110 10001 10011 10101 11001 10001 01110",
    "1": "00100 01100 00100 00100 00100 00100 01110",
    "2": "01110 10001 00001 00010 00100 01000 11111",
    "3": "11110 00001 00001 01110 00001 00001 11110",
    "4": "00010 00110 01010 10010 11111 00010 00010",
    "5": "11111 10000 11110 00001 00001 10001 01110",
    "6": "00110 01000 10000 11110 10001 10001 01110",
    "7": "11111 00001 00010 00100 01000 01000 01000",
    "8": "01110 10001 10001 01110 10001 10001 01110",
    "9": "01110 10001 10001 01111 00001 00010 01100",
    "k": "10000 10000 10010 10100 11000 10100 10010",
    "M": "10001 11011 10101 10101 10001 10001 10001",
    "B": "11110 10001 10001 11110 10001 10001 11110",
    ".": "00000 00000 00000 00000 00000 01100 01100",
    "%": "11001 11010 00010 00100 01000 01011 10011",
    " ": "00000 00000 00000 00000 00000 00000 00000",
    "-": "00000 00000 00000 11111 00000 00000 00000",
}


def compact(n):
    """Whole number up to 900, then 1 decimal under 10 and none above: 5k, 1.2M, 950k, 3B."""
    n = int(n)
    if n <= 900:
        return str(max(n, 0))
    value, unit = n, 0
    units = ["", "k", "M", "B", "T"]
    while unit < len(units) - 1:
        value, unit = value / 1000.0, unit + 1
        tenths = int(value * 10 + 0.5)
        if tenths >= 10000 and unit < len(units) - 1:
            continue  # 999,999 rounds up to 1000k: say 1M instead
        if tenths < 100:
            text = "%d.%d" % divmod(tenths, 10)
            if text.endswith(".0"):
                text = text[:-2]
            return text + units[unit]
        if int(value + 0.5) < 1000 or unit == len(units) - 1:
            return "%d%s" % (int(value + 0.5), units[unit])
    return "9999T"


def _text_mask(text):
    """Rows of booleans for `text`, SCALE pixels per dot, 1 dot of space between glyphs."""
    glyphs = [FONT.get(ch, FONT["-"]).split() for ch in text]
    rows = []
    for y in range(7):
        row = []
        for i, g in enumerate(glyphs):
            row += [c == "1" for c in g[y]] + ([False] if i < len(glyphs) - 1 else [])
        rows.append(row)
    return [[v for v in r for _ in range(SCALE)] for r in rows for _ in range(SCALE)]


def _inside(x, y, w):
    """Is the point (x, y) inside the pill? Square bottom-right corner, round on the other three."""
    r = RADIUS
    if x < 0 or y < 0 or x > w or y > H:
        return False
    cx = r if x < r else (w - r if x > w - r else None)
    cy = r if y < r else (H - r if y > H - r else None)
    if cx is None or cy is None:
        return True
    if x > w - r and y > H - r:  # bottom-right stays square, as the Q's tail
        return True
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def _chunk(kind, body):
    return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))


def _in_q(x, y, left, top, size):
    """Is the point inside the Q mark (mods/webapp/public/favicon.svg) of this size at (left, top)?"""
    u, v = (x - left) * 20 / size + 2, (y - top) * 20 / size + 2  # the mark's own 2..22 box
    d = (u - 12) ** 2 + (v - 12) ** 2
    if d < 25:
        return False
    return d <= 100 or (12 <= u <= 22 and 12 <= v <= 22)


def _png(w, h, raw):
    return base64.b64encode(
        b"\x89PNG\r\n\x1a\n"
        + _chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
        + _chunk(b"pHYs", struct.pack(">IIB", 5669, 5669, 1))  # 144 dpi
        + _chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + _chunk(b"IEND", b"")).decode("ascii")


def _samples(x, y):
    return [(x + (i + 0.5) / SS, y + (j + 0.5) / SS) for i in range(SS) for j in range(SS)]


def pill_b64(text, dark, dot=False):
    """The pill with the Q mark and the text cut out of it: (base64 PNG, is it a template image).

    Without the dot it is a template, which macOS recolors. The red dot can't exist on one, so with
    it the pill is drawn for a dark or a light menu bar.
    """
    ink = (INK_DARK_BAR if dark else INK_LIGHT_BAR) if dot else b"\xff\xff\xff"
    red = DOT_DARK_BAR if dark else DOT_LIGHT_BAR
    mask = _text_mask(text)
    mw, mh = len(mask[0]), len(mask)
    ox, oy = PAD + MARK + MARK_GAP, (H - mh) // 2
    w = ox + mw + PAD_RIGHT
    total = w + (DOT - DOT_OVERLAP if dot else 0)
    cx, cy, r = w - DOT_OVERLAP + DOT / 2, DOT / 2, DOT / 2
    raw = bytearray()
    for y in range(H):
        raw.append(0)
        for x in range(total):
            points = _samples(x, y)
            on_dot = sum((a - cx) ** 2 + (b - cy) ** 2 <= r * r for a, b in points) if dot else 0
            if on_dot:
                raw += red + bytes([on_dot * 255 // (SS * SS)])
                continue
            my, mx = y - oy, x - ox
            if 0 <= my < mh and 0 <= mx < mw and mask[my][mx]:
                raw += ink + b"\x00"
                continue
            hits = sum(_inside(a, b, w) and not _in_q(a, b, PAD, (H - MARK) / 2, MARK) for a, b in points)
            raw += ink + bytes([hits * 255 // (SS * SS)])
    return _png(total, H, raw), not dot


def mark_b64(dark, size=40, pad=0):
    """The Q mark on its own. `pad` is empty space above and below it, part of the image because a
    SwiftBar line has no padding of its own."""
    ink = INK_DARK_BAR if dark else INK_LIGHT_BAR
    raw = bytearray()
    for y in range(size + 2 * pad):
        raw.append(0)
        for x in range(size):
            raw += ink + bytes([sum(_in_q(a, b, 0, pad, size) for a, b in _samples(x, y)) * 255 // (SS * SS)])
    return _png(size, size + 2 * pad, raw)


def spark_b64(values, bar=10, gap=6, height=52):  # designs/widget.pen: 5pt bars, 3pt gaps, 26pt tall
    """Small bar chart of the daily series in green: (base64 PNG, width pt, height pt)."""
    values = [max(int(v), 0) for v in values][-14:] or [0]
    top = max(values) or 1
    w = len(values) * bar + (len(values) - 1) * gap
    heights = [max(3, height * v // top) for v in values]
    raw = bytearray()
    for y in range(height):
        raw.append(0)
        for i, h in enumerate(heights):
            px = (GREEN + b"\xff") if y >= height - h else b"\0\0\0\0"
            raw += px * bar
            if i < len(heights) - 1:
                raw += b"\0\0\0\0" * gap
    return _png(w, height, raw), w // 2, height // 2
