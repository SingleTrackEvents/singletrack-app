# Minimal QR encoder (byte mode, error correction level M, versions 1-10), after Project Nayuki's reference design.
# python3 tools/qr.py "<url>" prints JSON: version, mask, two self-checks (rs_ok, format_ok) and the grid (1 = dark).
# Used for the race-day QR cards in docs/qr/. Scan every code with a phone before printing.
import sys, json
ECC = [None, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26]      # ECC codewords per block, level M
BLOCKS = [None, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5]              # blocks, level M

def raw_modules(v):
    r = (16 * v + 128) * v + 64
    if v >= 2:
        n = v // 7 + 2; r -= (25 * n - 10) * n - 55
        if v >= 7: r -= 36
    return r

def gmul(x, y):
    z = 0
    for i in reversed(range(8)):
        z = (z << 1) ^ ((z >> 7) * 0x11D); z ^= ((y >> i) & 1) * x
    return z

def rs_div(deg):
    res = [0] * (deg - 1) + [1]; root = 1
    for _ in range(deg):
        for j in range(deg):
            res[j] = gmul(res[j], root)
            if j + 1 < deg: res[j] ^= res[j + 1]
        root = gmul(root, 2)
    return res

def rs_rem(data, div):
    res = [0] * len(div)
    for b in data:
        f = b ^ res.pop(0); res.append(0)
        for i, c in enumerate(div): res[i] ^= gmul(c, f)
    return res

def align_pos(v):
    if v == 1: return []
    n = v // 7 + 2; size = v * 4 + 17
    step = (v * 8 + n * 3 + 5) // (n * 4 - 4) * 2
    return [6] + [size - 7 - i * step for i in range(n - 1)][::-1]

def format_bits(mask):
    data = (0 << 3) | mask   # level M = 0
    rem = data
    for _ in range(10): rem = (rem << 1) ^ ((rem >> 9) * 0x537)
    return ((data << 10) | rem) ^ 0x5412

