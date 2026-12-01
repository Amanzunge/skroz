/* ==========================================================================
   skro.z: server za investitorske stranice
   Čita projekte iz Zoranovog OneDrive-a (Microsoft Graph) i daje ih sajtu.

   Rute:
     GET  /projekat?p=TOKEN                 sadržaj jednog projekta (za investitora)
     GET  /fajl?p=TOKEN&id=ID&v=VERZIJA     fajl iz projekta (slika, panorama, PDF), u punom kvalitetu
     GET  /slicica?p=TOKEN&id=ID&v=VERZIJA&s=mala|srednja|velika|najveca   umanjena slika (400-2560 px)
     POST /otpremi?p=TOKEN&ime=IME          fotografija investitora → folder ON SITE
     POST /pregled?p=TOKEN&u=UREDJAJ        jedno otvaranje stranice (u: anonimna oznaka uređaja)
     GET  /admin/stanje                     veza sa OneDrive-om i spisak projekata
     POST /admin/novi-link?folder=          novi tajni link za projekat (stari prestaje da važi)
     POST /admin/odjava                     odjava ovog uređaja sa upravljanja
     GET  /auth/pocetak?k=KLJUC             povezivanje OneDrive-a (Zoran, jednom)
     GET  /auth/prijava                     Zoranova prijava na upravljanje Microsoft nalogom
     GET  /auth/povratak                    Microsoft vraća ovde posle prijave

   Upravljanje traži ključ (zaglavlje X-Kljuc ili ?k=): glavni ključ ili
   ključ uređaja koji se dobija prijavom Microsoft nalogom vlasnika OneDrive-a.
   ========================================================================== */

const GRAPH = "https://graph.microsoft.com/v1.0";
const OVLASCENJA = "offline_access Files.ReadWrite User.Read";
const PRIJAVA_OVLASCENJA = "openid profile User.Read";
const POLJA = "id,name,folder,file,size,lastModifiedDateTime,eTag,cTag,image,webUrl";
const SVEZE_MS = 3 * 60 * 1000; // spisak fajlova projekta je svež 3 minuta, posle se osvežava u pozadini
const VELICINE = { mala: "c400x400", srednja: "c1000x1000", velika: "c1600x1600", najveca: "c2560x2560" };

class Greska extends Error {
  constructor(status, poruka) {
    super(poruka);
    this.status = status;
  }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }), env, origin);
    try {
      return cors(await ruta(req, url, env, ctx), env, origin);
    } catch (e) {
      const status = e instanceof Greska ? e.status : 500;
      if (!(e instanceof Greska)) console.error(e && e.stack ? e.stack : e);
      return cors(json({ greska: e instanceof Greska ? e.message : "Greška na serveru." }, status), env, origin);
    }
  },
};

async function ruta(req, url, env, ctx) {
  const put = url.pathname.replace(/\/+$/, "") || "/";
  const get = req.method === "GET" || req.method === "HEAD";
  const post = req.method === "POST";

  if (put === "/") return new Response("skro.z server radi.", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  if (put === "/projekat" && get) return projekat(url, env, ctx);
  if (put === "/fajl" && get) return fajl(url, env, ctx, false);
  if (put === "/slicica" && get) return fajl(url, env, ctx, true);
  if (put === "/otpremi" && post) return otpremi(req, url, env);
  if (put === "/pregled" && post) return pregled(url, env);
  if (put === "/admin/stanje" && get) return adminStanje(req, url, env, ctx);
  if (put === "/admin/novi-link" && post) return adminNoviLink(req, url, env);
  if (put === "/admin/odjava" && post) return adminOdjava(req, url, env);
  if (put === "/auth/pocetak" && get) return authPocetak(req, url, env);
  if (put === "/auth/prijava" && get) return authPrijava(url, env);
  if (put === "/auth/povratak" && get) return authPovratak(url, env);
  throw new Greska(404, "Ne postoji.");
}

/* ---------- pomoćne ---------- */

function json(podaci, status = 200, dodatno = {}) {
  return new Response(JSON.stringify(podaci), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...dodatno },
  });
}

