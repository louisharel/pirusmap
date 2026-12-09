// Carte interactive des états-Unis d'après PIRUS (colonnes vertes et jaunes du fichier fourni), de 1948 à 2022.
import { THEMES, INDICATEURS, LIEUX, libelleCode } from "./codebook.js";

const AN_MIN = 1948, AN_MAX = 2022, NB_AN = AN_MAX - AN_MIN + 1;
const NB_K = INDICATEURS.length + 1;               // 0 = tous les individus, puis un par indicateur
const K_SEL = NB_K;                                 // case supplémentaire : individus remplissant au moins un indicateur coché
const MAX_FICHES = 6;
// Séquentiel jaune clair → orange → rouge foncé ; « aucun individu » en jaune très pâle
const SEQ = ["#ffe58a", "#fec44f", "#fe9929", "#f46d1f", "#e0301e", "#b30f1f", "#7a0018"];
const ZERO = "#fff9e0";
// Similarité : séquentiel gris clair → rouge foncé
const HEAT = ["#efedec", "#e5cfcb", "#dcaaa2", "#d17d70", "#bf4a3e", "#9c1f1d", "#690010"];
const SANS_DONNEES = "#e2e6ec";
const SANS_DONNEES_HEAT = "#b9c4d2";   // gris bleuté, distinct du gris clair de la heatmap
// Couleurs des sélections (ordre fixe ; ni jaune, ni orange, ni rouge, réservés aux effectifs)
const COULEURS = ["#2563eb", "#7c3aed", "#059669", "#db2777", "#0891b2", "#334155"];

const fmt = new Intl.NumberFormat("fr-FR");
const fmt1 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const fmt2 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const fmtSig = new Intl.NumberFormat("fr-FR", { maximumSignificantDigits: 2 });
// Parts de la population : valeurs minuscules (0,00005 %), affichées avec 2 chiffres significatifs
const fmtPctHab = x => (x === null || x === undefined || Number.isNaN(x)) ? "—" : (x === 0 ? "0" : fmtSig.format(x)) + " %";
const fmtParMillion = x => fmtSig.format(x * 1e4) + " pour 1 million d'hab.";
const fmtPct = x => (x === null || x === undefined || Number.isNaN(x)) ? "—" : fmt1.format(x) + " %";
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sansAccents = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[-'’.]/g, " ").replace(/\s+/g, " ").trim();
const $ = id => document.getElementById(id);

// ---------- État de l'interface ----------
const etat = {
  lieu: "activite",
  indicateur: 0,            // index NB_K
  valeur: "nombre",         // "nombre" | "part" (total national / individus de l'état) | "habitants" (population de l'état)
  annee: 2021,
  periode: "annee",         // "annee" | "cumul"
  echelle: "fixe",          // échelle de la carte : "fixe" (toutes années) | "annee"
  similarite: "aucune",
  echelleHeat: "adaptee",
  criteres: new Set(INDICATEURS.map((_, i) => i + 1)),
};
try {
  const c = JSON.parse(localStorage.getItem("pirus-criteres") || "null");
  if (Array.isArray(c)) etat.criteres = new Set(c.filter(k => k >= 1 && k < NB_K));
} catch { /* préférence illisible : on garde la valeur par défaut */ }

let individus = [], zones = [], zoneParNom = {}, tables = {}, population = {};
let carte, couchesParNom = {}, etiquettesCases = {};
// Petits états de la côte Est doublés d'une case, du nord au sud ; position des cases en degrés
const PETITS_ETATS = ["Vermont", "New Hampshire", "Massachusetts", "Rhode Island", "Connecticut",
                      "New Jersey", "Delaware", "Maryland", "District of Columbia"];
const CASE = { ouest: -65.2, est: -63.2, haut: 1.15, pas: 1.5 };
// Texte lisible sur le remplissage (blanc sur les teintes foncées)
function texteSur(hex) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] < 0.25 ? "#ffffff" : "#1d2433";
}

// ---------- Chargement ----------
async function charger() {
  try {
    const [pirus, geo, pop] = await Promise.all([
      fetch("/data/pirus.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
      fetch("/data/etats.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
      fetch("/data/population.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
    ]);
    preparer(pirus, geo, pop);
    construireInterface(geo);
    toutMettreAJour();
    $("chargement").hidden = true;
    chargerPresidents();
  } catch (e) {
    console.error(e);
    $("chargement").textContent = "Impossible de charger les données. Rechargez la page.";
    $("chargement").classList.add("erreur");
  }
}

function preparer(pirus, geo, pop) {
  // Population par état, indexée comme les années de la carte (null = année ou état absent du fichier)
  for (const [nom, vals] of Object.entries(pop.etats)) {
    population[nom] = Array.from({ length: NB_AN }, (_, a) => {
      const i = pop.annees.indexOf(AN_MIN + a);
      return i >= 0 && vals[i] > 0 ? vals[i] : null;
    });
  }
  const cols = pirus.colonnes;
  individus = pirus.lignes.map(l => {
    const o = {};
    cols.forEach((c, i) => { o[c] = l[i]; });
    o._a = o.Year_Exposure - AN_MIN;
    o._ind = INDICATEURS.map(I => I.test(o));
    return o;
  }).filter(o => o._a >= 0 && o._a < NB_AN);

  zones = geo.features.map(f => ({ ...f.properties }));
  zones.sort((a, b) => a.nom_fr.localeCompare(b.nom_fr, "fr"));
  zones.forEach(z => { zoneParNom[z.nom] = z; });

  for (const lieu of Object.keys(LIEUX)) tables[lieu] = construireTable(LIEUX[lieu].col);
  recalculerSelection();

  $("nb-colonnes").textContent = cols.length;
  $("nb-exclues").textContent = pirus.exclues.length;
  $("liste-exclues").textContent = pirus.exclues.join(", ");
}

// Pour un type de lieu : individus par état et par année, et comptes (annuels et cumulés) par indicateur
function construireTable(col) {
  const parEtat = {}, annuel = {}, cumul = {};
  const nouveau = () => new Int32Array((NB_K + 1) * NB_AN);
  for (const z of zones) {
    parEtat[z.nom] = Array.from({ length: NB_AN }, () => []);
    annuel[z.nom] = nouveau();
  }
  const national = nouveau(), horsCarte = nouveau();
  for (const o of individus) {
    const nom = o[col];
    const dansCarte = typeof nom === "string" && parEtat[nom];
    if (dansCarte) parEtat[nom][o._a].push(o);
    const cibles = dansCarte ? [annuel[nom], national] : [horsCarte, national];
    for (const t of cibles) {
      t[o._a] += 1;
      o._ind.forEach((oui, i) => { if (oui) t[(i + 1) * NB_AN + o._a] += 1; });
    }
  }
  const cumuler = t => {
    const c = new Int32Array(t.length);
    for (let k = 0; k < NB_K; k++) {
      let s = 0;
      for (let a = 0; a < NB_AN; a++) { s += t[k * NB_AN + a]; c[k * NB_AN + a] = s; }
    }
    return c;
  };
  for (const z of zones) cumul[z.nom] = cumuler(annuel[z.nom]);
  return { parEtat, annuel, cumul, national, nationalCumul: cumuler(national), horsCarte, horsCarteCumul: cumuler(horsCarte) };
}

// Recalcule, pour chaque type de lieu, la case K_SEL : individus remplissant au moins un des indicateurs cochés
function recalculerSelection() {
  const crit = [...etat.criteres].map(k => k - 1);
  const retenu = o => crit.some(i => o._ind[i]);
  for (const [cle, L] of Object.entries(LIEUX)) {
    const t = tables[cle]; if (!t) continue;
    const base = K_SEL * NB_AN;
    const tous = [...Object.values(t.annuel), t.national, t.horsCarte];
    for (const x of tous) x.fill(0, base, base + NB_AN);
    for (const o of individus) {
      if (!retenu(o)) continue;
      const nom = o[L.col];
      const a = typeof nom === "string" && t.annuel[nom] ? t.annuel[nom] : t.horsCarte;
      a[base + o._a] += 1; t.national[base + o._a] += 1;
    }
    const cumulerSel = (src, dst) => { let s = 0; for (let i = 0; i < NB_AN; i++) { s += src[base + i]; dst[base + i] = s; } };
    for (const nom of Object.keys(t.annuel)) cumulerSel(t.annuel[nom], t.cumul[nom]);
    cumulerSel(t.national, t.nationalCumul);
    cumulerSel(t.horsCarte, t.horsCarteCumul);
  }
}
const tousCoches = () => etat.criteres.size === INDICATEURS.length;
// Ce que la carte compte réellement : l'indicateur choisi, ou « tous les individus » restreint aux indicateurs cochés
const kCarte = () => etat.indicateur !== 0 ? etat.indicateur : (tousCoches() ? 0 : K_SEL);

// ---------- Accès aux chiffres ----------
const T = () => tables[etat.lieu];
const iA = () => etat.annee - AN_MIN;
function compte(nom, k, a = iA(), periode = etat.periode) {
  const t = T();
  return (periode === "cumul" ? t.cumul[nom] : t.annuel[nom])[k * NB_AN + a];
}
function compteNational(k, a = iA(), periode = etat.periode) {
  const t = T();
  return (periode === "cumul" ? t.nationalCumul : t.national)[k * NB_AN + a];
}
function compteHorsCarte(a = iA(), periode = etat.periode, k = 0) {
  const t = T();
  return (periode === "cumul" ? t.horsCarteCumul : t.horsCarte)[k * NB_AN + a];
}
function individusDe(nom) {
  const liste = T().parEtat[nom];
  return etat.periode === "cumul" ? liste.slice(0, iA() + 1).flat() : liste[iA()];
}
// Habitants de l'état l'année affichée (en cumul : population de la dernière année de la période)
const habitants = (nom, a = iA()) => population[nom]?.[a] ?? null;
const enPart = () => etat.valeur !== "nombre";
// Valeur coloriée sur la carte (null = pas de données pour un pourcentage)
function valeurCarte(nom, k = kCarte(), a = iA(), periode = etat.periode) {
  const v = compte(nom, k, a, periode);
  if (etat.valeur === "nombre") return v;
  if (etat.valeur === "habitants") { const p = habitants(nom, a); return p ? v / p * 100 : null; }
  if (k === 0 || k === K_SEL) { const nat = compteNational(k, a, periode); return nat ? v / nat * 100 : null; }
  const n = compte(nom, 0, a, periode);
  return n ? v / n * 100 : null;
}
const libellePeriode = () => etat.periode === "cumul" ? `${AN_MIN}–${etat.annee}` : String(etat.annee);
const libelleIndicateur = k => k === 0 ? "Tous les individus"
  : k === K_SEL ? `Individus retenus (${etat.criteres.size} indicateur${etat.criteres.size > 1 ? "s" : ""} sur ${INDICATEURS.length})`
  : INDICATEURS[k - 1].libelle;
const courtIndicateur = (k, n) => k === 0 ? `individu${n > 1 ? "s" : ""}` : k === K_SEL ? `individu${n > 1 ? "s" : ""} retenu${n > 1 ? "s" : ""}`
  : INDICATEURS[k - 1].court.toLowerCase();

// ---------- Classes de couleur ----------
const NICE = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 3000];
function classes() {
  // Maximum : celui de l'année affichée, ou de toutes les années (échelle fixe, comparable pendant l'animation)
  let max = 0;
  const annees = etat.echelle === "fixe" ? [...Array(NB_AN).keys()] : [iA()];
  for (const a of annees) for (const z of zones) { const v = valeurCarte(z.nom, kCarte(), a); if (v > max) max = v; }
  if (max <= 0) return { bornes: [], max };
  let bornes;
  if (etat.valeur === "nombre") {
    if (max <= SEQ.length) bornes = Array.from({ length: max }, (_, i) => i + 1);
    else {
      bornes = [1];
      for (let i = 1; i < SEQ.length; i++) {
        const cible = Math.pow(max, i / SEQ.length);
        const b = NICE.filter(x => x <= cible).pop() || 1;
        if (b > bornes[bornes.length - 1]) bornes.push(b);
      }
    }
  } else {
    // Pourcentages : la plupart des valeurs sont petites (quelques %) et quelques-unes très grandes.
    // Des paliers réguliers mettraient presque tous les états dans la première classe : on place donc
    // les seuils sur les quantiles des valeurs non nulles, arrondis à des valeurs rondes.
    const vals = [];
    // En cumul et en % des habitants, les valeurs ne font que grandir d'année en année : des seuils tirés de toutes
    // les années seraient dominés par les petites valeurs du début, et presque tous les états finiraient au plus foncé.
    // L'échelle « Toutes années » se cale alors sur la fin de la période (2022), là où les écarts entre états comptent.
    const anneesSeuils = etat.valeur === "habitants" && etat.periode === "cumul" && etat.echelle === "fixe" ? [NB_AN - 1] : annees;
    for (const a of anneesSeuils) for (const z of zones) { const v = valeurCarte(z.nom, kCarte(), a); if (v > 0) vals.push(v); }
    vals.sort((x, y) => x - y);
    bornes = [0];
    for (let i = 1; i < SEQ.length; i++) {
      const q = quantile(vals, i / SEQ.length);
      // % des habitants : valeurs très serrées, un arrondi trop rond fusionnerait des classes ; 2 chiffres significatifs
      const b = etat.valeur === "habitants" ? Number(q.toPrecision(2)) : arrondiPct(q);
      if (b > bornes[bornes.length - 1] && b < max) bornes.push(b);
    }
  }
  return { bornes, max };
}
const NICE_PCT = [0.1, 0.2, 0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 90];
function quantile(tri, p) {
  if (!tri.length) return 0;
  const x = (tri.length - 1) * p, i = Math.floor(x);
  return i + 1 < tri.length ? tri[i] + (tri[i + 1] - tri[i]) * (x - i) : tri[i];
}
// Valeur ronde la plus proche (en échelle logarithmique)
function arrondiPct(v) {
  if (v <= 0) return 0;
  if (v < 0.1) {
    // Très petites parts (population) : valeurs rondes assez serrées pour garder 7 classes distinctes
    const e = Math.floor(Math.log10(v)), cands = [];
    for (const p of [e - 1, e, e + 1]) for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8]) cands.push(Number((m * 10 ** p).toPrecision(2)));
    return cands.reduce((m, n) => Math.abs(Math.log(n / v)) < Math.abs(Math.log(m / v)) ? n : m);
  }
  return NICE_PCT.reduce((m, n) => Math.abs(Math.log(n / v)) < Math.abs(Math.log(m / v)) ? n : m, NICE_PCT[0]);
}
function couleurValeur(v, bornes) {
  if (v === null || v === undefined) return SANS_DONNEES;
  if (etat.valeur === "nombre" ? v <= 0 : bornes.length === 0) return ZERO;
  if (enPart() && v === 0) return ZERO;
  let i = 0;
  while (i + 1 < bornes.length && v >= bornes[i + 1]) i++;
  // On étale les classes sur toute la rampe quand il y en a moins de 7
  const pos = bornes.length === 1 ? SEQ.length - 1 : Math.round(i * (SEQ.length - 1) / (bornes.length - 1));
  return SEQ[pos];
}