def encode(text):
    b = text.encode()
    for v in range(1, 11):
        cap = (raw_modules(v) // 8 - ECC[v] * BLOCKS[v]) * 8
        if 4 + 8 + len(b) * 8 <= cap: break
    else: raise SystemExit('too long')
    bits = [0, 1, 0, 0] + [(len(b) >> i) & 1 for i in reversed(range(8))]
    for c in b: bits += [(c >> i) & 1 for i in reversed(range(8))]
    bits += [0] * min(4, cap - len(bits)); bits += [0] * (-len(bits) % 8)
    data = [int(''.join(map(str, bits[i:i + 8])), 2) for i in range(0, len(bits), 8)]
    pad = 0xEC
    while len(data) * 8 < cap: data.append(pad); pad ^= 0xEC ^ 0x11
    # blocks and interleave
    nb, el, raw = BLOCKS[v], ECC[v], raw_modules(v) // 8
    nshort = nb - raw % nb; slen = raw // nb; div = rs_div(el); blocks = []; k = 0
    for i in range(nb):
        d = data[k:k + slen - el + (0 if i < nshort else 1)]; k += len(d)
        e = rs_rem(d, div); blocks.append((d, e))
    full = [(d + ([0] if i < nshort else []) + e) for i, (d, e) in enumerate(blocks)]
    out = []
    for i in range(len(full[0])):
        for j, blk in enumerate(full):
            if i != slen - el or j >= nshort: out.append(blk[i])
    size = v * 4 + 17
    m = [[False] * size for _ in range(size)]; fn = [[False] * size for _ in range(size)]
    def put(x, y, d): m[y][x] = d; fn[y][x] = True
    for i in range(size): put(6, i, i % 2 == 0); put(i, 6, i % 2 == 0)
    for cx, cy in ((3, 3), (size - 4, 3), (3, size - 4)):
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                x, y = cx + dx, cy + dy
                if 0 <= x < size and 0 <= y < size: put(x, y, max(abs(dx), abs(dy)) not in (2, 4))
    ap = align_pos(v)
    for i in ap:
        for j in ap:
            if (i == 6 and j == 6) or (i == 6 and j == ap[-1]) or (i == ap[-1] and j == 6): continue
            for dy in range(-2, 3):
                for dx in range(-2, 3): put(i + dx, j + dy, max(abs(dx), abs(dy)) != 1)
    def draw_format(mask):
        f = format_bits(mask); bit = lambda i: (f >> i) & 1 == 1
        for i in range(6): put(8, i, bit(i))
        put(8, 7, bit(6)); put(8, 8, bit(7)); put(7, 8, bit(8))
        for i in range(9, 15): put(14 - i, 8, bit(i))
        for i in range(8): put(size - 1 - i, 8, bit(i))
        for i in range(8, 15): put(8, size - 15 + i, bit(i))
        put(8, size - 8, True)
    draw_format(0)
    if v >= 7:
        rem = v
        for _ in range(12): rem = (rem << 1) ^ ((rem >> 11) * 0x1F25)
        vb = v << 12 | rem
        for i in range(18):
            a, c = size - 11 + i % 3, i // 3; d = (vb >> i) & 1 == 1
            put(a, c, d); put(c, a, d)
    i = 0; right = size - 1
    while right >= 1:
        if right == 6: right = 5
        for vert in range(size):
            for j in range(2):
                x = right - j; up = ((right + 1) & 2) == 0; y = size - 1 - vert if up else vert
                if not fn[y][x] and i < len(out) * 8:
                    m[y][x] = (out[i >> 3] >> (7 - (i & 7))) & 1 == 1; i += 1
        right -= 2
    MASKS = [lambda x, y: (x + y) % 2 == 0, lambda x, y: y % 2 == 0, lambda x, y: x % 3 == 0, lambda x, y: (x + y) % 3 == 0,
             lambda x, y: (x // 3 + y // 2) % 2 == 0, lambda x, y: x * y % 2 + x * y % 3 == 0,
             lambda x, y: (x * y % 2 + x * y % 3) % 2 == 0, lambda x, y: ((x + y) % 2 + x * y % 3) % 2 == 0]
    def apply(k):
        for y in range(size):
            for x in range(size):
                if not fn[y][x] and MASKS[k](x, y): m[y][x] = not m[y][x]
    def penalty():
        p = 0
        for grid in (m, [list(r) for r in zip(*m)]):
            for row in grid:
                run = 1
                for a, c in zip(row, row[1:]):
                    if a == c: run += 1
                    else:
                        if run >= 5: p += run - 2
                        run = 1
                if run >= 5: p += run - 2
        for y in range(size - 1):
            for x in range(size - 1):
                if m[y][x] == m[y][x + 1] == m[y + 1][x] == m[y + 1][x + 1]: p += 3
        dark = sum(map(sum, m)); p += abs(dark * 20 - size * size * 10) // (size * size) * 10
        return p
    best = None
    for k in range(8):
        apply(k); draw_format(k); s = penalty()
        if best is None or s < best[0]: best = (s, k)
        apply(k)
    apply(best[1]); draw_format(best[1])
    return v, best[1], m, blocks

if __name__ == '__main__':
    v, mask, m, blocks = encode(sys.argv[1])
    # Check 1: each block's data + ECC is a valid Reed-Solomon codeword (zero at every root of the generator).
    def ev(poly, x):
        r = 0
        for c in poly: r = gmul(r, x) ^ c
        return r
    ok = True
    for d, e in blocks:
        cw = d + e; root = 1
        for _ in range(len(e)):
            if ev(cw, root) != 0: ok = False
            root = gmul(root, 2)
    # Check 2: format codes match the published table for level M.
    table = {0: '101010000010010', 1: '101000100100101', 2: '101111001111100', 3: '101101101001011',
             4: '100010111111001', 5: '100000011001110', 6: '100111110010111', 7: '100101010100000'}
    fmt = all(format(format_bits(k), '015b') == table[k] for k in range(8))
    print(json.dumps({'version': v, 'mask': mask, 'rs_ok': ok, 'format_ok': fmt, 'grid': [''.join('1' if c else '0' for c in r) for r in m]}))
