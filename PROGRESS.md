# PROGRESS — Sistem Tata Surya

## Fase 0 — SELESAI
- Node v26.12.1, npm 11.20.0. Folder kosong siap. Internet OK.
- PLAN.md ditulis. Sumber data dikonfirmasi lewat web (NASA fact sheet 13 Nov 2026; NSSDCA Sun 9 Mei 2024; solarsystemscope.com/textures CC BY 4.0).

## Fase 1 — SELESAI (scaffold + data + desain)
- Vite + three gsap lenis + @fontsource (fraunces, jetbrains-mono) terpasang. `npm run build` BERSIH (24 modul, font tersatukan).
- src/data/planets.json: Matahari + 8 planet, setiap nilai punya nilai/satuan/sumber (NASA primer). Pluto tidak dimasukkan.
- src/data/sources.js: renderer daftar sumber.
- src/styles/design.css: token anti-slop (bg #06080c, teks #e8e4da, aksen #e8a33d, Fraunces+JetBrains Mono, tabel data, struktur, misi, sumber, progres bar, tooltip, label, kontrol).
- TEXTURES_TODO.md: daftar 17 berkas tekstur (URL asli divalidasi ada di halaman sumber tapi servernya 404) → fallback prosedural FBM dipakai saat tekstur hilang.
- CATATAN.md: data struktur Bumi belum reverifikasi manual (USGS 403).

Router: src/main.js (class App). Renderer: src/core/Scene.js (class Scene3D). Home constructor terima { scene3d, canvas, onGoTo } — cocok.

## Fase 2 — KODE UTAMA SELESAI (di atas rencana)
- src/core/Scene.js: renderer, kamera, sinar matahari, bintang (magnitudo bervariasi), dispose, pause saat tab tersembunyi, DPR maks 2 (1.5 mobile).
- src/core/Orbits.js: garis orbit ellips dengan kemiringan.
- src/planets/Textures.js: Loader + fallback kanvas FBM jika file hilang.
- src/planets/PlanetMesh.js: bola, atmosfere Fresnel (shader tipis di tepi), awan, rotasi (Venus balik, Uranus negatif), orbit.
- src/planets/SunMesh.js: shader granulasi FBM + cahaya halus (bloom terkontrol tanpa post-proses).
- src/pages/home.js: beranda — 8 planet mengorbit skala dikompresi, hover (tooltip 1 baris fakta, kursor, membesar), label HTML dengan anti-tumpang, kontrol (jeda/putar, kecepatan, orbit, label), ScrollTrigger scrubs kecepatan simulasi, klik → fly kamera + hash.
- src/pages/planetPage.js: 9 halaman (Matahari + 8 planet), hero, tabel data, struktur, misi, sumber, nav (←, prev/next, progres scroll), gerak kamera unik per planet di-scrub scroll.
- src/main.js: router hash (#/beranda, #/matahari, dst), Lenis, mount/unmount + dispose saat pindah halaman.

## Belum terverifikasi secara visual
- PERBAIKIAN layar hitam: canvas `#gl` sekarang diberi styling inline (fixed full-viewport, background #06080c) dan paksa ukuran di App konstruktor; `scene3d.render()` dipanggil tiap frame di loop App; init dibungkus try/catch dengan error overlay di layar; beranda merender judul ke `#app`; fallback daftar planet statis saat WebGL hilang. Asal penyebab: kanvas tidak hadir dengan jaminan ukuran/visibilitas inline dan beranda hanya me-render ke WebGL tanpa konten HTML di `#app`, sehingga saat WebGL menghasilkan frame hitam (tidak ada exception JS) layar jadi hitam total tanpa pesan di konsol.
- Tidak dapat melihat layar browser langsung. User harus verifikasi `npm run dev` dan konsol browser.
- Tekstur belum diunduh (server sumber 404) → tampilan pakai fallback prosedural.

## Open
- Verifikasi konsol browser bersih setelah `npm run dev`.
- Ambil screenshot + uji anti-slop (5 pertanyaan).
- Fase 3-4 detail animasi per planet (sekarang masih gerak kamera generik per planet, perlu diperkaya per spesifikasi).
- Verifikasi data struktur Bumi + misi ke sumber primer.
