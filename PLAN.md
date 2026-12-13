# PLAN — Sistem Tata Surya (interaktif, bahasa Indonesia)

## Lokasi
Proyek di `C:\Users\FAUZAN\Documents\sistem tatasurya` (tanpa subfolder baru).

## Lingkungan (Fase 0)
- Node.js v26.12.1 (terpasang)
- npm 11.20.0 via cmd (PowerShell execution policy memblokir npm.ps1)
- Folder proyek kosong

## Stack
Vite + JavaScript vanilla + Three.js + GSAP (ScrollTrigger) + Lenis
Routing hash (`#/beranda`, `#/matahari`, `#/merkurius`, `#/venus`, `#/bumi`, `#/mars`, `#/jupiter`, `#/saturnus`, `#/uranus`, `#/neptunus`)
Font self-host via `@fontsource` (tanpa CDN)
Satu canvas WebGL di belakang; konten HTML scroll di atas; animasi planet di-scrub ScrollTrigger
Dispose scene/resource saat pindah halaman

## Data & keilmiahan
Sumber primer: NASA Solar System Exploration, NASA Planetary Fact Sheet (NSSDCA), JPL, ESA, USGS Astrogeology, IAU
Semua data di `src/data/planets.json` dengan `nilai`, `satuan`, `sumber` (nama + URL)
Format angka Indonesia (`Intl.NumberFormat('id-ID')`), satuan metrik
Bulan dihitung "per [tanggal sumber]"; Pluto tidak dimasukkan

## Tekstur
Peta ekuirektangular asli (NASA/USGS/Solar System Scope CC BY 4.0), di `public/assets/textures/`
Per planet: albedo, normal/bump, roughness/specular (Bumi), awan alpha (Bumi, Venus), lampu kota malam (Bumi), strip alpha cincin (Saturnus)
4096x2048 (Matahari, Bumi, Jupiter, Saturnus); 2048 (lainnya); WebP/JPG ~85
colorSpace sRGB, anisotropy max, mipmap aktif
Fallback prosedural (shader FBM/noise) jika unduhan gagal; daftar di TEXTURES_TODO.md

## Fase
Fase 0: audit lingkungan, PLAN.md, daftar sumber
Fase 1: scaffold Vite, sistem desain, planets.json + SOURCES, tekstur
Fase 2: beranda lengkap + transisi + halaman BUMI lengkap (BERHENTI, lapor hasil)
Fase 3: Matahari, Merkurius, Venus, Mars
Fase 4: Jupiter, Saturnus, Uranus, Neptunus
Fase 5: polish, performa, aksesibilitas, README.md, CREDITS.md

## Anti-slop test (tiap akhir fase)
1. Elemen template AI generik? Ganti.
2. Setiap angka punya sumber?
3. Animasi tiap planet berbeda & bermakna?
4. Tekstur detail dari dekat, tidak buram/pecah?
5. Label terbaca di semua ukuran layar?
