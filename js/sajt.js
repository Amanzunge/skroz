/* ==========================================================================
   skro.z: logika sajta
   Sadržaj se menja u fajlu sadrzaj.js, ovde ne treba ništa dirati.
   ========================================================================== */
(() => {
  const S = window.SKROZ;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (t = "") =>
    String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const smanjenPokret = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const strana = document.body.dataset.strana;
  const { T, TP, en, saJezikom, prevediStranicu } = window.SKROZ_JEZIK;

  const IKONA = {
    strelica: '<svg viewBox="0 0 34 10" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M0 5h33M28.5.5 33 5l-4.5 4.5"/></svg>',
    nazad: '<svg viewBox="0 0 34 10" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M34 5H1M5.5.5 1 5l4.5 4.5"/></svg>',
    levo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg>',
    desno: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="m9 4 8 8-8 8"/></svg>',
    pano: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><ellipse cx="12" cy="12" rx="10" ry="4.2"/><path d="M12 2c3 2.6 3 17.4 0 20M12 2c-3 2.6-3 17.4 0 20"/></svg>',
    poredi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M9 6 3 12l6 6M15 6l6 6-6 6"/></svg>',
    ruka: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 26V11.5a3 3 0 0 1 6 0V24"/><path d="M25 22.5v-2a3 3 0 0 1 6 0V25"/><path d="M31 23a3 3 0 0 1 6 0v6.5C37 37 32 42 25.5 42h-1c-4.4 0-7.2-1.7-9.6-4.6L9.6 31a3 3 0 0 1 4.3-4.2L19 31"/><path d="M6 12h7M8.5 9.5 6 12l2.5 2.5M42 12h-7m4.5-2.5L42 12l-2.5 2.5"/></svg>',
    viber: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M12 3c-5 0-8 2.6-8 7.4 0 2.7 1 4.6 2.6 5.8V21l3-2.6c.8.2 1.6.3 2.4.3 5 0 8-2.6 8-7.3S17 3 12 3Z"/><path d="M9.5 8.5c.5 2.5 2.4 4.6 5 5.4"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M4 20l1.2-4A8 8 0 1 1 8 18.8Z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 1a4 4 0 0 1-2.5-2.5l1-1-1-2Z"/></svg>',
    kljuc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l2.5 2.5M18.5 4.5 21 7"/></svg>',
  };

  const nadjiRad = (id) => S.radovi.find((r) => r.id === id);
  const linkRada = (id) => saJezikom(`rad.html?id=${encodeURIComponent(id)}`);
  const metaRada = (r) => [TP(r, "lokacija"), r.datum].filter(Boolean).map(esc).join(" · ");
  const nazivPogleda = (p, i) =>
    en ? p.naziv_en || String(p.naziv || "Pogled " + (i + 1)).replace(/^Pogled\b/, T("rad.pogled")) : p.naziv || T("rad.pogled") + " " + (i + 1);
  const broj = (i) => String(i + 1).padStart(2, "0");

  /* ---------- Zajedničko: logo, meni, kontakt, podnožje ---------- */

  function popuniZajednicko() {
    prevediStranicu();
    $$("[data-ime]").forEach((el) => (el.textContent = S.ime));
    $$("[data-godina]").forEach((el) => (el.textContent = new Date().getFullYear()));

    const k = S.kontakt;
    const mob = $(".mob-meni__kontakt");
    if (mob) {
      mob.innerHTML = [
        k.telefon && `<a href="tel:${esc(k.telefon.replace(/[^\d+]/g, ""))}">${esc(k.telefon)}</a>`,
        k.email && `<a href="mailto:${esc(k.email)}">${esc(k.email)}</a>`,
      ].filter(Boolean).join("");
    }
    const linkovi = $(".podnozje__linkovi");
    if (linkovi) {
      linkovi.innerHTML = [
        k.email && `<a href="mailto:${esc(k.email)}">${esc(k.email)}</a>`,
        k.instagram && `<a href="${esc(k.instagram)}" target="_blank" rel="noopener">Instagram</a>`,
        `<a href="#vrh" data-na-vrh>${T("podnozje.naVrh")}</a>`,
        // diskretan ulaz na Zoranovu stranicu za upravljanje
        strana !== "investitor" && strana !== "admin" &&
          `<a class="podnozje__prijava" href="${saJezikom("admin.html")}" aria-label="${T("podnozje.prijava")}" title="${T("podnozje.prijava")}">${IKONA.kljuc}</a>`,
      ].filter(Boolean).join("");
    }
  }

  function zaglavlje() {
    const z = $(".zaglavlje");
    let prosli = scrollY;
    const azuriraj = () => {
      const y = scrollY;
      z.classList.toggle("je-pune", y > 40);
      const meniOtvoren = document.body.classList.contains("meni-otvoren");
      if (!meniOtvoren) z.classList.toggle("je-skriveno", y > prosli && y > 500);
      prosli = y;
    };
    addEventListener("scroll", azuriraj, { passive: true });
    azuriraj();
  }

  function mobilniMeni() {
    const dugme = $(".meni-dugme");
    if (!dugme) return;
    const postavi = (otvoren) => {
      document.body.classList.toggle("meni-otvoren", otvoren);
      dugme.setAttribute("aria-expanded", String(otvoren));
      $(".meni-dugme__tekst").textContent = otvoren ? T("meni.zatvori") : T("meni.dugme");
      document.documentElement.style.overflow = otvoren ? "hidden" : "";
    };
    dugme.addEventListener("click", () => postavi(!document.body.classList.contains("meni-otvoren")));
    $$(".mob-meni a").forEach((a) => a.addEventListener("click", () => postavi(false)));
    addEventListener("keydown", (e) => e.key === "Escape" && postavi(false));
    addEventListener("resize", () => innerWidth > 860 && postavi(false));
  }

  // Blagi prelaz (zatamnjenje) kada se ide na drugu stranicu
  function prelaziStranica() {
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target === "_blank" || a.hasAttribute("download")) return;
      if (a.hasAttribute("data-na-vrh")) {
        e.preventDefault();
        scrollTo({ top: 0, behavior: smanjenPokret ? "auto" : "smooth" });
        return;
      }
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      const istaStrana = url.pathname === location.pathname && url.search === location.search;
      if (istaStrana) return; // samo skrol do sekcije
      e.preventDefault();
      document.body.classList.add("odlazi");
      setTimeout(() => (location.href = url.href), smanjenPokret ? 0 : 420);
    });
    addEventListener("pageshow", (e) => e.persisted && document.body.classList.remove("odlazi"));
  }

  /* ---------- Animacije pri skrolovanju ---------- */

  function podeliReci(el) {
    if (el.dataset.podeljeno) return;
    el.dataset.podeljeno = "1";
    const reci = el.textContent.trim().split(/\s+/);
    el.setAttribute("aria-label", el.textContent.trim());
    el.innerHTML = reci
      .map((r, i) => `<span class="rec-maska" aria-hidden="true"><span style="--i:${i}">${esc(r)}</span></span>`)
      .join(" ");
  }

  let posmatrac;
  function pojavi() {
    $$("[data-reci]").forEach(podeliReci);
    const elementi = $$("[data-pojavi]:not(.vidljivo), [data-reci]:not(.vidljivo)");
    if (smanjenPokret || !("IntersectionObserver" in window)) {
      elementi.forEach((el) => el.classList.add("vidljivo"));
      return;
    }
    posmatrac ??= new IntersectionObserver(
      (unosi) => unosi.forEach((u) => {
        if (u.isIntersecting) {
          u.target.classList.add("vidljivo");
          posmatrac.unobserve(u.target);
        }
      }),
      { rootMargin: "0px 0px -12% 0px", threshold: 0.08 }
    );
    elementi.forEach((el) => posmatrac.observe(el));
  }

  // Kružni kursor "Pogledaj" iznad radova (samo na računaru)
  function kursor() {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches || smanjenPokret) return;
    const k = document.createElement("div");
    k.className = "kursor";
    k.textContent = T("radovi.pogledaj");
    k.setAttribute("aria-hidden", "true");
    document.body.append(k);
    let x = -200, y = -200, kx = -200, ky = -200, s = 0, ks = 0;
    addEventListener("mousemove", (e) => {
      x = e.clientX;
      y = e.clientY;
      const naRadu = !!e.target.closest?.(".rad .rad__slika, .sledeci");
      s = naRadu ? 1 : 0;
      k.classList.toggle("vidljiv", naRadu);
    }, { passive: true });
    const petlja = () => {
      kx += (x - kx) * 0.18;
      ky += (y - ky) * 0.18;
      ks += (s - ks) * 0.2;
      k.style.transform = `translate3d(${kx}px, ${ky}px, 0) scale(${ks.toFixed(3)})`;
      requestAnimationFrame(petlja);
    };
    petlja();
  }

  /* ==========================================================================
     POČETNA
     ========================================================================== */

  function slajder() {
    const hero = $(".hero");
    const kutija = $(".hero__slajdovi");
    const slajdovi = S.slajder.length ? S.slajder : S.radovi.map((r) => ({ slika: r.naslovna, naslov: r.naslov, rad: r.id }));
    const trajanje = Math.max(2, Number(S.slajderSekundi) || 5) * 1000;
    const naslovSlajda = (s) => {
      const rad = s.rad && nadjiRad(s.rad);
      if (en) return s.naslov_en || (rad ? TP(rad, "naslov") : s.naslov) || "";
      return s.naslov || (rad ? rad.naslov : "");
    };
    hero.style.setProperty("--trajanje", trajanje + "ms");

    kutija.innerHTML = slajdovi
      .map((s, i) => `<div class="slajd${i === 0 ? " je-aktivan" : ""}"><img src="${esc(s.slika)}" alt="${esc(naslovSlajda(s))}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}></div>`)
      .join("");
    const trake = $(".hero__trake");
    trake.innerHTML = slajdovi
      .map((_, i) => `<button class="traka" type="button" aria-label="${T("hero.slika")} ${i + 1}"><i></i></button>`)
      .join("");

    const el = $$(".slajd", kutija);
    const tr = $$(".traka", trake);
    const brojac = $(".hero__brojac");
    const natpis = $(".hero__natpis");
    let trenutni = 0;
    let tajmer;

    const azurirajNatpis = (s) => {
      natpis.classList.add("menja");
      setTimeout(() => {
        const rad = s.rad && nadjiRad(s.rad);
        const mesto = rad ? TP(rad, "lokacija") : "";
        natpis.innerHTML = `<span>${esc(naslovSlajda(s))}${mesto ? " · " + esc(mesto.split(",")[0]) : ""}</span>${rad ? IKONA.strelica : ""}`;
        natpis.setAttribute("href", rad ? linkRada(rad.id) : "#radovi");
        natpis.classList.remove("menja");
      }, 300);
    };

    const oznaci = () => {
      tr.forEach((t, i) => {
        t.classList.remove("je-aktivna");
        t.classList.toggle("je-prosla", i < trenutni);
      });
      void trake.offsetWidth; // restart animacije trake
      tr[trenutni].classList.add("je-aktivna");
      brojac.innerHTML = `<b>${broj(trenutni)}</b> / ${broj(slajdovi.length - 1)}`;
    };

    const idi = (n) => {
      n = (n + slajdovi.length) % slajdovi.length;
      if (n === trenutni) return;
      const stari = el[trenutni];
      const img = $("img", stari);
      // zadrži trenutni zum stare slike dok je nova prekriva
      img.style.transform = getComputedStyle(img).transform;
      img.style.transition = "none";
      el.forEach((s) => s.classList.remove("odlazi"));
      stari.classList.remove("je-aktivan");
      stari.classList.add("odlazi");
      trenutni = n;
      el[n].classList.add("je-aktivan");
      setTimeout(() => {
        if (!stari.classList.contains("je-aktivan")) {
          stari.classList.remove("odlazi");
          img.style.transform = "";
          img.style.transition = "";
        }
      }, 1600);
      oznaci();
      azurirajNatpis(slajdovi[n]);
      zakazi();
    };

    const zakazi = () => {
      clearTimeout(tajmer);
      if (slajdovi.length > 1) tajmer = setTimeout(() => idi(trenutni + 1), trajanje);
    };

    tr.forEach((t, i) => t.addEventListener("click", () => idi(i)));

    // prevlačenje prstom
    let pocetakX = null;
    hero.addEventListener("touchstart", (e) => (pocetakX = e.touches[0].clientX), { passive: true });
    hero.addEventListener("touchend", (e) => {
      if (pocetakX === null) return;
      const dx = e.changedTouches[0].clientX - pocetakX;
      if (Math.abs(dx) > 50) idi(trenutni + (dx < 0 ? 1 : -1));
      pocetakX = null;
    });

    // pauza kad kartica nije vidljiva
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearTimeout(tajmer);
        hero.classList.add("pauza");
      } else {
        hero.classList.remove("pauza");
        oznaci();
        zakazi();
      }
    });

    oznaci();
    azurirajNatpis(slajdovi[0]);
    return () => {
      oznaci();
      zakazi();
    };
  }

  function radovi() {
    $(".radovi").innerHTML = S.radovi
      .map((r, i) => `
        <a class="rad" href="${linkRada(r.id)}" data-pojavi="slika" style="--kasni:${(i % 2) * 0.12}s">
          <div class="rad__slika otkrij">
            <img src="${esc(r.naslovna)}" alt="${esc(TP(r, "naslov"))}" loading="lazy">
            ${r.panorame && r.panorame.length ? `<span class="znacka">${IKONA.pano}360°</span>` : ""}
            <span class="rad__pogledaj">${T("radovi.pogledaj")} ${IKONA.strelica}</span>
          </div>
          <div class="rad__info">
            <span class="rad__broj">${broj(i)}</span>
            <h3 class="rad__naslov">${esc(TP(r, "naslov"))}</h3>
            <p class="rad__meta">${metaRada(r)}</p>
          </div>
        </a>`)
      .join("");
  }

  function usluge() {
    $(".usluge__uvod").textContent = TP(S.usluge, "uvod");
    $(".usluge__lista").innerHTML = S.usluge.stavke
      .map((u, i) => `
        <li class="usluga" data-pojavi style="--kasni:${Math.min(i, 4) * 0.06}s">
          <span class="usluga__broj">${broj(i)}</span>
          <h3 class="usluga__naslov">${esc(TP(u, "naslov"))}</h3>
          <p class="usluga__tekst">${esc(TP(u, "tekst"))}</p>
        </li>`)
      .join("");
  }

  function oMeni() {
    const figura = $(".o-meni__slika");
    if (S.oMeni.slika) $("img", figura).src = S.oMeni.slika;
    else figura.remove();
    const ist = $(".o-meni__istaknuto");
    const istaknuto = TP(S.oMeni, "istaknuto");
    const reci = istaknuto.trim().split(/\s+/);
    ist.setAttribute("aria-label", istaknuto);
    ist.innerHTML = reci.map((r) => `<span class="rec" aria-hidden="true">${esc(r)}</span>`).join(" ");
    $(".o-meni__tekst").innerHTML = TP(S.oMeni, "tekst").map((p) => `<p>${esc(p)}</p>`).join("");

    // reči se "pale" jedna po jedna dok se skroluje
    const elReci = $$(".rec", ist);
    if (smanjenPokret) return elReci.forEach((r) => r.classList.add("upaljena"));
    let zakazano = false;
    const azuriraj = () => {
      zakazano = false;
      const r = ist.getBoundingClientRect();
      const vh = innerHeight;
      const napredak = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.4)));
      const n = Math.round(napredak * elReci.length);
      elReci.forEach((el, i) => el.classList.toggle("upaljena", i < n));
    };
    addEventListener("scroll", () => {
      if (!zakazano) {
        zakazano = true;
        requestAnimationFrame(azuriraj);
      }
    }, { passive: true });
    azuriraj();
  }

  function kontakt() {
    const k = S.kontakt;
    $(".kontakt__naslov").textContent = TP(k, "naslov");
    $(".kontakt__tekst").textContent = TP(k, "tekst");
    const stavke = [
      k.telefon && [T("kontakt.telefon"), `<a href="tel:${esc(k.telefon.replace(/[^\d+]/g, ""))}">${esc(k.telefon)}</a>`],
      k.email && [T("kontakt.email"), `<a href="mailto:${esc(k.email)}">${esc(k.email)}</a>`],
      k.adresa && [T("kontakt.studio"), `<p>${esc(k.adresa)}</p>`],
      k.instagram && ["Instagram", `<a href="${esc(k.instagram)}" target="_blank" rel="noopener">${esc(k.instagramIme || "Instagram")}</a>`],
    ].filter(Boolean);
    $(".kontakt__stavke").innerHTML = stavke
      .map(([naziv, html], i) => `<div class="kontakt__stavka" data-pojavi style="--kasni:${i * 0.08}s"><span>${naziv}</span>${html}</div>`)
      .join("");
    // poruka na isti broj telefona: Viber i WhatsApp
    const poruke = $(".kontakt__poruke");
    if (poruke && k.telefon) {
      const broj = k.telefon.replace(/[^\d+]/g, "");
      poruke.innerHTML = `
        <a class="dugme dugme--tiho kontakt__poruka kontakt__poruka--viber" href="viber://chat?number=${encodeURIComponent(broj)}" aria-label="${T("kontakt.viber")}">${IKONA.viber}<span>Viber</span></a>
        <a class="dugme dugme--tiho kontakt__poruka kontakt__poruka--whatsapp" href="https://wa.me/${broj.replace(/^\+/, "")}" target="_blank" rel="noopener" aria-label="${T("kontakt.whatsapp")}">${IKONA.whatsapp}<span>WhatsApp</span></a>`;
    } else if (poruke) poruke.remove();
    const f = S.firma;
    const firma = $(".kontakt__firma");
    if (f && f.naziv) {
      firma.innerHTML = [
        `<span>${esc(f.naziv)}</span>`,
        f.pib && `<span>${T("firma.pib")}: ${esc(f.pib)}</span>`,
        f.mb && `<span>${T("firma.mb")}: ${esc(f.mb)}</span>`,
      ].filter(Boolean).join("");
    } else firma.remove();
  }

  // Označava u meniju sekciju koja je trenutno na ekranu
  function aktivniMeni() {
    const linkovi = $$(".meni a");
    const sekcije = linkovi.map((a) => $(a.hash)).filter(Boolean);
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((unosi) => {
      unosi.forEach((u) => {
        if (u.isIntersecting) linkovi.forEach((a) => a.classList.toggle("je-aktivan", a.hash === "#" + u.target.id));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sekcije.forEach((s) => io.observe(s));
    $(".hero") && new IntersectionObserver(([u]) => u.isIntersecting && linkovi.forEach((a) => a.classList.remove("je-aktivan")), { threshold: 0.6 }).observe($(".hero"));
  }

  function uvodnik(posle) {
    const u = $(".uvodnik");
    let video = false;
    try { video = sessionStorage.getItem("skroz-uvod") === "1"; } catch (e) {}
    if (!u || video || smanjenPokret) {
      u && u.remove();
      return posle();
    }
    try { sessionStorage.setItem("skroz-uvod", "1"); } catch (e) {}
    setTimeout(() => {
      u.classList.add("je-gotov");
      setTimeout(posle, 350);
      setTimeout(() => u.remove(), 1100);
    }, 1800);
  }

  function pocetna() {
    $(".hero__opis").textContent = TP(S, "opisPocetna");
    const kreniSlajder = slajder();
    radovi();
    usluge();
    oMeni();
    kontakt();
    aktivniMeni();
    pojavi();
    uvodnik(() => {
      document.body.classList.add("spreman");
      kreniSlajder();
    });
  }

  /* ==========================================================================
     STRANICA RADA
     ========================================================================== */

  function stranicaRada() {
    const id = new URLSearchParams(location.search).get("id");
    const indeks = S.radovi.findIndex((r) => r.id === id);
    const glavni = $("main");

    if (indeks < 0) {
      document.title = `${T("rad.nijePronadjen")} | ${S.ime}`;
      glavni.innerHTML = `
        <section class="sekcija"><div class="okvir" style="padding-top:var(--zaglavlje)">
          <span class="oznaka">${T("rad.greska")}</span>
          <h1 class="naslov-sekcije" style="margin:26px 0 32px">${T("rad.nijePronadjen")}</h1>
          <a class="strelica-link" href="${saJezikom("index.html#radovi")}">${T("rad.sviRadoviLink")} ${IKONA.strelica}</a>
        </div></section>`;
      return;
    }

    const r = S.radovi[indeks];
    const sledeci = S.radovi[(indeks + 1) % S.radovi.length];
    const slike = r.slike && r.slike.length ? r.slike : [r.naslovna];
    const panorame = r.panorame || [];
    const naslov = TP(r, "naslov");
    const opisIzvor = TP(r, "opis");
    const opis = Array.isArray(opisIzvor) ? opisIzvor : String(opisIzvor || "").split(/\n+/);
    const pasusi = opis.map((t) => t.trim()).filter(Boolean);
    const pp = r.preIPosle && r.preIPosle.pre && r.preIPosle.posle ? r.preIPosle : null;
    let brojSekcija = 0;
    const pozadina = () => (brojSekcija++ % 2 ? " sekcija--siva" : "");
    document.title = `${naslov} | ${S.ime}`;
    window.SKROZ_RAD = r;

    glavni.innerHTML = `
      <section class="rad-hero">
        <div class="rad-hero__slika"><img src="${esc(r.naslovna)}" alt="${esc(naslov)}" fetchpriority="high"></div>
        <div class="okvir rad-hero__sadrzaj">
          <a class="nazad" href="${saJezikom("index.html#radovi")}">${IKONA.nazad} ${T("rad.sviRadovi")}</a>
          <h1 class="rad-hero__naslov"><span class="maska"><span>${esc(naslov)}</span></span></h1>
          <div class="rad-hero__meta">
            ${r.lokacija ? `<div><span>${T("rad.lokacija")}</span><b>${esc(TP(r, "lokacija"))}</b></div>` : ""}
            ${r.datum ? `<div><span>${T("rad.datum")}</span><b>${esc(r.datum)}</b></div>` : ""}
            ${pasusi.length ? `<div class="rad-hero__opis"><span>${T("rad.opis")}</span>${pasusi.map((t) => `<p>${esc(t)}</p>`).join("")}</div>` : ""}
          </div>
        </div>
      </section>

      ${pp ? `
      <section class="sekcija${pozadina()}">
        <div class="okvir">
          <div class="sekcija__glava">
            <span class="oznaka" data-pojavi>${T("rad.transformacija")}</span>
            <h2 class="naslov-sekcije" data-reci>${T("rad.preIPosle")}</h2>
          </div>
          <div class="pre-posle" data-pojavi>
            <img src="${esc(pp.posle)}" alt="${esc(naslov)}, ${T("rad.posle")}" loading="lazy">
            <img class="pre-posle__pre" src="${esc(pp.pre)}" alt="${esc(naslov)}, ${T("rad.pre")}" loading="lazy">
            <span class="pre-posle__oznaka pre-posle__oznaka--pre">${T("rad.pre")}</span>
            <span class="pre-posle__oznaka pre-posle__oznaka--posle">${T("rad.posle")}</span>
            <span class="pre-posle__linija"></span>
            <span class="pre-posle__rucka">${IKONA.poredi}</span>
            <input type="range" min="0" max="100" step="0.1" value="50" aria-label="${T("rad.poredjenje")}">
          </div>
        </div>
      </section>` : ""}

      <section class="sekcija${pozadina()}">
        <div class="okvir">
          <div class="sekcija__glava">
            <span class="oznaka" data-pojavi>${T("rad.galerija")}</span>
            <h2 class="naslov-sekcije" data-reci>${T("rad.fotografije")}</h2>
          </div>
          <div class="galerija">
            ${slike.map((s, i) => `
              <button class="galerija__stavka" type="button" data-pojavi="slika" data-indeks="${i}" style="--kasni:${(i % 3 === 2 ? 0.12 : 0)}s" aria-label="${T("rad.uvecaj")} ${i + 1}">
                <span class="otkrij" style="display:block;width:100%;height:100%"><img src="${esc(s)}" alt="${esc(naslov)}, ${T("rad.slika")} ${i + 1}" loading="lazy" draggable="false"></span>
              </button>`).join("")}
          </div>
        </div>
      </section>

      ${panorame.length ? `
      <section class="sekcija pano-sekcija${pozadina()}" id="pano">
        <div class="okvir">
          <div class="sekcija__glava">
            <span class="oznaka" data-pojavi>${T("rad.panoOznaka")}</span>
            <h2 class="naslov-sekcije" data-reci>${T("rad.panoNaslov")}</h2>
          </div>
          <div class="pano" data-pojavi>
            <div class="pano__pregledac" id="pano-pregledac"></div>
            <div class="pano__savet">${IKONA.ruka}<span>${T("rad.panoSavet")}</span></div>
          </div>
          ${panorame.length > 1 ? `<div class="pano__sobe" role="tablist" aria-label="${T("rad.prostorije")}">
            ${panorame.map((p, i) => `
              <button class="soba${i === 0 ? " je-aktivna" : ""}" type="button" role="tab" aria-selected="${i === 0}" data-soba="${i}">
                <span class="soba__slika"><img src="${esc(p.slicica || p.slika)}" alt="" loading="lazy"></span>
                <span class="soba__ime">${esc(nazivPogleda(p, i))}</span>
              </button>`).join("")}
          </div>` : ""}
        </div>
      </section>` : ""}

      ${sledeci && sledeci.id !== r.id ? `
      <a class="sledeci" href="${linkRada(sledeci.id)}">
        <div class="sledeci__slika"><img src="${esc(sledeci.naslovna)}" alt="" loading="lazy"></div>
        <div class="okvir sledeci__sadrzaj">
          <span class="oznaka">${T("rad.sledeci")}</span>
          <div class="sledeci__naslov"><span>${esc(TP(sledeci, "naslov"))}</span>${IKONA.strelica}</div>
        </div>
      </a>` : ""}
    `;

    window.SKROZ_NAZIV_POGLEDA = nazivPogleda;
    lightbox(slike, naslov);
    celeSlike();
    prePosle();
    paralaksa($(".rad-hero__slika"));
    pojavi();
    requestAnimationFrame(() => setTimeout(() => document.body.classList.add("spreman"), 60));
  }

  // uspravne fotografije i dugački crteži se ne seku u pločicama galerije
  function celeSlike(koren = document) {
    $$(".galerija__stavka img", koren).forEach((img) => {
      const proveri = () => {
        const odnos = img.naturalWidth / img.naturalHeight;
        if (odnos && (odnos < 1.15 || odnos > 2.4)) img.classList.add("cela");
      };
      img.complete ? proveri() : img.addEventListener("load", proveri, { once: true });
    });
  }

  function prePosle() {
    const el = $(".pre-posle");
    if (!el) return;
    const klizac = $("input", el);
    klizac.addEventListener("input", () => {
      el.classList.remove("nagovestaj");
      el.style.setProperty("--x", klizac.value + "%");
    });
    el.addEventListener("animationend", () => el.classList.remove("nagovestaj"));
    // jednom pomeri liniju levo-desno da se vidi da može da se vuče
    if (smanjenPokret || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(([u], io) => {
      if (!u.isIntersecting) return;
      el.classList.add("nagovestaj");
      io.disconnect();
    }, { threshold: 0.6 }).observe(el);
  }

  function paralaksa(el) {
    if (!el || smanjenPokret) return;
    let zakazano = false;
    addEventListener("scroll", () => {
      if (zakazano) return;
      zakazano = true;
      requestAnimationFrame(() => {
        zakazano = false;
        const y = Math.min(scrollY, innerHeight);
        el.style.transform = `translate3d(0, ${y * 0.25}px, 0)`;
      });
    }, { passive: true });
  }

  /* Uvećavanje: točkić miša, širenje sa dva prsta, dvoklik ili dvostruki dodir.
     Uvećana slika se pomera prevlačenjem; neuvećana se prevlačenjem lista (prevuci). */
  function zumiranje(scena, meta, { prevuci, max = 5 } = {}) {
    let s = 1, tx = 0, ty = 0;
    const tacke = new Map();
    let prosla = null;   // prethodni položaj prstiju
    let pocetak = null;  // početak poteza jednim prstom: [x, y]
    let pomereno = false;
    let potisniKlik = false;
    let dodir = { t: 0, x: 0, y: 0 };

    const uvecano = () => s > 1.001;
    // središte elementa bez uvećanja (offset ne zavisi od transform-a)
    const centar0 = (el) => {
      const r = scena.getBoundingClientRect();
      return [r.left + el.offsetLeft + el.offsetWidth / 2, r.top + el.offsetTop + el.offsetHeight / 2];
    };
    const ogranici = () => {
      const el = meta();
      if (!el || !uvecano()) { s = 1; tx = 0; ty = 0; return; }
      const r = scena.getBoundingClientRect();
      const [x0, y0] = centar0(el);
      const w = el.offsetWidth * s, h = el.offsetHeight * s;
      tx = w <= r.width ? 0 : Math.min(r.left + w / 2 - x0, Math.max(r.right - w / 2 - x0, tx));
      ty = h <= r.height ? 0 : Math.min(r.top + h / 2 - y0, Math.max(r.bottom - h / 2 - y0, ty));
    };
    const primeni = (glatko) => {
      const el = meta();
      if (!el) return;
      el.style.transition = glatko ? "transform 0.35s var(--ease)" : "none";
      el.style.transform = uvecano() ? `translate3d(${tx}px, ${ty}px, 0) scale(${s})` : "none";
      scena.classList.toggle("je-uvecano", uvecano());
    };
    const zumirajNa = (novo, px, py) => {
      const el = meta();
      if (!el) return;
      novo = Math.min(max, Math.max(1, novo));
      const [x0, y0] = centar0(el);
      const k = novo / s;
      tx += (1 - k) * (px - (x0 + tx));
      ty += (1 - k) * (py - (y0 + ty));
      s = novo;
      ogranici();
    };
    const prebaci = (x, y) => {
      if (uvecano()) { s = 1; tx = 0; ty = 0; } else zumirajNa(2.5, x, y);
      primeni(true);
    };
    const sredina = () => {
      const p = [...tacke.values()];
      if (p.length < 2) return { x: p[0][0], y: p[0][1], d: 0 };
      return { x: (p[0][0] + p[1][0]) / 2, y: (p[0][1] + p[1][1]) / 2, d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) };
    };

    scena.addEventListener("wheel", (e) => {
      if (!meta()) return;
      e.preventDefault();
      const brzina = e.deltaMode === 1 ? 0.06 : e.deltaMode === 2 ? 1 : 0.0022;
      zumirajNa(s * Math.exp(-e.deltaY * brzina), e.clientX, e.clientY);
      primeni(false);
    }, { passive: false });

    scena.addEventListener("pointerdown", (e) => {
      if (e.button > 0 || e.target.closest("button, a")) return;
      tacke.set(e.pointerId, [e.clientX, e.clientY]);
      prosla = sredina();
      if (tacke.size === 1) {
        pocetak = [e.clientX, e.clientY];
        pomereno = false;
      } else pocetak = null; // dva prsta: širenje, ne listanje
    });
    scena.addEventListener("pointermove", (e) => {
      if (!tacke.has(e.pointerId)) return;
      tacke.set(e.pointerId, [e.clientX, e.clientY]);
      const sad = sredina();
      if (!pocetak || Math.hypot(e.clientX - pocetak[0], e.clientY - pocetak[1]) > 8) pomereno = true;
      // prst se "hvata" tek kad potez krene (običan dodir zadržava normalan klik)
      if (pomereno && !scena.hasPointerCapture(e.pointerId)) {
        try { scena.setPointerCapture(e.pointerId); } catch (g) {}
      }
      if (tacke.size >= 2 && prosla.d) {
        zumirajNa(s * (sad.d / prosla.d), sad.x, sad.y);
        tx += sad.x - prosla.x;
        ty += sad.y - prosla.y;
        ogranici();
        primeni(false);
      } else if (tacke.size === 1 && uvecano()) {
        tx += sad.x - prosla.x;
        ty += sad.y - prosla.y;
        ogranici();
        primeni(false);
      }
      prosla = sad;
    });
    const kraj = (e) => {
      if (!tacke.has(e.pointerId)) return;
      tacke.delete(e.pointerId);
      if (tacke.size) { prosla = sredina(); return; } // ostao je jedan prst: nastavlja pomeranje
      if (pomereno) potisniKlik = true;
      if (pocetak && e.type === "pointerup") {
        const dx = e.clientX - pocetak[0], dy = e.clientY - pocetak[1];
        if (!uvecano() && prevuci && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) prevuci(dx < 0 ? 1 : -1);
        else if (!pomereno && e.pointerType !== "mouse") {
          // dvostruki dodir prstom
          const sada = Date.now();
          if (sada - dodir.t < 320 && Math.hypot(e.clientX - dodir.x, e.clientY - dodir.y) < 30) {
            prebaci(e.clientX, e.clientY);
            dodir = { t: 0, x: 0, y: 0, prebaceno: sada };
            potisniKlik = true;
          } else dodir = { t: sada, x: e.clientX, y: e.clientY, prebaceno: dodir.prebaceno };
        }
      }
      pocetak = null;
    };
    scena.addEventListener("pointerup", kraj);
    scena.addEventListener("pointercancel", kraj);
    scena.addEventListener("dblclick", (e) => {
      if (e.target.closest("button, a") || Date.now() - (dodir.prebaceno || 0) < 600) return;
      e.preventDefault();
      prebaci(e.clientX, e.clientY);
    });
    // posle pomeranja ili dvostrukog dodira klik ne zatvara pregled
    scena.addEventListener("click", (e) => {
      if (!potisniKlik) return;
      potisniKlik = false;
      e.stopImmediatePropagation();
      e.preventDefault();
    }, true);

    return {
      reset() {
        s = 1; tx = 0; ty = 0;
        tacke.clear();
        const el = meta();
        if (el) { el.style.transition = ""; el.style.transform = ""; }
        scena.classList.remove("je-uvecano");
      },
      uvecaj(faktor) {
        const r = scena.getBoundingClientRect();
        zumirajNa(s * faktor, r.left + r.width / 2, r.top + r.height / 2);
        primeni(true);
      },
    };
  }

  function lightbox(slike, naslov, koren = document) {
    const lb = document.createElement("div");
    lb.className = "lightbox";
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");
    lb.setAttribute("aria-label", T("lightbox.aria"));
    lb.innerHTML = `
      <div class="lightbox__vrh"><span class="lightbox__brojac"></span>
        <button class="lightbox__zatvori" type="button">${T("lightbox.zatvori")} <i></i></button></div>
      <div class="lightbox__scena">
        <img alt="" draggable="false">
        ${slike.length > 1 ? `<button class="lightbox__strelica lightbox__strelica--levo" type="button" aria-label="${T("lightbox.prethodna")}">${IKONA.levo}</button>
        <button class="lightbox__strelica lightbox__strelica--desno" type="button" aria-label="${T("lightbox.sledeca")}">${IKONA.desno}</button>` : ""}
      </div>
      <div class="lightbox__dno"></div>`;
    document.body.append(lb);

    const img = $("img", lb);
    const scena = $(".lightbox__scena", lb);
    const brojac = $(".lightbox__brojac", lb);
    let i = 0;
    let poslednjiFokus;
    let preOtvaranja = "";
    const zum = zumiranje(scena, () => img, { prevuci: (smer) => slike.length > 1 && prikazi(i + smer) });

    const prikazi = (n, odmah) => {
      zum.reset();
      i = (n + slike.length) % slike.length;
      brojac.textContent = slike.length > 1 ? `${broj(i)} / ${broj(slike.length - 1)}` : "";
      if (odmah) {
        img.src = slike[i];
        img.alt = `${naslov}, ${T("rad.slika")} ${i + 1}`;
        return;
      }
      img.classList.add("menja");
      setTimeout(() => {
        img.src = slike[i];
        img.alt = `${naslov}, ${T("rad.slika")} ${i + 1}`;
        const pokazi = () => img.classList.remove("menja");
        img.complete ? pokazi() : (img.onload = pokazi);
      }, 220);
    };
    const otvori = (n) => {
      poslednjiFokus = document.activeElement;
      prikazi(n, true);
      lb.classList.add("otvoren");
      preOtvaranja = document.documentElement.style.overflow;
      document.documentElement.style.overflow = "hidden";
      $(".lightbox__zatvori", lb).focus();
    };
    const zatvori = () => {
      if (!lb.classList.contains("otvoren")) return;
      lb.classList.remove("otvoren");
      zum.reset();
      document.documentElement.style.overflow = preOtvaranja;
      poslednjiFokus && poslednjiFokus.focus();
    };

    if (koren) $$(".galerija__stavka", koren).forEach((b) => b.addEventListener("click", () => otvori(Number(b.dataset.indeks))));
    $(".lightbox__zatvori", lb).addEventListener("click", zatvori);
    $(".lightbox__strelica--levo", lb)?.addEventListener("click", () => prikazi(i - 1));
    $(".lightbox__strelica--desno", lb)?.addEventListener("click", () => prikazi(i + 1));
    scena.addEventListener("click", (e) => e.target === e.currentTarget && zatvori());
    const tastatura = (e) => {
      if (!lb.classList.contains("otvoren")) return;
      if (e.key === "Escape") { e.preventDefault(); zatvori(); }
      else if (e.key === "ArrowLeft") prikazi(i - 1);
      else if (e.key === "ArrowRight") prikazi(i + 1);
      else if (e.key === "+" || e.key === "=") zum.uvecaj(1.5);
      else if (e.key === "-") zum.uvecaj(1 / 1.5);
    };
    addEventListener("keydown", tastatura);

    return {
      otvori,
      zatvori,
      otvoren: () => lb.classList.contains("otvoren"),
      unisti() {
        zatvori();
        removeEventListener("keydown", tastatura);
        lb.remove();
      },
    };
  }

  /* ---------- Pokretanje ---------- */

  // pomoćne funkcije za investitorsku stranicu (js/investitor.js)
  window.SKROZ_UI = { $, $$, esc, IKONA, broj, pojavi, lightbox, zumiranje, celeSlike, uvodnik, paralaksa, smanjenPokret };

  popuniZajednicko();
  zaglavlje();
  mobilniMeni();
  prelaziStranica();
  kursor();
  if (strana === "pocetna") pocetna();
  if (strana === "rad") stranicaRada();
})();
