import catalogData from "../data/catalog.json";
import planetsData from "../data/planets.json";

export class CatalogPage {
  constructor({ onBack, onSelectObject }) {
    this.onBack = onBack;
    this.onSelectObject = onSelectObject;
    this.currentCategory = "semua";
    this.searchQuery = "";
    this._renderHTML();
    this._bindEvents();
  }

  _renderHTML() {
    const { kategori, items } = catalogData;

    const navHtml = `
<nav class="nav-bawah" style="position: sticky; top: 0; z-index: 100; backdrop-filter: blur(12px); background: rgba(5,7,13,0.85); border-bottom: 1px solid var(--border);">
  <button class="tombol-nav" id="btn-cat-back">← Kembali ke Beranda</button>
  <div style="font-size: var(--fs-small); color: var(--text-dim); display: flex; align-items: center; gap: 8px;">
    <span>🚀 <b>${items.length}</b> Objek Terdata</span>
  </div>
</nav>`;

    const filterButtons = kategori.map((k) => `
      <button class="tombol-filter ${k.id === this.currentCategory ? 'aktif' : ''}" data-cat="${k.id}">
        ${k.label}
      </button>
    `).join("");

    const html = `
${navHtml}
<section class="catalog-hero" style="padding-top: 3rem; padding-bottom: 2rem;">
  <div class="beranda-label-kecil">EKSPLORASI TATA SURYA</div>
  <h1 class="nama-besar" style="font-size: clamp(2rem, 4vw, 3.2rem); margin-bottom: 0.5rem;">Katalog Objek Tata Surya</h1>
  <p class="sub-satu" style="max-width: 60ch;">
    Jelajahi planet kerdil, satelit alami (bulan), asteroid berharga, komet periodik, dan wilayah terluar tata surya dengan data ilmiah terverifikasi NASA.
  </p>

  <div class="catalog-controls" style="margin-top: 2rem; display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; justify-content: space-between;">
    <div class="search-box-wrap" style="position: relative; flex: 1; min-width: 260px; max-width: 400px;">
      <input type="text" id="cat-search" placeholder="🔍 Cari nama objek, bulan, atau tipe..." value="${this.searchQuery}" 
        style="width: 100%; padding: 0.65rem 1rem; background: var(--panel); border: 1px solid var(--border); border-radius: 4px; color: var(--text); font-family: inherit; font-size: 0.95rem;">
    </div>
    <div class="filter-group" style="display: flex; flex-wrap: wrap; gap: 0.4rem;">
      ${filterButtons}
    </div>
  </div>
</section>

<section class="catalog-grid-section" style="padding-top: 0;">
  <div id="catalog-grid" class="catalog-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.25rem;">
    ${this._renderCards()}
  </div>
</section>
`;

    document.getElementById("app").innerHTML = html;
  }

  _renderCards() {
    const { items } = catalogData;
    const filtered = items.filter((item) => {
      const matchCat = this.currentCategory === "semua" || item.kategori === this.currentCategory;
      const q = this.searchQuery.toLowerCase().trim();
      const matchQuery = !q || item.nama.toLowerCase().includes(q) || item.tipe.toLowerCase().includes(q) || (item.faktaRingkas && item.faktaRingkas.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });

    if (filtered.length === 0) {
      return `
        <div style="grid-column: 1 / -1; padding: 3rem 1rem; text-align: center; color: var(--text-dim); background: var(--panel); border: 1px dashed var(--border); border-radius: 4px;">
          <p style="font-size: 1.2rem; margin-bottom: 0.5rem;">Tidak ada objek yang sesuai dengan pencarian "${this.searchQuery}".</p>
          <p style="font-size: 0.9rem;">Coba ganti kata kunci atau pilih kategori lain.</p>
        </div>
      `;
    }

    return filtered.map((item) => {
      let parentText = "";
      if (item.indukId) {
        let parentName = item.indukId.toUpperCase();
        if (item.indukId === "bumi") parentName = "Bumi";
        else if (item.indukId === "mars") parentName = "Mars";
        else if (item.indukId === "jupiter") parentName = "Jupiter";
        else if (item.indukId === "saturnus") parentName = "Saturnus";
        else if (item.indukId === "uranus") parentName = "Uranus";
        else if (item.indukId === "neptunus") parentName = "Neptunus";
        else if (item.indukId === "pluto") parentName = "Pluto";
        parentText = `<span class="parent-tag" style="display: inline-block; padding: 2px 8px; background: rgba(255,255,255,0.06); border-radius: 3px; font-size: 0.75rem; color: var(--accent); margin-bottom: 0.5rem;">Mengorbit ${parentName}</span>`;
      }

      const accent = item.warnaAksen || "#e8a64a";

      return `
        <div class="card-objek" data-id="${item.id}" style="background: var(--panel); border: 1px solid var(--border); border-radius: 4px; padding: 1.25rem; display: flex; flex-direction: column; justify-content: space-between; transition: transform 0.2s ease, border-color 0.2s ease; cursor: pointer;">
          <div>
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.4rem;">
              <span style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-dim2); font-family: monospace;">${item.tipe}</span>
              <span style="width: 10px; height: 10px; border-radius: 50%; background: ${accent}; display: inline-block; box-shadow: 0 0 8px ${accent}88;"></span>
            </div>
            ${parentText}
            <h3 style="font-size: 1.35rem; color: var(--text); margin-bottom: 0.5rem;">${item.nama}</h3>
            <p style="font-size: 0.88rem; color: var(--text-dim); line-height: 1.45; margin-bottom: 1rem; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;">
              ${item.faktaRingkas}
            </p>
          </div>
          <div style="border-top: 1px solid rgba(255,255,255,0.05); padding-top: 0.75rem; display: flex; align-items: center; justify-content: space-between;">
            <span style="font-size: 0.8rem; color: var(--accent); font-family: monospace;">Lihat 3D &amp; Detail →</span>
          </div>
        </div>
      `;
    }).join("");
  }

  _bindEvents() {
    const btnBack = document.getElementById("btn-cat-back");
    if (btnBack) btnBack.addEventListener("click", () => this.onBack());

    const searchInput = document.getElementById("cat-search");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        this.searchQuery = e.target.value;
        const grid = document.getElementById("catalog-grid");
        if (grid) grid.innerHTML = this._renderCards();
        this._bindCardClicks();
      });
    }

    const filterBtns = document.querySelectorAll(".tombol-filter");
    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        filterBtns.forEach((b) => b.classList.remove("aktif"));
        btn.classList.add("aktif");
        this.currentCategory = btn.dataset.cat;
        const grid = document.getElementById("catalog-grid");
        if (grid) grid.innerHTML = this._renderCards();
        this._bindCardClicks();
      });
    });

    this._bindCardClicks();
  }

  _bindCardClicks() {
    const cards = document.querySelectorAll(".card-objek");
    cards.forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.dataset.id;
        if (id && this.onSelectObject) {
          this.onSelectObject(id);
        }
      });
    });
  }

  dispose() {}
}