// ---------- Similarité ----------
const TVERSKY_A = 0.8, TVERSKY_B = 0.2;
function vecteur(nom) { return [...etat.criteres].sort((a, b) => a - b).map(k => compte(nom, k)); }
function score(u, v, mesure) {
  if (mesure === "cosinus") {
    let d = 0, nu = 0, nv = 0;
    for (let i = 0; i < u.length; i++) { d += u[i] * v[i]; nu += u[i] * u[i]; nv += v[i] * v[i]; }
    if (!nu || !nv) return nu || nv ? 0 : null;
    return d / Math.sqrt(nu * nv);
  }
  let inter = 0, a = 0, b = 0;
  for (let i = 0; i < u.length; i++) {
    const x = u[i] > 0, y = v[i] > 0;
    if (x && y) inter++; else if (x) a++; else if (y) b++;
  }
  if (inter + a + b === 0) return null;
  if (mesure === "jaccard") return inter / (inter + a + b);
  if (mesure === "dice") return 2 * inter / (2 * inter + a + b);
  return inter / (inter + TVERSKY_A * a + TVERSKY_B * b);
}
function reference() { return fiches.length ? fiches[fiches.length - 1].nom : null; }
function calculerHeat() {
  if (etat.similarite === "aucune") return null;
  const ref = reference();
  const res = { ref, scores: {}, min: 1, raison: null };
  if (!ref) { res.raison = "Cliquez sur un état pour en faire la référence."; return res; }
  if (etat.criteres.size === 0) { res.raison = "Aucun indicateur coché : cochez-en au moins 3 (bouton « Indicateurs »)."; return res; }
  if (!compte(ref, 0)) { res.raison = `${zoneParNom[ref].nom_fr} n'a aucun individu en ${libellePeriode()} : choisissez une autre année ou le mode « Cumul ».`; return res; }
  const u = vecteur(ref);
  for (const z of zones) {
    if (z.nom === ref) continue;
    if (!compte(z.nom, 0)) { res.scores[z.nom] = null; continue; }
    const s = score(u, vecteur(z.nom), etat.similarite);
    res.scores[z.nom] = s;
    if (s !== null && s < res.min) res.min = s;
  }
  if (res.min >= 1) res.min = 0.999;
  return res;
}
function couleurHeat(s, heat) {
  if (s === null || s === undefined) return SANS_DONNEES_HEAT;
  const min = etat.echelleHeat === "adaptee" ? heat.min : 0;
  const t = Math.max(0, Math.min(1, (s - min) / (1 - min)));
  return HEAT[Math.min(HEAT.length - 1, Math.floor(t * HEAT.length))];
}

// ---------- Carte ----------
function construireInterface(geo) {
  carte = L.map("carte", { attributionControl: false, zoomSnap: 0.25, zoomDelta: 0.5, minZoom: 2.5, maxZoom: 9,
                           maxBounds: [[5, -150], [60, -40]], maxBoundsViscosity: 0.8 });
  const vue = () => carte.fitBounds([[18.2, -128.5], [49.6, -62.6]], { padding: [10, 10] });
  vue();
  new ResizeObserver(() => carte.invalidateSize()).observe($("principal"));

  const bulle = couche => contenuBulle(couche.feature ? couche.feature.properties.nom : couche.options.nom);
  const brancher = (couche, nom) => {
    couche.bindTooltip(bulle, { sticky: true, className: "bulle-etat", direction: "top", offset: [0, -6] });
    couche.on("mouseover", () => { survol = nom; styler(nom); });
    couche.on("mouseout", () => { survol = null; styler(nom); });
    couche.on("click", () => ouvrirFiche(nom));
    (couchesParNom[nom] ||= []).push(couche);
  };
  L.geoJSON(geo, { onEachFeature: (f, couche) => brancher(couche, f.properties.nom) }).addTo(carte);
  // Petits états : cases cliquables alignées dans l'Atlantique, à droite de la carte (comme sur les cartes de référence)
  PETITS_ETATS.forEach((nom, i) => {
    const haut = 46.2 - i * CASE.pas, bas = haut - CASE.haut;
    const rect = L.rectangle([[bas, CASE.ouest], [haut, CASE.est]], { nom, caseEtat: true, fillOpacity: 1 }).addTo(carte);
    brancher(rect, nom);
    const z = geo.features.find(f => f.properties.nom === nom);
    const etiquette = L.marker([(haut + bas) / 2, (CASE.ouest + CASE.est) / 2], { interactive: false, keyboard: false,
      icon: L.divIcon({ className: "etiquette-case", html: esc(z ? z.properties.code : nom), iconSize: [44, 18] }) }).addTo(carte);
    etiquettesCases[nom] = etiquette;
  });
  // Taille du texte des cases proportionnelle à leur hauteur à l'écran
  const tailleEtiquettes = () => {
    const h = carte.latLngToContainerPoint([40, CASE.ouest]).y - carte.latLngToContainerPoint([40 + CASE.haut, CASE.ouest]).y;
    $("carte").style.setProperty("--taille-case", Math.max(7, Math.min(14, h * 0.48)).toFixed(1) + "px");
  };
  carte.on("zoomend", tailleEtiquettes);
  tailleEtiquettes();
  // Cadres des encarts
  for (const nom of ["Alaska", "Hawaii", "Puerto Rico"]) {
    const b = couchesParNom[nom][0].getBounds().pad(nom === "Alaska" ? 0.06 : 0.18);
    L.rectangle(b, { color: "#a0aec0", weight: 1, dashArray: "4 4", fill: false, interactive: false }).addTo(carte);
  }

  // Bandeau : onglets de lieu
  document.querySelectorAll("#onglets button").forEach(b => b.addEventListener("click", () => {
    etat.lieu = b.dataset.lieu;
    document.querySelectorAll("#onglets button").forEach(x => x.setAttribute("aria-selected", x === b));
    toutMettreAJour();
  }));
  // Indicateur de la carte
  const sel = $("liste-indicateurs");
  sel.innerHTML = `<option value="0">Tous les individus</option>` +
    INDICATEURS.map((I, i) => `<option value="${i + 1}">${esc(I.libelle)}</option>`).join("");
  sel.addEventListener("change", () => { etat.indicateur = +sel.value; toutMettreAJour(); });
  radio("#choix-indicateur .segments", "valeur", v => { etat.valeur = v; toutMettreAJour(); });
  radio("#choix-periode", "periode", v => { etat.periode = v; toutMettreAJour(); });

  // Similarité
  $("liste-similarites").addEventListener("change", e => { etat.similarite = e.target.value; toutMettreAJour(); });
  $("echelle-heat").addEventListener("change", e => { etat.echelleHeat = e.target.value; toutMettreAJour(); });
  construireCriteres();

  // Curseur des années
  const curseur = $("curseur-annee");
  curseur.value = etat.annee;
  curseur.addEventListener("input", () => { arreterLecture(); changerAnnee(+curseur.value); });
  $("annee-prec").addEventListener("click", () => { arreterLecture(); changerAnnee(etat.annee - 1); });
  $("annee-suiv").addEventListener("click", () => { arreterLecture(); changerAnnee(etat.annee + 1); });
  $("lecture").addEventListener("click", basculerLecture);
  construireGraduations();
  construirePresidents();
  new ResizeObserver(() => dessinerHistogramme()).observe($("zone-curseur"));

  // Explications
  const aide = $("aide");
  $("ouvrir-aide").addEventListener("click", () => aide.showModal());
  $("fermer-aide").addEventListener("click", () => aide.close());
  aide.addEventListener("click", e => { if (e.target === aide) aide.close(); });
  construireMatrices();

  $("tout-fermer").addEventListener("click", () => { [...fiches].forEach(f => fermerFiche(f, false)); toutMettreAJour(); });
  construireRecherche();
}

