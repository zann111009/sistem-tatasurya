#!/usr/bin/env python3
"""Pembuat tekstur prosedural untuk Tata Surya (pengganti sementara peta NASA/USGS).

PENTING: hasilnya BUKAN citra misi. Pola umumnya (pita awan Jupiter, kawah Merkurius, granulasi
Matahari, dsb.) mengikuti ciri nyata tiap benda, tetapi bentuk benua Bumi dan letak kawah dikarang
oleh derau (noise). Untuk citra asli, unduh peta ekuirektangular dari solarsystemscope.com/textures
(CC BY 4.0) atau NASA/USGS dan timpa file dengan nama yang sama di public/assets/textures/.

Pemakaian:  python3 tools/gen_textures.py [nama ...]   (tanpa argumen = semua)
Butuh: numpy, Pillow.
"""
import os
import sys
import time

import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "assets", "textures")
os.makedirs(OUT, exist_ok=True)
TAU = 2 * np.pi


# ---------------------------------------------------------------- derau 3D (Perlin) ----
class Noise3:
    G = np.array([[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1],
                  [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]], np.float32)

    def __init__(self, seed):
        p = np.random.RandomState(seed).permutation(256).astype(np.int32)
        self.p = np.concatenate([p, p])

    @staticmethod
    def _fade(t):
        return t * t * t * (t * (t * 6 - 15) + 10)

    def __call__(self, x, y, z):
        p, G = self.p, self.G
        xi = np.floor(x).astype(np.int32)
        yi = np.floor(y).astype(np.int32)
        zi = np.floor(z).astype(np.int32)
        xf, yf, zf = x - xi, y - yi, z - zi
        u, v, w = self._fade(xf), self._fade(yf), self._fade(zf)
        X, Y, Z = xi & 255, yi & 255, zi & 255

        def corner(dx, dy, dz):
            h = p[p[p[X + dx] + Y + dy] + Z + dz] % 12
            g = G[h]
            return g[..., 0] * (xf - dx) + g[..., 1] * (yf - dy) + g[..., 2] * (zf - dz)

        def lerp(a, b, t):
            return a + t * (b - a)

        x00 = lerp(corner(0, 0, 0), corner(1, 0, 0), u)
        x10 = lerp(corner(0, 1, 0), corner(1, 1, 0), u)
        x01 = lerp(corner(0, 0, 1), corner(1, 0, 1), u)
        x11 = lerp(corner(0, 1, 1), corner(1, 1, 1), u)
        return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w).astype(np.float32)


def fbm(n, x, y, z, octaves=6, lac=2.0, gain=0.5):
    s = np.zeros_like(x, np.float32)
    a, f, norm = 1.0, 1.0, 0.0
    for _ in range(octaves):
        s += a * n(x * f, y * f, z * f)
        norm += a
        a *= gain
        f *= lac
    return s / norm


def ridged(n, x, y, z, octaves=5, lac=2.0, gain=0.5):
    s = np.zeros_like(x, np.float32)
    a, f, norm = 1.0, 1.0, 0.0
    for _ in range(octaves):
        s += a * (1.0 - np.abs(n(x * f, y * f, z * f)) * 1.6).clip(0, 1) ** 2
        norm += a
        a *= gain
        f *= lac
    return s / norm