function cors(odgovor, env, origin) {
  const dozvoljeni = String(env.DOZVOLJENI || "").split(",").map((s) => s.trim());
  if (!dozvoljeni.includes(origin)) return odgovor;
  const o = new Response(odgovor.body, odgovor);
  o.headers.set("Access-Control-Allow-Origin", origin);
  o.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  o.headers.set("Access-Control-Allow-Headers", "Content-Type, X-Kljuc");
  o.headers.set("Vary", "Origin");
  return o;
}

const enc = encodeURIComponent;

function nasumicno(duzina = 22) {
  const znaci = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bajtovi = crypto.getRandomValues(new Uint8Array(duzina));
  return [...bajtovi].map((b) => znaci[b % znaci.length]).join("");
}

async function hes(tekst) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(tekst));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// glavni ključ ili ključ uređaja posle prijave Microsoft nalogom
async function jeAdmin(req, url, env) {
  const kljuc = req.headers.get("X-Kljuc") || url.searchParams.get("k") || "";
  if (kljuc.length < 16) return false;
  if (env.ADMIN_KLJUC && kljuc === env.ADMIN_KLJUC) return true;
  const red = await env.DB.prepare("SELECT hes FROM sesije WHERE hes = ?").bind(await hes(kljuc)).first();
  return !!red;
}

async function proveriAdmina(req, url, env) {
  if (!(await jeAdmin(req, url, env))) throw new Greska(401, "Pogrešan ključ.");
}

async function procitaj(env, kljuc) {
  const red = await env.DB.prepare("SELECT vrednost FROM podesavanja WHERE kljuc = ?").bind(kljuc).first();
  return red ? red.vrednost : null;
}
async function upisi(env, kljuc, vrednost) {
  await env.DB.prepare("INSERT INTO podesavanja (kljuc, vrednost) VALUES (?, ?) ON CONFLICT(kljuc) DO UPDATE SET vrednost = excluded.vrednost")
    .bind(kljuc, vrednost).run();
}

// bez naših slova, mala slova, jedan razmak
function normalizuj(t) {
  return String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "dj")
    .replace(/\s+/g, " ")
    .trim();
}

// redosled po imenu, sa brojevima kao brojevima (Pogled 2 pre Pogled 10)
const poredi = new Intl.Collator("sr", { numeric: true, sensitivity: "base" }).compare;

/* ---------- Microsoft: veza sa OneDrive-om i tokeni ---------- */

function msAdresa(env, put) {
  return `https://login.microsoftonline.com/${env.MS_TENANT || "common"}/oauth2/v2.0/${put}`;
}
function povratnaAdresa(url) {
  return `${url.origin}/auth/povratak`;
}

async function authPocetak(req, url, env) {
  await proveriAdmina(req, url, env);
  if (!env.MS_KLIJENT) throw new Greska(500, "Microsoft aplikacija još nije podešena.");
  const stanje = nasumicno(24);
  await upisi(env, "auth_stanje", JSON.stringify({ stanje, vreme: Date.now() }));
  const p = new URLSearchParams({
    client_id: env.MS_KLIJENT,
    response_type: "code",
    redirect_uri: povratnaAdresa(url),
    response_mode: "query",
    scope: OVLASCENJA,
    state: stanje,
    prompt: "select_account",
  });
  return Response.redirect(`${msAdresa(env, "authorize")}?${p}`, 302);
}

async function authPovratak(url, env) {
  const stanje = url.searchParams.get("state") || "";
  if (stanje.startsWith("prijava.")) return prijavaPovratak(url, env, stanje);

  const nazad = (status) => Response.redirect(`${env.SAJT}/admin.html?veza=${status}`, 302);
  const sacuvano = JSON.parse((await procitaj(env, "auth_stanje")) || "{}");
  if (!stanje || stanje !== sacuvano.stanje || Date.now() - sacuvano.vreme > 15 * 60 * 1000) return nazad("isteklo");
  if (url.searchParams.get("error")) return nazad("odbijeno");
  await upisi(env, "auth_stanje", "{}");

  const tokeni = await zatraziTokene(env, {
    grant_type: "authorization_code",
    code: url.searchParams.get("code") || "",
    redirect_uri: povratnaAdresa(url),
  });
  if (!tokeni) return nazad("greska");
  const ja = await fetch(`${GRAPH}/me?$select=id,displayName,userPrincipalName,mail`, {
    headers: { Authorization: `Bearer ${tokeni.access_token}` },
  }).then((r) => (r.ok ? r.json() : {}));
  await upisi(env, "ms_nalog", ja.mail || ja.userPrincipalName || ja.displayName || "");
  if (ja.id) await upisi(env, "ms_vlasnik", ja.id);
  await env.DB.prepare("DELETE FROM kes_projekata").run();
  return nazad("ok");
}