function radio(selecteur, cle, rappel) {
  const boutons = document.querySelectorAll(`${selecteur} button`);
  boutons.forEach(b => b.addEventListener("click", () => {
    boutons.forEach(x => x.setAttribute("aria-checked", x === b));
    rappel(b.dataset[cle]);
  }));
}

let survol = null, heatCourant = null, classesCourantes = { bornes: [] };
function styleDe(nom) {
  const f = fiches.find(x => x.nom === nom);
  const heat = heatCourant && heatCourant.ref && !heatCourant.raison;
  let fill;
  if (heat) fill = nom === heatCourant.ref ? "#ffffff" : couleurHeat(heatCourant.scores[nom], heatCourant);
  else if (heatCourant) fill = SANS_DONNEES_HEAT;
  else fill = couleurValeur(valeurCarte(nom), classesCourantes.bornes);
  const s = { fillColor: fill, fillOpacity: 1, color: "#ffffff", weight: 1, opacity: 1 };
  if (heat && nom === heatCourant.ref) Object.assign(s, { color: "#1d2433", weight: 2.5 });
  if (f) Object.assign(s, { color: f.couleur, weight: 3.5 });
  if (survol === nom) Object.assign(s, f ? { weight: 4.5 } : { color: "#1d2433", weight: 2 });
  return s;
}
function styler(nom) {
  for (const c of couchesParNom[nom] || []) {
    const s = styleDe(nom);
    if (c.options.caseEtat) {
      if (s.weight <= 1) Object.assign(s, { color: "#a0aec0", weight: 1 });
      const el = etiquettesCases[nom] && etiquettesCases[nom].getElement();
      if (el) el.style.color = texteSur(s.fillColor);
    }
    c.setStyle(s);
    if (s.weight > 1) c.bringToFront();
  }
}
function majCarte() {
  heatCourant = calculerHeat();
  classesCourantes = classes();
  for (const z of zones) styler(z.nom);
  // Les sélections restent au-dessus
  fiches.forEach(f => styler(f.nom));
}

function contenuBulle(nom) {
  const z = zoneParNom[nom];
  const n = compte(nom, 0);
  let html = `<b>${esc(z.nom_fr)}</b> <span class="gris">${z.code}</span><br>`;
  if (heatCourant && heatCourant.ref && !heatCourant.raison) {
    if (nom === heatCourant.ref) html += "Référence de la similarité";
    else {
      const s = heatCourant.scores[nom];
      html += s === null || s === undefined ? `<span class="gris">Pas de données</span>` : `Similarité : <span class="val"><b>${fmt1.format(s * 100)} %</b></span>`;
    }
    return html + `<br><span class="gris">${fmt.format(n)} individu${n > 1 ? "s" : ""} · ${libellePeriode()}</span>`;
  }
  const k = kCarte();
  const v = compte(nom, k);
  if (k === K_SEL) html += `Individus retenus : <span class="val"><b>${fmt.format(v)}</b></span> <span class="gris">sur ${fmt.format(n)}</span>`;
  else if (k === 0) html += `<span class="val"><b>${fmt.format(v)}</b></span> individu${v > 1 ? "s" : ""}`;
  else html += `${esc(INDICATEURS[k - 1].court)} : <span class="val"><b>${fmt.format(v)}</b></span> <span class="gris">sur ${fmt.format(n)}</span>`;
  if (etat.valeur === "part") html += ` · <b>${fmtPct(valeurCarte(nom))}</b>`;
  if (etat.valeur === "habitants") {
    const p = habitants(nom), x = valeurCarte(nom);
    html += p ? ` · <b>${fmtPctHab(x)}</b> des habitants<br><span class="gris">${fmtParMillion(x)} · ${fmt.format(p)} hab. en ${etat.annee}</span>`
      : `<br><span class="gris">Population inconnue</span>`;
  }
  return html + `<br><span class="gris">${LIEUX[etat.lieu].libelle} · ${libellePeriode()}</span>`;
}