def smoothstep(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def palette(t, stops):
    """t di [0,1] -> warna RGB lewat daftar (posisi, (r,g,b)) dengan interpolasi linear."""
    pos = np.array([s[0] for s in stops], np.float32)
    col = np.array([s[1] for s in stops], np.float32)
    t = np.clip(t, 0, 1)
    return np.stack([np.interp(t, pos, col[:, c]) for c in range(3)], axis=-1).astype(np.float32)


# ------------------------------------------------------------------- grid bola ----------
def sphere_chunks(W, H, chunks=8):
    rows = np.array_split(np.arange(H), chunks)
    for r in rows:
        v = (r + 0.5) / H
        lat = (np.pi / 2 - v * np.pi).astype(np.float32)[:, None] * np.ones((1, W), np.float32)
        lon = ((np.arange(W) + 0.5) / W * TAU - np.pi).astype(np.float32)[None, :] * np.ones((len(r), 1), np.float32)
        cl = np.cos(lat)
        yield r, (cl * np.cos(lon)).astype(np.float32), np.sin(lat).astype(np.float32), \
            (cl * np.sin(lon)).astype(np.float32), lat, lon


def render(fn, W, H, channels=3, chunks=8):
    out = np.zeros((H, W, channels) if channels > 1 else (H, W), np.float32)
    for r, x, y, z, lat, lon in sphere_chunks(W, H, chunks):
        out[r[0]: r[-1] + 1] = fn(x, y, z, lat, lon)
    return out


def save(name, arr, quality=90):
    a = np.clip(arr, 0, 1)
    if a.ndim == 2:
        a = np.repeat(a[..., None], 3, axis=2)
    img = Image.fromarray((a * 255 + 0.5).astype(np.uint8))
    path = os.path.join(OUT, name)
    if name.endswith(".png"):
        img.save(path, optimize=True)
    else:
        img.convert("RGB").save(path, quality=quality, optimize=True, progressive=True, subsampling=0)
    print(f"  -> {name}  {img.size[0]}x{img.size[1]}  {os.path.getsize(path) / 1e6:.2f} MB", flush=True)


# --------------------------------------------------------------------- kawah ----------
def craters(W, H, n, rmin_deg, rmax_deg, seed, depth=1.0):
    """Peta tinggi kawah: cekungan + bibir + selimut lontaran. Dilukis langsung di ruang ekuirektangular."""
    rs = np.random.RandomState(seed)
    h = np.zeros((H, W), np.float32)
    r_all = np.radians(rmin_deg) * (rmax_deg / rmin_deg) ** (rs.rand(n) ** 2.4)
    lat0 = np.arcsin(rs.uniform(-1, 1, n))
    lon0 = rs.uniform(-np.pi, np.pi, n)
    for r, la, lo in zip(r_all, lat0, lon0):
        reach = 2.4 * r
        ry = int(reach / np.pi * H) + 1
        rx = min(int(reach / (TAU * max(np.cos(la), 0.05)) * W) + 1, W // 2 - 1)
        y0 = int((np.pi / 2 - la) / np.pi * H)
        x0 = int((lo + np.pi) / TAU * W)
        ys = np.arange(y0 - ry, y0 + ry + 1)
        ys = ys[(ys >= 0) & (ys < H)]
        if ys.size == 0:
            continue
        xs = (np.arange(x0 - rx, x0 + rx + 1)) % W
        lat = np.pi / 2 - (ys + 0.5) / H * np.pi
        lon = (xs + 0.5) / W * TAU - np.pi
        c = np.sin(lat)[:, None] * np.sin(la) + np.cos(lat)[:, None] * np.cos(la) * np.cos(lon[None, :] - lo)
        d = np.arccos(np.clip(c, -1, 1)) / r
        bowl = -depth * (1 - smoothstep(0.0, 1.0, d) ** 0.7) * (d < 1.0)
        rim = 0.35 * depth * np.exp(-(((d - 1.0) / 0.13) ** 2))
        ejecta = 0.07 * depth * np.exp(-(d - 1.0) / 0.7) * (d >= 1.0) * (d < 2.4)
        h[np.ix_(ys, xs)] += ((bowl + rim + ejecta) * (0.5 + 0.5 * min(1.0, r / np.radians(2)))).astype(np.float32)
    return h


def emboss(h, strength=1.0):
    """Bayangan ala cahaya dari kiri-atas dari peta tinggi (periodik di bujur)."""
    dx = np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)
    dy = np.zeros_like(h)
    dy[1:-1] = h[2:] - h[:-2]
    return np.clip(0.5 + strength * (-dx - dy) * 6.0, 0, 1)


# ------------------------------------------------------------------ pembuat tekstur ----
def make_mercury(W=2048, H=1024):
    n1, n2 = Noise3(11), Noise3(12)

    def alb(x, y, z, lat, lon):
        m = fbm(n1, x * 3, y * 3, z * 3, 6)
        fine = fbm(n2, x * 24, y * 24, z * 24, 4)
        base = 0.43 + 0.13 * m + 0.05 * fine
        plains = smoothstep(0.05, 0.3, fbm(n2, x * 1.6 + 4, y * 1.6, z * 1.6, 3))  # dataran lebih gelap/halus
        base = base * (0.9 + 0.1 * plains)
        tint = np.stack([base * 1.03, base * 0.99, base * 0.94], -1)
        return tint

    a = render(alb, W, H)
    h = craters(W, H, 2600, 0.35, 9.0, 21, 1.0) + craters(W, H, 5000, 0.12, 0.5, 22, 0.8)
    shade = emboss(h, 1.0)[..., None]
    rim_bright = np.clip(h - 0.18, 0, 0.3)[..., None] * 0.9  # kawah muda & sinar terang
    out = a * (0.7 + 0.6 * shade) + rim_bright * 0.4
    save("mercury.jpg", out)


def make_moon(W=2048, H=1024):
    n1, n2 = Noise3(31), Noise3(32)

    def alb(x, y, z, lat, lon):
        maria = smoothstep(0.02, 0.2, fbm(n1, x * 1.5, y * 1.5, z * 1.5, 4))
        fine = fbm(n2, x * 20, y * 20, z * 20, 4)
        base = 0.62 - 0.26 * (1 - maria) + 0.06 * fine
        return np.stack([base, base * 0.98, base * 0.95], -1)

    a = render(alb, W, H)
    h = craters(W, H, 2200, 0.3, 7.0, 33, 1.0) + craters(W, H, 4500, 0.1, 0.5, 34, 0.8)
    out = a * (0.62 + 0.76 * emboss(h)[..., None])
    save("moon.jpg", out)


def make_venus_atmosphere(W=2048, H=1024):
    n1, n2, n3 = Noise3(41), Noise3(42), Noise3(43)

    def f(x, y, z, lat, lon):
        # awan asam sulfat: aliran memanjang searah bujur, dengan pusaran "Y" di lintang rendah
        wx = fbm(n1, x * 2, y * 2, z * 2, 4)
        wy = fbm(n2, x * 2 + 9, y * 2, z * 2, 4)
        px, py, pz = x + 0.35 * wx, y * 2.4 + 0.5 * wy, z + 0.35 * wx
        streak = fbm(n3, px * 3, py * 3, pz * 3, 6)
        fine = fbm(n1, x * 14, y * 14 * 2.2, z * 14, 4)
        t = 0.5 + 0.5 * (2.1 * streak + 0.6 * fine)
        t = t + 0.08 * np.cos(lat * 3.0)  # kutub sedikit lebih terang
        col = palette(t, [(0.0, (0.60, 0.46, 0.26)), (0.35, (0.80, 0.64, 0.38)), (0.6, (0.92, 0.80, 0.56)), (1.0, (0.99, 0.95, 0.82))])
        return col

    save("venus_atmosphere.jpg", render(f, W, H))


def make_venus_surface(W=2048, H=1024):
    n1, n2, n3 = Noise3(51), Noise3(52), Noise3(53)

    def f(x, y, z, lat, lon):
        base = fbm(n1, x * 2.2, y * 2.2, z * 2.2, 6)
        high = smoothstep(0.12, 0.4, fbm(n2, x * 1.3 + 3, y * 1.3, z * 1.3, 4))  # tanah tinggi (mirip Ishtar/Aphrodite)
        rid = ridged(n3, x * 5, y * 5, z * 5, 5)  # tessera / punggungan
        fine = fbm(n1, x * 30, y * 30, z * 30, 3)
        t = 0.38 + 0.22 * base + 0.2 * high + 0.14 * rid * high + 0.04 * fine
        return palette(t, [(0.0, (0.16, 0.08, 0.05)), (0.4, (0.34, 0.19, 0.10)), (0.65, (0.55, 0.34, 0.17)), (1.0, (0.80, 0.58, 0.34))])

    a = render(f, W, H)
    h = craters(W, H, 160, 0.4, 3.0, 54, 0.5)  # Venus hanya punya ~900 kawah, tersebar jarang
    save("venus_surface.jpg", a * (0.8 + 0.4 * emboss(h)[..., None]))


def make_mars(W=2048, H=1024):
    n1, n2, n3 = Noise3(61), Noise3(62), Noise3(63)

    def f(x, y, z, lat, lon):
        big = fbm(n1, x * 2.0, y * 2.0, z * 2.0, 5)
        dark = smoothstep(0.0, 0.25, fbm(n2, x * 1.7 + 5, y * 1.7, z * 1.7, 4))  # daerah gelap ala Syrtis/Acidalia
        fine = fbm(n3, x * 22, y * 22, z * 22, 4)
        t = 0.55 + 0.25 * big - 0.28 * dark + 0.06 * fine
        col = palette(t, [(0.0, (0.22, 0.10, 0.06)), (0.35, (0.45, 0.21, 0.11)), (0.6, (0.70, 0.36, 0.18)), (1.0, (0.86, 0.55, 0.32))])
        # Valles Marineris: ngarai panjang dekat ekuator, bujur ~ -90..-40 derajat
        cl = np.degrees(lon)
        along = smoothstep(-95, -85, cl) * (1 - smoothstep(-45, -38, cl))
        cy = np.radians(-8.0) + 0.05 * np.sin(np.radians(cl) * 5.0)
        canyon = np.exp(-(((lat - cy) / np.radians(1.6)) ** 2)) * along
        col = col * (1 - 0.55 * canyon[..., None])
        # Tharsis: daerah tinggi kemerahan
        th = np.exp(-(((np.degrees(lon) + 110) / 28) ** 2 + ((np.degrees(lat) - 5) / 22) ** 2))
        col = col * (1 - 0.1 * th[..., None]) + np.array([0.05, 0.0, -0.02], np.float32) * th[..., None]
        # tudung es kutub
        ice = smoothstep(np.radians(77), np.radians(84), np.abs(lat) + 0.05 * fbm(n1, x * 9, y * 9, z * 9, 3))
        return col * (1 - ice[..., None]) + np.array([0.93, 0.92, 0.9], np.float32) * ice[..., None]

    a = render(f, W, H)
    h = craters(W, H, 1500, 0.3, 6.5, 64, 0.9) + craters(W, H, 3500, 0.1, 0.5, 65, 0.7)
    save("mars.jpg", a * (0.66 + 0.68 * emboss(h)[..., None]))


def _bands(lat_norm, warp, stops, freq=1.0):
    return palette(0.5 + 0.5 * np.sin(lat_norm * freq * 18 + warp), stops)


def make_jupiter(W=2048, H=1024):
    n1, n2, n3 = Noise3(71), Noise3(72), Noise3(73)

    def f(x, y, z, lat, lon):
        # pita zonal: pita terang (zona) dan gelap (sabuk) bergantian menurut lintang, tepinya turbulen
        turb = fbm(n1, x * 5, y * 18, z * 5, 6)
        turb2 = fbm(n2, x * 18, y * 40, z * 18, 5)
        yy = y + 0.035 * turb
        band = (np.sin(yy * 21.0) * 0.6 + np.sin(yy * 9.7 + 1.3) * 0.4)
        zone = band + 0.25 * turb + 0.1 * turb2
        t = 0.5 + 0.5 * np.clip(zone, -1, 1)
        col = palette(t, [(0.0, (0.40, 0.22, 0.13)), (0.3, (0.64, 0.40, 0.25)), (0.55, (0.84, 0.68, 0.50)), (0.8, (0.93, 0.85, 0.71)), (1.0, (0.97, 0.93, 0.83))])
        # Bintik Merah Besar: elips pada ~22 derajat LS
        dlat = (lat - np.radians(-22.0)) / np.radians(6.5)
        dlon = (lon - np.radians(35.0)) / np.radians(15.0)
        r2 = dlat ** 2 + dlon ** 2
        ang = np.arctan2(dlat, dlon)
        swirl = 0.5 + 0.5 * np.sin(ang * 2 + r2 * 9 - 2 * turb2)
        grs = np.exp(-r2 * 1.3)
        red = np.array([0.66, 0.24, 0.13], np.float32) * (0.75 + 0.35 * swirl[..., None])
        col = col * (1 - grs[..., None]) + red * grs[..., None]
        # lingkar terang di sekeliling bintik
        halo = np.exp(-((np.sqrt(r2) - 1.45) ** 2) / 0.08) * 0.35
        col = col + halo[..., None] * np.array([0.25, 0.2, 0.14], np.float32)
        # oval putih kecil
        for (la, lo, s) in [(-33, 200, 3.0), (-33, 220, 2.6), (41, 100, 3.2), (-40, 300, 2.8)]:
            d = ((lat - np.radians(la)) / np.radians(s)) ** 2 + ((lon - np.radians(lo - 180)) / np.radians(s * 1.7)) ** 2
            col = col * (1 - 0.8 * np.exp(-d)[..., None]) + np.array([0.96, 0.94, 0.9], np.float32) * 0.8 * np.exp(-d)[..., None]
        # kutub lebih gelap dan kebiruan
        pol = smoothstep(np.radians(55), np.radians(85), np.abs(lat))
        return col * (1 - 0.35 * pol[..., None]) + np.array([0.0, 0.02, 0.05], np.float32) * pol[..., None]

    save("jupiter.jpg", render(f, W, H))


def make_saturn(W=2048, H=1024):
    n1, n2 = Noise3(81), Noise3(82)

    def f(x, y, z, lat, lon):
        turb = fbm(n1, x * 4, y * 14, z * 4, 5)
        yy = y + 0.02 * turb
        zone = np.sin(yy * 17) * 0.5 + np.sin(yy * 7.3 + 0.8) * 0.5 + 0.18 * turb + 0.05 * fbm(n2, x * 20, y * 50, z * 20, 4)
        t = 0.5 + 0.5 * np.clip(zone, -1, 1)
        col = palette(t, [(0.0, (0.60, 0.50, 0.34)), (0.5, (0.80, 0.70, 0.50)), (1.0, (0.93, 0.86, 0.68))])
        pol = smoothstep(np.radians(62), np.radians(88), np.abs(lat))  # kutub utara kebiruan-keabuan samar
        return col * (1 - 0.25 * pol[..., None]) + np.array([0.0, 0.01, 0.03], np.float32) * pol[..., None]

    save("saturn.jpg", render(f, W, H))


def make_saturn_ring(W=2048, H=64):
    r = np.linspace(0, 1, W)  # 0 = tepi dalam (cincin C), 1 = tepi luar (cincin A)
    rs = np.random.RandomState(91)
    dens = 0.28 + 0.1 * np.sin(r * 90) + 0.06 * rs.randn(W).cumsum() / 40
    dens = np.clip(dens + 0.04 * np.convolve(rs.randn(W), np.ones(9) / 9, "same") * 6, 0.05, 1)
    # struktur utama (posisi relatif diperkirakan dari rentang cincin D-A):
    dens = np.where(r < 0.12, dens * 0.15, dens)  # cincin D/C redup
    dens = np.where((r >= 0.12) & (r < 0.34), dens * 0.45, dens)  # cincin C
    dens = np.where((r >= 0.34) & (r < 0.62), 0.85 + 0.12 * np.sin(r * 300), dens)  # cincin B, padat
    dens = np.where((r >= 0.62) & (r < 0.68), 0.02, dens)  # Celah Cassini
    dens = np.where(r >= 0.68, 0.55 + 0.1 * np.sin(r * 160), dens)  # cincin A
    dens = np.where((r > 0.93) & (r < 0.945), 0.05, dens)  # celah Encke
    dens = np.clip(dens, 0, 1)
    tone = 0.62 + 0.18 * np.sin(r * 40) + 0.08 * rs.randn(W)
    rgb = np.stack([tone * 0.95, tone * 0.86, tone * 0.70], -1).clip(0, 1)
    rgba = np.zeros((H, W, 4), np.float32)
    rgba[..., :3] = rgb[None]
    rgba[..., 3] = dens[None] * 0.92
    save("saturn_ring_alpha.png", rgba)  # RGBA


def make_uranus(W=2048, H=1024):
    n1, n2 = Noise3(101), Noise3(102)

    def f(x, y, z, lat, lon):
        band = np.sin(y * 9) * 0.5 + np.sin(y * 4.1 + 1) * 0.5
        t = 0.5 + 0.12 * band + 0.05 * fbm(n1, x * 3, y * 12, z * 3, 4) + 0.015 * fbm(n2, x * 30, y * 60, z * 30, 3)
        col = palette(t, [(0.0, (0.52, 0.78, 0.82)), (0.5, (0.63, 0.86, 0.88)), (1.0, (0.76, 0.93, 0.93))])
        pol = smoothstep(np.radians(40), np.radians(90), -lat)  # kutub selatan (terang ke arah Matahari) lebih pucat
        return col * (1 - 0.18 * pol[..., None]) + np.array([0.12, 0.1, 0.08], np.float32) * pol[..., None] * 0.6

    save("uranus.jpg", render(f, W, H))


def make_neptune(W=2048, H=1024):
    n1, n2, n3 = Noise3(111), Noise3(112), Noise3(113)

    def f(x, y, z, lat, lon):
        turb = fbm(n1, x * 4, y * 12, z * 4, 5)
        band = np.sin((y + 0.03 * turb) * 11) * 0.5 + np.sin(y * 4.7 + 0.5) * 0.5
        t = 0.45 + 0.16 * band + 0.1 * turb
        col = palette(t, [(0.0, (0.07, 0.16, 0.52)), (0.5, (0.16, 0.30, 0.78)), (1.0, (0.30, 0.50, 0.90))])
        # Bintik Gelap Besar (~ -20 derajat) + awan sirus putih
        dl = ((lat - np.radians(-22)) / np.radians(7)) ** 2 + ((lon - np.radians(-60)) / np.radians(14)) ** 2
        col = col * (1 - 0.55 * np.exp(-dl)[..., None])
        cir = smoothstep(0.35, 0.7, fbm(n2, x * 3.2, y * 20, z * 3.2, 5)) * smoothstep(0.1, 0.45, np.abs(np.sin(lat * 2)))
        cir = cir * np.exp(-(((np.degrees(lat) + 34) / 12) ** 2)) + 0.6 * cir * np.exp(-((np.degrees(lat) - 40) / 10) ** 2)
        return col * (1 - 0.7 * cir[..., None]) + np.array([0.88, 0.94, 1.0], np.float32) * 0.7 * cir[..., None]

    save("neptune.jpg", render(f, W, H))


def _cellular(x, y, z, scale, seed):
    """Derau seluler (Voronoi) 3D: jarak ke titik fitur terdekat, untuk granulasi Matahari."""
    rs_p = Noise3(seed).p
    sx, sy, sz = x * scale, y * scale, z * scale
    ix, iy, iz = np.floor(sx).astype(np.int32), np.floor(sy).astype(np.int32), np.floor(sz).astype(np.int32)
    best = np.full(x.shape, 9.0, np.float32)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                cx, cy, cz = ix + dx, iy + dy, iz + dz
                h1 = rs_p[(rs_p[(rs_p[cx & 255] + cy) & 255] + cz) & 255] / 255.0
                h2 = rs_p[(h1 * 255).astype(np.int32) + 31] / 255.0
                h3 = rs_p[(h2 * 255).astype(np.int32) + 77] / 255.0
                d = (cx + h1 - sx) ** 2 + (cy + h2 - sy) ** 2 + (cz + h3 - sz) ** 2
                best = np.minimum(best, d)
    return np.sqrt(best)


def make_sun(W=2048, H=1024):
    n1, n2 = Noise3(121), Noise3(122)

    def f(x, y, z, lat, lon):
        # granulasi: sel konveksi terang dengan lorong gelap di antaranya + supergranulasi lebih besar
        g1 = _cellular(x, y, z, 70.0, 5)
        g2 = _cellular(x, y, z, 22.0, 6)
        cell = 1 - smoothstep(0.0, 0.85, g1)
        super_ = 1 - smoothstep(0.0, 0.9, g2)
        mott = fbm(n1, x * 9, y * 9, z * 9, 4)
        t = 0.35 + 0.42 * cell + 0.14 * super_ + 0.1 * mott
        col = palette(t, [(0.0, (0.80, 0.34, 0.09)), (0.45, (0.95, 0.62, 0.22)), (0.75, (1.0, 0.86, 0.52)), (1.0, (1.0, 0.97, 0.80))])
        # bintik Matahari (umbra gelap + penumbra) di lintang menengah
        for (la, lo, s) in [(14, 40, 3.2), (-16, 150, 2.5), (10, -100, 2.0), (-8, -20, 1.6)]:
            d = ((lat - np.radians(la)) / np.radians(s)) ** 2 + ((lon - np.radians(lo)) / np.radians(s * 1.2)) ** 2
            umbra = np.exp(-d * 2.2)
            penum = np.exp(-d * 0.5)
            col = col * (1 - 0.5 * penum[..., None]) * (1 - 0.45 * umbra[..., None])
        return col

    save("sun.jpg", render(f, W, H, chunks=16), quality=92)


def make_stars(W=2048, H=1024):
    n1, n2 = Noise3(131), Noise3(132)
    rs = np.random.RandomState(133)

    def milky(x, y, z, lat, lon):
        # bidang galaksi: lingkaran besar miring ~60 derajat terhadap ekuator
        nx, ny, nz = 0.0, np.cos(np.radians(60)), np.sin(np.radians(60))
        d = x * nx + y * ny + z * nz  # jarak ke bidang
        band = np.exp(-(d / 0.16) ** 2)
        cloud = 0.5 + 0.5 * fbm(n1, x * 4, y * 4, z * 4, 6)
        dust = smoothstep(0.35, 0.65, fbm(n2, x * 9, y * 9, z * 9, 5)) * np.exp(-(d / 0.09) ** 2)
        core = np.exp(-(((np.degrees(lon) + 20) / 50) ** 2)) * band
        v = (0.05 + 0.34 * band * cloud + 0.1 * core) * (1 - 0.7 * dust)
        return np.stack([v * 0.88, v * 0.9, v * 1.0], -1)

    img = render(milky, W, H) + 0.008
    # bintang: magnitudo mengikuti hukum pangkat, lebih padat di sepanjang pita galaksi
    n = 26000
    ys = (np.arcsin(rs.uniform(-1, 1, n)) / np.pi * -1 + 0.5) * H
    xs = rs.uniform(0, W, n)
    mag = rs.rand(n) ** 5.5
    temp = rs.rand(n)
    for x, y, m, t in zip(xs.astype(int) % W, ys.astype(int).clip(0, H - 1), mag, temp):
        c = np.array([0.8 + 0.2 * t, 0.85, 1.0 - 0.3 * t], np.float32)
        img[y, x] += c * (0.25 + 0.9 * m)
        if m > 0.35:
            for dx, dy, k in ((1, 0, 0.35), (-1, 0, 0.35), (0, 1, 0.35), (0, -1, 0.35)):
                img[(y + dy) % H, (x + dx) % W] += c * m * k
    save("stars_milky_way.jpg", img, quality=90)


# -------------------------------------------------------------------------- Bumi ------
def make_earth(W=4096, H=2048):
    """Satu rangkaian medan (elevasi, kelembapan, lintang) -> 5 tekstur Bumi yang konsisten."""
    nA, nB, nC, nD, nE = (Noise3(s) for s in (141, 142, 143, 144, 145))

    def elev(x, y, z, lat, lon):
        # benua: derau frekuensi rendah dengan pembelokan domain agar garis pantai tidak membulat
        wx = fbm(nA, x * 1.4, y * 1.4, z * 1.4, 3)
        wy = fbm(nB, x * 1.4 + 7, y * 1.4, z * 1.4, 3)
        wz = fbm(nC, x * 1.4, y * 1.4 + 3, z * 1.4, 3)
        e = fbm(nA, x * 0.85 + 0.55 * wx, y * 0.85 + 0.55 * wy, z * 0.85 + 0.55 * wz, 7)
        # sedikit lebih banyak daratan di belahan utara; Antartika dipaksa sebagai daratan
        e = e + 0.10 * smoothstep(np.radians(15), np.radians(55), lat) * smoothstep(np.radians(85), np.radians(60), lat)
        e = e + 0.45 * smoothstep(np.radians(-62), np.radians(-72), lat)
        return e

    print("  [bumi] elevasi ...", flush=True)
    e = render(elev, W, H, channels=1, chunks=16)
    band = slice(int(H * 0.2), int(H * 0.8))  # |lintang| < 54 derajat: luasnya hampir sebanding dengan pikselnya
    sea = np.quantile(e[band][::3, ::3], 0.66)
    land = e > sea
    emax = np.quantile(e[land][::7], 0.995)
    h = np.clip((e - sea) / (emax - sea), 0, 1)  # 0..1 di atas permukaan laut
    h = np.where(land, h, 0.0).astype(np.float32)
    depth = np.clip((sea - e) / (sea - np.quantile(e[band][::3, ::3], 0.02)), 0, 1)  # 0 = pantai, 1 = palung

    def moist(x, y, z, lat, lon):
        return fbm(nD, x * 2.4, y * 2.4, z * 2.4, 5)

    print("  [bumi] kelembapan ...", flush=True)
    m = render(moist, W, H, channels=1, chunks=16)

    def ridge(x, y, z, lat, lon):
        return ridged(nE, x * 6, y * 6, z * 6, 5)

    rid = render(ridge, W, H, channels=1, chunks=16)
    lat = (np.pi / 2 - (np.arange(H) + 0.5) / H * np.pi).astype(np.float32)[:, None] * np.ones((1, W), np.float32)
    alat = np.abs(lat)

    # ----- warna siang -----
    deepc = np.array([0.02, 0.12, 0.30], np.float32)
    shallowc = np.array([0.05, 0.31, 0.46], np.float32)
    coast = smoothstep(0.0, 0.45, 1 - depth)
    oceanc = deepc + (shallowc - deepc) * (0.38 + 0.62 * coast ** 1.5)[..., None]

    desert = np.exp(-(((alat - np.radians(26)) / np.radians(9)) ** 2)) * (1 - smoothstep(-0.05, 0.25, m))
    forest = np.array([0.07, 0.24, 0.07], np.float32)
    grass = np.array([0.30, 0.38, 0.14], np.float32)
    boreal = np.array([0.10, 0.18, 0.11], np.float32)
    tundra = np.array([0.42, 0.42, 0.36], np.float32)
    sand = np.array([0.66, 0.54, 0.34], np.float32)
    rock = np.array([0.36, 0.31, 0.27], np.float32)
    snow = np.array([0.95, 0.97, 1.0], np.float32)

    temp = smoothstep(np.radians(62), np.radians(20), alat)  # 1 = hangat
    wet = smoothstep(-0.15, 0.2, m)
    landc = grass + (forest - grass) * (wet * temp)[..., None]
    landc = landc + (boreal - landc) * (smoothstep(0.4, 0.15, temp) * 0.9)[..., None]
    landc = landc + (tundra - landc) * smoothstep(np.radians(60), np.radians(72), alat)[..., None]
    landc = landc + (sand - landc) * np.clip(desert * 1.4, 0, 1)[..., None]
    mount = smoothstep(0.35, 0.7, h) * (0.5 + 0.5 * rid)
    landc = landc + (rock - landc) * np.clip(mount, 0, 1)[..., None]
    capm = smoothstep(0.62, 0.85, h + 0.35 * smoothstep(np.radians(35), np.radians(60), alat) * mount)
    ice = np.clip(smoothstep(np.radians(70), np.radians(78), alat) + capm, 0, 1)
    landc = landc + (snow - landc) * ice[..., None]
    shore = np.clip(1 - h * 18, 0, 1)[..., None] * 0.06  # pantai berpasir tipis
    landc = landc + shore * np.array([0.5, 0.45, 0.3], np.float32)
    # variasi halus agar tidak seperti plastik
    grain = np.random.RandomState(1).randn(H, W).astype(np.float32)
    grain = (np.roll(grain, 1, 0) + np.roll(grain, 1, 1) + grain + np.roll(grain, -1, 0) + np.roll(grain, -1, 1)) / 5
    landc = landc * (1 + 0.1 * grain[..., None])
    day = np.where(land[..., None], landc, oceanc)
    # es laut kutub
    sea_ice = smoothstep(np.radians(74), np.radians(80), alat) * (~land)
    day = day + (snow - day) * (sea_ice * 0.9)[..., None]
    save("earth_daymap.jpg", day, quality=90)

    # ----- spekular: laut terang, daratan gelap -----
    spec = np.where(land, 0.04, 0.85) * (1 - ice) * (1 - sea_ice)
    small = np.array(Image.fromarray((spec * 255).astype(np.uint8)).resize((2048, 1024), Image.BILINEAR), np.float32) / 255
    save("earth_specular_map.jpg", small, quality=88)

    # ----- peta normal dari relief (daratan dibesar-besarkan; laut datar) -----
    relief = (h * (0.55 + 0.45 * rid)) * 1.0
    relief = np.array(Image.fromarray(relief.astype(np.float32), mode="F").resize((2048, 1024), Image.BILINEAR))
    dx = (np.roll(relief, -1, 1) - np.roll(relief, 1, 1)) * 0.5
    dy = np.zeros_like(relief)
    dy[1:-1] = (relief[2:] - relief[:-2]) * 0.5
    k = 28.0
    nx, ny, nz = -dx * k, dy * k, np.ones_like(relief)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz)
    normal = np.stack([nx / ln * 0.5 + 0.5, ny / ln * 0.5 + 0.5, nz / ln * 0.5 + 0.5], -1)
    save("earth_normal_map.jpg", normal, quality=92)

    # ----- awan: kerapatan putih, dipakai sebagai peta & alpha -----
    def clouds(x, y, z, lat, lon):
        wx = fbm(nB, x * 2.2, y * 2.2, z * 2.2, 3)
        wy = fbm(nC, x * 2.2 + 5, y * 2.2, z * 2.2, 3)
        px, py, pz = x * 3.0 + 1.4 * wx, y * 6.0 + 1.4 * wy, z * 3.0 + 1.4 * wx
        c = fbm(nA, px, py, pz, 7)
        fine = fbm(nD, x * 16, y * 24, z * 16, 4)
        c = c + 0.18 * fine
        # lebih berawan di ITCZ dan jalur badai lintang menengah, lebih jernih di gurun subtropis
        lat_w = 0.5 + 0.35 * np.exp(-((np.degrees(lat)) / 10) ** 2) + 0.3 * np.exp(-((np.abs(np.degrees(lat)) - 50) / 12) ** 2) \
            - 0.3 * np.exp(-((np.abs(np.degrees(lat)) - 25) / 8) ** 2)
        d = smoothstep(0.02, 0.42, c + (lat_w - 0.5) * 0.7)
        return d

    print("  [bumi] awan ...", flush=True)
    cl = render(clouds, W, H, channels=1, chunks=16)
    save("earth_clouds.jpg", cl, quality=90)

    # ----- lampu kota: titik kuning-jingga pada daratan, padat di lintang menengah utara -----
    rs = np.random.RandomState(7)
    lat_pref = np.exp(-(((np.degrees(lat)) - 38) / 22) ** 2) + 0.5 * np.exp(-(((np.degrees(lat)) - 15) / 14) ** 2)
    coastal = np.clip(1 - h * 3.5, 0, 1)  # kota lebih banyak di dataran rendah
    cluster = smoothstep(0.1, 0.5, (m * 0.5 + 0.5) * lat_pref * coastal)
    dots = (rs.rand(H, W).astype(np.float32) < (0.03 + 0.28 * cluster ** 1.5)).astype(np.float32)
    dots = dots * land * (alat < np.radians(70))
    glow = dots.copy()
    for _ in range(2):
        glow = (glow + np.roll(glow, 1, 0) + np.roll(glow, -1, 0) + np.roll(glow, 1, 1) + np.roll(glow, -1, 1)) / 3.0
    lights = np.clip(dots * 0.9 + glow * 0.9, 0, 1)
    night = np.stack([lights * 1.0, lights * 0.74, lights * 0.36], -1)
    save("earth_nightmap.jpg", night, quality=92)


ALL = {
    "mercury": make_mercury, "moon": make_moon, "venus_atmosphere": make_venus_atmosphere,
    "venus_surface": make_venus_surface, "mars": make_mars, "jupiter": make_jupiter, "saturn": make_saturn,
    "saturn_ring": make_saturn_ring, "uranus": make_uranus, "neptune": make_neptune, "sun": make_sun,
    "stars": make_stars, "earth": make_earth,
}

if __name__ == "__main__":
    names = sys.argv[1:] or list(ALL)
    for nm in names:
        t0 = time.time()
        print(f"[{nm}]", flush=True)
        ALL[nm]()
        print(f"  selesai {time.time() - t0:.1f} s", flush=True)
