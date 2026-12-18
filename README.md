# Sistem Tata Surya

Simulasi tata surya interaktif berbasis WebGL/Three.js, ditulis dalam bahasa Indonesia. Jelajahi Matahari dan 8 planet, lihat halaman detail per planet, dan buka katalog objek tata surya (planet kerdil, bulan, wilayah, dan benda kecil).

## Demo

Buka `index.html` melalui dev server:

```bash
npm install
npm run dev
```

Aplikasi akan terbuka di `http://localhost:5173`.

## Teknologi

- [Vite](https://vitejs.dev/) — bundler dan dev server
- [Three.js](https://threejs.org/) — rendering WebGL
- [GSAP](https://gsap.com/) + ScrollTrigger — animasi dan scroll-trigger
- [Lenis](https://github.com/studio-freight/lenis) — smooth scroll
- [@fontsource](https://fontsource.org/) — font self-hosted (Fraunces, JetBrains Mono)

## Struktur proyek

```
sistem-tatasurya/
├── index.html              # Entry point HTML
├── vite.config.js          # Konfigurasi Vite
├── package.json            # Dependensi dan skrip npm
├── README.md               # Dokumentasi ini
├── PLAN.md                 # Rencana pengembangan
├── PROGRESS.md             # Catatan progres implementasi
├── CATATAN.md              # Catatan verifikasi data dan tekstur
├── TEXTURES_TODO.md        # Daftar tekstur yang perlu diunduh manual
├── public/                 # Aset statis
│   └── assets/textures/    # Tekstur planet (prosedural jika hilang)
├── src/
│   ├── main.js             # Router hash dan inisialisasi aplikasi
│   ├── core/
│   │   ├── Scene.js        # Renderer Three.js, kamera, bintang
│   │   ├── Orbits.js       # Garis orbit ellips
│   │   └── layout.js       # Konstanta tata letak
│   ├── data/
│   │   ├── planets.json    # Data Matahari + 8 planet (sumber NASA)
│   │   ├── katalog.json    # Data katalog objek tata surya
│   │   ├── catalog.json    # Data katalog (alias)
│   │   └── sources.js      # Renderer daftar sumber
│   ├── pages/
│   │   ├── home.js         # Beranda interaktif (8 planet berorbit)
│   │   ├── planetPage.js   # Halaman detail per planet
│   │   ├── katalogPage.js  # Halaman daftar katalog
│   │   ├── objectPage.js   # Halaman detail objek katalog
│   │   ├── catalogDetailPage.js
│   │   ├── earth/          # Halaman Bumi (terbelah per scroll)
│   │   ├── stage/          # Komponen tahap bola terbelah
│   │   └── katalog/        # Komponen katalog
│   ├── planets/
│   │   ├── PlanetMesh.js   # Mesh planet dengan atmosfer dan awan
│   │   ├── SunMesh.js      # Mesh Matahari dengan shader granulasi
│   │   ├── Asteroids.js    # Sabuk asteroid dan meteor
│   │   └── Textures.js     # Loader tekstur dengan fallback prosedural
│   └── styles/
│       └── design.css      # Desain sistem (token, tata letak, tooltip)
└── tools/
    ├── gen_textures.py             # Generator tekstur utama
    └── gen_textures_katalog.py     # Generator tekstur katalog
```

## Rute (Hash Routing)

| Rute | Deskripsi |
|------|-----------|
| `#/beranda` | Beranda — 8 planet mengorbit Matahari dengan hover, tooltip, dan label |
| `#/matahari` | Detail Matahari |
| `#/merkurius` | Detail Merkurius |
| `#/venus` | Detail Venus |
| `#/bumi` | Detail Bumi (bola terbelah mengikuti scroll) |
| `#/mars` | Detail Mars |
| `#/jupiter` | Detail Jupiter |
| `#/saturnus` | Detail Saturnus |
| `#/uranus` | Detail Uranus |
| `#/neptunus` | Detail Neptunus |
| `#/katalog` | Daftar katalog objek tata surya |
| `#/katalog/<id>` | Detail objek katalog |

## Fitur utama

- **Beranda interaktif**: 8 planet berorbit sekitar Matahari, skala dikompresi agar tampak dalam satu layar
- **Hover planet**: tooltip fakta singkat, kursor berubah, dan planet membesar saat diarahkan kursor
- **Kontrol simulasi**: jeda/putar, ubah kecepatan, tampilkan/sembunyikan orbit dan label
- **Halaman detail**: tabel data fisik, struktur dalaman, misi eksplorasi, dan sumber untuk setiap planet
- **Katalog objek**: 28 objek di luar Matahari (planet kerdil, bulan, wilayah, benda kecil)
- **Tekstur prosedural**: fallback otomatis jika tekstur citra tidak tersedia, tanpa crash
- **Font self-hosted**: tanpa dependensi CDN eksternal
- **Dispose resource**: membersihkan scene dan resource saat pindah halaman

## Data

Data fisik (diameter, massa, gravitasi, rotasi, orbit, jarak, suhu, kemiringan, jumlah bulan) diverifikasi dari [NASA Planetary Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) dan [NSSDCA Sun Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html).

Pluto sengaja tidak dimasukkan sebagai planet utama (dikelaskan sebagai planet kerdil oleh IAU pada 2006), tetapi tersedia dalam katalog.

## Skrip npm

```bash
npm run dev    # Jalankan dev server (port 5173)
npm run build  # Bangun produksi ke folder dist/
npm run preview# Pratinjau build produksi
```

## Tekstur

Tekstur asli dari [Solar System Scope](https://www.solarsystemscope.com/textures) (lisensi CC BY 4.0) dapat diunduh dan ditempatkan di `public/assets/textures/`. Daftar lengkap ada di `TEXTURES_TODO.md`.

Jika tekstur tidak tersedia, kode menggunakan tekstur prosedural (shader FBM/noise) sebagai fallback melalui `tools/gen_textures.py` dan `tools/gen_textures_katalog.py`.

## Lisensi

ISC