// ---------- Légendes ----------
function majLegende() {
  const leg = $("legende"), legH = $("legende-heatmap");
  const kc = kCarte();
  const nat = compteNational(kc), hors = compteHorsCarte(undefined, undefined, kc);
  const note = `<div class="note-leg">Total national ${libellePeriode()} : <b>${fmt.format(nat)}</b>` +
    ((kc === 0 || kc === K_SEL) && hors ? ` · dont ${fmt.format(hors)} au lieu inconnu (hors carte)` : "") + `</div>`;
  if (heatCourant) {
    leg.hidden = true; legH.hidden = false;
    const nomMesure = $("liste-similarites").selectedOptions[0].textContent;
    let html = `<div class="titre-leg">Similarité · ${esc(nomMesure)}</div>`;
    if (heatCourant.ref) html += `<div class="ref-heat"><span class="pastille-ref"></span>Réf. : <b>${esc(zoneParNom[heatCourant.ref].nom_fr)}</b></div>`;
    if (heatCourant.raison) html += `<div class="alerte-heat">${esc(heatCourant.raison)}</div>`;
    else {
      const min = etat.echelleHeat === "adaptee" ? heatCourant.min : 0;
      html += `<div class="degrade-leg" style="background:linear-gradient(90deg,${HEAT.join(",")})"></div>
        <div class="bornes-leg"><span>${fmt1.format(min * 100)} %</span><span>100 %</span></div>
        <div class="cases-leg" style="margin-top:6px"><div class="case-leg"><i style="background:${SANS_DONNEES_HEAT}"></i>Pas de données (aucun individu)</div></div>`;
      if (etat.criteres.size < 3) html += `<div class="alerte-heat">⚠ Seulement ${etat.criteres.size} indicateur${etat.criteres.size > 1 ? "s" : ""} coché${etat.criteres.size > 1 ? "s" : ""} : scores peu nuancés.</div>`;
    }
    legH.innerHTML = html + `<div class="note-leg">${LIEUX[etat.lieu].libelle} · ${libellePeriode()}</div>`;
    return;
  }
  leg.hidden = false; legH.hidden = true;
  const { bornes } = classesCourantes;
  // Plus forte valeur visible sur la carte (signale les cas extrêmes comme Washington D.C. dans la dernière classe)
  const maxAffiche = Math.max(0, ...zones.map(z => valeurCarte(z.nom) ?? 0));
  const unite = etat.valeur === "habitants" ? "% des habitants de l'état"
    : etat.valeur === "part" ? (kc === 0 || kc === K_SEL ? "% du total national" : "% des individus de l'état") : "individus";
  const fmtB = etat.valeur === "habitants" ? x => fmtSig.format(x) : x => fmt2.format(x);
  let cases = "";
  if (!bornes.length) cases = `<div class="case-leg"><i style="background:${ZERO}"></i>Aucun individu</div>`;
  else {
    const lignes = [];
    lignes.push(`<div class="case-leg"><i style="background:${ZERO}"></i>${enPart() ? "0 %" : "0"}</div>`);
    bornes.forEach((b, i) => {
      const suiv = bornes[i + 1];
      const coul = couleurValeur(enPart() ? (b === 0 ? 1e-12 : b) : b, bornes);
      let lib;
      if (etat.valeur === "nombre") lib = suiv === undefined ? `${fmt.format(b)} et plus` : (suiv - 1 === b ? fmt.format(b) : `${fmt.format(b)} à ${fmt.format(suiv - 1)}`);
      else lib = suiv === undefined ? `${fmtB(b)} % et plus${etat.valeur === "habitants" ? ` <span class="gris">(max. ${fmtB(maxAffiche)} %)</span>` : ""}` : `${b === 0 ? "plus de 0" : fmtB(b)} à ${fmtB(suiv)} %`;
      lignes.push(`<div class="case-leg"><i style="background:${coul}"></i>${lib}</div>`);
    });
    if (enPart()) lignes.push(`<div class="case-leg"><i style="background:${SANS_DONNEES}"></i>${etat.valeur === "habitants" ? "Population inconnue" : "Pas de données"}</div>`);
    cases = lignes.reverse().join("");
  }
  leg.innerHTML = `<div class="titre-leg">${esc(libelleIndicateur(kc))}</div>
    <div style="color:var(--encre-3);margin:-3px 0 6px">${unite} · ${LIEUX[etat.lieu].libelle.toLowerCase()}</div>
    <div class="cases-leg">${cases}</div>
    ${etat.valeur === "habitants" ? `<div class="note-leg" style="margin-top:6px">0,001 % = 10 individus pour 1 million d'habitants${etat.periode === "cumul" ? ` · cumul rapporté à la population de ${etat.annee}` : ""}</div>` : ""}
    <div class="segments" id="choix-echelle" role="radiogroup" aria-label="Échelle des couleurs" style="margin-top:8px">
      <button type="button" role="radio" data-echelle="fixe" aria-checked="${etat.echelle === "fixe"}" title="Mêmes classes pour toutes les années : les couleurs se comparent d'une année à l'autre">Toutes années</button>
      <button type="button" role="radio" data-echelle="annee" aria-checked="${etat.echelle === "annee"}" title="Classes calculées sur l'année affichée">Cette année</button>
    </div>${note}`;
  radio("#choix-echelle", "echelle", v => { etat.echelle = v; toutMettreAJour(); });
}

// ---------- Années ----------
let minuterie = null;
function changerAnnee(a) {
  a = Math.max(AN_MIN, Math.min(AN_MAX, a));
  if (a === etat.annee) return;
  etat.annee = a;
  $("curseur-annee").value = a;
  toutMettreAJour();
}
function basculerLecture() {
  if (minuterie) { arreterLecture(); return; }
  if (etat.annee >= AN_MAX) changerAnnee(AN_MIN);
  $("lecture").classList.add("joue");
  $("lecture").setAttribute("aria-label", "Mettre en pause");
  minuterie = setInterval(() => {
    if (etat.annee >= AN_MAX) { arreterLecture(); return; }
    changerAnnee(etat.annee + 1);
  }, 650);
}
function arreterLecture() {
  clearInterval(minuterie); minuterie = null;
  $("lecture").classList.remove("joue");
  $("lecture").setAttribute("aria-label", "Lancer l'animation");
}
const MARGE_CURSEUR = 8; // demi-largeur du bouton du curseur : aligne barres et graduations sur lui
function xAnnee(a, largeur) { return MARGE_CURSEUR + (largeur - 2 * MARGE_CURSEUR) * a / (NB_AN - 1); }
function construireGraduations() {
  const g = $("graduations");
  const annees = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
  g.innerHTML = annees.map(a => `<span data-a="${a - AN_MIN}">${a}</span>`).join("");
}
function dessinerHistogramme() {
  const svg = $("histogramme"), w = svg.clientWidth, h = 38;
  if (!w || !individus.length) return;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  const kc = kCarte();
  const vals = Array.from({ length: NB_AN }, (_, a) => compteNational(kc, a, "annee"));
  const max = Math.max(1, ...vals);
  const pas = (w - 2 * MARGE_CURSEUR) / (NB_AN - 1);
  const lb = Math.max(2, Math.min(9, pas * 0.7));
  let html = "";
  vals.forEach((v, a) => {
    const x = xAnnee(a, w);
    const hb = v ? Math.max(1.5, (h - 2) * v / max) : 0;
    const cls = a === iA() ? "active" : (etat.periode === "cumul" && a < iA() ? "dans-periode" : "");
    html += `<rect class="cible" data-a="${a}" x="${x - pas / 2}" y="0" width="${pas}" height="${h}"></rect>` +
            `<rect class="barre ${cls}" x="${x - lb / 2}" y="${h - hb}" width="${lb}" height="${hb}" rx="${Math.min(2, lb / 2)}" pointer-events="none"></rect>`;
  });
  for (const p of presidents) {
    const a = p.annee - AN_MIN;
    if (a >= 0 && a < NB_AN) html += `<circle class="election" cx="${xAnnee(a, w)}" cy="-4" r="2.4" pointer-events="none"></circle>`;
  }
  svg.innerHTML = html;
  document.querySelectorAll("#graduations span").forEach(s => { s.style.left = xAnnee(+s.dataset.a, w) + "px"; });
  const bulleH = $("bulle-histo");
  svg.onmousemove = e => {
    const r = e.target.closest("rect.cible"); if (!r) return;
    const a = +r.dataset.a, v = vals[a];
    bulleH.hidden = false;
    bulleH.style.left = xAnnee(a, w) + "px";
    bulleH.innerHTML = `${AN_MIN + a} : <b>${fmt.format(v)}</b> ${esc(courtIndicateur(kc, v))}`;
  };
  svg.onmouseleave = () => { bulleH.hidden = true; };
  svg.onclick = e => { const r = e.target.closest("rect.cible"); if (r) { arreterLecture(); changerAnnee(AN_MIN + +r.dataset.a); } };
  appliquerFrisePartis();
}
function majBarreAnnees() {
  $("annee-valeur").textContent = etat.annee;
  const kc = kCarte();
  const n = compteNational(kc);
  const quoi = courtIndicateur(kc, n);
  $("annee-detail").textContent = (etat.periode === "cumul" ? `depuis ${AN_MIN} · ` : "") + `${fmt.format(n)} ${quoi}`;
  dessinerHistogramme();
}

// ---------- Présidents (années d'élection) ----------
let presidents = [], presidentParAnnee = {}, partiParAnnee = {}, presidentAffiche = null, minuteriePresident = null;

function construirePartisParAnnee() {
  partiParAnnee = {};
  if (!presidents.length) return;
  const tri = [...presidents].sort((a, b) => a.annee - b.annee);
  for (let an = AN_MIN; an <= AN_MAX; an++) {
    // Le président élu à l'année E entre en fonction en janvier de E + 1
    let courant = tri[0];
    for (const p of tri) {
      if (p.annee + 1 <= an) courant = p;
      else break;
    }
    partiParAnnee[an] = classeParti(courant.parti);
  }
}

function appliquerFrisePartis() {
  const curseur = $("curseur-annee");
  const w = curseur.clientWidth;
  if (!w || !Object.keys(partiParAnnee).length) return;

  const COUL = { democrate: "#2563eb", republicain: "#dc2626" };
  const stops = [];

  for (let a = 0; a < NB_AN; a++) {
    const an = AN_MIN + a;
    const coul = COUL[partiParAnnee[an]] || "#cbd5e1";
    // Frontières à mi-chemin entre deux années consécutives
    const xDeb = a === 0 ? 0 : (xAnnee(a - 1, w) + xAnnee(a, w)) / 2;
    const xFin = a === NB_AN - 1 ? w : (xAnnee(a, w) + xAnnee(a + 1, w)) / 2;
    stops.push(`${coul} ${xDeb.toFixed(1)}px`, `${coul} ${xFin.toFixed(1)}px`);
  }

  curseur.style.setProperty("--piste-partis", `linear-gradient(90deg, ${stops.join(", ")})`);
}
async function chargerPresidents() {
  try {
    const r = await fetch("/data/presidents.json");
    if (!r.ok) throw new Error(r.status);
    presidents = (await r.json()).presidents.sort((x, y) => x.annee - y.annee);
    presidentParAnnee = Object.fromEntries(presidents.map(p => [p.annee, p]));
    construirePartisParAnnee();
    dessinerHistogramme();
  } catch (e) { console.error("Présidents indisponibles", e); }
}
function construirePresidents() {
  const zone = $("zone-curseur"), bulle = $("bulle-president"), dlg = $("fiche-president");
  const cacherBientot = () => { annulerCacher(); minuteriePresident = setTimeout(cacherBullePresident, 450); };
  // Année survolée sur la frise (histogramme, curseur ou graduations), d'après la position horizontale
  zone.addEventListener("mousemove", e => {
    if (bulle.contains(e.target)) return;
    const w = $("histogramme").clientWidth;
    const x = e.clientX - zone.getBoundingClientRect().left;
    const a = Math.round((x - MARGE_CURSEUR) / ((w - 2 * MARGE_CURSEUR) / (NB_AN - 1)));
    const p = presidentParAnnee[AN_MIN + a];
    if (p) { annulerCacher(); montrerBullePresident(p, xAnnee(a, w)); }
    else if (presidentAffiche && !minuteriePresident) cacherBientot();
  });
  zone.addEventListener("mouseleave", cacherBientot);
  bulle.addEventListener("mouseenter", annulerCacher);
  bulle.addEventListener("mouseleave", cacherBientot);
  $("bouton-president").addEventListener("click", () => { if (presidentAffiche) ouvrirFichePresident(presidentAffiche); });
  $("bouton-president").addEventListener("blur", cacherBientot);
  // Fiche
  $("fermer-president").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  $("president-prec").addEventListener("click", () => naviguerPresident(-1));
  $("president-suiv").addEventListener("click", () => naviguerPresident(1));
  dlg.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") { e.preventDefault(); naviguerPresident(-1); }
    if (e.key === "ArrowRight") { e.preventDefault(); naviguerPresident(1); }
  });
}
function annulerCacher() { clearTimeout(minuteriePresident); minuteriePresident = null; }
function montrerBullePresident(p, x) {
  const bulle = $("bulle-president");
  if (presidentAffiche !== p) {
    presidentAffiche = p;
    $("bulle-president-photo").src = p.photo || "";
    $("bulle-president-annee").textContent = `Élection de ${p.annee}`;
    $("bulle-president-nom").textContent = nomCourt(p.nom);
    $("bouton-president").setAttribute("aria-label", `Élection de ${p.annee} : ${p.nom}. Ouvrir la fiche du président`);
  }
  bulle.hidden = false;
  // On garde la bulle dans la zone visible
  const zw = $("zone-curseur").clientWidth, bw = bulle.offsetWidth;
  bulle.style.left = Math.max(bw / 2 - 20, Math.min(zw - bw / 2 + 20, x)) + "px";
  bulle.style.setProperty("--fleche", (x - parseFloat(bulle.style.left) + bw / 2) + "px");
}
function cacherBullePresident() {
  minuteriePresident = null;
  if (document.activeElement === $("bouton-president")) return;
  $("bulle-president").hidden = true;
  presidentAffiche = null;
}
// « James Earl Carter Jr. (Jimmy Carter) » → « Jimmy Carter » ; sinon le nom complet
const nomCourt = nom => (nom.match(/\(([^)]+)\)/) || [, nom])[1];
const nomSansAlias = nom => nom.replace(/\s*\([^)]*\)\s*$/, "");
function classeParti(parti) {
  const t = sansAccents(parti);
  return t.includes("democrat") ? "democrate" : t.includes("republicain") ? "republicain" : "";
}
let presidentFiche = null;
function naviguerPresident(d) {
  const i = presidents.indexOf(presidentFiche) + d;
  if (i >= 0 && i < presidents.length) ouvrirFichePresident(presidents[i]);
}
function ouvrirFichePresident(p) {
  presidentFiche = p;
  const i = presidents.indexOf(p), prec = presidents[i - 1];
  const reelu = prec && prec.nom === p.nom;
  // Président sortant au moment de l'élection : successeur éventuel du mandat précédent, sinon l'élu précédent
  const sortant = prec ? (prec.successeur ? prec.successeur.nom : prec.nom) : null;
  const succede = sortant && sortant === p.nom && !reelu;
  const statut = reelu ? "Réélu" : succede ? "Élu (déjà président en exercice)" : "Élu";
  const photo = (src, nom, cls) => src
    ? `<img class="${cls}" src="${esc(src)}" alt="Portrait de ${esc(nom)}" width="250" height="250">`
    : `<div class="${cls} sans-photo" aria-hidden="true"></div>`;
  const s = p.successeur;
  $("president-titre").textContent = `Élection présidentielle de ${p.annee}`;
  $("president-corps").innerHTML = `
    <div class="president-principal">
      ${photo(p.photo, p.nom, "portrait")}
      <div class="president-infos">
        <p class="statut">${esc(statut)} en ${p.annee}</p>
        <h3>${esc(nomSansAlias(p.nom))}</h3>
        ${nomCourt(p.nom) !== p.nom ? `<p class="alias">dit ${esc(nomCourt(p.nom))}</p>` : ""}
        <dl>
          <dt>Année d'élection</dt><dd>${p.annee}</dd>
          <dt>Parti politique</dt><dd><span class="parti ${classeParti(p.parti)}">${esc(p.parti || "—")}</span></dd>
          ${reelu ? `<dt>Mandat</dt><dd>Second mandat consécutif</dd>` : ""}
        </dl>
      </div>
    </div>
    ${s ? `<section class="succession" aria-label="Succession en cours de mandat">
      <h4>Succession en cours de mandat</h4>
      <div class="succession-ligne">
        ${photo(s.photo, s.nom, "portrait-petit")}
        <div>
          <p class="succ-nom"><span>Successeur</span><strong>${esc(s.nom)}</strong></p>
          ${s.raison ? `<p class="raison">${esc(s.raison)}</p>` : ""}
        </div>
      </div>
    </section>` : ""}
    <p class="source-president">Source : fichier « US_Presidents_List_1948-2020.xlsx ».</p>`;
  $("president-prec").disabled = i <= 0;
  $("president-suiv").disabled = i >= presidents.length - 1;
  const dlg = $("fiche-president");
  if (!dlg.open) dlg.showModal();
  $("bulle-president").hidden = true;
  presidentAffiche = null;
}

// ---------- Critères de similarité ----------
function construireCriteres() {
  const liste = $("liste-criteres");
  liste.innerHTML = INDICATEURS.map((I, i) =>
    `<li><label><input type="checkbox" value="${i + 1}" ${etat.criteres.has(i + 1) ? "checked" : ""}> ${esc(I.libelle)}</label></li>`).join("");
  const enregistrer = () => {
    localStorage.setItem("pirus-criteres", JSON.stringify([...etat.criteres]));
    recalculerSelection(); majCriteres(); toutMettreAJour();
  };
  liste.addEventListener("change", e => {
    const k = +e.target.value;
    if (e.target.checked) etat.criteres.add(k); else etat.criteres.delete(k);
    enregistrer();
  });
  $("crit-tout").addEventListener("click", () => { INDICATEURS.forEach((_, i) => etat.criteres.add(i + 1)); liste.querySelectorAll("input").forEach(c => { c.checked = true; }); enregistrer(); });
  $("crit-aucun").addEventListener("click", () => { etat.criteres.clear(); liste.querySelectorAll("input").forEach(c => { c.checked = false; }); enregistrer(); });
  const bouton = $("ouvrir-criteres"), panneau = $("panneau-criteres");
  bouton.addEventListener("click", e => { e.stopPropagation(); panneau.hidden = !panneau.hidden; bouton.setAttribute("aria-expanded", !panneau.hidden); });
  document.addEventListener("click", e => { if (!panneau.hidden && !panneau.contains(e.target)) { panneau.hidden = true; bouton.setAttribute("aria-expanded", "false"); } });
  majCriteres();
}
function majCriteres() {
  const n = etat.criteres.size;
  document.querySelector("#ouvrir-criteres .compte-inf").textContent = `${n}/${INDICATEURS.length}`;
  $("ouvrir-criteres").classList.toggle("peu", n < 3);
  const avis = $("avis-criteres");
  avis.className = n < 3 ? "alerte" : "";
  avis.textContent = n === 0 ? "Aucun indicateur coché : la carte et la heatmap restent vides."
    : n < 3 ? `Seulement ${n} indicateur${n > 1 ? "s" : ""} : les scores de similarité ne prendront que quelques valeurs.` : "";
  // Menu « Carte » : seuls les indicateurs cochés restent choisissables
  const sel = $("liste-indicateurs");
  sel.options[0].textContent = tousCoches() ? "Tous les individus" : `Individus retenus (${n}/${INDICATEURS.length} indicateurs)`;
  for (let k = 1; k < NB_K; k++) sel.options[k].disabled = !etat.criteres.has(k);
  if (etat.indicateur !== 0 && !etat.criteres.has(etat.indicateur)) { etat.indicateur = 0; sel.value = "0"; }
}

// ---------- Panneau « les plus similaires » ----------
function majPanneauTop() {
  const p = $("panneau-top");
  const visible = !!heatCourant;
  if (p.hidden === visible) { p.hidden = !visible; setTimeout(() => carte.invalidateSize(), 0); }
  if (!visible) return;
  const nomMesure = $("liste-similarites").selectedOptions[0].textContent;
  $("sous-titre-top").textContent = `${nomMesure} · ${LIEUX[etat.lieu].libelle.toLowerCase()} · ${libellePeriode()}`;
  const ref = heatCourant.ref;
  $("ref-top").innerHTML = ref ? `<span class="pastille-ref"></span>Référence : <b>${esc(zoneParNom[ref].nom_fr)}</b>` : "";
  const msg = $("message-top"), liste = $("liste-top");
  if (heatCourant.raison) { msg.hidden = false; msg.textContent = heatCourant.raison; liste.innerHTML = ""; return; }
  msg.hidden = true;
  const classement = Object.entries(heatCourant.scores).filter(([, s]) => s !== null)
    .sort((a, b) => b[1] - a[1] || zoneParNom[a[0]].nom_fr.localeCompare(zoneParNom[b[0]].nom_fr, "fr")).slice(0, 10);
  if (!classement.length) { msg.hidden = false; msg.textContent = "Aucun autre état n'a d'individus sur cette période."; }
  liste.innerHTML = classement.map(([nom, s], i) => {
    const n = compte(nom, 0);
    return `<li><button type="button" data-nom="${esc(nom)}"><span class="rang">${i + 1}</span>
      <span class="nom-top">${esc(zoneParNom[nom].nom_fr)}</span><span class="pct-top">${fmt1.format(s * 100)} %</span>
      <span class="detail-top"><span class="barre-top"><span style="width:${s * 100}%;background:${couleurHeat(s, heatCourant)}"></span></span>${fmt.format(n)} indiv.</span></button></li>`;
  }).join("");
  liste.querySelectorAll("button").forEach(b => b.addEventListener("click", () => ouvrirFiche(b.dataset.nom, { garderReference: true })));
}

// ---------- Recherche ----------
function construireRecherche() {
  const champ = $("champ-recherche"), liste = $("suggestions"), zone = $("recherche");
  let resultats = [], actif = 0;
  const fermer = () => { liste.classList.remove("ouvert"); liste.innerHTML = ""; };
  const choisir = z => {
    champ.value = ""; zone.classList.remove("rempli"); fermer();
    ouvrirFiche(z.nom);
    zoomer(z.nom);
  };
  const afficher = () => {
    liste.innerHTML = resultats.map((z, i) => `<li role="option" aria-selected="${i === actif}" data-i="${i}">${esc(z.nom_fr)}<small>${z.code}${z.nom_fr !== z.nom ? " · " + esc(z.nom) : ""}</small></li>`).join("");
    liste.classList.toggle("ouvert", resultats.length > 0);
  };
  champ.addEventListener("input", () => {
    const q = sansAccents(champ.value);
    zone.classList.toggle("rempli", champ.value.length > 0);
    if (!q) { fermer(); return; }
    resultats = zones.filter(z => z.code.toLowerCase() === q || sansAccents(z.nom_fr).includes(q) || sansAccents(z.nom).includes(q))
      .sort((a, b) => (b.code.toLowerCase() === q) - (a.code.toLowerCase() === q) || sansAccents(a.nom_fr).indexOf(q) - sansAccents(b.nom_fr).indexOf(q))
      .slice(0, 8);
    actif = 0; afficher();
  });
  champ.addEventListener("keydown", e => {
    if (!resultats.length || !liste.classList.contains("ouvert")) return;
    if (e.key === "ArrowDown") { actif = (actif + 1) % resultats.length; afficher(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { actif = (actif - 1 + resultats.length) % resultats.length; afficher(); e.preventDefault(); }
    else if (e.key === "Enter") { choisir(resultats[actif]); e.preventDefault(); }
    else if (e.key === "Escape") fermer();
  });
  liste.addEventListener("mousedown", e => { const li = e.target.closest("li"); if (li) { e.preventDefault(); choisir(resultats[+li.dataset.i]); } });
  champ.addEventListener("blur", () => setTimeout(fermer, 100));
  $("effacer").addEventListener("click", () => { champ.value = ""; zone.classList.remove("rempli"); fermer(); champ.focus(); });
}
function zoomer(nom) {
  const c = couchesParNom[nom][0];
  carte.flyToBounds(c.getBounds(), { maxZoom: nom === "District of Columbia" ? 8 : 6.5, padding: [60, 60], duration: 0.6 });
}

// ---------- Fenêtres des états ----------
const fiches = [];   // ordre = ordre de sélection ; la dernière est la référence de la similarité
let zMax = 1000;

function ouvrirFiche(nom, { garderReference = false } = {}) {
  let f = fiches.find(x => x.nom === nom);
  if (f) {
    if (f.reduite) restaurerFiche(f);
    if (!garderReference) { fiches.splice(fiches.indexOf(f), 1); fiches.push(f); }
    premierPlan(f);
    f.el.classList.remove("clignote"); void f.el.offsetWidth; f.el.classList.add("clignote");
    toutMettreAJour();
    return;
  }
  if (fiches.length >= MAX_FICHES) fermerFiche(fiches[0], false);
  const couleur = COULEURS.find(c => !fiches.some(x => x.couleur === c));
  f = { nom, couleur, reduite: false, ouverts: new Set(), toutVoir: false, rang: 0 };
  f.rang = [...Array(MAX_FICHES).keys()].find(i => !fiches.some(x => x.rang === i));
  const el = document.createElement("section");
  el.className = "fiche";
  el.style.setProperty("--couleur", couleur);
  el.setAttribute("aria-label", "Fiche " + zoneParNom[nom].nom_fr);
  el.innerHTML = `<div class="entete-fiche">
      <div class="titre-fiche"><span class="deplacer-fiche" aria-hidden="true">⠿</span><span class="pastille"></span>
        <div><h2></h2><p class="fiche-lieu"></p></div></div>
      <div class="actions">
        <button type="button" class="zoomer-fiche" title="Zoomer sur l'état" aria-label="Zoomer sur l'état">
          <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="7" cy="7" r="4.8"/><path d="m10.6 10.6 3.6 3.6" stroke-linecap="round"/></svg></button>
        <button type="button" class="reduire-fiche" title="Réduire" aria-label="Réduire">–</button>
        <button type="button" class="fermer-fiche" title="Fermer" aria-label="Fermer">×</button>
      </div></div>
    <div class="fiche-corps"></div>`;
  f.el = el;
  $("fiches").appendChild(el);
  placerFiche(f);
  el.addEventListener("pointerdown", () => premierPlan(f));
  el.querySelector(".fermer-fiche").addEventListener("click", () => fermerFiche(f));
  el.querySelector(".reduire-fiche").addEventListener("click", () => reduireFiche(f));
  el.querySelector(".zoomer-fiche").addEventListener("click", () => zoomer(nom));
  rendreDeplacable(f);
  el.querySelector(".fiche-corps").addEventListener("click", e => {
    const ligne = e.target.closest("tr[data-k]");
    if (ligne) { const k = +ligne.dataset.k; etat.indicateur = k === K_SEL ? 0 : k; $("liste-indicateurs").value = etat.indicateur; toutMettreAJour(); }
    const plus = e.target.closest(".voir-tout");
    if (plus) { f.toutVoir = true; rendreFiche(f); }
  });
  el.querySelector(".fiche-corps").addEventListener("toggle", e => {
    const d = e.target;
    if (!(d instanceof HTMLDetailsElement)) return;
    if (d.open) { f.ouverts.add(d.dataset.theme); remplirTheme(f, d); } else f.ouverts.delete(d.dataset.theme);
  }, true);
  fiches.push(f);
  premierPlan(f);
  toutMettreAJour();
}
function placerFiche(f) {
  const p = $("principal"), el = f.el;
  const largeur = Math.min(520, p.clientWidth - 24);
  el.style.width = largeur + "px";
  el.style.height = "";
  el.style.left = Math.max(12, p.clientWidth - largeur - 12 - f.rang * 26) + "px";
  el.style.top = (12 + f.rang * 26) + "px";
}
function premierPlan(f) { f.el.style.zIndex = ++zMax; }
function fermerFiche(f, maj = true) {
  const i = fiches.indexOf(f);
  if (i < 0) return;
  fiches.splice(i, 1);
  f.el.remove();
  if (f.etiquette) f.etiquette.remove();
  styler(f.nom);
  if (maj) toutMettreAJour();
}
function reduireFiche(f) {
  f.reduite = true; f.el.hidden = true;
  const b = document.createElement("div");
  b.className = "reduite";
  b.style.setProperty("--couleur", f.couleur);
  b.innerHTML = `<button type="button" class="rouvrir" title="Rouvrir la fenêtre"><span class="pastille"></span><span class="nom-etiquette">${esc(zoneParNom[f.nom].nom_fr)}</span></button>
    <button type="button" class="fermer" title="Fermer" aria-label="Fermer">×</button>`;
  b.querySelector(".rouvrir").addEventListener("click", () => { restaurerFiche(f); premierPlan(f); majBarreReduites(); });
  b.querySelector(".fermer").addEventListener("click", () => fermerFiche(f));
  f.etiquette = b;
  $("barre-reduites").appendChild(b);
  majBarreReduites();
}
function restaurerFiche(f) {
  f.reduite = false; f.el.hidden = false;
  if (f.etiquette) { f.etiquette.remove(); f.etiquette = null; }
  rendreFiche(f);
  majBarreReduites();
}
function majBarreReduites() { $("barre-reduites").hidden = !fiches.some(f => f.reduite); }

function rendreDeplacable(f) {
  const entete = f.el.querySelector(".entete-fiche");
  let depart = null;
  entete.addEventListener("pointerdown", e => {
    if (e.target.closest("button")) return;
    depart = { x: e.clientX, y: e.clientY, l: f.el.offsetLeft, t: f.el.offsetTop };
    entete.setPointerCapture(e.pointerId);
    entete.classList.add("deplace");
  });
  entete.addEventListener("pointermove", e => {
    if (!depart) return;
    const p = $("principal");
    const l = Math.max(-f.el.offsetWidth + 80, Math.min(p.clientWidth - 80, depart.l + e.clientX - depart.x));
    const t = Math.max(0, Math.min(p.clientHeight - 40, depart.t + e.clientY - depart.y));
    f.el.style.left = l + "px"; f.el.style.top = t + "px";
  });
  const fin = () => { depart = null; entete.classList.remove("deplace"); };
  entete.addEventListener("pointerup", fin);
  entete.addEventListener("pointercancel", fin);
  entete.addEventListener("dblclick", e => { if (!e.target.closest("button")) placerFiche(f); });
}

function courbe(serie, a, max) {
  const w = 124, h = 26;
  const x = i => i * w / (NB_AN - 1), y = v => h - 2 - (h - 4) * v / max;
  let d = "";
  serie.forEach((v, i) => { d += (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); });
  const aire = d + `L${w} ${h - 2}L0 ${h - 2}Z`;
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Évolution ${AN_MIN}–${AN_MAX}">` +
    `<path class="aire" d="${aire}"/><path class="ligne" d="${d}"/>` +
    `<circle class="point" cx="${x(a).toFixed(1)}" cy="${y(serie[a]).toFixed(1)}" r="3.5"/></svg>`;
}

