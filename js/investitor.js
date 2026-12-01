/* ==========================================================================
   skro.z: investitorska stranica (investitor.html) i upravljanje (admin.html)
   Sadržaj dolazi iz Zoranovog OneDrive-a preko servera (folder server/).
   ========================================================================== */
(() => {
  // adresa servera (Cloudflare Worker)
  const API = "https://skroz-api.skroz-api.workers.dev";

  const strana = document.body.dataset.strana;
  if (strana !== "investitor" && strana !== "admin") return;
  const { $, $$, esc, IKONA, pojavi, lightbox, zumiranje, celeSlike, paralaksa } = window.SKROZ_UI;
  const { T, en } = window.SKROZ_JEZIK;
  const glavni = $("main");

  const IKONE = {
    pdf: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M12 4h17l9 9v31H12z"/><path d="M29 4v9h9"/><path d="M18 26h14M18 32h14M18 38h9"/></svg>',
    fajl: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M12 4h17l9 9v31H12z"/><path d="M29 4v9h9"/></svg>',
    mejl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="3" y="5" width="18" height="14"/><path d="m3 6 9 7 9-7"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    zatvori: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    original: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v6H4V6h6"/></svg>',
    oblak: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M7 18h11a4 4 0 0 0 .5-8 6 6 0 0 0-11.3-1.5A4.8 4.8 0 0 0 7 18Z"/></svg>',
    microsoft: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f25022" d="M2 2h9.5v9.5H2z"/><path fill="#7fba00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00a4ef" d="M2 12.5h9.5V22H2z"/><path fill="#ffb900" d="M12.5 12.5H22V22h-9.5z"/></svg>',
  };

  const datum = (iso) =>
    iso ? new Date(iso).toLocaleDateString(en ? "en-GB" : "sr-Latn-RS", { day: "numeric", month: "long", year: "numeric" }) : "";
  const datumVreme = (iso) =>
    iso
      ? new Date(iso).toLocaleString(en ? "en-GB" : "sr-Latn-RS", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
      : "";

  // 1 slika, 2-4 slike, 5+ slika (21 slika, 22 slike); engleski: 1 image, 2 images
  const mnozina = (n, [jedan, dva, pet], [one, many]) => {
    if (en) return `${n} ${n === 1 ? one : many}`;
    const d = n % 10, s = n % 100;
    return `${n} ${d === 1 && s !== 11 ? jedan : d >= 2 && d <= 4 && (s < 12 || s > 14) ? dva : pet}`;
  };
  const brojSlika = (n) => mnozina(n, ["slika", "slike", "slika"], ["image", "images"]);
  const brojStrana = (n) => mnozina(n, ["strana", "strane", "strana"], ["page", "pages"]);

  const parametri = new URLSearchParams(location.search);
  const P = parametri.get("p") || "";
  const PRIMER = P === "primer";

  const citaj = (kljuc, podrazumevano) => {
    try { return JSON.parse(localStorage.getItem(kljuc)) ?? podrazumevano; } catch (e) { return podrazumevano; }
  };
  const pisi = (kljuc, vrednost) => {
    try { localStorage.setItem(kljuc, JSON.stringify(vrednost)); } catch (e) {}
  };
  const citajTekst = (kljuc) => {
    try { return localStorage.getItem(kljuc) || ""; } catch (e) { return ""; }
  };

  async function zahtev(put, opcije = {}) {
    let r;
    try {
      r = await fetch(API + put, opcije);
    } catch (e) {
      const g = new Error("mreza");
      g.status = 0;
      throw g;
    }
    let podaci = null;
    try { podaci = await r.json(); } catch (e) {}
    if (!r.ok) {
      const g = new Error((podaci && podaci.greska) || "greska");
      g.status = r.status;
      throw g;
    }
    return podaci;
  }
  const javi = (put) => !PRIMER && fetch(API + put, { method: "POST", keepalive: true }).catch(() => {});

  // fajl u punom kvalitetu i umanjene slike (mala 400, srednja 1000, velika 1600, najveca 2560 px)
  const fajl = (x) => x.url || `${API}/fajl?p=${encodeURIComponent(P)}&id=${encodeURIComponent(x.id)}&v=${x.v}`;
  const slicica = (x, v = "velika") =>
    x.url
      ? (v === "mala" && x.mala) || x.slicica || x.url
      : `${API}/slicica?p=${encodeURIComponent(P)}&id=${encodeURIComponent(x.id)}&v=${x.v}&s=${v}`;
  const izvori = (x, najveca) =>
    x.url
      ? ""
      : ` srcset="${[["mala", 400], ["srednja", 1000], ["velika", 1600], ...(najveca ? [["najveca", 2560]] : [])]
          .map(([v, w]) => `${esc(slicica(x, v))} ${w}w`).join(", ")}"`;

  /* ==========================================================================
     INVESTITORSKA STRANICA
     ========================================================================== */

  let projekat = null;

  async function investitor() {
    // dok stiže spisak fajlova: naslovna slika i ime sa prošle posete (ako postoje)
    const brzo = PRIMER ? null : citaj("skroz-inv-" + P, null);
    glavni.innerHTML = ucitavanjeHtml(brzo);
    document.body.classList.add("spreman");

    let d;
    try {
      d = PRIMER ? primer() : await zahtev(`/projekat?p=${encodeURIComponent(P)}`);
    } catch (e) {
      if (e.status === 404) {
        try { localStorage.removeItem("skroz-inv-" + P); } catch (g) {}
      }
      glavni.innerHTML = e.status === 404
        ? stanje(T("rad.greska"), T("inv.nevazeciTekst"), T("inv.nevazeciNaslov"))
        : stanje(T("rad.greska"), T("inv.nedostupnoTekst"), T("inv.nedostupnoNaslov"));
      return;
    }
    projekat = d;
    prikaziProjekat(d);
    zabeleziPregled();
  }

  function ucitavanjeHtml(brzo) {
    const slika = brzo && brzo.slika && brzo.slika.src;
    return `
      <section class="rad-hero inv-hero inv-hero--ucitava${slika ? "" : " inv-hero--bez-slike"}" aria-busy="true">
        ${slika ? `<div class="rad-hero__slika"><img src="${esc(slika)}"${brzo.slika.srcset ? ` srcset="${esc(brzo.slika.srcset)}"` : ""} sizes="100vw" alt="" fetchpriority="high"></div>` : ""}
        <div class="okvir rad-hero__sadrzaj">
          <span class="oznaka inv-hero__oznaka">${T("inv.oznaka")}</span>
          ${brzo && brzo.naziv ? `<h1 class="rad-hero__naslov">${esc(brzo.naziv)}</h1>` : ""}
          <div class="inv-ucitava" role="status"><span>${T("inv.ucitavanje")}</span><i></i></div>
        </div>
      </section>`;
  }

  const naslovSekcije = (s) =>
    ({ renderi: T("inv.renderi"), panorame: T("rad.panoOznaka"), dokumentacija: T("inv.dokumentacija"), onsite: T("inv.onsite") })[s.vrsta] || s.naziv;
  const idSekcije = (s, i) => (["renderi", "panorame", "dokumentacija", "onsite"].includes(s.vrsta) ? `s-${s.vrsta}` : `s-${i}`);
  const najnoviji = (stavke) => stavke.map((x) => x.izmenjen).filter(Boolean).sort().pop();

  function prikaziProjekat(d) {
    document.title = `${d.naziv} | skro.z`;
    // ON SITE je uvek tu, zbog dugmeta "Dodaj fotografije"
    const sekcije = d.sekcije.filter((s) => s.stavke.length || s.vrsta === "onsite");
    if (!sekcije.some((s) => s.vrsta === "onsite")) sekcije.push({ vrsta: "onsite", naziv: "ON SITE", stavke: [] });
    const sveSlike = sekcije.filter((s) => s.vrsta !== "panorame").flatMap((s) => s.stavke.filter((x) => x.vrsta === "slika"));
    const naslovna = (sekcije.find((s) => s.vrsta === "renderi") || {}).stavke?.find((x) => x.vrsta === "slika") || sveSlike[0];
    const heroIzvori = naslovna ? izvori(naslovna, true) : "";
    if (!PRIMER) {
      pisi("skroz-inv-" + P, {
        naziv: d.naziv,
        slika: naslovna ? { src: slicica(naslovna, "velika"), srcset: (heroIzvori.match(/srcset="([^"]*)"/) || [])[1]?.replace(/&amp;/g, "&") || "" } : null,
      });
    }

    let html = `
      <section class="rad-hero inv-hero${naslovna ? "" : " inv-hero--bez-slike"}">
        ${naslovna ? `<div class="rad-hero__slika"><img src="${esc(slicica(naslovna, "velika"))}"${heroIzvori} sizes="100vw" alt="" fetchpriority="high"></div>` : ""}
        <div class="okvir rad-hero__sadrzaj">
          <span class="oznaka inv-hero__oznaka">${T("inv.oznaka")}</span>
          <h1 class="rad-hero__naslov">${esc(d.naziv)}</h1>
          <div class="rad-hero__meta">
            <div><span>${T("inv.azurirano")}</span><b>${esc(datum(d.azurirano))}</b></div>
            ${sekcije.map((s, i) => (s.stavke.length ? `<div><a href="#${idSekcije(s, i)}"><span>${esc(naslovSekcije(s))}</span><b>${s.stavke.length}</b></a></div>` : "")).join("")}
          </div>
        </div>
      </section>`;

    let brojac = 0;
    const pozadina = () => (brojac++ % 2 ? " sekcija--siva" : "");
    const glava = (oznaka, naslov) => `
      <div class="sekcija__glava">
        <span class="oznaka" data-pojavi>${esc(oznaka)}</span>
        <h2 class="naslov-sekcije" data-reci>${esc(naslov)}</h2>
      </div>`;

    const panorame = [];
    let prvaPano = true;
    sekcije.forEach((s, i) => {
      if (s.vrsta === "panorame") {
        panorame.push(...s.stavke.filter((x) => x.vrsta === "slika"));
        if (!prvaPano) return;
        prvaPano = false;
        html += `
          <section class="sekcija pano-sekcija${pozadina()}" id="s-panorame">
            <div class="okvir">
              ${glava(T("rad.panoOznaka"), T("rad.panoNaslov"))}
              <div class="pano" data-pojavi>
                <div class="pano__pregledac" id="pano-pregledac"></div>
                <div class="pano__savet">${IKONA.ruka}<span>${T("rad.panoSavet")}</span></div>
              </div>
              <div class="pano__sobe" role="tablist" aria-label="${T("rad.prostorije")}"></div>
            </div>
          </section>`;
        return;
      }
      const slike = s.stavke.filter((x) => x.vrsta === "slika");
      const ostali = s.stavke.filter((x) => x.vrsta !== "slika");
      let sadrzaj;
      if (s.vrsta === "renderi") {
        // renderi su jedna kartica; klik otvara sve rendere
        sadrzaj = albumKarticaHtml(s, slike) + dokumentiHtml(ostali);
      } else if (s.vrsta === "onsite") {
        sadrzaj = otpremanjeHtml() + `<div class="sekcija__sadrzaj">${onsiteHtml(s)}</div>`;
      } else {
        // dokumentacija, ostali folderi i fajlovi van foldera: kartice dokumenata
        sadrzaj = `<div class="sekcija__sadrzaj">${dokumentiHtml(s.stavke)}</div>`;
      }
      html += `
        <section class="sekcija${pozadina()}" id="${idSekcije(s, i)}" data-sekcija="${i}">
          <div class="okvir">
            ${glava(s.vrsta === "ostalo" ? T("inv.ostalo") : T("inv.oznaka"), naslovSekcije(s))}
            ${sadrzaj}
          </div>
        </section>`;
    });

    html += `
      <section class="sekcija inv-prosledi${pozadina()}">
        <div class="okvir inv-prosledi__unutra">
          <p>${esc(d.naziv)}</p>
          <button class="dugme inv-prosledi__dugme" type="button" data-prosledi>${IKONE.link}<span>${T("inv.prosledi")}</span></button>
        </div>
      </section>`;

    glavni.innerHTML = html;
    sekcije.forEach((s, i) => s.vrsta !== "panorame" && poveziSekciju(s, $(`[data-sekcija="${i}"]`)));

    if (panorame.length) {
      $(".pano__sobe").innerHTML = panorame.length > 1
        ? panorame.map((x, k) => `
            <button class="soba${k === 0 ? " je-aktivna" : ""}" type="button" role="tab" aria-selected="${k === 0}" data-soba="${k}">
              <span class="soba__slika"><img src="${esc(slicica(x, "mala"))}" alt="" loading="lazy"></span>
              <span class="soba__ime">${esc(x.naziv)}</span>
            </button>`).join("")
        : "";
      window.SKROZ_RAD = { panorame: panorame.map((x) => ({ naziv: x.naziv, slika: fajl(x), slicica: slicica(x, "mala") })) };
      window.SKROZ_NAZIV_POGLEDA = (x) => x.naziv;
      import("./panorama.js");
    }

    $("[data-prosledi]").addEventListener("click", () => prosledi(d.naziv));
    paralaksa($(".rad-hero__slika"));
    pojavi();
  }

  // kartica "Renderi" (kao rad na početnoj): klik otvara sve rendere
  function albumKarticaHtml(s, slike) {
    if (!slike.length) return "";
    const naslovna = slike[1] || slike[0];
    return `
      <button class="rad inv-album" type="button" data-album data-pojavi="slika">
        <span class="rad__slika otkrij">
          <img src="${esc(slicica(naslovna, "velika"))}"${izvori(naslovna, true)} sizes="(max-width: 700px) 100vw, 92vw" alt="${esc(naslovSekcije(s))}" loading="lazy">
          <span class="rad__pogledaj">${T("inv.pogledajSve")} ${IKONA.strelica}</span>
        </span>
        <span class="rad__info">
          <span class="rad__broj">${String(slike.length).padStart(2, "0")}</span>
          <span class="rad__naslov">${esc(naslovSekcije(s))}</span>
          <span class="rad__meta">${brojSlika(slike.length)} · ${T("inv.azuriranoKratko")}: ${esc(datum(najnoviji(slike)))}</span>
        </span>
      </button>`;
  }

  function galerijaHtml(stavke, saPojavom = true) {
    return `
      <div class="galerija">
        ${stavke.map((x, k) => `
          <button class="galerija__stavka" type="button"${saPojavom ? ` data-pojavi="slika" style="--kasni:${k % 3 === 2 ? 0.08 : 0}s"` : ""} data-indeks="${k}" aria-label="${T("rad.uvecaj")} ${k + 1}">
            <span class="otkrij" style="display:block;width:100%;height:100%"><img src="${esc(slicica(x, "velika"))}"${izvori(x)} sizes="${k % 3 === 0 ? "(max-width: 700px) 100vw, 92vw" : "(max-width: 700px) 100vw, 46vw"}" alt="${esc(x.naziv)}" loading="lazy" draggable="false"></span>
          </button>`).join("")}
      </div>`;
  }

  function onsiteHtml(s) {
    const slike = s.stavke.filter((x) => x.vrsta === "slika");
    const ostali = s.stavke.filter((x) => x.vrsta !== "slika");
    if (!s.stavke.length) return `<p class="inv-prazno">${T("inv.prazno")}</p>`;
    return `${slike.length ? galerijaHtml(slike) : ""}${dokumentiHtml(ostali)}`;
  }

  // kartice dokumenata: PDF (prva strana), slike i ostali fajlovi
  function dokumentiHtml(stavke) {
    if (!stavke.length) return "";
    let k = 0;
    return `
      <div class="dokumenti">
        ${stavke.map((x) => {
          const slika = x.vrsta === "slika";
          const pdf = x.vrsta === "pdf";
          const prikaz = slika || pdf
            ? `<img src="${esc(slicica(x, "velika"))}"${izvori(x)} sizes="(max-width: 700px) 100vw, 46vw" alt="" loading="lazy" onerror="this.parentNode.classList.add('bez-slike')"${pdf ? ` onload="this.parentNode.style.aspectRatio = Math.min(1.8, Math.max(0.6, this.naturalWidth / this.naturalHeight))"` : ""}>`
            : "";
          const unutra = `
            <span class="dok__slika${slika ? " dok__slika--foto" : ""}${slika || pdf ? "" : " bez-slike"}">${prikaz}${pdf ? IKONE.pdf : IKONE.fajl}</span>
            <span class="dok__ime">${esc(x.naziv)}</span>
            <span class="dok__datum">${T("inv.azuriranoKratko")}: ${esc(datum(x.izmenjen))}</span>`;
          if (slika) return `<button class="dok" type="button" data-pojavi data-dok-slika="${k++}">${unutra}</button>`;
          if (pdf) return `<button class="dok" type="button" data-pojavi data-pdf="${esc(x.id)}">${unutra}</button>`;
          return `<a class="dok" data-pojavi href="${esc(fajl(x))}" target="_blank" rel="noopener">${unutra}</a>`;
        }).join("")}
      </div>`;
  }

  function poveziSekciju(s, el) {
    if (!el) return;
    const slike = s.stavke.filter((x) => x.vrsta === "slika");
    if (s.vrsta === "renderi") {
      $("[data-album]", el)?.addEventListener("click", () => otvoriAlbum(s, slike));
    }
    const galerija = $(".galerija", el);
    if (galerija) {
      celeSlike(galerija);
      lightbox(slike.map(fajl), projekat.naziv, galerija);
    }
    // slike među dokumentima: uvećani pregled; PDF: pregledač dokumenta
    let lbDok = null;
    $$("[data-dok-slika]", el).forEach((b) => b.addEventListener("click", () => {
      lbDok ??= lightbox(slike.map(fajl), naslovSekcije(s), null);
      lbDok.otvori(Number(b.dataset.dokSlika));
    }));
    $$("[data-pdf]", el).forEach((b) => b.addEventListener("click", () => {
      const x = s.stavke.find((y) => y.id === b.dataset.pdf);
      if (x) otvoriPdf(x);
    }));
    pdfKartice(el, s);
    if (s.vrsta === "onsite") poveziOtpremanje(el, s);
  }

  /* Pregled PDF-a na kartici iscrtava se iz originalnog fajla: OneDrive sličica
     ne poštuje okrenute strane (položen nacrt bude razvučen). Dok se ne iscrta,
     vidi se OneDrive sličica. Fajlovi veći od 15 MB ostaju sa sličicom. */
  const redPdf = [];
  let pdfRadi = 0;
  function pdfKartice(el, s) {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((unosi) => unosi.forEach((u) => {
      if (!u.isIntersecting) return;
      io.unobserve(u.target);
      const x = s.stavke.find((y) => y.id === u.target.dataset.pdf);
      if (x && (x.velicina || 0) <= 15 * 1024 * 1024) {
        redPdf.push([u.target, x]);
        sledeciPdf();
      }
    }), { rootMargin: "300px 0px" });
    $$("[data-pdf]", el).forEach((b) => io.observe(b));
  }
  async function sledeciPdf() {
    if (pdfRadi >= 2 || !redPdf.length) return;
    pdfRadi++;
    const [b, x] = redPdf.shift();
    try {
      const kutija = $(".dok__slika", b);
      const lib = await ucitajPdfJs();
      const doc = await lib.getDocument({ url: fajl(x), disableRange: true, disableStream: true }).promise;
      const s = await doc.getPage(1);
      const v1 = s.getViewport({ scale: 1 });
      const sirina = Math.max(300, kutija.clientWidth) * Math.min(window.devicePixelRatio || 1, 2);
      const v = s.getViewport({ scale: sirina / v1.width });
      const c = document.createElement("canvas");
      c.className = "dok__platno";
      c.width = Math.floor(v.width);
      c.height = Math.floor(v.height);
      await s.render({ canvasContext: c.getContext("2d"), viewport: v }).promise;
      kutija.style.aspectRatio = String(Math.min(1.8, Math.max(0.6, v1.width / v1.height)));
      $("img", kutija)?.remove();
      kutija.classList.remove("bez-slike");
      kutija.prepend(c);
      doc.destroy();
    } catch (e) {
      // ostaje sličica sa OneDrive-a
    }
    pdfRadi--;
    sledeciPdf();
  }

  /* ---------- svi renderi: galerija preko cele stranice ---------- */

  function otvoriAlbum(s, slike) {
    const naslov = naslovSekcije(s);
    const fokus = document.activeElement;
    const a = document.createElement("div");
    a.className = "album";
    a.setAttribute("role", "dialog");
    a.setAttribute("aria-modal", "true");
    a.setAttribute("aria-label", naslov);
    a.innerHTML = `
      <div class="album__vrh">
        <div class="okvir album__vrh-unutra">
          <div class="album__naslov">
            <span class="oznaka">${esc(projekat.naziv)}</span>
            <h2>${esc(naslov)}</h2>
            <span class="album__broj">${brojSlika(slike.length)}</span>
          </div>
          <button class="lightbox__zatvori" type="button">${T("lightbox.zatvori")} <i></i></button>
        </div>
      </div>
      <div class="okvir album__sadrzaj">${galerijaHtml(slike, false)}</div>`;
    document.body.append(a);
    const pre = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    requestAnimationFrame(() => a.classList.add("otvoren"));
    celeSlike(a);
    const lb = lightbox(slike.map(fajl), naslov, a);

    let zatvoren = false;
    const zatvori = (izIstorije) => {
      if (zatvoren) return;
      zatvoren = true;
      removeEventListener("keydown", tastatura);
      removeEventListener("popstate", naNazad);
      lb.unisti();
      a.classList.remove("otvoren");
      setTimeout(() => a.remove(), 450);
      document.documentElement.style.overflow = pre;
      if (!izIstorije && history.state && history.state.album) history.back();
      fokus && fokus.focus();
    };
    const tastatura = (e) => e.key === "Escape" && !e.defaultPrevented && zatvori();
    // dugme "nazad" na telefonu zatvara uvećanu sliku, pa galeriju
    const naNazad = () => {
      if (lb.otvoren()) {
        lb.zatvori();
        history.pushState({ album: true }, "");
      } else zatvori(true);
    };
    history.pushState({ album: true }, "");
    addEventListener("keydown", tastatura);
    addEventListener("popstate", naNazad);
    $(".album__vrh .lightbox__zatvori", a).addEventListener("click", () => zatvori());
    $(".album__vrh .lightbox__zatvori", a).focus();
  }

  /* ---------- PDF: strana po strana, uvećavanje kao kod slika ---------- */

  let pdfjs;
  function ucitajPdfJs() {
    pdfjs ??= new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      s.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        res(window.pdfjsLib);
      };
      s.onerror = () => { pdfjs = null; rej(new Error("pdf.js")); };
      document.head.append(s);
    });
    return pdfjs;
  }

  async function otvoriPdf(x) {
    const fokus = document.activeElement;
    const lb = document.createElement("div");
    lb.className = "lightbox lightbox--pdf";
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");
    lb.setAttribute("aria-label", x.naziv);
    lb.innerHTML = `
      <div class="lightbox__vrh">
        <span class="pdf__info"><b>${esc(x.naziv)}</b><span data-strana></span></span>
        <div class="pdf__dugmad">
          <a class="pdf__original" href="${esc(fajl(x))}" target="_blank" rel="noopener" title="${T("inv.original")}">${IKONE.original}<span>${T("inv.original")}</span></a>
          <button class="lightbox__zatvori" type="button">${T("lightbox.zatvori")} <i></i></button>
        </div>
      </div>
      <div class="lightbox__scena"><p class="pdf__poruka">${T("pdf.ucitavanje")}</p></div>
      <div class="lightbox__dno"></div>`;
    document.body.append(lb);
    const pre = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    requestAnimationFrame(() => lb.classList.add("otvoren"));

    const scena = $(".lightbox__scena", lb);
    const oznakaStrane = $("[data-strana]", lb);
    let dokument = null;
    let n = 0;
    let platno = null;
    let redni = 0;
    let zatvoren = false;
    const zum = zumiranje(scena, () => platno, { prevuci: (smer) => idi(n + smer) });

    const zatvori = () => {
      if (zatvoren) return;
      zatvoren = true;
      removeEventListener("keydown", tastatura);
      removeEventListener("resize", naVelicinu);
      lb.classList.remove("otvoren");
      document.documentElement.style.overflow = pre;
      setTimeout(() => {
        lb.remove();
        dokument && dokument.destroy();
      }, 500);
      fokus && fokus.focus();
    };
    const tastatura = (e) => {
      if (e.key === "Escape") { e.preventDefault(); zatvori(); }
      else if (e.key === "ArrowLeft") idi(n - 1);
      else if (e.key === "ArrowRight") idi(n + 1);
      else if (e.key === "+" || e.key === "=") zum.uvecaj(1.5);
      else if (e.key === "-") zum.uvecaj(1 / 1.5);
    };
    addEventListener("keydown", tastatura);
    $(".lightbox__zatvori", lb).addEventListener("click", zatvori);
    $(".lightbox__zatvori", lb).focus();
    scena.addEventListener("click", (e) => e.target === scena && zatvori());

    // strana staje u ceo prostor pregledača
    const velicina = (odnos) => {
      const st = getComputedStyle(scena);
      const W = scena.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) - 16;
      const H = scena.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom) - 16;
      const w = Math.max(120, Math.min(W, H * odnos));
      return [w, w / odnos];
    };
    const postaviVelicinu = (c) => {
      const [w, h] = velicina(Number(c.dataset.odnos));
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    };
    const iscrtaj = async (s, sirinaPx) => {
      const v1 = s.getViewport({ scale: 1 });
      const v = s.getViewport({ scale: sirinaPx / v1.width });
      const c = document.createElement("canvas");
      c.className = "pdf__platno";
      c.width = Math.floor(v.width);
      c.height = Math.floor(v.height);
      c.dataset.odnos = String(v1.width / v1.height);
      await s.render({ canvasContext: c.getContext("2d"), viewport: v }).promise;
      return c;
    };
    const zameni = (c) => {
      postaviVelicinu(c);
      if (platno) {
        c.style.transform = platno.style.transform;
        c.style.transition = "none";
        platno.replaceWith(c);
        platno.width = 0; // oslobodi memoriju stare strane
      } else {
        $(".pdf__poruka", scena)?.remove();
        scena.prepend(c);
      }
      platno = c;
    };

    async function idi(novi) {
      if (!dokument) return;
      novi = Math.min(dokument.numPages, Math.max(1, novi));
      if (novi === n) return;
      n = novi;
      const moj = ++redni;
      oznakaStrane.textContent = dokument.numPages > 1 ? `${T("pdf.strana")} ${n} / ${dokument.numPages}` : "";
      $(".lightbox__strelica--levo", lb)?.toggleAttribute("disabled", n === 1);
      $(".lightbox__strelica--desno", lb)?.toggleAttribute("disabled", n === dokument.numPages);
      zum.reset();
      const s = await dokument.getPage(n);
      if (moj !== redni || zatvoren) return;
      const v1 = s.getViewport({ scale: 1 });
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      // prvo brzo, u veličini ekrana
      const brzo = await iscrtaj(s, Math.max(400, velicina(v1.width / v1.height)[0] * dpr));
      if (moj !== redni || zatvoren) return;
      zameni(brzo);
      // zatim oštro, za uvećavanje (najviše ~16 miliona piksela, koliko telefoni podnose)
      const skala = Math.min(4096 / Math.max(v1.width, v1.height), Math.sqrt(16e6 / (v1.width * v1.height)));
      const sirinaOstra = v1.width * skala;
      if (sirinaOstra > brzo.width * 1.2) {
        const ostro = await iscrtaj(s, sirinaOstra);
        if (moj !== redni || zatvoren) return (ostro.width = 0);
        zameni(ostro);
      }
    }

    let tajmer;
    const naVelicinu = () => {
      clearTimeout(tajmer);
      tajmer = setTimeout(() => {
        if (!platno) return;
        zum.reset();
        postaviVelicinu(platno);
      }, 120);
    };
    addEventListener("resize", naVelicinu);

    try {
      const lib = await ucitajPdfJs();
      dokument = await lib.getDocument({ url: fajl(x), disableRange: true, disableStream: true }).promise;
    } catch (e) {
      scena.innerHTML = `<p class="pdf__poruka">${T("pdf.greska")}</p>`;
      return;
    }
    if (zatvoren) return dokument.destroy();
    if (dokument.numPages > 1) {
      scena.insertAdjacentHTML("beforeend", `
        <button class="lightbox__strelica lightbox__strelica--levo" type="button" aria-label="${T("pdf.strana")} −">${IKONA.levo}</button>
        <button class="lightbox__strelica lightbox__strelica--desno" type="button" aria-label="${T("pdf.strana")} +">${IKONA.desno}</button>`);
      $(".lightbox__strelica--levo", lb).addEventListener("click", () => idi(n - 1));
      $(".lightbox__strelica--desno", lb).addEventListener("click", () => idi(n + 1));
      oznakaStrane.title = brojStrana(dokument.numPages);
    }
    idi(1);
  }

  /* ---------- evidencija ---------- */

  // anonimna oznaka uređaja: isti uređaj se broji kao jedan posetilac
  function oznakaUredjaja() {
    let u = citajTekst("skroz-uredjaj");
    if (!/^[A-Za-z0-9-]{8,64}$/.test(u)) {
      u = window.crypto && crypto.randomUUID
        ? crypto.randomUUID()
        : Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join("-");
      try { localStorage.setItem("skroz-uredjaj", u); } catch (e) {}
    }
    return u;
  }

  function zabeleziPregled() {
    if (PRIMER || citajTekst("skroz-admin")) return; // Zoranova otvaranja se ne broje
    const kljuc = "skroz-pregled-" + P;
    try {
      if (sessionStorage.getItem(kljuc)) return;
      sessionStorage.setItem(kljuc, "1");
    } catch (e) {}
    javi(`/pregled?p=${encodeURIComponent(P)}&u=${encodeURIComponent(oznakaUredjaja())}`);
  }

  // primer projekta (?p=primer): javne slike sa sajta, da se vidi kako stranica izgleda
  function primer() {
    const S = window.SKROZ;
    const nadji = (id) => S.radovi.find((r) => r.id === id) || S.radovi[0];
    const danas = new Date().toISOString();
    const slika = (url, naziv, i) => ({ id: "p" + i + naziv.replace(/\s/g, ""), naziv, vrsta: "slika", url, v: "1", izmenjen: danas, sirina: 2000, visina: 1125 });
    const vik = nadji("vikendica-bezdan");
    const stan = nadji("enterijer-4s");
    const dok = (id, naziv) => ({ id, naziv, vrsta: "pdf", url: "slike/primer/primer.pdf", slicica: "slike/primer/primer.jpg", v: "1", izmenjen: danas });
    return {
      naziv: en ? "Example project" : "Primer projekta",
      azurirano: danas,
      sekcije: [
        { vrsta: "renderi", naziv: "Renderi", stavke: vik.slike.slice(0, 6).map((u, i) => slika(u, `Render ${i + 1}`, i)) },
        { vrsta: "panorame", naziv: "360 panorame", stavke: vik.panorame.slice(0, 4).map((x, i) => ({ ...slika(x.slika, `Pogled ${i + 1}`, i), mala: x.slicica })) },
        { vrsta: "dokumentacija", naziv: "Dokumentacija", stavke: [dok("d1", en ? "Facades and sections" : "Fasade i preseci")] },
        { vrsta: "folder", naziv: en ? "FOR THE ELECTRICIAN" : "ZA ELEKTRIČARA", stavke: [dok("d2", en ? "Electrical layout" : "Raspored instalacija")] },
        { vrsta: "onsite", naziv: "ON SITE", stavke: stan.slike.slice(7, 13).map((u, i) => slika(u, `On site ${i + 1}`, i)) },
      ],
    };
  }

  function stanje(oznaka, tekst, naslov) {
    return `
      <section class="sekcija inv-stanje">
        <div class="okvir">
          <span class="oznaka">${esc(oznaka)}</span>
          ${naslov ? `<h1 class="naslov-sekcije">${esc(naslov)}</h1>` : ""}
          <p class="uvod">${esc(tekst)}</p>
        </div>
      </section>`;
  }

  /* ---------- Dodaj fotografije (ON SITE) ---------- */

  const NAJVISE_MB = 40;

  function otpremanjeHtml() {
    return `
      <div class="otpremi">
        <button class="dugme" type="button" data-dodaj>${IKONE.plus}<span>${T("otp.dodaj")}</span></button>
        <input type="file" accept="image/*" multiple hidden data-ulaz>
        <p class="otpremi__status" aria-live="polite"></p>
      </div>`;
  }

  function poveziOtpremanje(el) {
    const dugme = $("[data-dodaj]", el);
    const ulaz = $("[data-ulaz]", el);
    const status = $(".otpremi__status", el);
    if (!dugme || dugme.dataset.povezano) return;
    dugme.dataset.povezano = "1";
    dugme.addEventListener("click", () => ulaz.click());
    ulaz.addEventListener("change", async () => {
      const fajlovi = [...ulaz.files];
      ulaz.value = "";
      if (!fajlovi.length) return;
      if (PRIMER) {
        status.textContent = T("otp.primer");
        return;
      }
      dugme.disabled = true;
      el.classList.add("salje");
      let uspelo = 0;
      const nisu = [];
      for (let k = 0; k < fajlovi.length; k++) {
        const f = fajlovi[k];
        status.textContent = `${T("otp.saljem")} ${k + 1} / ${fajlovi.length}…`;
        if (!/^image\//.test(f.type) || f.size > NAJVISE_MB * 1024 * 1024) {
          nisu.push(f.name);
          continue;
        }
        try {
          await zahtev(`/otpremi?p=${encodeURIComponent(P)}&ime=${encodeURIComponent(f.name)}`, {
            method: "POST",
            headers: { "Content-Type": f.type },
            body: f,
          });
          uspelo++;
        } catch (e) {
          nisu.push(f.name);
        }
      }
      status.textContent = [
        uspelo ? `${T("otp.poslato")} ${uspelo}. ${T("otp.hvala")}` : "",
        nisu.length ? `${T("otp.nije")} ${nisu.join(", ")} (${T("otp.pravila")})` : "",
      ].filter(Boolean).join(" ");
      dugme.disabled = false;
      el.classList.remove("salje");
      if (uspelo) osveziOnsite(el);
    });
  }

  async function osveziOnsite(el) {
    try {
      const d = await zahtev(`/projekat?p=${encodeURIComponent(P)}`);
      const s = d.sekcije.find((x) => x.vrsta === "onsite");
      if (!s) return;
      const sadrzaj = $(".sekcija__sadrzaj", el);
      sadrzaj.innerHTML = onsiteHtml(s);
      $$("[data-pojavi]", sadrzaj).forEach((x) => x.classList.add("vidljivo"));
      poveziSekciju(s, el);
    } catch (e) {}
  }

  /* ---------- PROSLEDI ---------- */

  function prosledi(naziv) {
    const fokus = document.activeElement;
    const link = `${location.origin}${location.pathname}?p=${encodeURIComponent(P)}${en ? "&lang=en" : ""}`;
    const poruka = `${T("inv.prosledi.poruka")} ${naziv}: ${link}`;
    const m = document.createElement("div");
    m.className = "deli";
    m.setAttribute("role", "dialog");
    m.setAttribute("aria-modal", "true");
    m.setAttribute("aria-labelledby", "deli-naslov");
    m.innerHTML = `
      <div class="deli__kutija">
        <button class="deli__zatvori" type="button" aria-label="${T("inv.zatvori")}">${IKONE.zatvori}</button>
        <span class="oznaka">skro.z</span>
        <h2 id="deli-naslov">${T("inv.prosledi.naslov")}</h2>
        <p class="deli__tekst">${T("inv.prosledi.tekst")}</p>
        <div class="deli__opcije">
          <a class="deli__opcija" href="viber://forward?text=${encodeURIComponent(poruka)}">${IKONA.viber}<span>Viber</span></a>
          <a class="deli__opcija" href="https://wa.me/?text=${encodeURIComponent(poruka)}" target="_blank" rel="noopener">${IKONA.whatsapp}<span>WhatsApp</span></a>
          <a class="deli__opcija" href="mailto:?subject=${encodeURIComponent(naziv + " | skro.z")}&body=${encodeURIComponent(poruka)}">${IKONE.mejl}<span>${T("inv.prosledi.mejl")}</span></a>
          <button class="deli__opcija" type="button" data-kopiraj>${IKONE.link}<span>${T("inv.prosledi.kopiraj")}</span></button>
        </div>
        <input class="deli__link" type="text" readonly value="${esc(link)}" aria-label="Link">
        <p class="deli__potvrda" aria-live="polite"></p>
      </div>`;
    document.body.append(m);
    requestAnimationFrame(() => m.classList.add("otvoren"));
    const potvrda = $(".deli__potvrda", m);
    const zatvori = () => {
      m.classList.remove("otvoren");
      removeEventListener("keydown", tastatura);
      setTimeout(() => m.remove(), 400);
      fokus && fokus.focus();
    };
    const tastatura = (e) => e.key === "Escape" && zatvori();
    addEventListener("keydown", tastatura);
    $(".deli__zatvori", m).addEventListener("click", zatvori);
    m.addEventListener("click", (e) => e.target === m && zatvori());
    $("[data-kopiraj]", m).addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(link);
        potvrda.textContent = T("inv.prosledi.potvrda");
        potvrda.classList.add("vidljiva");
      } catch (e) {
        const polje = $(".deli__link", m);
        polje.focus();
        polje.select();
        potvrda.textContent = T("inv.prosledi.rucno");
        potvrda.classList.add("vidljiva");
      }
    });
    $(".deli__zatvori", m).focus();
  }

  /* ==========================================================================
     UPRAVLJANJE (samo Zoran: lični link ili prijava Microsoft nalogom)
     ========================================================================== */

  // prozorče sa pitanjem; vraća true ako je potvrđeno
  function pitaj({ naslov, tekst, da, ne }) {
    return new Promise((res) => {
      const fokus = document.activeElement;
      const m = document.createElement("div");
      m.className = "deli pitanje";
      m.setAttribute("role", "alertdialog");
      m.setAttribute("aria-modal", "true");
      m.setAttribute("aria-labelledby", "pitanje-naslov");
      m.setAttribute("aria-describedby", "pitanje-tekst");
      m.innerHTML = `
        <div class="deli__kutija">
          <h2 id="pitanje-naslov">${esc(naslov)}</h2>
          <p class="deli__tekst" id="pitanje-tekst">${esc(tekst)}</p>
          <div class="pitanje__dugmad">
            <button class="dugme" type="button" data-da>${esc(da)}</button>
            <button class="dugme dugme--tiho" type="button" data-ne>${esc(ne)}</button>
          </div>
        </div>`;
      document.body.append(m);
      requestAnimationFrame(() => m.classList.add("otvoren"));
      const kraj = (odgovor) => {
        m.classList.remove("otvoren");
        removeEventListener("keydown", tastatura);
        setTimeout(() => m.remove(), 400);
        fokus && fokus.focus();
        res(odgovor);
      };
      const tastatura = (e) => e.key === "Escape" && kraj(false);
      addEventListener("keydown", tastatura);
      $("[data-da]", m).addEventListener("click", () => kraj(true));
      $("[data-ne]", m).addEventListener("click", () => kraj(false));
      m.addEventListener("click", (e) => e.target === m && kraj(false));
      $("[data-ne]", m).focus();
    });
  }

  const STATUSI_PRIJAVE = ["odbijeno", "otkazano", "isteklo", "greska"];

  function prikaziPrijavu(status) {
    const poruka = status ? T("adm.prijava." + (STATUSI_PRIJAVE.includes(status) ? status : "greska")) : "";
    glavni.innerHTML = `
      <section class="sekcija adm adm-prijava">
        <div class="okvir">
          <span class="oznaka">${T("adm.oznaka")}</span>
          <h1 class="naslov-sekcije">${T("adm.naslov")}</h1>
          ${poruka ? `<p class="adm-poruka adm-poruka--greska">${esc(poruka)}</p>` : ""}
          <p class="uvod">${T("adm.prijava.tekst")}</p>
          <a class="dugme adm-prijava__dugme" href="${API}/auth/prijava">${IKONE.microsoft}<span>${T("adm.prijava.dugme")}</span></a>
        </div>
      </section>`;
  }

  async function admin() {
    document.body.classList.add("spreman");
    // ključ: iz ličnog linka (?k=), posle prijave (#prijava=) ili zapamćen na ovom uređaju
    const izPrijave = new URLSearchParams(location.hash.slice(1)).get("prijava") || "";
    let kljuc = izPrijave || parametri.get("k") || "";
    try {
      if (kljuc) localStorage.setItem("skroz-admin", kljuc);
      else kljuc = localStorage.getItem("skroz-admin") || "";
    } catch (e) {}
    const veza = parametri.get("veza");
    const prijava = parametri.get("prijava");
    if (parametri.has("k") || veza || prijava || location.hash) {
      const ostali = new URLSearchParams(parametri);
      ["k", "veza", "prijava"].forEach((p) => ostali.delete(p));
      history.replaceState(null, "", location.pathname + (ostali.toString() ? "?" + ostali : ""));
    }
    if (!kljuc) return prikaziPrijavu(prijava);

    glavni.innerHTML = stanje(T("adm.naslov"), T("inv.ucitavanje"));
    let d;
    try {
      d = await zahtev("/admin/stanje", { headers: { "X-Kljuc": kljuc } });
    } catch (e) {
      if (e.status === 401) {
        try { localStorage.removeItem("skroz-admin"); } catch (g) {}
        return prikaziPrijavu("isteklo");
      }
      glavni.innerHTML = stanje(T("adm.naslov"), T("inv.nedostupnoNaslov"));
      return;
    }

    const linkZa = (token) => `${location.origin}/investitor.html?p=${token}`;
    const poruka = veza ? `<p class="adm-poruka adm-poruka--${veza === "ok" ? "ok" : "greska"}">${T("adm.veza." + (["ok", "odbijeno", "isteklo"].includes(veza) ? veza : "greska"))}</p>` : "";
    const povezi = `${API}/auth/pocetak?k=${encodeURIComponent(kljuc)}`;
    const statistika = (x) => `
      <div class="adm-projekat__statistika">
        <span>${T("adm.otvaranja")}: <b>${x.otvaranja}</b></span>
        <span>${T("adm.posetioci")}: <b>${x.posetioci}</b></span>
        <span>${T("adm.poslednje")}: <b>${x.poslednje ? esc(datumVreme(x.poslednje)) : T("adm.nikad")}</b></span>
      </div>`;

    glavni.innerHTML = `
      <section class="sekcija adm">
        <div class="okvir">
          <div class="adm-glava">
            <span class="oznaka">${T("adm.oznaka")}</span>
            <button class="adm-odjava" type="button" data-odjava>${T("adm.odjava")}</button>
          </div>
          <h1 class="naslov-sekcije">${T("adm.naslov")}</h1>
          ${poruka}
          <div class="adm-veza">
            <div>
              <span class="adm-labela">${T("adm.onedrive")}</span>
              <b class="adm-status ${d.povezan ? "adm-status--da" : ""}">${d.povezan ? T("adm.povezan") : T("adm.nijePovezan")}</b>
              ${d.nalog ? `<span class="adm-nalog">${esc(d.nalog)}</span>` : ""}
            </div>
            ${d.podeseno
              ? `<a class="dugme ${d.povezan ? "dugme--tiho" : ""}" href="${esc(povezi)}">${d.povezan ? T("adm.poveziPonovo") : T("adm.povezi")}</a>`
              : `<p class="adm-napomena">${T("adm.nijePodeseno")}</p>`}
          </div>
          ${d.povezan && !d.korenPostoji
            ? `<p class="adm-napomena">${T("adm.korenNema")} <b>${esc(d.koren)}</b> ${T("adm.korenNema2")}</p>`
            : ""}
          ${d.povezan && d.korenPostoji ? `
            <h2 class="adm-podnaslov">${T("adm.projekti")}</h2>
            ${d.projekti.length ? `<ul class="adm-projekti">
              ${d.projekti.map((x) => `
                <li class="adm-projekat" data-folder="${esc(x.folder)}" data-naziv="${esc(x.naziv)}">
                  <div class="adm-projekat__ime"><b>${esc(x.naziv)}</b>${x.izmenjen ? `<span>${T("adm.izmenjeno")}: ${esc(datum(x.izmenjen))}</span>` : ""}</div>
                  <input class="adm-projekat__link" type="text" readonly value="${esc(linkZa(x.token))}" aria-label="Link">
                  <div class="adm-projekat__dugmad">
                    <button class="dugme dugme--malo" type="button" data-kopiraj>${T("adm.kopiraj")}</button>
                    <a class="dugme dugme--malo dugme--tiho" data-otvori href="${esc(linkZa(x.token))}" target="_blank" rel="noopener">${T("adm.otvori")}</a>
                    ${x.onedrive && /^https:\/\//.test(x.onedrive)
                      ? `<a class="dugme dugme--malo dugme--onedrive" href="${esc(x.onedrive)}" target="_blank" rel="noopener" title="${T("adm.onedriveNaslov")}">${IKONE.oblak}<span>${T("adm.onedriveDugme")}</span></a>`
                      : ""}
                    <button class="dugme dugme--malo dugme--tiho" type="button" data-novi>${T("adm.noviLink")}</button>
                  </div>
                  ${statistika(x)}
                  <p class="adm-projekat__poruka" aria-live="polite"></p>
                </li>`).join("")}
            </ul>` : `<p class="adm-napomena">${T("adm.nemaProjekata")}</p>`}` : ""}
        </div>
      </section>`;

    $("[data-odjava]").addEventListener("click", async () => {
      try { await zahtev("/admin/odjava", { method: "POST", headers: { "X-Kljuc": kljuc } }); } catch (e) {}
      try { localStorage.removeItem("skroz-admin"); } catch (e) {}
      prikaziPrijavu("");
    });

    $$(".adm-projekat").forEach((li) => {
      const polje = $(".adm-projekat__link", li);
      const obavestenje = $(".adm-projekat__poruka", li);
      $("[data-kopiraj]", li).addEventListener("click", async (e) => {
        const b = e.currentTarget;
        try {
          await navigator.clipboard.writeText(polje.value);
        } catch (greska) {
          polje.select();
        }
        b.textContent = T("adm.kopirano");
        setTimeout(() => (b.textContent = T("adm.kopiraj")), 1800);
      });
      // potvrda tek posle klika na "Novi link", u prozorčetu
      $("[data-novi]", li).addEventListener("click", async () => {
        const potvrdjeno = await pitaj({
          naslov: `${T("adm.noviLink")}: ${li.dataset.naziv}`,
          tekst: T("adm.noviLinkPitanje"),
          da: T("adm.da"),
          ne: T("adm.ne"),
        });
        if (!potvrdjeno) return;
        try {
          const r = await zahtev(`/admin/novi-link?folder=${encodeURIComponent(li.dataset.folder)}`, { method: "POST", headers: { "X-Kljuc": kljuc } });
          polje.value = linkZa(r.token);
          $("[data-otvori]", li).href = linkZa(r.token);
          obavestenje.textContent = T("adm.noviLinkGotov");
        } catch (e) {
          obavestenje.textContent = T("adm.noviLinkGreska");
        }
      });
    });
  }

  if (strana === "investitor") investitor();
  if (strana === "admin") admin();
})();
