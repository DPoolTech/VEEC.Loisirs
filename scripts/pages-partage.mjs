#!/usr/bin/env node
// Génère une petite page par actu (actu/<id>.html) avec les balises « Open Graph » :
// quand on colle le lien dans WhatsApp, l'aperçu affiche le titre, le début du texte et la photo de l'actu.
// La page renvoie aussitôt le visiteur vers l'actu sur le site (#actu-<id>).
// Lancé par le workflow maj.yml juste avant la publication. Les pages ne sont jamais enregistrées dans le dépôt.
//
// Variable d'environnement SITE_URL : adresse publique du site (fournie par GitHub Pages).
// Si elle diffère de l'adresse écrite dans index.html (ex. futur nom de domaine), index.html est corrigé
// pour la publication.

import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ADRESSE_INDEX = "https://dpooltech.github.io/VEEC.Loisirs/";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const idFichier = (id) => String(id || "").replace(/[^\w-]/g, "");

export function resume(texte, max = 180) {
  const t = String(texte || "")
    .replace(/\*\*([^*\n]+?)\*\*/g, "$1")
    .replace(/(^|[\s(])[*_~]([^*_~\n]+?)[*_~](?=[\s).,!?:;…]|$)/gm, "$1$2")
    .replace(/\[(Agenda|Résultats|Classement|Actus)\]/g, "$1")
    .replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const coupe = t.slice(0, max);
  return coupe.slice(0, Math.max(coupe.lastIndexOf(" "), max - 20)).replace(/[\s,;:.!?-]+$/, "") + "…";
}

export function pageActu(n, base) {
  const id = idFichier(n.id);
  const image = n.image ? new URL(n.image, base).href : new URL("img/og.jpg", base).href;
  const cible = `../#actu-${id}`;
  const titre = n.titre || "Actu VEEC Loisirs";
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titre)} – VEEC Volley Loisirs</title>
<meta name="description" content="${esc(resume(n.texte))}">
<meta property="og:type" content="article">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="VEEC Volley Loisirs">
<meta property="og:title" content="${esc(titre)}">
<meta property="og:description" content="${esc(resume(n.texte))}">
<meta property="og:url" content="${esc(new URL(`actu/${id}.html`, base).href)}">
<meta property="og:image" content="${esc(image)}">
${n.image ? "" : `<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n`}<meta property="og:image:alt" content="${esc(n.image ? (n.alt || titre) : "VEEC Volley Loisirs")}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#000000">
<link rel="icon" href="../img/favicon.ico" sizes="any">
<noscript><meta http-equiv="refresh" content="0; url=${esc(cible)}"></noscript>
<script>location.replace(${JSON.stringify(cible)});</script>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#08090c;color:#f3f4f8;font:16px system-ui,sans-serif;text-align:center}a{color:#f5c400}</style>
</head>
<body><p>🏐 Ouverture de l'actu…<br><a href="${esc(cible)}">Cliquer ici si rien ne se passe</a></p></body>
</html>
`;
}

async function main() {
  let base = process.env.SITE_URL || (process.env.GITHUB_REPOSITORY
    ? `https://${process.env.GITHUB_REPOSITORY.split("/")[0].toLowerCase()}.github.io/${process.env.GITHUB_REPOSITORY.split("/")[1]}/`
    : ADRESSE_INDEX);
  if (!base.endsWith("/")) base += "/";

  let news = [];
  try { news = JSON.parse(await readFile(path.join(RACINE, "data/news.json"), "utf8")); } catch {}
  const dossier = path.join(RACINE, "actu");
  await rm(dossier, { recursive: true, force: true });
  await mkdir(dossier, { recursive: true });
  let n = 0;
  for (const a of news) {
    if (!idFichier(a.id)) continue;
    await writeFile(path.join(dossier, `${idFichier(a.id)}.html`), pageActu(a, base));
    n++;
  }
  console.log(`✔ ${n} page(s) de partage d'actu générée(s) pour ${base}`);

  if (base !== ADRESSE_INDEX) {
    const p = path.join(RACINE, "index.html");
    const html = await readFile(p, "utf8");
    await writeFile(p, html.split(ADRESSE_INDEX).join(base));
    console.log(`✔ Adresse du site corrigée dans index.html : ${base}`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