function rendreFiche(f) {
  if (f.reduite) return;
  const z = zoneParNom[f.nom], el = f.el;
  el.querySelector("h2").textContent = z.nom_fr;
  el.querySelector(".fiche-lieu").textContent = `${z.code} · ${LIEUX[etat.lieu].libelle} · ${libellePeriode()}` +
    (reference() === f.nom && etat.similarite !== "aucune" ? " · référence de la similarité" : "");
  const corps = el.querySelector(".fiche-corps");
  const defil = corps.scrollTop;
  const a = iA(), n = compte(f.nom, 0), nCumul = compte(f.nom, 0, a, "cumul"), nat = compteNational(0);
  const plusGrands = zones.filter(x => compte(x.nom, 0) > n).length;
  const t = T();
  const serieDe = k => {
    const src = etat.periode === "cumul" ? t.cumul[f.nom] : t.annuel[f.nom];
    return Array.from(src.subarray(k * NB_AN, (k + 1) * NB_AN));
  };
  const lignes = [];
  // Lignes : total, individus retenus (si tous les indicateurs ne sont pas cochés), puis les indicateurs cochés
  const ks = [0, ...(tousCoches() ? [] : [K_SEL]), ...[...etat.criteres].sort((x, y) => x - y)];
  const kc = kCarte();
  for (const k of ks) {
    const v = compte(f.nom, k), s = serieDe(k), max = Math.max(1, ...s);
    const pic = s.indexOf(Math.max(...s));
    lignes.push(`<tr data-k="${k}" class="${k === 0 ? "total" : ""} ${v === 0 ? "zero" : ""}" style="cursor:pointer${k === kc ? ";background:var(--bleu-pale)" : ""}"
        title="Afficher « ${esc(libelleIndicateur(k))} » sur la carte · maximum ${fmt.format(Math.max(...s))} en ${AN_MIN + pic}">
      <th>${esc(libelleIndicateur(k))}</th><td class="n">${fmt.format(v)}</td>
      <td class="pct">${k === 0 ? (nat ? fmtPct(v / nat * 100) : "—") : (n ? fmtPct(v / n * 100) : "—")}</td>
      <td class="courbe">${courbe(s, a, max)}</td></tr>`);
  }
  const liste = individusDe(f.nom);
  let html = `<div class="chiffres">
      <div><span>Individus ${etat.periode === "cumul" ? "(cumul)" : etat.annee}</span><b>${fmt.format(n)}</b></div>
      <div><span>Cumul ${AN_MIN}–${etat.annee}</span><b>${fmt.format(nCumul)}</b></div>
      <div><span>Rang national</span><b>${n ? `${plusGrands + 1}<small style="font-size:12px;color:var(--encre-3);font-weight:500"> / ${zones.length}</small>` : "—"}</b></div>
      <div><span>Part nationale</span><b>${nat ? fmtPct(n / nat * 100) : "—"}</b></div>
    </div>`;
  const hab = habitants(f.nom);
  html += `<p class="note-pop">` + (hab
    ? `Population ${etat.annee} : <b>${fmt.format(hab)}</b> habitants · individus : <b>${fmtPctHab(n / hab * 100)}</b> de la population (${fmtParMillion(n / hab * 100)})`
    : `Population de l'état non disponible dans le fichier fourni`) + `</p>`;
  if (!n) html += `<p class="avis-vide">Aucun individu recensé dans cet état en ${libellePeriode()} (${LIEUX[etat.lieu].libelle.toLowerCase()}). Les courbes montrent les autres années.</p>`;
  html += `<table><thead><tr><th>Indicateur</th><th>Nombre</th><th>% de l'état</th><th class="th-courbe">${etat.periode === "cumul" ? "Cumul" : "Par année"} ${AN_MIN}–${AN_MAX}</th></tr></thead>
    <tbody>${lignes.join("")}</tbody></table>
    <p class="note">Cliquer sur une ligne l'affiche sur la carte. Un individu peut compter dans plusieurs indicateurs.${tousCoches() ? "" : ` Seuls les ${etat.criteres.size} indicateurs cochés sont listés.`}</p>`;
  if (n) {
    html += `<h3>Détail des variables <span style="font-weight:500;color:var(--encre-3);font-size:12px">· ${fmt.format(n)} individu${n > 1 ? "s" : ""}</span></h3>`;
    html += THEMES.map(th => `<details data-theme="${th.id}" ${f.ouverts.has(th.id) ? "open" : ""}><summary>${esc(th.titre)}<small>${th.variables.length} variable${th.variables.length > 1 ? "s" : ""}</small></summary><div class="corps-theme"></div></details>`).join("");
    html += `<details data-theme="individus" ${f.ouverts.has("individus") ? "open" : ""}><summary>Liste des individus<small>${fmt.format(n)}</small></summary><div class="corps-theme"></div></details>`;
  }
  corps.innerHTML = html;
  corps.querySelectorAll("details[open]").forEach(d => remplirTheme(f, d, liste));
  corps.scrollTop = defil;
}

