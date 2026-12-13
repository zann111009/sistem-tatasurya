# TEXTURES_TODO.md

Berkas tekstur yang SUDAH diverifikasi tautannya di halaman sumber
(https://www.solarsystemscope.com/textures, lisensi CC BY 4.0, INOVE) tapi
berkasnya bernilai 404 pada server saat diuji (12 Desember 2026).
Unduh manual jika tautan kembali aktif, lalu taruh di
`public/assets/textures/` dengan nama berkas di kolom "Asal".

| Asal (nama di server) | Simpan sebagai | Digunakan untuk | Resolusi target |
|---|---|---|---|
| download/8k_sun.jpg | sun.jpg | Matahari | 4096x2048 |
| download/8k_earth_daymap.jpg | earth_daymap.jpg | Bumi siang | 4096x2048 |
| download/8k_earth_nightmap.jpg | earth_nightmap.jpg | Bumi lampu kota malam | 4096x2048 |
| download/8k_earth_clouds.jpg | earth_clouds.jpg | Bumi awan (alpha) | 4096x2048 |
| download/8k_earth_normal_map.tif | earth_normal_map.jpg | Bumi normal | 4096x2048 |
| download/8k_earth_specular_map.tif | earth_specular_map.jpg | Bumi roughness/specular | 4096x2048 |
| download/8k_jupiter.jpg | jupiter.jpg | Jupiter | 4096x2048 |
| download/8k_saturn.jpg | saturn.jpg | Saturnus | 4096x2048 |
| download/2k_mercury.jpg | mercury.jpg | Merkurius | 2048x1024 |
| download/2k_venus_surface.jpg | venus_surface.jpg | Venus permukaan | 2048x1024 |
| download/2k_venus_atmosphere.jpg | venus_atmosphere.jpg | Venus awan (alpha) | 2048x1024 |
| download/2k_mars.jpg | mars.jpg | Mars | 2048x1024 |
| download/2k_uranus.jpg | uranus.jpg | Uranus | 2048x1024 |
| download/2k_neptune.jpg | neptune.jpg | Neptunus | 2048x1024 |
| download/2k_moon.jpg | moon.js | Bulan (Bumi) | 2048x1024 |
| download/2k_stars_milky_way.jpg | stars_milky_way.jpg | Latar Bima Sakti/bintang | 4096x2048 |
| download/2k_saturn_ring_alpha.png | saturn_ring_alpha.png | Cincin Saturnus (alpha strip) | 2048x1024 |

Catatan:
- File .tif (normal/specular Bumi) perlu dikonversi ke JPG/PNG sebelum dipakai Three.js.
- Ukuran "4096x2048" adalah target: jika hanya tersedia 8k, skalakan ke 4k.
- Jika seluruhnya tetap tidak tersedia, kode menggunakan tekstur prosedural (shader FBM/noise) sebagai fallback — tidak ada crash.
