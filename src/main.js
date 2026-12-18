import "@fontsource/fraunces";
import "@fontsource/jetbrains-mono";
import "./styles/design.css";
import * as THREE from "three";
import { Scene3D } from "./core/Scene.js";
import { Home } from "./pages/home.js";
import { PlanetPage } from "./pages/planetPage.js";
import { KatalogPage } from "./pages/katalogPage.js";
import { ObjectPage } from "./pages/objectPage.js";
import { byId as katalogById } from "./pages/katalog/shared.js";
import data from "./data/planets.json";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

function tampilkanError(pesan) {
  if (document.getElementById("err-overlay")) return;
  const el = document.createElement("pre");
  el.id = "err-overlay";
  el.style.cssText =
    "position:fixed;inset:0;z-index:9999;margin:0;padding:24px;background:#05070d;color:#ff6b6b;font:14px/1.5 monospace;white-space:pre-wrap;overflow:auto";
  el.textContent = pesan;
  document.body.appendChild(el);
}
window.addEventListener("error", (e) =>
  tampilkanError("Error: " + e.message + "\n" + (e.filename || "") + ":" + (e.lineno || ""))
);
window.addEventListener("unhandledrejection", (e) =>
  tampilkanError("Promise gagal: " + ((e.reason && (e.reason.stack || e.reason.message)) || e.reason))
);
if (!location.hash) location.hash = "#/beranda";

const IDS = ["matahari", "merkurius", "venus", "bumi", "mars", "jupiter", "saturnus", "uranus", "neptunus"];

export class App {
  constructor() {
    console.log("[init] mulai");
    try {
      this.canvas = document.getElementById("gl");
      if (!this.canvas) throw new Error("canvas#gl tidak ditemukan");

      this.canvas.style.position = "fixed";
      this.canvas.style.inset = "0";
      this.canvas.style.width = "100%";
      this.canvas.style.height = "100%";
      this.canvas.style.zIndex = "0";
      this.canvas.style.display = "block";

      this.scene3d = new Scene3D({ canvas: this.canvas });

      window.addEventListener("error", (e) => this._showError(e.error ? e.error : new Error(e.message)));
      window.addEventListener("unhandledrejection", (e) => this._showError(e.reason ? (e.reason instanceof Error ? e.reason : new Error(String(e.reason))) : new Error(String(e))));

      this.page = null;
      this.lenis = null;
      this._route = null;
      this._rafId = null;

      const initial = location.hash || "#/beranda";
      console.log("[route] hash=" + initial);
      this._go(initial);

      window.addEventListener("hashchange", () => {
        const h = location.hash;
        console.log("[route] hash=" + h);
        this._go(h);
      });

      this._loop();
    } catch (err) {
      console.error(err);
      this._showError(err);
    }
  }

  _showError(err) {
    const name = err && err.name ? err.name : "Error";
    const msg = err && err.message ? err.message : String(err);
    const stack = err && err.stack ? err.stack.split("\n")[0] : "";
    const el = document.getElementById("app");
    if (el) {
      el.style.color = "#b00";
      el.innerHTML = `<div style="padding:2rem;font-family:monospace;color:#b00;white-space:pre-wrap">${name}: ${msg}${stack ? "\n" + stack : ""}</div>`;
    }
    console.error(err);
  }

  _go(hash) {
    const rid = hash.replace("#/", "").toLowerCase();
    const isKat = rid === "katalog" || (rid.startsWith("katalog/") && !!katalogById(rid.slice(8)));
    const wanted = rid === "" ? "#/beranda" : rid === "beranda" || IDS.includes(rid) || isKat ? "#/" + rid : "#/beranda";
    if (wanted !== hash) {
      location.hash = wanted; // memicu hashchange dengan hash yang benar
      return;
    }
    if (this._route === hash) return;
    const oldHash = this._route || "(none)";
    console.log("[route] destroy " + oldHash);
    console.log("[route] mount " + hash);

    // Destroy halaman lama
    if (this.page && this.page.dispose) this.page.dispose();
    this.page = null;
    if (this.lenis) { this.lenis.destroy(); this.lenis = null; }
    document.getElementById("app").innerHTML = "";

    // Reset shared renderer state
    this.scene3d.clearPage();
    this.scene3d.resetShared();

    this._route = hash;
    const id = rid;
    const target = wanted;

    try {
      window.scrollTo(0, 0);
      if (target === "#/beranda") {
        this.lenis = new Lenis({ lerp: 0.08, smoothWheel: true });
        this.lenis.on("scroll", ScrollTrigger.update);
        this.page = new Home({ scene3d: this.scene3d, canvas: this.canvas, onGoTo: (i) => { location.hash = "#/" + i; } });
        this._isHome = true;
      } else if (target === "#/katalog" || target.startsWith("#/katalog/")) {
        document.body.style.overflow = "";
        this.lenis = new Lenis({ lerp: 0.08, smoothWheel: true });
        this.lenis.on("scroll", ScrollTrigger.update);
        const balik = (t) => { location.hash = t ? "#/" + t : "#/beranda"; };
        this.page = target === "#/katalog"
          ? new KatalogPage({ scene3d: this.scene3d, onBack: (t) => balik(t) })
          : new ObjectPage({ id: id.slice(8), scene3d: this.scene3d, onBack: balik });
        this._isHome = false;
      } else {
        document.body.style.overflow = "";
        this.lenis = new Lenis({ lerp: 0.08, smoothWheel: true });
        this.lenis.on("scroll", ScrollTrigger.update);
        this.page = new PlanetPage({ canvas: this.canvas, scene3d: this.scene3d, id, onBack: (t) => { location.hash = t ? "#/" + t : "#/beranda"; } });
        this._isHome = false;
      }
      console.log("[route] canvas count=" + document.querySelectorAll("canvas").length);
    } catch (err) {
      console.error(err);
      this._showError(err);
    }
  }

  _loop() {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      if (this.lenis) this.lenis.raf(now);
      if (this.page && this.page.tick) this.page.tick(dt);
      if (this._isHome) {
        this.scene3d.tickPageObjects(dt);
        this.scene3d.render();
      } else if (this.page && this.page.render) {
        this.page.render();
      }
      last = now;
      this._rafId = requestAnimationFrame(tick);
    };
    console.log("[loop] frame pertama");
    this._rafId = requestAnimationFrame(tick);
  }
}

new App();