function remplirTheme(f, d, liste = individusDe(f.nom)) {
  const cible = d.querySelector(".corps-theme");
  if (d.dataset.theme === "individus") { cible.innerHTML = tableIndividus(f, liste); return; }
  const th = THEMES.find(x => x.id === d.dataset.theme);
  cible.innerHTML = th.variables.map(v => rendreVariable(v, liste)).join("");
}

const estInconnu = c => c === null || c === undefined || c === -99 || c === -88;
function barres(entrees, total) {
  return entrees.map(([lib, nb, inconnu]) =>
    `<div class="modalite ${inconnu ? "inconnu" : ""}"><span class="lib" title="${esc(lib)}">${esc(lib)}</span>
      <span class="barre"><span style="width:${total ? nb / total * 100 : 0}%"></span></span>
      <span class="n">${fmt.format(nb)}</span><span class="pct">${total ? Math.round(nb / total * 100) : 0} %</span></div>`).join("");
}
function rendreVariable(v, liste) {
  const total = liste.length;
  const nomCol = v.col || v.cols.map(c => c).join(" / ");
  let corps = "";
  if (v.type === "cat") {
    const c = new Map();
    for (const o of liste) { const k = o[v.col] === undefined ? null : o[v.col]; c.set(k, (c.get(k) || 0) + 1); }
    const ordre = [...c.keys()].sort((a, b) => (estInconnu(a) - estInconnu(b)) || (a ?? -1000) - (b ?? -1000));
    corps = barres(ordre.map(k => [libelleCode(v, k), c.get(k), estInconnu(k) && !(v.codes && k !== null && String(k) in v.codes)]), total);
  } else if (v.type === "multi") {
    const c = new Map(); let aucun = 0;
    for (const o of liste) {
      const codes = new Set(v.cols.map(col => o[col]).filter(x => x !== null && x !== undefined));
      if (!codes.size) aucun++;
      codes.forEach(k => c.set(k, (c.get(k) || 0) + 1));
    }
    const ordre = [...c.keys()].sort((a, b) => c.get(b) - c.get(a) || a - b);
    const ent = ordre.map(k => [libelleCode(v, k), c.get(k), k === -99 || k === -88]);
    if (aucun) ent.push(["Non renseigné", aucun, true]);
    corps = barres(ent, total) + `<div class="aide-var" style="margin-top:3px">Plusieurs réponses possibles : les pourcentages ne s'additionnent pas.</div>`;
  } else if (v.type === "num") {
    const ignorer = v.ignorer || [];
    const vals = liste.map(o => o[v.col]).filter(x => typeof x === "number" && x >= 0 && !ignorer.includes(x)).sort((a, b) => a - b);
    const inconnus = total - vals.length;
    const dec = v.decimales ?? 1;
    const f2 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: dec });
    if (!vals.length) corps = `<div class="stats-num">Aucune valeur connue (${fmt.format(inconnus)} inconnue${inconnus > 1 ? "s" : ""} ou sans objet)</div>`;
    else {
      const moy = vals.reduce((s, x) => s + x, 0) / vals.length;
      const med = vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2;
      const u = v.unite ? " " + v.unite : "";
      corps = `<div class="stats-num"><span>Moyenne <b>${f2.format(moy)}${u}</b></span><span>Médiane <b>${f2.format(med)}${u}</b></span>
        <span>Min. <b>${f2.format(vals[0])}</b></span><span>Max. <b>${f2.format(vals[vals.length - 1])}</b></span>
        <span>Connues <b>${fmt.format(vals.length)}</b> / ${fmt.format(total)}</span></div>`;
    }
  } else if (v.type === "texte") {
    const c = new Map();
    for (const o of liste) {
      let x = o[v.col];
      if (x === null || x === undefined) x = "—";
      else if (x === -99) x = "Inconnu";
      else if (x === -88) x = "Sans objet";
      else if (v.etat && zoneParNom[x]) x = zoneParNom[x].nom_fr;
      c.set(x, (c.get(x) || 0) + 1);
    }
    const inconnus = ["—", "Inconnu", "Sans objet"];
    const ordre = [...c.keys()].sort((a, b) => inconnus.includes(a) - inconnus.includes(b) || c.get(b) - c.get(a) || String(a).localeCompare(String(b), "fr"));
    const vus = ordre.filter(x => !inconnus.includes(x));
    const top = vus.slice(0, 8);
    const ent = top.map(x => [x, c.get(x), false]);
    if (vus.length > 8) ent.push([`${vus.length - 8} autres valeurs`, vus.slice(8).reduce((s, x) => s + c.get(x), 0), true]);
    const vide = /2$/.test(v.col) ? "Aucun" : "Non renseigné";  // colonnes « second lieu » : vide = pas de second lieu
    ordre.filter(x => inconnus.includes(x)).forEach(x => ent.push([x === "—" ? vide : x, c.get(x), true]));
    corps = barres(ent, total);
  } else if (v.type === "composante") {
    const ids = liste.map(o => o[v.col]).filter(x => typeof x === "number");
    const parId = new Map(); ids.forEach(x => parId.set(x, (parId.get(x) || 0) + 1));
    const partages = [...parId.values()].filter(x => x > 1).length;
    corps = `<div class="stats-num"><span><b>${fmt.format(parId.size)}</b> réseau${parId.size > 1 ? "x" : ""} distinct${parId.size > 1 ? "s" : ""} pour ${fmt.format(total)} individu${total > 1 ? "s" : ""}</span>
      <span><b>${fmt.format(partages)}</b> réseau${partages > 1 ? "x" : ""} réunissant plusieurs individus de cet état</span></div>`;
  }
  return `<div class="variable"><div class="nom-var">${esc(v.libelle)} <code>${esc(nomCol)}</code></div>${v.aide ? `<div class="aide-var">${esc(v.aide)}</div>` : ""}${corps}</div>`;
}

