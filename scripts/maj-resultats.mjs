// Récupère les classements et matchs des équipes loisirs depuis le site FFVolley
// et écrit data/resultats.json. Aucune dépendance : Node 20+ suffit.
//
// Usage : node scripts/maj-resultats.mjs
//         node scripts/maj-resultats.mjs --fichier page.html --poule L43 --equipe "VAL D'EUROPE 4"   (test hors-ligne)

import { readFile, writeFile, mkdir, appendFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const URL_BASE = "https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php";

// ---------- Téléchargement ----------

export function urlPoule({ saison, codent, poule }) {
  const p = new URLSearchParams({ saison, codent, poule });
  return `${URL_BASE}?${p.toString().replace(/%2F/g, "/")}`;
}

async function telecharger(url) {
  const rep = await fetch(url, {
    headers: { "User-Agent": "VEEC-Loisirs-resultats/1.0 (site du club, 2 passages par jour)" },
  });
  if (!rep.ok) throw new Error(`HTTP ${rep.status} pour ${url}`);
  const octets = new Uint8Array(await rep.arrayBuffer());
  return decoder(octets, rep.headers.get("content-type") || "");
}

function decoder(octets, contentType) {
  let charset = (contentType.match(/charset=([\w-]+)/i) || [])[1];
  if (!charset) {
    const debut = new TextDecoder("latin1").decode(octets.slice(0, 3000));
    charset = (debut.match(/charset=["']?([\w-]+)/i) || [])[1];
  }
  charset = (charset || "utf-8").toLowerCase();
  try {
    const txt = new TextDecoder(charset).decode(octets);
    if (charset.includes("utf") && txt.includes("�")) return new TextDecoder("windows-1252").decode(octets);
    return txt;
  } catch {
    return new TextDecoder("windows-1252").decode(octets);
  }
}

// ---------- Analyse ----------
// Le site peut présenter les données en tableau ou en liste : on ne dépend pas de la structure.
// On transforme la page en une suite de "morceaux de texte" dans l'ordre, puis on reconnaît les motifs.

const ENTITES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", eacute: "é", egrave: "è", ecirc: "ê", agrave: "à", ccedil: "ç", ocirc: "ô", icirc: "î", ucirc: "û", uuml: "ü", euml: "ë", iuml: "ï", Eacute: "É" };

function decoderEntites(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITES[n] ?? m);
}

export function morceaux(html) {
  const sansScripts = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, " ");
  return sansScripts
    .split(/<[^>]*>/)
    .map((t) => decoderEntites(t).replace(/\s+/g, " ").trim())
    .filter((t) => t && !["-", "|", "/", ":"].includes(t));
}

const RE_DATE = /^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/;
const RE_HEURE = /^(\d{1,2})[:hH](\d{2})$/;
const RE_DETAIL = /^\d{1,2}:\d{1,2}(\s*,\s*\d{1,2}:\d{1,2})*$/;
const RE_TOTAL = /^\d{2,3}\s*[:\-]\s*\d{2,3}$/; // total des points du match, ex. 075-043
const RE_NB = /^-?\d+(?:[.,]\d+)?$/;

function dateIso(t) {
  const m = t.match(RE_DATE);
  if (!m) return null;
  const an = m[3].length === 2 ? 2000 + +m[3] : +m[3];
  return `${an}-${m[2]}-${m[1]}`;
}

export function analyserPoule(html, poule) {
  const t = morceaux(html);
  // Codes de match : poule + numéro (L43004), avec parfois une lettre aller/retour (L41A004, L41R032)
  const reCode = new RegExp(`^${poule}[A-Z]?\\d{3}$`, "i");
  const premierMatch = t.findIndex((x) => reCode.test(x));

  // Classement : rang, équipe, puis au moins 4 nombres (Pts, Joués, Gagnés, Perdus...)
  const classement = [];
  const zone = premierMatch === -1 ? t : t.slice(0, premierMatch);
  for (let i = 0; i < zone.length - 5; i++) {
    const rang = zone[i].match(/^(\d{1,2})\.?$/);
    if (!rang) continue;
    const equipe = zone[i + 1];
    if (!equipe || RE_NB.test(equipe) || equipe.length < 3) continue;
    const nombres = [];
    let j = i + 2;
    const rangSuivant = String(+rang[1] + 1);
    while (j < zone.length && RE_NB.test(zone[j])) {
      // un nombre suivi d'un nom d'équipe = rang de la ligne suivante : on s'arrête
      const suivant = zone[j + 1];
      if (nombres.length >= 4 && zone[j] === rangSuivant && suivant && !RE_NB.test(suivant) && suivant.length >= 3) break;
      nombres.push(Number(zone[j++].replace(",", ".")));
    }
    if (nombres.length < 4) continue;
    if (+rang[1] !== classement.length + 1) continue; // rangs consécutifs uniquement
    const [points, joues, gagnes, perdus] = nombres;
    classement.push({ rang: +rang[1], equipe, points, joues, gagnes, perdus });
    i = j - 1;
  }

  // Matchs
  const matchs = [];
  let journee = null;
  for (let i = 0; i < t.length; i++) {
    const jm = t[i].match(/^journ[ée]e\s*n?°?\s*(\d+)/i);
    if (jm) { journee = +jm[1]; continue; }
    if (!reCode.test(t[i])) continue;

    let fin = i + 1;
    while (fin < t.length && !reCode.test(t[fin]) && !/^journ[ée]e/i.test(t[fin])) fin++;
    const bloc = t.slice(i + 1, fin);

    const m = { code: t[i].toUpperCase(), journee, date: null, heure: null, domicile: null, exterieur: null,
                setsDom: null, setsExt: null, detail: null, gymnase: null, joue: false };
    let k = 0;
    if (bloc[k] && RE_DATE.test(bloc[k])) m.date = dateIso(bloc[k++]);
    if (bloc[k] && RE_HEURE.test(bloc[k])) { const h = bloc[k++].match(RE_HEURE); m.heure = `${h[1].padStart(2, "0")}:${h[2]}`; }
    m.domicile = bloc[k++] || null;
    m.exterieur = bloc[k++] || null;
    // "xxxxx" = pas d'adversaire (équipe exempte cette journée)
    if (/^x+$/i.test(m.domicile || "") || /^x+$/i.test(m.exterieur || "")) m.exempt = true;
    const reste = bloc.slice(k);
    const scores = [];
    const autres = [];
    for (const x of reste) {
      if (/^[0-3]$/.test(x) && scores.length < 2 && !m.detail) scores.push(+x);
      else if (RE_DETAIL.test(x) && !m.detail && (x.includes(",") || scores.length === 2)) m.detail = x.replace(/\s*,\s*/g, ", ");
      else if (RE_TOTAL.test(x) || RE_NB.test(x) || /^x+$/i.test(x)) continue;
      else autres.push(x);
    }
    if (scores.length === 2 && (scores[0] === 3 || scores[1] === 3 || m.detail)) {
      [m.setsDom, m.setsExt] = scores;
      m.joue = true;
    }
    // Le gymnase est le premier texte libre restant (on ignore les noms d'arbitres "NOM PRENOM/")
    m.gymnase = autres.find((x) => !x.endsWith("/") && !/^(feuille|fdme|forfait)/i.test(x)) || null;
    if (/forfait/i.test(reste.join(" "))) m.forfait = true;
    matchs.push(m);
    i = fin - 1;
  }
  return { classement, matchs };
}

// ---------- Calendriers à s'abonner (data/cal/<équipe>.ics et data/cal/toutes.ics) ----------
// Générés à chaque passage et publiés avec le site (pas besoin de les enregistrer dans le dépôt).

// Heure de Paris -> date UTC (gère l'heure d'été / d'hiver)
function parisVersUTC(date, heure) {
  const [a, mo, j] = date.split("-").map(Number), [h, mi] = (heure || "20:00").split(":").map(Number);
  const naif = Date.UTC(a, mo - 1, j, h, mi);
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const p = Object.fromEntries(fmt.formatToParts(new Date(naif)).map((x) => [x.type, x.value]));
  const decalage = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - naif;
  return new Date(naif - decalage);
}
const icsDate = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsTexte = (t) => String(t ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function plier(ligne) { // lignes de 75 octets max (norme iCalendar)
  const out = []; let l = ligne;
  while (Buffer.byteLength(l) > 74) { let n = 74; while (Buffer.byteLength(l.slice(0, n)) > 74 || /[\uD800-\uDBFF]$/.test(l.slice(0, n))) n--; out.push(l.slice(0, n)); l = " " + l.slice(n); }
  out.push(l); return out.join("\r\n");
}
function joliNom(nom) {
  return String(nom || "").toLowerCase().split(" ").map((m, i) => {
    if (i > 0 && ["de", "des", "du", "la", "le", "les", "et", "sur", "en", "aux"].includes(m)) return m;
    if (/\d/.test(m) && /[a-z]/.test(m)) return m.toUpperCase();
    if (/^d'./.test(m)) return "d'" + m[2].toUpperCase() + m.slice(3);
    return m.charAt(0).toUpperCase() + m.slice(1);
  }).join(" ").replace(/-(\p{L})/gu, (_, l) => "-" + l.toUpperCase());
}
function evenement(eq, m) {
  const dom = normaliser(m.domicile) === normaliser(eq.nomFFVB);
  const adv = joliNom(dom ? m.exterieur : m.domicile);
  const debut = parisVersUTC(m.date, m.heure), fin = new Date(debut.getTime() + 2 * 3600e3);
  const nos = dom ? m.setsDom : m.setsExt, leurs = dom ? m.setsExt : m.setsDom;
  const titre = m.joue
    ? `🏐 ${eq.nom} ${nos}-${leurs} ${adv} ${nos > leurs ? "✅" : "❌"}`
    : `🏐 ${dom ? `${eq.nom} – ${adv}` : `${adv} – ${eq.nom}`}${dom ? " (dom.)" : " (ext.)"}`;
  const desc = [eq.competition, m.journee ? `Journée ${m.journee}` : null, `Match ${m.code}`, m.joue && m.detail ? `Sets : ${m.detail.split(",").map((x) => { const [a, b] = x.trim().split(":"); return dom ? `${a}-${b}` : `${b}-${a}`; }).join(" / ")}` : null].filter(Boolean).join("\n");
  return ["BEGIN:VEVENT", `UID:${m.code}-${eq.id}@veec-loisirs`, `DTSTAMP:${icsDate(debut)}`, `DTSTART:${icsDate(debut)}`, `DTEND:${icsDate(fin)}`,
    `SUMMARY:${icsTexte(titre)}`, m.gymnase ? `LOCATION:${icsTexte(joliNom(m.gymnase))}` : null, `DESCRIPTION:${icsTexte(desc)}`, "END:VEVENT"].filter(Boolean);
}
function calendrier(nom, evenements) {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VEEC Volley Loisirs//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsTexte(nom)}`, "X-WR-TIMEZONE:Europe/Paris", "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H",
    ...evenements, "END:VCALENDAR"].map(plier).join("\r\n") + "\r\n";
}
// Événements loisirs saisis dans l'admin (data/evenements.json)
function evenementLoisirs(v) {
  const lignes = ["BEGIN:VEVENT", `UID:${v.id}@veec-loisirs`];
  if (v.heure) {
    const debut = parisVersUTC(v.date, v.heure), fin = new Date(debut.getTime() + 2 * 3600e3);
    lignes.push(`DTSTAMP:${icsDate(debut)}`, `DTSTART:${icsDate(debut)}`, `DTEND:${icsDate(fin)}`);
  } else { // journée entière
    const j = v.date.replace(/-/g, ""), lendemain = new Date(Date.UTC(...v.date.split("-").map((x, i) => +x - (i === 1 ? 1 : 0))) + 864e5).toISOString().slice(0, 10).replace(/-/g, "");
    lignes.push(`DTSTAMP:${j}T000000Z`, `DTSTART;VALUE=DATE:${j}`, `DTEND;VALUE=DATE:${lendemain}`);
  }
  lignes.push(`SUMMARY:${icsTexte("⭐ " + v.titre)}`);
  if (v.lieu) lignes.push(`LOCATION:${icsTexte(v.lieu)}`);
  if (v.texte) lignes.push(`DESCRIPTION:${icsTexte(v.texte.replace(/\*\*|(^|\s)_|_(?=\s|$)/g, "$1"))}`);
  lignes.push("END:VEVENT");
  return lignes;
}
async function ecrireCalendriers(equipes, donnees) {
  const dossier = path.join(RACINE, "data/cal");
  await mkdir(dossier, { recursive: true });
  let evts = [];
  try { evts = JSON.parse(await readFile(path.join(RACINE, "data/evenements.json"), "utf8")); } catch {}
  const actives = equipes.filter((e) => e.actif !== false), tous = [];
  for (const eq of actives) {
    const evs = (donnees.equipes?.[eq.id]?.matchs || []).map((m) => evenement(eq, m)).flat();
    const perso = evts.filter((v) => !v.equipes?.length || v.equipes.includes(eq.id)).map(evenementLoisirs).flat();
    await writeFile(path.join(dossier, `${eq.id}.ics`), calendrier(`🏐 ${eq.nom}${eq.surnom ? ` (${eq.surnom})` : ""}`, [...evs, ...perso]));
    tous.push(...evs);
  }
  tous.push(...evts.map(evenementLoisirs).flat());
  await writeFile(path.join(dossier, "toutes.ics"), calendrier("🏐 VEEC Volley Loisirs", tous));
  console.log(`Calendriers écrits dans data/cal/ (${actives.length} équipes + toutes).`);
}

// ---------- Programme principal ----------

function normaliser(s) {
  return (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'").replace(/\s+/g, " ").trim().toUpperCase();
}

// Garde-fou : si la page FFVolley change de forme ou renvoie une page à moitié vide, on refuse
// d'écraser les bonnes données d'une équipe (même poule qu'avant) par des données qui « fondent » d'un coup.
// Renvoie un message d'erreur si la baisse est suspecte, sinon null. Contournable avec FORCER=1.
export function controleCoherence(ancienEq, nouveau) {
  if (!ancienEq || ancienEq.url !== nouveau.url) return null; // nouvelle équipe ou nouvelle poule : rien à comparer
  const avM = (ancienEq.matchs || []).length, apM = (nouveau.matchs || []).length;
  const avJ = (ancienEq.matchs || []).filter((m) => m.joue).length, apJ = (nouveau.matchs || []).filter((m) => m.joue).length;
  const avC = (ancienEq.classement || []).length, apC = (nouveau.classement || []).length;
  if (avM >= 2 && apM === 0) return `plus aucun match trouvé (il y en avait ${avM})`;
  if (avM >= 6 && apM < avM / 2) return `nombre de matchs tombé de ${avM} à ${apM}`;
  if (avJ - apJ >= 2) return `${avJ - apJ} scores ont disparu (${avJ} matchs joués avant, ${apJ} maintenant)`;
  if (avC >= 3 && apC < avC / 2) return `classement tombé de ${avC} à ${apC} équipes`;
  return null;
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(`--${n}`); return i === -1 ? null : args[i + 1]; };

  if (opt("fichier")) {
    const html = await readFile(opt("fichier"), "utf8");
    const res = analyserPoule(html, opt("poule") || "L43");
    if (opt("equipe")) res.matchs = res.matchs.filter((m) => [m.domicile, m.exterieur].map(normaliser).includes(normaliser(opt("equipe"))));
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  const equipes = JSON.parse(await readFile(path.join(RACINE, "data/equipes.json"), "utf8"));
  const cheminSortie = path.join(RACINE, "data/resultats.json");
  let ancien = {};
  try { ancien = JSON.parse(await readFile(cheminSortie, "utf8")); } catch {}

  const sortie = { majLe: new Date().toISOString(), equipes: {} };
  const cache = new Map();
  let erreurs = 0;

  for (const eq of equipes.filter((e) => e.actif !== false)) {
    const url = urlPoule(eq);
    try {
      if (!cache.has(url)) {
        cache.set(url, analyserPoule(await telecharger(url), eq.poule));
        await new Promise((r) => setTimeout(r, 1500)); // politesse envers le site fédéral
      }
      const { classement, matchs } = cache.get(url);
      const nom = normaliser(eq.nomFFVB);
      const mesMatchs = matchs.filter((m) => !m.exempt && (normaliser(m.domicile) === nom || normaliser(m.exterieur) === nom));
      if (!classement.length && !mesMatchs.length) throw new Error("page lue mais aucune donnée reconnue (structure du site changée ?)");
      if (!mesMatchs.length) console.warn(`⚠ ${eq.nom} : aucun match trouvé pour "${eq.nomFFVB}" — vérifier le nom exact.`);
      // matchs joués de toute la poule (forme des adversaires sur le site), en version compacte
      const matchsPoule = matchs.filter((m) => m.joue && !m.exempt).map(({ code, date, domicile, exterieur, setsDom, setsExt }) => ({ code, date, domicile, exterieur, setsDom, setsExt }));
      const nouveau = { url, classement, matchs: mesMatchs, matchsPoule, erreur: null };
      const suspect = controleCoherence(ancien.equipes?.[eq.id], nouveau);
      if (suspect && process.env.FORCER !== "1" && process.env.FORCER !== "true")
        throw new Error(`données suspectes, anciennes données conservées : ${suspect}. Si c'est normal, relancer le workflow en cochant « forcer ».`);
      if (suspect) console.warn(`⚠ ${eq.nom} : ${suspect} — accepté (mode forcé).`);
      sortie.equipes[eq.id] = nouveau;
      console.log(`✔ ${eq.nom} : ${classement.length} équipes au classement, ${mesMatchs.length} matchs`);
    } catch (e) {
      erreurs++;
      console.error(`✖ ${eq.nom} : ${e.message}`);
      // On garde les dernières données connues plutôt que de vider la page
      sortie.equipes[eq.id] = { ...(ancien.equipes?.[eq.id] || { classement: [], matchs: [] }), url, erreur: e.message };
    }
  }

  await ecrireCalendriers(equipes, sortie);

  // Signale les erreurs à la dernière étape du workflow (qui échouera et enverra l'alerte e-mail de GitHub)
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `erreurs=${erreurs}\n`);

  // N'écrire que si le contenu a changé (évite un commit toutes les nuits pour rien)
  const sansDate = (o) => JSON.stringify({ ...o, majLe: undefined });
  const change = sansDate(sortie) !== sansDate(ancien);
  // data/etat.json : heure de la dernière vérification, publiée avec le site mais jamais enregistrée dans le dépôt
  await writeFile(path.join(RACINE, "data/etat.json"), JSON.stringify({ verifieLe: sortie.majLe, dernierChangement: change ? sortie.majLe : (ancien.majLe || sortie.majLe), erreurs }, null, 2) + "\n");
  if (!change) { console.log("Aucun nouveau résultat depuis la dernière fois (vérification enregistrée)."); return; }
  await writeFile(cheminSortie, JSON.stringify(sortie, null, 2) + "\n");
  console.log(`data/resultats.json mis à jour (${erreurs} erreur(s)).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
