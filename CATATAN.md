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
- **Halaman planet lain:** jarak kamera kini mengikuti ukuran kotak hero (sebelumnya planet menimpa teks); cincin
  Saturnus bertekstur. Animasi khusus planet lain (pita awan Jupiter bergerak, dsb.) belum dikerjakan.
- Perbaikan teks data: "leman" -> "lempeng", "Antarksa" -> "Antariksa", "Inkliniasi" -> "Inklinasi".