function tableIndividus(f, liste) {
  const colVille = etat.lieu === "activite" ? "Loc_Plot_City1" : "Loc_Habitation_City1";
  const tries = [...liste].sort((a, b) => b.Year_Exposure - a.Year_Exposure || a.Subject_ID - b.Subject_ID);
  const max = f.toutVoir ? tries.length : 150;
  const ideo = o => [o.Radicalization_Islamist === 1 && "Islamiste", o.Radicalization_Far_Right === 1 && "Ext. droite",
    o.Radicalization_Far_Left === 1 && "Ext. gauche", o.Radicalization_Single_Issue === 1 && "Cause unique"].filter(Boolean).join(", ") || "—";
  const lignes = tries.slice(0, max).map(o => `<tr><td>${o.Subject_ID}</td>
      <td>${esc(typeof o[colVille] === "string" ? o[colVille] : "Inconnue")}</td><td>${o.Year_Exposure}</td>
      <td>${typeof o.Age === "number" && o.Age >= 0 ? o.Age : "—"}</td><td>${o.Sex === 1 ? "F" : o.Sex === 2 ? "H" : "—"}</td>
      <td>${ideo(o)}</td><td>${o.Violent === 1 ? "Oui" : o.Violent === 0 ? "Non" : "—"}</td></tr>`).join("");
  return `<div style="overflow-x:auto"><table class="table-individus"><thead><tr><th>ID</th><th>Ville</th><th>Année</th><th>Âge</th><th>Sexe</th><th>Idéologie</th><th>Violent</th></tr></thead>
    <tbody>${lignes}</tbody></table></div>` +
    (tries.length > max ? `<p class="plus-individus">${fmt.format(max)} sur ${fmt.format(tries.length)} affichés · <button type="button" class="voir-tout">Tout afficher</button></p>` : "");
}

// ---------- Matrices de similarité (Année × année & État × année) ----------
const etatMatrice = { vue: "annees", tri: "similarite", ouverte: false };
const MIN_ANNEES_MATRICE = 5;
const BLEU_MATRICE = ["#e6f0fc", "#c2daf8", "#93bef2", "#5d9ce6", "#2b6cb0", "#1d4f91", "#0f2f5c"];
let observateurMatrice = null;
let modeleMatriceCourant = null;
let survolMatrice = null;

function couleurBleuMatrice(s) {
  if (s === null || s === undefined) return SANS_DONNEES_HEAT;
  const t = Math.max(0, Math.min(1, s));
  return BLEU_MATRICE[Math.min(BLEU_MATRICE.length - 1, Math.floor(t * BLEU_MATRICE.length))];
}

function synchroniserControlesMatrice() {
  const estEtats = etatMatrice.vue === "etats";
  if (!estEtats) etatMatrice.tri = "similarite";
  const triEl = $("choix-tri-matrice");
  if (triEl) triEl.hidden = !estEtats;
  document.querySelectorAll("#choix-tri-matrice button").forEach(b => {
    b.setAttribute("aria-checked", b.dataset.tri === etatMatrice.tri);
  });
}

function construireMatrices() {
  const dlg = $("matrices-similarite");
  $("ouvrir-matrices").addEventListener("click", () => {
    etatMatrice.ouverte = true;
    survolMatrice = null;
    synchroniserControlesMatrice();
    majMatrices();
    if (!dlg.open) dlg.showModal();
    demarrerObservateurMatrice();
  });
  $("fermer-matrices").addEventListener("click", () => {
    etatMatrice.ouverte = false;
    survolMatrice = null;
    arreterObservateurMatrice();
    dlg.close();
  });
  dlg.addEventListener("click", e => {
    if (e.target === dlg) {
      etatMatrice.ouverte = false;
      survolMatrice = null;
      arreterObservateurMatrice();
      dlg.close();
    }
  });
  radio("#choix-vue-matrice", "vue", v => {
    etatMatrice.vue = v;
    survolMatrice = null;
    synchroniserControlesMatrice();
    majMatrices();
  });
  radio("#choix-tri-matrice", "tri", t => {
    if (etatMatrice.vue !== "etats") return;
    etatMatrice.tri = t;
    survolMatrice = null;
    majMatrices();
  });
}

function demarrerObservateurMatrice() {
  arreterObservateurMatrice();
  const corps = $("matrices-corps");
  observateurMatrice = new ResizeObserver(() => {
    if (etatMatrice.ouverte) rendreCanvasMatrice();
  });
  observateurMatrice.observe(corps);
}

