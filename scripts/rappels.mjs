// Rappels de publication des images WhatsApp.
// Lancé par .github/workflows/rappels.yml : crée une « issue » GitHub (=> notification de l'appli GitHub + e-mail)
// et ferme le rappel précédent. Aucune dépendance : Node 20+.
//
//   samedi 10h  -> résultats de la semaine   (seulement s'il y a eu des matchs depuis dimanche)
//   dimanche 19h -> semaine à venir           (seulement s'il y a des matchs ou événements la semaine suivante)
//   lundi 9h    -> terrains disponibles       (seulement si le suivi du gymnase est activé)

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lire = async (f, defaut) => { try { return JSON.parse(await readFile(path.join(RACINE, f), "utf8")); } catch { return defaut; } };

// Heure de Paris
const maintenant = new Date();
const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "short", hour: "2-digit", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit" })
  .formatToParts(maintenant).map((p) => [p.type, p.value]));
const jour = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[parts.weekday];
const heure = +parts.hour;
const aujourdhui = `${parts.year}-${parts.month}-${parts.day}`;
const decale = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const force = process.argv[2]; // test manuel : node scripts/rappels.mjs resultats|semaine|terrains
const PROGRAMME = [
  { type: "resultats", jour: 6, heure: 10 },
  { type: "semaine", jour: 0, heure: 19 },
  { type: "terrains", jour: 1, heure: 9 },
];
// tolérance d'une heure : GitHub lance parfois les tâches programmées avec du retard
const rappel = force ? PROGRAMME.find((r) => r.type === force) : PROGRAMME.find((r) => r.jour === jour && (heure === r.heure || heure === r.heure + 1));
if (!rappel) { console.log(`Pas de rappel prévu maintenant (Paris : jour ${jour}, ${heure}h).`); process.exit(0); }

const resultats = await lire("data/resultats.json", { equipes: {} });
const evenements = await lire("data/evenements.json", []);
const reglages = await lire("data/reglages.json", {});
const matchs = Object.values(resultats.equipes || {}).flatMap((e) => e.matchs || []);
const uniques = (l) => [...new Map(l.map((m) => [m.code, m])).values()];

let titre, corps, faire = true;
if (rappel.type === "resultats") {
  const depuis = decale(aujourdhui, -6);
  const n = uniques(matchs.filter((m) => m.joue && m.date >= depuis && m.date <= aujourdhui)).length;
  faire = n > 0;
  titre = `🏆 Samedi : publie les résultats de la semaine (${n} match${n > 1 ? "s" : ""})`;
  corps = `C'est le moment de publier **l'image des résultats** sur WhatsApp : ${n} match${n > 1 ? "s" : ""} joué${n > 1 ? "s" : ""} depuis dimanche.`;
} else if (rappel.type === "semaine") {
  const du = decale(aujourdhui, 1), au = decale(aujourdhui, 7);
  const n = uniques(matchs.filter((m) => !m.joue && m.date >= du && m.date <= au)).length;
  const e = evenements.filter((v) => v.date >= du && v.date <= au).length;
  faire = n + e > 0;
  titre = `📅 Dimanche : annonce la semaine à venir (${n} match${n > 1 ? "s" : ""}${e ? `, ${e} événement${e > 1 ? "s" : ""}` : ""})`;
  corps = `C'est le moment de publier **l'image de la semaine à venir** sur WhatsApp : ${n} match${n > 1 ? "s" : ""}${e ? ` et ${e} événement${e > 1 ? "s" : ""}` : ""} du lundi au dimanche.`;
} else {
  const o = reglages.occupation;
  faire = !!(o?.actif && o.gymnase);
  titre = `🏟️ Lundi : publie les terrains disponibles${o?.libelle ? ` (${o.libelle})` : ""}`;
  corps = `C'est le moment de publier **l'image des terrains disponibles** sur WhatsApp.`;
}
if (!faire) { console.log(`Rien à publier pour « ${rappel.type} » cette semaine : pas de rappel.`); process.exit(0); }

// --- GitHub : fermer l'ancien rappel, créer le nouveau ---
const depot = process.env.GITHUB_REPOSITORY, jeton = process.env.GITHUB_TOKEN;
const [proprio, nomDepot] = (depot || "/").split("/");
const site = `https://${proprio.toLowerCase()}.github.io/${nomDepot}/`;
const lien = `${site}admin.html#partage-${rappel.type}`;
corps += `\n\n👉 **[Ouvrir l'admin directement sur le bon bouton](${lien})**\n\nCe rappel se fermera tout seul au prochain. @${proprio}`;

if (!depot || !jeton) { console.log("(test local)\n" + titre + "\n\n" + corps); process.exit(0); }
const api = (chemin, options = {}) => fetch(`https://api.github.com/repos/${depot}${chemin}`, {
  ...options, headers: { Authorization: `Bearer ${jeton}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(options.headers || {}) },
}).then(async (r) => { if (!r.ok) throw new Error(`${r.status} ${await r.text()}`); return r.json(); });

const ouverts = await api(`/issues?state=open&labels=rappel&per_page=50`);
// déjà rappelé aujourd'hui pour ce type (les deux horaires été/hiver) : on ne double pas
const MARQUE = { resultats: "🏆", semaine: "📅", terrains: "🏟️" }[rappel.type];
if (!force && ouverts.some((i) => i.title.startsWith(MARQUE) && Date.now() - new Date(i.created_at).getTime() < 6 * 3600e3)) {
  console.log("Rappel déjà envoyé il y a moins de 6 h : rien à faire."); process.exit(0);
}
for (const i of ouverts) await api(`/issues/${i.number}`, { method: "PATCH", body: JSON.stringify({ state: "closed", state_reason: "completed" }) });
const cree = await api(`/issues`, { method: "POST", body: JSON.stringify({ title: titre, body: corps, labels: ["rappel"], assignees: [proprio] }) });
console.log(`Rappel créé : ${cree.html_url} (${ouverts.length} ancien(s) fermé(s))`);