// access token se pamti i u memoriji, da se baza ne čita pri svakom pozivu
let msToken = null;
let osvezavanje = null;

async function zatraziTokene(env, parametri) {
  const telo = new URLSearchParams({ client_id: env.MS_KLIJENT, client_secret: env.MS_TAJNA || "", scope: OVLASCENJA, ...parametri });
  const r = await fetch(msAdresa(env, "token"), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: telo,
  });
  if (!r.ok) {
    console.error("Microsoft token:", r.status, await r.text());
    return null;
  }
  const t = await r.json();
  const istice = Date.now() + (Number(t.expires_in) || 3600) * 1000;
  await upisi(env, "ms_access", t.access_token);
  await upisi(env, "ms_istice", String(istice));
  if (t.refresh_token) await upisi(env, "ms_refresh", t.refresh_token);
  msToken = { token: t.access_token, istice };
  return t;
}

async function pristupniToken(env, osvezi = false) {
  if (!osvezi) {
    if (msToken && msToken.istice - 120000 > Date.now()) return msToken.token;
    const token = await procitaj(env, "ms_access");
    const istice = Number(await procitaj(env, "ms_istice")) || 0;
    if (token && istice - 120000 > Date.now()) {
      msToken = { token, istice };
      return token;
    }
  }
  // jedno osvežavanje u isto vreme, i kad više zahteva stigne zajedno
  osvezavanje ??= (async () => {
    try {
      const refresh = await procitaj(env, "ms_refresh");
      if (!refresh) throw new Greska(503, "OneDrive još nije povezan.");
      const t = await zatraziTokene(env, { grant_type: "refresh_token", refresh_token: refresh });
      if (!t) throw new Greska(503, "Veza sa OneDrive-om je istekla. Potrebno je ponovo se prijaviti.");
      return t.access_token;
    } finally {
      osvezavanje = null;
    }
  })();
  return osvezavanje;
}

async function graph(env, put, opcije = {}) {
  const adresa = put.startsWith("http") ? put : GRAPH + put;
  let token = await pristupniToken(env);
  let r = await fetch(adresa, { ...opcije, headers: { ...(opcije.headers || {}), Authorization: `Bearer ${token}` } });
  if (r.status === 401) {
    msToken = null;
    token = await pristupniToken(env, true);
    r = await fetch(adresa, { ...opcije, headers: { ...(opcije.headers || {}), Authorization: `Bearer ${token}` } });
  }
  return r;
}

async function graphJson(env, put) {
  const r = await graph(env, put);
  if (r.status === 404) return null;
  if (!r.ok) {
    console.error("Graph:", put, r.status, await r.text());
    throw new Greska(502, "OneDrive trenutno ne odgovara. Pokušajte ponovo za minut.");
  }
  return r.json();
}

async function svaDeca(env, folderId) {
  let put = `/me/drive/items/${enc(folderId)}/children?$select=${POLJA}&$top=200`;
  const sve = [];
  while (put) {
    const strana = await graphJson(env, put);
    if (!strana) break;
    sve.push(...(strana.value || []));
    put = strana["@odata.nextLink"] || null;
  }
  return sve;
}

/* ---------- Zoranova prijava na upravljanje (Microsoft nalog) ---------- */

async function authPrijava(url, env) {
  if (!env.MS_KLIJENT) throw new Greska(500, "Microsoft aplikacija još nije podešena.");
  const stanje = "prijava." + nasumicno(24);
  await env.DB.prepare("DELETE FROM podesavanja WHERE kljuc LIKE 'prijava:%' AND CAST(vrednost AS INTEGER) < ?")
    .bind(Date.now() - 15 * 60 * 1000).run();
  await upisi(env, "prijava:" + stanje, String(Date.now()));
  const p = new URLSearchParams({
    client_id: env.MS_KLIJENT,
    response_type: "code",
    redirect_uri: povratnaAdresa(url),
    response_mode: "query",
    scope: PRIJAVA_OVLASCENJA,
    state: stanje,
    prompt: "select_account",
  });
  return Response.redirect(`${msAdresa(env, "authorize")}?${p}`, 302);
}

