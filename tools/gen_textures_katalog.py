"""Tekstur prosedural untuk Katalog (planet kerdil, bulan, asteroid, komet).
BUKAN citra NASA: warna dan pola hanya menggambarkan ciri umum tiap benda (lihat CATATAN.md).
Pakai: python3 tools/gen_textures_katalog.py [id ...]"""
import os, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_textures as g
from gen_textures import Noise3, fbm, ridged, smoothstep, render, craters, emboss, palette

W, H = 1024, 512

def save(name, arr):
    g.save(name, arr, quality=88)

def build(id_, seed, base, var=0.1, scale=2.5, ncr=1200, crmax=8.0, crstr=0.9,
          tint2=None, patch=0.0, cracks=0.0, bands=0.0, dark_hemi=0.0, spots=0, haze=0.0):
    n1, n2, n3 = Noise3(seed), Noise3(seed + 1), Noise3(seed + 2)
    b = np.array(base, np.float32)
    t2 = np.array(tint2 if tint2 else base, np.float32)

    def alb(x, y, z, lat, lon):
        m = fbm(n1, x * scale, y * scale, z * scale, 5)
        f = fbm(n2, x * scale * 8, y * scale * 8, z * scale * 8, 4)
        mix = smoothstep(-0.15, 0.25, fbm(n3, x * scale * 0.8 + 3, y * scale * 0.8, z * scale * 0.8, 3))[..., None]
        col = b * (1 - mix) + t2 * mix if tint2 else b + 0 * mix
        v = 1 + var * (m * 1.6 + 0.5 * f)
        col = col * v[..., None]
        if bands:
            col = col * (1 + bands * np.sin(lat * 14 + 2 * m)[..., None])
        if cracks:  # retakan es: garis gelap dari noise ridged
            r = ridged(n3, x * 5, y * 5, z * 5, 4)
            col = col * (1 - cracks * smoothstep(0.62, 0.9, r)[..., None])
        if patch:  # dataran terang/gelap berbentuk bercak besar
            p = smoothstep(0.0, 0.18, fbm(n2, x * 1.1 + 9, y * 1.1, z * 1.1, 3))[..., None]
            col = col * (1 - 0.6 * patch + 0.6 * patch * 2 * p)
        if dark_hemi:  # belahan gelap seperti Iapetus (sisi bujur -90..90)
            s = smoothstep(-0.25, 0.25, np.cos(lon + 0.8) + 0.25 * m)[..., None]
            col = col * (1 - dark_hemi * s)
        if haze:
            col = col * (1 - haze) + haze * np.array([0.78, 0.52, 0.2], np.float32) * (0.9 + 0.2 * m)[..., None]
        return col

    a = render(alb, W, H)
    if ncr:
        h = craters(W, H, ncr, 0.5, crmax, seed + 7, 1.0) + craters(W, H, ncr * 2, 0.2, 0.8, seed + 8, 0.8)
        a = a * (1 - crstr * 0.4 + crstr * 0.8 * emboss(h)[..., None])
    if spots:  # titik terang kecil (Ceres)
        rs = np.random.RandomState(seed)
        for _ in range(spots):
            cy, cx = rs.randint(40, H - 40), rs.randint(0, W)
            yy, xx = np.ogrid[:H, :W]
            d2 = (yy - cy) ** 2 + ((xx - cx + W // 2) % W - W // 2) ** 2
            a = a + (0.6 * np.exp(-d2 / 18.0))[..., None]
    save(id_ + ".jpg", a)


SPECS = {
 # planet kerdil
 "kat_ceres":   dict(seed=101, base=(.36, .35, .34), var=.12, ncr=1800, spots=3),
 "kat_pluto":   dict(seed=111, base=(.62, .47, .36), tint2=(.86, .80, .74), var=.1, scale=2.0, ncr=150, crmax=4, crstr=.4, patch=.35),
 "kat_haumea":  dict(seed=121, base=(.84, .85, .86), tint2=(.7, .6, .55), var=.04, ncr=0, patch=.12),
 "kat_makemake":dict(seed=131, base=(.66, .36, .24), tint2=(.55, .28, .2), var=.09, ncr=80, crmax=3, crstr=.3),
 "kat_eris":    dict(seed=141, base=(.86, .86, .84), tint2=(.78, .78, .78), var=.03, ncr=0),
 # bulan
 "kat_phobos":  dict(seed=151, base=(.30, .27, .25), var=.16, ncr=900, crmax=10, crstr=1.0),
 "kat_deimos":  dict(seed=161, base=(.38, .34, .30), var=.08, ncr=300, crmax=5, crstr=.5),
 "kat_io":      dict(seed=171, base=(.93, .85, .42), tint2=(.9, .62, .25), var=.1, scale=3.0, ncr=0, patch=.25),
 "kat_europa":  dict(seed=181, base=(.78, .74, .66), tint2=(.64, .48, .38), var=.06, ncr=30, crmax=3, crstr=.3, cracks=.55),
 "kat_ganymede":dict(seed=191, base=(.5, .46, .42), tint2=(.74, .72, .7), var=.12, ncr=800, crstr=.7, patch=.4),
 "kat_callisto":dict(seed=201, base=(.30, .26, .22), var=.1, ncr=3200, crmax=6, crstr=1.0),
 "kat_titan":   dict(seed=211, base=(.80, .58, .26), var=.05, scale=1.5, ncr=0, haze=.45, bands=.03),
 "kat_enceladus":dict(seed=221, base=(.95, .96, .97), var=.03, ncr=250, crstr=.35, cracks=.4),
 "kat_mimas":   dict(seed=231, base=(.7, .7, .7), var=.07, ncr=1600, crmax=7, crstr=1.0),
 "kat_rhea":    dict(seed=241, base=(.74, .74, .73), var=.09, ncr=1700, crmax=6, crstr=.9, cracks=.12),
 "kat_iapetus": dict(seed=251, base=(.82, .82, .8), var=.07, ncr=900, crstr=.8, dark_hemi=.8),
 "kat_miranda": dict(seed=261, base=(.62, .62, .64), tint2=(.74, .74, .76), var=.12, ncr=400, crstr=.6, cracks=.3, patch=.3),
 "kat_titania": dict(seed=271, base=(.55, .53, .52), var=.1, ncr=1200, crstr=.8, cracks=.2),
 "kat_triton":  dict(seed=281, base=(.84, .76, .72), tint2=(.7, .6, .58), var=.07, ncr=60, crstr=.3, patch=.2),
 "kat_charon":  dict(seed=291, base=(.55, .54, .54), tint2=(.62, .55, .52), var=.08, ncr=500, crstr=.6, patch=.25),
 # asteroid & komet
 "kat_vesta":   dict(seed=301, base=(.5, .47, .44), tint2=(.6, .56, .5), var=.14, ncr=1500, crmax=12, crstr=1.0),
 "kat_bennu":   dict(seed=311, base=(.13, .125, .12), var=.18, ncr=500, crmax=6, crstr=.9),
 "kat_halley":  dict(seed=321, base=(.10, .095, .09), var=.22, ncr=150, crmax=6, crstr=.7, patch=.3),
 "kat_67p":     dict(seed=331, base=(.17, .155, .14), var=.2, ncr=220, crmax=5, crstr=.8, patch=.35),
}

if __name__ == "__main__":
    names = sys.argv[1:] or list(SPECS)
    for nm in names:
        t0 = time.time(); print(f"[{nm}]", flush=True)
        build(nm, **SPECS[nm]); print(f"  selesai {time.time()-t0:.1f} s", flush=True)
