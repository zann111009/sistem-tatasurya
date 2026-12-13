export function renderSources(extra = []) {
  const utama = [
    { nama: "NASA Planetary Fact Sheet (metric)", url: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/" },
    { nama: "NSSDCA Sun Fact Sheet", url: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html" },
    { nama: "NASA Solar System Exploration - Planets", url: "https://science.nasa.gov/solar-system/planets/" }
  ];
  const all = [...utama, ...extra];
  const items = all.map((s, i) => `<li><a href="${s.url}" target="_blank" rel="noopener">${i + 1}. ${s.nama}</a></li>`).join("");
  return `
<section class="sumber" aria-labelledby="sumber-h">
  <h2 id="sumber-h" class="sumber-h">Sumber</h2>
  <p class="sumber-cat">Angka pada halaman ini merujuk pada sumber primer di atas. Jumlah bulan mencerminkan pencacahan per 13 November 2026 dan dapat berubah seiring penemuan baru.</p>
  <ol class="sumber-list">${items}</ol>
</section>
`;
}