// ID Microsoft naloga čiji je OneDrive povezan (samo taj nalog sme na upravljanje)
async function vlasnikOneDrivea(env) {
  const id = await procitaj(env, "ms_vlasnik");
  if (id) return id;
  if (!(await procitaj(env, "ms_refresh"))) return null;
  const ja = await graphJson(env, "/me?$select=id");
  if (!ja || !ja.id) return null;
  await upisi(env, "ms_vlasnik", ja.id);
  return ja.id;
}

async function prijavaPovratak(url, env, stanje) {
  const nazad = (status) => Response.redirect(`${env.SAJT}/admin.html?prijava=${status}`, 302);
  const vreme = Number(await procitaj(env, "prijava:" + stanje)) || 0;
  if (!vreme || Date.now() - vreme > 15 * 60 * 1000) return nazad("isteklo");
  await env.DB.prepare("DELETE FROM podesavanja WHERE kljuc = ?").bind("prijava:" + stanje).run();
  if (url.searchParams.get("error")) return nazad("otkazano");

  const r = await fetch(msAdresa(env, "token"), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.MS_KLIJENT,
      client_secret: env.MS_TAJNA || "",
      scope: PRIJAVA_OVLASCENJA,
      grant_type: "authorization_code",
      code: url.searchParams.get("code") || "",
      redirect_uri: povratnaAdresa(url),
    }),
  });
  if (!r.ok) {
    console.error("Prijava, token:", r.status, await r.text());
    return nazad("greska");
  }
  const t = await r.json();
  const ja = await fetch(`${GRAPH}/me?$select=id`, { headers: { Authorization: `Bearer ${t.access_token}` } })
    .then((o) => (o.ok ? o.json() : null));
  let vlasnik = null;
  try { vlasnik = await vlasnikOneDrivea(env); } catch (e) {}
  if (!ja || !ja.id || !vlasnik || ja.id !== vlasnik) return nazad("odbijeno");

  const kljuc = nasumicno(40);
  const sada = new Date().toISOString();
  await env.DB.prepare("INSERT INTO sesije (hes, napravljena, poslednja) VALUES (?, ?, ?)").bind(await hes(kljuc), sada, sada).run();
  // ključ ide u deo adrese posle #, koji se ne šalje nijednom serveru
  return Response.redirect(`${env.SAJT}/admin.html#prijava=${kljuc}`, 302);
}

async function adminOdjava(req, url, env) {
  const kljuc = req.headers.get("X-Kljuc") || url.searchParams.get("k") || "";
  if (kljuc) await env.DB.prepare("DELETE FROM sesije WHERE hes = ?").bind(await hes(kljuc)).run();
  return json({ ok: true });
}

/* ---------- projekti ---------- */

async function folderiProjekata(env) {
  const koren = await graphJson(env, `/me/drive/root:/${enc(env.KOREN)}?$select=id,name`);
  if (!koren) return { koren: null, folderi: [] };
  const deca = await svaDeca(env, koren.id);
  return { koren, folderi: deca.filter((d) => d.folder) };
}

async function projekatPoTokenu(env, token) {
  if (!token || token.length < 16) throw new Greska(404, "Link nije važeći.");
  const red = await env.DB.prepare("SELECT folder_id FROM projekti WHERE token = ?").bind(token).first();
  if (!red) throw new Greska(404, "Link nije važeći.");
  return red.folder_id;
}

// folder čije ime počinje sa _ je interni i ne prikazuje se investitoru
const interni = (ime) => String(ime || "").trim().startsWith("_");

function vrstaFoldera(ime) {
  const n = normalizuj(ime);
  if (n.includes("360") || n.includes("panoram")) return "panorame";
  if (n.includes("render")) return "renderi";
  if (n.includes("dokument")) return "dokumentacija";
  if (n.replace(/[\s_-]/g, "").includes("onsite")) return "onsite";
  return "folder"; // ostali folderi: posebna sekcija sa imenom foldera
}
const REDOSLED = { renderi: 1, panorame: 2, dokumentacija: 3, folder: 4, onsite: 5, ostalo: 6 };

