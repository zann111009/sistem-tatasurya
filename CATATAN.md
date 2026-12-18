Catatan data yang Belum diverifikasi manual (sumber primer tak tersedia saat build):

1. Struktur dalam Bumi + suhu tiap lapisan (kerak 5-70 km, mantel hingga ~2.900 km, inti luar cair ~2.900-5.150 km, inti dalam padat jari-jari ~1.220 km, suhu ~5.500 °C) — asupan umum USGS/NASA, USGS (usgs.gov) mengembalikan 403 selama build, verifikasi manual diperlukan.
2. Detail misi eksplorasi per planet (nama, tahun, badan) — diambil dari riwayat misi NASA publik, tiap halaman akan disusuni dengan verifikasi ke science.nasa.gov pada fase berikutnya.

Seluruh angka fisik (diameter, massa, gravitasi, rotasi, orbit, jarak, suhu, kemiringan, jumlah bulan) diverifikasi dari NASA Planetary Fact Sheet (per 13 November 2026) dan NSSDCA Sun Fact Sheet (9 Mei 2024).
Pluto sengaja tidak dimasukkan (planet kerdil, IAU 2006).

## Pembaruan 14 Desember 2026

- **Tekstur prosedural, bukan citra misi.** Semua file di `public/assets/textures/` dibuat oleh `tools/gen_textures.py`
  (`python3 tools/gen_textures.py [nama ...]`, butuh numpy dan Pillow). Pola umum tiap benda mengikuti ciri nyata
  (pita Jupiter, Bintik Merah Besar, Valles Marineris, tudung es Mars, cincin Saturnus dengan Celah Cassini), tetapi
  **bentuk benua Bumi dikarang**, bukan peta sebenarnya. Untuk citra asli, unduh peta ekuirektangular dari
  solarsystemscope.com/textures (CC BY 4.0) atau NASA/USGS, lalu timpa file bernama sama.
- **Beranda:** label tidak lagi didorong-dorong (hanya meredup saat bertumpuk); hover dihitung per frame di ruang layar;
  area tangkap Matahari = piringannya; ada sabuk asteroid (900 batu) dan meteor jatuh.
- **Halaman Bumi:** bola terbelah mengikuti scroll (`src/pages/earth/EarthCutaway.js`). Ketebalan kerak digambar ±8x
  lebih tebal; batas mantel, inti luar, dan inti dalam sesuai skala. Angka di `lapisan` (planets.json) masih
  `"verified": false` dan perlu dicocokkan ke USGS.
- **Matahari dan 7 planet lain** memakai tahap yang sama dengan Bumi (`src/pages/stage/BodyCutaway.js`): sumbu miring
  sesuai data lalu meluruskan diri, bola terbelah mengikuti scroll, bidang potong berlapis, label dan garis penunjuk.
  Ketebalan lapisan adalah **skema ilustratif** (catatan skalanya tertulis di tiap halaman); angka yang sungguhan dari
  data: inti Merkurius ±85%, inti Mars dan Uranus ±setengah radius, zona Matahari (0,7 / 0,25 R). Pengaturan tiap benda
  ada di `BODY_CONFIG`. Cincin Saturnus memudar saat bola terbelah.
- Perbaikan teks data (planets.json): "leman" -> "lempeng", "Antarksa" -> "Antariksa", "Inkliniasi" -> "Inklinasi", serta
  beberapa kalimat struktur Matahari, Merkurius, Venus, Jupiter, Saturnus, Uranus, Neptunus yang salah kata
  ("plasna", "radiasi radiasi", "bersejarah" -> "berbatu", "biru dharma", dst).

## Pembaruan 17 Desember 2026 — Katalog objek tata surya

Halaman baru **`#/katalog`** (daftar) dan **`#/katalog/<id>`** (detail) memuat 28 objek di luar Matahari dan 8 planet. **Beranda (`home.js`) tidak diubah pada tahap ini.**

- 5 planet kerdil: Ceres, Pluto, Haumea, Makemake, Eris
- 16 bulan: Bulan, Phobos, Deimos, Io, Europa, Ganymede, Callisto, Titan, Enceladus, Mimas, Rhea, Iapetus, Miranda, Titania, Triton, Charon
- 3 wilayah: Sabuk asteroid, Sabuk Kuiper, Awan Oort (visual skematis berupa titik-titik, bukan model nyata)
- 4 benda kecil: Vesta, Bennu, Komet Halley, 67P/Churyumov-Gerasimenko

File baru: `src/data/katalog.json`, `src/pages/katalogPage.js`, `src/pages/objectPage.js`, `src/pages/katalog/shared.js`, `tools/gen_textures_katalog.py` (24 tekstur `public/assets/textures/kat_*.jpg`, 1024x512). Perubahan di file lama: `main.js` (rute), `planetPage.js` (tombol "Katalog" dan tautan bulan), `design.css` (blok Katalog di akhir berkas).

Penting untuk dibaca:
- **Tekstur prosedural**, bukan foto NASA: hanya mewakili warna/pola umum. Bentuk benda tak beraturan (Phobos, Deimos, Bennu, Halley, 67P) adalah perkiraan; Haumea digambar elipsoid dengan perbandingan sumbu perkiraan (1 : 0,73 : 0,49); sumbu ketiga Halley diasumsikan; 67P disederhanakan (aslinya dua cuping).
- **Data kosong disengaja**: nilai yang tidak bisa diverifikasi dari sumber resmi (massa Haumea/Makemake/Eris, gravitasi Ceres, rotasi Phobos/Deimos, dll.) tidak ditampilkan. Beberapa nilai turunan (massa Ceres dari GM, gravitasi/kecepatan lepas bulan dari GM) dijelaskan di bagian "Catatan data & verifikasi" tiap halaman.
- Status misi diperiksa 15 Desember 2026 (mis. Artemis II sudah terbang April 2026; MMX masih dalam perjalanan; Europa Clipper dan JUICE belum tiba). Cek ulang bila dipakai lama setelah itu.
- Awan Oort hipotetis (belum teramati); batas jaraknya bervariasi antar sumber.
- Tekstur dibuat ulang dengan `python3 tools/gen_textures_katalog.py [nama]` (butuh numpy dan Pillow).
- Belum ada tautan ke Katalog di beranda (sesuai permintaan "jangan usik beranda"). Bila Anda mengizinkan, cukup tambahkan satu tombol kecil; sampai saat itu Katalog dibuka dari tombol "Katalog" di tiap halaman planet atau lewat alamat `#/katalog`.