function arreterObservateurMatrice() {
  if (observateurMatrice) {
    observateurMatrice.disconnect();
    observateurMatrice = null;
  }
}

function vecteurAnnee(nomOrNational, a) {
  const crit = [...etat.criteres].sort((x, y) => x - y);
  if (!crit.length) return [];
  if (nomOrNational === null) return crit.map(k => compteNational(k, a, etat.periode));
  return crit.map(k => compte(nomOrNational, k, a, etat.periode));
}

function aDonneesAnnee(nomOrNational, a) {
  if (nomOrNational === null) return compteNational(0, a, etat.periode) > 0;
  return compte(nomOrNational, 0, a, etat.periode) > 0;
}

function calculerDonneesMatrices() {
  const ref = reference();
  const nomRef = ref ? zoneParNom[ref].nom_fr : "Total national";
  const mesure = etat.similarite === "aucune" ? "cosinus" : etat.similarite;
  const annees = Array.from({ length: NB_AN }, (_, i) => AN_MIN + i);

  const anneeAnnee = Array.from({ length: NB_AN }, (_, i) => {
    const u = vecteurAnnee(ref, i);
    const okU = aDonneesAnnee(ref, i);
    return Array.from({ length: NB_AN }, (_, j) => {
      const v = vecteurAnnee(ref, j);
      const okV = aDonneesAnnee(ref, j);
      if (!okU || !okV || !u.length) return null;
      return score(u, v, mesure);
    });
  });

  const triActif = etatMatrice.vue === "etats" ? etatMatrice.tri : "similarite";
  const lignesEtats = zones.map(z => {
    const valeurs = Array.from({ length: NB_AN }, (_, a) => {
      if (!aDonneesAnnee(z.nom, a) || !aDonneesAnnee(ref, a)) return null;
      const u = vecteurAnnee(z.nom, a);
      const v = vecteurAnnee(ref, a);
      if (!u.length) return null;
      return score(u, v, mesure);
    });
    const presentes = valeurs.filter(x => x !== null);
    let moyenne = -2;
    if (presentes.length > 0) {
      const m = presentes.reduce((s, x) => s + x, 0) / presentes.length;
      moyenne = presentes.length >= MIN_ANNEES_MATRICE ? m : m - 1;
    }
    return { nom: z.nom, libelle: z.nom_fr, valeurs, moyenne };
  }).sort((a, b) => {
    if (a.nom === ref) return -1;
    if (b.nom === ref) return 1;
    return triActif === "alphabetique"
      ? a.libelle.localeCompare(b.libelle, "fr")
      : b.moyenne - a.moyenne;
  });

  return { ref, nomRef, mesure, annees, anneeAnnee, lignesEtats };
}

function majMatrices() {
  if (!etatMatrice.ouverte || !zones.length) return;
  synchroniserControlesMatrice();
  modeleMatriceCourant = calculerDonneesMatrices();
  const { nomRef, mesure } = modeleMatriceCourant;
  const nomMesure = $("liste-similarites").querySelector(`option[value="${mesure}"]`)?.textContent || mesure;
  $("matrices-titre").textContent = `Évolution temporelle · ${nomMesure} (réf. : ${nomRef})`;

  const texteExplicatif = etatMatrice.vue === "annees"
    ? `Chaque case compare le profil (${LIEUX[etat.lieu].libelle.toLowerCase()}, ${libellePeriode()}) de ${nomRef} entre deux années. Passez la souris pour mettre en évidence la ligne et la colonne, ou cliquez pour afficher l'année de la colonne.`
    : `Chaque ligne est un état, chaque colonne une année : la couleur indique la similarité avec ${nomRef} (${LIEUX[etat.lieu].libelle.toLowerCase()}). ${
        etatMatrice.tri === "similarite"
          ? `Tri : similarité moyenne sur les années présentes (états présents moins de ${MIN_ANNEES_MATRICE} ans en bas). `
          : ""
      }Cliquez sur une case pour ouvrir cet état et sélectionner l'année.`;

  $("matrices-corps").innerHTML = `
    <p class="matrice-explication">${esc(texteExplicatif)}</p>
    <div class="matrice-conteneur" id="zone-toile-matrice">
      <canvas id="toile-matrice"></canvas>
    </div>
    <div class="matrice-bulle" id="bulle-matrice" hidden></div>
    <div class="matrice-legende">
      <span>Similarité (0–100 %)</span>
      <span class="degrade" style="background:linear-gradient(90deg,${BLEU_MATRICE.join(",")})"></span>
      <span class="pastille-vide" style="background:${SANS_DONNEES_HEAT}"></span>
      <span>Pas de donnée</span>
    </div>`;

  rendreCanvasMatrice();
}

function rendreCanvasMatrice() {
  const m = modeleMatriceCourant;
  const zone = $("zone-toile-matrice");
  const canvas = $("toile-matrice");
  if (!m || !zone || !canvas) return;

  const estAnnees = etatMatrice.vue === "annees";
  const lignes = estAnnees ? m.annees.map(String) : m.lignesEtats.map(x => x.libelle);
  const colonnes = m.annees.map(String);
  const valeurs = estAnnees ? m.anneeAnnee : m.lignesEtats.map(x => x.valeurs);

  const margeGauche = estAnnees ? 46 : 145;
  const margeHaut = 22;
  const largeurDispo = Math.max(280, zone.clientWidth || 760);
  const largeurCase = Math.max(2, (largeurDispo - margeGauche) / colonnes.length);
  const hauteurCase = estAnnees ? largeurCase : 11;
  const largeur = margeGauche + largeurCase * colonnes.length;
  const hauteur = margeHaut + hauteurCase * lignes.length;

  const ratio = window.devicePixelRatio || 1;
  canvas.style.width = largeur + "px";
  canvas.style.height = hauteur + "px";
  canvas.width = Math.round(largeur * ratio);
  canvas.height = Math.round(hauteur * ratio);

  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, largeur, hauteur);

  for (let i = 0; i < lignes.length; i++) {
    for (let j = 0; j < colonnes.length; j++) {
      const v = valeurs[i][j];
      ctx.fillStyle = v === null || v === undefined ? SANS_DONNEES_HEAT : couleurBleuMatrice(v);
      ctx.fillRect(margeGauche + j * largeurCase, margeHaut + i * hauteurCase, largeurCase + 0.5, hauteurCase + 0.5);
    }
  }

  const iSurvol = survolMatrice ? survolMatrice.i : -1;
  const jSurvol = survolMatrice ? survolMatrice.j : -1;

  ctx.font = "10px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "middle";
  lignes.forEach((nom, i) => {
    const estSurvol = i === iSurvol;
    const montrer = estAnnees ? (m.annees[i] % 5 === 0 || estSurvol) : true;
    if (!montrer) return;
    ctx.fillStyle = estSurvol ? "#c05621" : "#4a5568";
    ctx.textAlign = "right";
    ctx.fillText(nom.length > 22 ? nom.slice(0, 21) + "…" : nom, margeGauche - 6, margeHaut + (i + 0.5) * hauteurCase);
  });
  colonnes.forEach((nom, j) => {
    const estSurvol = j === jSurvol;
    if (m.annees[j] % 5 !== 0 && !estSurvol) return;
    ctx.fillStyle = estSurvol ? "#c05621" : "#4a5568";
    ctx.textAlign = "center";
    ctx.fillText(nom, margeGauche + (j + 0.5) * largeurCase, margeHaut / 2);
  });

  if (survolMatrice) {
    ctx.strokeStyle = "#c05621";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(margeGauche + jSurvol * largeurCase, margeHaut, largeurCase, hauteurCase * lignes.length);
    ctx.strokeRect(margeGauche, margeHaut + iSurvol * hauteurCase, largeurCase * colonnes.length, hauteurCase);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(margeGauche + jSurvol * largeurCase, margeHaut + iSurvol * hauteurCase, largeurCase, hauteurCase);
  }

  const caseSousPointeur = e => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const j = Math.floor((x - margeGauche) / largeurCase);
    const i = Math.floor((y - margeHaut) / hauteurCase);
    if (i < 0 || j < 0 || i >= lignes.length || j >= colonnes.length) return null;
    return { i, j, clientX: e.clientX, clientY: e.clientY };
  };

  const bulle = $("bulle-matrice");
  canvas.onmousemove = e => {
    const c = caseSousPointeur(e);
    if (!c) {
      bulle.hidden = true;
      if (survolMatrice) { survolMatrice = null; rendreCanvasMatrice(); }
      return;
    }
    const aChange = !survolMatrice || survolMatrice.i !== c.i || survolMatrice.j !== c.j;
    survolMatrice = { i: c.i, j: c.j };
    if (aChange) rendreCanvasMatrice();

    const v = valeurs[c.i][c.j];
    const titre = estAnnees
      ? `${m.nomRef} : ${colonnes[c.i]} × ${colonnes[c.j]}`
      : `${lignes[c.i]} × ${m.nomRef} en ${colonnes[c.j]}`;
    bulle.hidden = false;
    bulle.innerHTML = `<div><b>${esc(titre)}</b></div><span>${v === null ? "Pas de donnée" : "Similarité : " + fmt1.format(v * 100) + " %"}</span>`;
    bulle.style.left = Math.min(window.innerWidth - 240, c.clientX + 12) + "px";
    bulle.style.top = Math.min(window.innerHeight - 60, c.clientY + 12) + "px";
  };
  canvas.onmouseleave = () => {
    if (bulle) bulle.hidden = true;
    if (survolMatrice) { survolMatrice = null; rendreCanvasMatrice(); }
  };
  canvas.onclick = e => {
    const c = caseSousPointeur(e);
    if (!c) return;
    const anneeChoisie = m.annees[c.j];
    arreterLecture();
    changerAnnee(anneeChoisie);
    if (!estAnnees) {
      const etatChoisi = m.lignesEtats[c.i]?.nom;
      if (etatChoisi) ouvrirFiche(etatChoisi, { garderReference: true });
    }
    etatMatrice.ouverte = false;
    survolMatrice = null;
    arreterObservateurMatrice();
    $("matrices-similarite").close();
  };
}

// ---------- Mise à jour générale ----------
function toutMettreAJour() {
  majCarte();
  majLegende();
  majBarreAnnees();
  majPanneauTop();
  majMatrices();
  fiches.forEach(rendreFiche);
  $("tout-fermer").hidden = fiches.length < 2;
}

charger();