function vrstaFajla(f) {
  const ime = f.name.toLowerCase();
  if (/\.(jpe?g|png|webp|heic)$/.test(ime) || (f.file && /^image\//.test(f.file.mimeType || ""))) return "slika";
  if (/\.pdf$/.test(ime)) return "pdf";
  return "ostalo";
}

function verzija(f) {
  // kratka oznaka verzije: menja se kad se fajl zameni
  const izvor = String(f.cTag || f.eTag || f.lastModifiedDateTime || "");
  let h = 0;
  for (let i = 0; i < izvor.length; i++) h = (h * 31 + izvor.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function stavka(f) {
  return {
    id: f.id,
    ime: f.name,
    naziv: f.name.replace(/\.[^.]+$/, ""),
    vrsta: vrstaFajla(f),
    tip: (f.file && f.file.mimeType) || undefined,
    velicina: f.size || 0,
    izmenjen: f.lastModifiedDateTime,
    v: verzija(f),
    sirina: f.image ? f.image.width : undefined,
    visina: f.image ? f.image.height : undefined,
  };
}

// ceo spisak projekta sa OneDrive-a: dva kruga poziva (folder, pa svi podfolderi odjednom)
async function ucitajProjekat(env, folderId) {
  const [folder, deca] = await Promise.all([
    graphJson(env, `/me/drive/items/${enc(folderId)}?$select=id,name,lastModifiedDateTime,webUrl`),
    svaDeca(env, folderId),
  ]);
  if (!folder) throw new Greska(404, "Projekat više ne postoji.");

  const podfolderi = deca.filter((d) => d.folder && !interni(d.name)).sort((a, b) => poredi(a.name, b.name));
  const sadrzaj = await Promise.all(podfolderi.map((pod) => svaDeca(env, pod.id)));
  const sekcije = podfolderi.map((pod, k) => ({
    vrsta: vrstaFoldera(pod.name),
    naziv: pod.name,
    folder: pod.id,
    stavke: sadrzaj[k].filter((d) => d.file).sort((a, b) => poredi(a.name, b.name)).map(stavka),
  }));
  const uKorenu = deca.filter((d) => d.file).sort((a, b) => poredi(a.name, b.name));
  if (uKorenu.length) sekcije.push({ vrsta: "ostalo", naziv: folder.name, folder: folder.id, stavke: uKorenu.map(stavka) });
  sekcije.sort((a, b) => (REDOSLED[a.vrsta] || 9) - (REDOSLED[b.vrsta] || 9) || poredi(a.naziv, b.naziv));

  // poslednje ažuriranje = najnoviji fajl u bilo kom podfolderu (ne datum glavnog foldera)
  const datumi = sekcije.flatMap((s) => s.stavke.map((x) => x.izmenjen)).filter(Boolean).sort();
  return { naziv: folder.name, azurirano: datumi[datumi.length - 1] || null, webUrl: folder.webUrl, sekcije };
}

async function osveziProjekat(env, folderId) {
  try {
    const p = await ucitajProjekat(env, folderId);
    await env.DB.prepare(
      `INSERT INTO kes_projekata (folder_id, podaci, vreme) VALUES (?, ?, ?)
       ON CONFLICT(folder_id) DO UPDATE SET podaci = excluded.podaci, vreme = excluded.vreme`
    ).bind(folderId, JSON.stringify(p), Date.now()).run();
    return p;
  } catch (e) {
    if (e instanceof Greska && e.status === 404) await env.DB.prepare("DELETE FROM kes_projekata WHERE folder_id = ?").bind(folderId).run();
    throw e;
  }
}

// spisak iz keša odmah; ako je stariji od nekoliko minuta, osvežava se u pozadini
async function podaciProjekta(env, ctx, folderId) {
  const red = await env.DB.prepare("SELECT podaci, vreme FROM kes_projekata WHERE folder_id = ?").bind(folderId).first();
  if (!red) return osveziProjekat(env, folderId);
  if (Date.now() - red.vreme > SVEZE_MS) {
    // obeleži da je osvežavanje krenulo, da ga drugi zahtevi ne pokreću ponovo
    await env.DB.prepare("UPDATE kes_projekata SET vreme = ? WHERE folder_id = ?").bind(Date.now() - SVEZE_MS + 60000, folderId).run();
    ctx.waitUntil(osveziProjekat(env, folderId).catch((e) => console.error("Osvežavanje projekta:", e && e.message)));
  }
  return JSON.parse(red.podaci);
}

async function projekat(url, env, ctx) {
  const folderId = await projekatPoTokenu(env, url.searchParams.get("p"));
  const p = await podaciProjekta(env, ctx, folderId);
  // investitor ne dobija ID-jeve foldera ni adresu OneDrive-a
  return json({ naziv: p.naziv, azurirano: p.azurirano, sekcije: p.sekcije.map(({ folder, ...s }) => s) });
}

// da li je fajl u folderu projekta ili u nekom njegovom (ne internom) podfolderu
async function fajlUProjektu(env, id, folderId) {
  const item = await graphJson(env, `/me/drive/items/${enc(id)}?$select=id,name,file,parentReference`);
  if (!item || !item.file) return null;
  const roditelj = item.parentReference && item.parentReference.id;
  if (roditelj === folderId) return item;
  if (!roditelj) return null;
  const r = await graphJson(env, `/me/drive/items/${enc(roditelj)}?$select=name,parentReference`);
  if (r && !interni(r.name) && r.parentReference && r.parentReference.id === folderId) return item;
  return null;
}

async function slicicaSaOneDrivea(env, id, velicina) {
  for (const v of [velicina, "large"]) {
    let t = null;
    try { t = await graphJson(env, `/me/drive/items/${enc(id)}/thumbnails?select=${v}`); } catch (e) {}
    const adresa = t && t.value && t.value[0] && t.value[0][v] && t.value[0][v].url;
    if (!adresa) continue;
    const r = await fetch(adresa);
    if (r.ok) return r;
  }
  return null;
}

// fajl ili sličica: proverava da fajl pripada projektu, pa ga prosleđuje (uz keš)
async function fajl(url, env, ctx, slicica) {
  const token = url.searchParams.get("p");
  const id = url.searchParams.get("id") || "";
  const v = url.searchParams.get("v") || "0";
  if (!/^[A-Za-z0-9!._-]+$/.test(id)) throw new Greska(400, "Neispravan zahtev.");
  const velicina = slicica ? VELICINE[url.searchParams.get("s")] || VELICINE.velika : "";

  // link se proverava uvek, i pre keša: posle "Novog linka" stari ne daje ni fajlove iz keša
  const folderId = await projekatPoTokenu(env, token);
  const kes = caches.default;
  const kljucKesa = new Request(`https://kes.skroz/${slicica ? "s-" + velicina : "f"}/${enc(folderId)}/${id}/${v}`);
  const izKesa = await kes.match(kljucKesa);
  if (izKesa) return izKesa;

  // fajl iz spiska projekta ne traži dodatnu proveru na OneDrive-u
  const p = await podaciProjekta(env, ctx, folderId);
  let podaci = p.sekcije.flatMap((s) => s.stavke).find((x) => x.id === id);
  if (!podaci) {
    const item = await fajlUProjektu(env, id, folderId);
    if (!item) throw new Greska(404, "Fajl ne postoji.");
    podaci = { ime: item.name, tip: item.file.mimeType };
  }

  let izvor;
  let tip = podaci.tip || "application/octet-stream";
  if (slicica) {
    izvor = await slicicaSaOneDrivea(env, id, velicina);
    if (!izvor) throw new Greska(404, "Nema sličice.");
    tip = izvor.headers.get("Content-Type") || "image/jpeg";
  } else {
    const r = await graph(env, `/me/drive/items/${enc(id)}/content`, { redirect: "manual" });
    const adresa = r.headers.get("Location");
    izvor = adresa ? await fetch(adresa) : r;
  }
  if (!izvor.ok) throw new Greska(502, "Fajl trenutno nije dostupan.");

  const odgovor = new Response(izvor.body, {
    headers: {
      "Content-Type": tip,
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": `inline; filename*=UTF-8''${enc(podaci.ime || "fajl")}`,
    },
  });
  ctx.waitUntil(kes.put(kljucKesa, odgovor.clone()));
  return odgovor;
}

/* ---------- Zoranova stranica za upravljanje ---------- */

async function adminStanje(req, url, env, ctx) {
  await proveriAdmina(req, url, env);
  const podeseno = !!(env.MS_KLIJENT && env.MS_TAJNA);
  const povezan = !!(await procitaj(env, "ms_refresh"));
  const odgovor = { podeseno, povezan, nalog: (await procitaj(env, "ms_nalog")) || "", koren: env.KOREN, korenPostoji: false, projekti: [] };
  if (!povezan) return json(odgovor);

  const { koren, folderi } = await folderiProjekata(env);
  odgovor.korenPostoji = !!koren;
  const postojeci = await env.DB.prepare("SELECT folder_id, token FROM projekti").all();
  const tokeni = new Map((postojeci.results || []).map((r) => [r.folder_id, r.token]));
  const upiti = [];
  for (const f of folderi) {
    let token = tokeni.get(f.id);
    if (!token) {
      token = nasumicno(22);
      upiti.push(env.DB.prepare("INSERT INTO projekti (folder_id, token, naziv, napravljen) VALUES (?, ?, ?, ?)")
        .bind(f.id, token, f.name, new Date().toISOString()));
    } else {
      upiti.push(env.DB.prepare("UPDATE projekti SET naziv = ? WHERE folder_id = ?").bind(f.name, f.id));
    }
    odgovor.projekti.push({ folder: f.id, naziv: f.name, token, onedrive: f.webUrl || null, izmenjen: null });
  }
  if (upiti.length) await env.DB.batch(upiti);

  // izmenjeno = najnoviji fajl u projektu (iz keša spiska fajlova)
  await Promise.all(odgovor.projekti.map(async (pr) => {
    try { pr.izmenjen = (await podaciProjekta(env, ctx, pr.folder)).azurirano; } catch (e) {}
  }));

  const [pregledi, posetioci] = await env.DB.batch([
    env.DB.prepare("SELECT folder_id, otvaranja, poslednje FROM pregledi"),
    env.DB.prepare("SELECT folder_id, COUNT(*) AS broj FROM posetioci GROUP BY folder_id"),
  ]);
  const mapaPregleda = new Map((pregledi.results || []).map((r) => [r.folder_id, r]));
  const mapaPosetilaca = new Map((posetioci.results || []).map((r) => [r.folder_id, r.broj]));
  for (const pr of odgovor.projekti) {
    const pg = mapaPregleda.get(pr.folder) || {};
    pr.otvaranja = pg.otvaranja || 0;
    pr.posetioci = mapaPosetilaca.get(pr.folder) || 0;
    pr.poslednje = pg.poslednje || null;
  }
  odgovor.projekti.sort((a, b) => poredi(a.naziv, b.naziv));
  return json(odgovor);
}

async function adminNoviLink(req, url, env) {
  await proveriAdmina(req, url, env);
  const folder = url.searchParams.get("folder") || "";
  const token = nasumicno(22);
  const r = await env.DB.prepare("UPDATE projekti SET token = ? WHERE folder_id = ?").bind(token, folder).run();
  if (!r.meta || !r.meta.changes) throw new Greska(404, "Projekat ne postoji.");
  return json({ token });
}

/* ---------- fotografije investitora (ON SITE) ---------- */

const NAJVISE_MB = 40;

async function onsiteFolder(env, folderId) {
  const deca = await svaDeca(env, folderId);
  const postojeci = deca.find((d) => d.folder && vrstaFoldera(d.name) === "onsite");
  if (postojeci) return postojeci.id;
  const r = await graph(env, `/me/drive/items/${enc(folderId)}/children`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "ON SITE", folder: {}, "@microsoft.graph.conflictBehavior": "replace" }),
  });
  if (!r.ok) {
    console.error("ON SITE folder:", r.status, await r.text());
    throw new Greska(502, "Slanje trenutno nije moguće.");
  }
  return (await r.json()).id;
}

function imeFajla(original, tip) {
  const vreme = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Belgrade", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(new Date()).replace(":", "-");
  let ime = String(original || "").split(/[\\/]/).pop().replace(/[\\/:*?"<>|#%&{}~]/g, " ").replace(/\s+/g, " ").trim();
  if (!ime) ime = "fotografija";
  ime = ime.slice(-80);
  if (!/\.[a-z0-9]{2,5}$/i.test(ime)) ime += "." + ((tip.split("/")[1] || "jpg").replace("jpeg", "jpg"));
  return `${vreme} investitor - ${ime}`;
}

async function otpremi(req, url, env) {
  const folderId = await projekatPoTokenu(env, url.searchParams.get("p"));
  const tip = (req.headers.get("Content-Type") || "").toLowerCase();
  if (!/^image\//.test(tip)) throw new Greska(400, "Dozvoljene su samo fotografije.");
  const podaci = await req.arrayBuffer();
  const velicina = podaci.byteLength;
  if (!velicina) throw new Greska(400, "Fotografija je prazna.");
  if (velicina > NAJVISE_MB * 1024 * 1024) throw new Greska(413, `Fotografija je prevelika (najviše ${NAJVISE_MB} MB).`);

  const roditelj = await onsiteFolder(env, folderId);
  const ime = imeFajla(url.searchParams.get("ime"), tip);
  const putanja = `/me/drive/items/${enc(roditelj)}:/${enc(ime)}:`;

  if (velicina <= 4 * 1024 * 1024) {
    const r = await graph(env, `${putanja}/content?@microsoft.graph.conflictBehavior=rename`, {
      method: "PUT",
      headers: { "Content-Type": tip },
      body: podaci,
    });
    if (!r.ok) {
      console.error("Otpremanje:", r.status, await r.text());
      throw new Greska(502, "Slanje nije uspelo. Pokušajte ponovo.");
    }
  } else {
    const r = await graph(env, `${putanja}/createUploadSession`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ item: { "@microsoft.graph.conflictBehavior": "rename" } }),
    });
    if (!r.ok) {
      console.error("Sesija za slanje:", r.status, await r.text());
      throw new Greska(502, "Slanje nije uspelo. Pokušajte ponovo.");
    }
    const { uploadUrl } = await r.json();
    const DEO = 327680 * 30; // delovi od ~9,4 MB (Microsoft traži umnožak od 320 KB)
    for (let od = 0; od < velicina; od += DEO) {
      const doo = Math.min(od + DEO, velicina);
      const d = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Range": `bytes ${od}-${doo - 1}/${velicina}` },
        body: podaci.slice(od, doo),
      });
      if (!d.ok) {
        console.error("Deo slanja:", d.status, await d.text());
        throw new Greska(502, "Slanje nije uspelo. Pokušajte ponovo.");
      }
    }
  }
  // nova fotografija mora odmah da se vidi: spisak projekta se učitava ponovo
  await env.DB.prepare("DELETE FROM kes_projekata WHERE folder_id = ?").bind(folderId).run();
  return json({ ok: true, ime });
}

/* ---------- evidencija pregleda ---------- */

async function pregled(url, env) {
  const folderId = await projekatPoTokenu(env, url.searchParams.get("p"));
  const sada = new Date().toISOString();
  const uredjaj = url.searchParams.get("u") || "";
  const upiti = [
    env.DB.prepare(
      `INSERT INTO pregledi (folder_id, otvaranja, poslednje) VALUES (?, 1, ?)
       ON CONFLICT(folder_id) DO UPDATE SET otvaranja = otvaranja + 1, poslednje = excluded.poslednje`
    ).bind(folderId, sada),
  ];
  // svaki uređaj (anonimna oznaka iz pregledača) se broji kao jedan posetilac
  if (/^[A-Za-z0-9-]{8,64}$/.test(uredjaj)) {
    upiti.push(env.DB.prepare(
      `INSERT INTO posetioci (folder_id, uredjaj, prvi, poslednji) VALUES (?, ?, ?, ?)
       ON CONFLICT(folder_id, uredjaj) DO UPDATE SET poslednji = excluded.poslednji`
    ).bind(folderId, uredjaj, sada, sada));
  }
  await env.DB.batch(upiti);
  return json({ ok: true });
}
