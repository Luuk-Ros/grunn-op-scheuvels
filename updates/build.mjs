// Builds the updates site from big/*.md and small.md. No packages needed. Usage: node updates/build.mjs [folder]
// Every word that comes from a text file is escaped: contributors write these files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), out = path.resolve(process.argv[2] ?? path.join(here, 'dist'));
const SITE = 'https://updates.grunn.cc/', GAME = 'https://scheuvels.grunn.cc/', REPO = 'https://github.com/Luuk-Ros/grunn-op-scheuvels', INSTA = 'https://www.instagram.com/grunnopscheuvels/';
/** So many days of small updates are open; older ones fold away. */
const DAYS = 6;

const words = {
  nl: { title: 'Updates van Grunn op scheuvels', about: 'Nieuwe plekken, nieuwe dingen om te doen en alles wat we hebben opgelost in het spel waarin je schaatst door Groningen.', head: 'Wat is er nieuw?', play: 'Speel het spel', there: 'Ga erheen in het spel', small: 'Kleine updates', big: 'Groot nieuws', older: 'Eerdere kleine updates', by: 'Gebouwd door', other: 'English', follow: 'Niets missen?', followText: 'Volg ons op Instagram of met een RSS-lezer, of kijk mee op GitHub.', rss: 'RSS-feed', github: 'Bouw mee op GitHub', made: 'Beelden komen uit het spel.' },
  en: { title: 'Grunn op scheuvels updates', about: 'New places, new things to do and everything we fixed in the game where you skate through Groningen.', head: 'What’s new?', play: 'Play the game', there: 'Go there in the game', small: 'Small updates', big: 'Big news', older: 'Earlier small updates', by: 'Built by', other: 'Nederlands', follow: 'Don’t miss a thing', followText: 'Follow us on Instagram or with an RSS reader, or watch along on GitHub.', rss: 'RSS feed', github: 'Build along on GitHub', made: 'Pictures are from the game.' },
};
const stop = (file, why) => { throw new Error(`updates/${file}: ${why}`); };
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Bold, links to https addresses and #12 for a pull request. Nothing else. */
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/\[([^\]]+)\]\((https:\/\/[^\s()]+)\)/g, '<a href="$2">$1</a>')
  .replace(/(?<=^|[\s(])#(\d+)/g, `<a href="${REPO}/pull/$1">#$1</a>`);
/** "(#12, #13)" at the end becomes a quiet group of links. */
const line = (s) => { const [, text, prs] = /^(.*?)\s*(\((?:#\d+(?:, )?)+\))?$/s.exec(s); return inline(text) + (prs ? ` <span class="pr">${inline(prs.slice(1, -1))}</span>` : ''); };
const isDay = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const day = (d, lang, o = { day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat(lang === 'nl' ? 'nl-NL' : 'en-GB', { ...o, timeZone: 'UTC' }).format(new Date(d));
const pair = (s) => { const [nl, en] = s.split(' | ').map((x) => x.trim()); return { nl, en: en || nl }; };

function readBig(name) {
  const file = `big/${name}`, [, date, id] = /^(\d{4}-\d\d-\d\d)-([a-z0-9-]+)\.md$/.exec(name) ?? stop(file, 'name it like 2026-12-30-fietsen.md');
  if (!isDay(date)) stop(file, 'this date does not exist');
  const [, top, body] = /^---\n(.*?)\n---\n(.*)$/s.exec(fs.readFileSync(path.join(here, file), 'utf8').replace(/\r/g, '')) ?? stop(file, 'starts with a block between two lines of ---');
  const about = Object.fromEntries(top.split('\n').filter(Boolean).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  if (!/^[\w-]+\.(webp|jpg)$/.test(about.image ?? '') || !fs.existsSync(path.join(here, 'img', about.image))) stop(file, `picture img/${about.image} is missing`);
  if (!about.alt) stop(file, 'alt is missing: say what the picture shows');
  if (about.play && !/^(\/|\?[\w=&.-]+)$/.test(about.play)) stop(file, 'play looks like ?x=140&z=-10');
  if (about.by && !/^[\w-]+(, [\w-]+)*$/.test(about.by)) stop(file, 'by is one or more GitHub names');
  const text = (part) => { const [head, ...rest] = part.trim().split('\n'); return { title: head.trim(), body: rest.join('\n').trim().split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ')) }; };
  const [nl, en] = body.trim().replace(/^# /, '').split(/^# en: /m);
  if (!nl.trim()) stop(file, 'the text is missing');
  return { date, id, ...about, alt: pair(about.alt), nl: text(nl), en: text(en ?? nl) };
}
function readSmall() {
  const days = [];
  for (const raw of fs.readFileSync(path.join(here, 'small.md'), 'utf8').replace(/<!--.*?-->/gs, '').split(/\r?\n/)) {
    const l = raw.trim(); if (!l) continue;
    if (l.startsWith('## ')) { const date = l.slice(3).trim(); if (!isDay(date)) stop('small.md', `"${l}" is not a date like ## 2026-12-30`); days.push({ date, items: [] }); }
    else if (l.startsWith('- ') && days.length) { const pr = /\s*(\((?:#\d+(?:, )?)+\))$/.exec(l)?.[1] ?? '', t = pair(l.slice(2).replace(pr, '').trim()); days.at(-1).items.push({ nl: `${t.nl} ${pr}`.trim(), en: `${t.en} ${pr}`.trim() }); }
    else stop('small.md', `cannot read this line: ${l}`);
  }
  return days.sort((a, b) => b.date.localeCompare(a.date));
}

// The name as in the game: the letters cut into the ice, two tracks skating on.
const src = fs.readFileSync(path.join(here, '../game/src/ui/logo.ts'), 'utf8');
const list = (name) => [...new RegExp(`const ${name} = \\[(.*?)\\];`, 's').exec(src)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const paths = (name) => list(name).map((d) => `<path pathLength="1" d="${d}"/>`).join('');
const logo = `<svg class="logo" viewBox="8 12 816 244" role="img" aria-label="Grunn op scheuvels" fill="none" stroke-linecap="round" stroke-linejoin="round"><g class="tracks">${paths('tracks')}</g><g class="cut">${paths('letters')}</g><g class="groove">${paths('letters')}</g><text x="195" y="243">op scheuvels</text></svg>`;
const G = list('letters')[0];

/** A stamp with the G, cancelled with the day of the update. */
const stamp = (d, lang) => `<div class="stamp" aria-hidden="true"><div class="paper"><svg viewBox="-14 0 212 200"><path d="${G}"/></svg></div>
<svg class="postmark" viewBox="0 0 150 84"><circle cx="42" cy="42" r="38"/><circle cx="42" cy="42" r="26"/><path d="M84 24q8-7 16 0t16 0 16 0 16 0M84 36q8-7 16 0t16 0 16 0 16 0M84 48q8-7 16 0t16 0 16 0 16 0M84 60q8-7 16 0t16 0 16 0 16 0"/><text x="42" y="41">${day(d, lang, { day: 'numeric' })}</text><text x="42" y="54" class="month">${esc(day(d, lang, { month: 'short' }).replace('.', '').toUpperCase())}</text></svg></div>`;
const card = (p, lang, first) => {
  const w = words[lang], t = p[lang];
  return `<article class="card${first ? ' first' : ''}" id="${p.id}">
<img src="${lang === 'en' ? '../' : ''}img/${p.image}" alt="${esc(p.alt[lang])}"${first ? '' : ' loading="lazy"'}>
<div class="text">${stamp(p.date, lang)}<p class="when"><time datetime="${p.date}">${day(p.date, lang)}</time></p><h3><a href="#${p.id}">${esc(t.title)}</a></h3>
${t.body.map((x) => `<p>${line(x)}</p>`).join('\n')}
${p.by ? `<p class="by">${w.by} ${p.by.split(', ').map((n) => `<a href="https://github.com/${n}">${n}</a>`).join(', ')}</p>` : ''}${p.play ? `<a class="there" href="${GAME}${p.play === '/' ? '' : esc(p.play)}">${p.play === '/' ? w.play : w.there}</a>` : ''}</div></article>`;
};
const days = (l, lang) => l.map((d) => `<h3><time datetime="${d.date}">${day(d.date, lang, { day: 'numeric', month: 'long' })}</time></h3><ul>${d.items.map((i) => `<li>${line(i[lang])}</li>`).join('')}</ul>`).join('\n');

function page(lang, big, small) {
  const w = words[lang], root = lang === 'en' ? '../' : '', other = lang === 'en' ? '../' : 'en/', self = SITE + (lang === 'en' ? 'en/' : '');
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; style-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1c2347">
<title>${w.title}</title>
<meta name="description" content="${w.about}">
<meta property="og:type" content="website"><meta property="og:title" content="${w.title}"><meta property="og:description" content="${w.about}"><meta property="og:url" content="${self}"><meta property="og:image" content="${SITE}img/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${self}"><link rel="alternate" hreflang="nl" href="${SITE}"><link rel="alternate" hreflang="en" href="${SITE}en/">
<link rel="alternate" type="application/atom+xml" title="${w.title}" href="${root}feed.xml">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -30 240 260"><rect x="-30" y="-20" width="240" height="240" rx="52" fill="#0d4a38"/><path d="${G}" fill="none" stroke="#fff" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/></svg>`)}">
<link rel="preload" as="font" type="font/woff2" href="${root}fonts/rethink-sans.woff2" crossorigin>
<link rel="stylesheet" href="${root}style.css">
</head>
<body>
<header><picture class="scene"><source media="(max-width: 700px)" srcset="${root}img/hero-tall.webp"><img src="${root}img/hero.webp" alt=""></picture>
<div class="wrap"><a class="lang" href="${other}" lang="${lang === 'en' ? 'nl' : 'en'}" hreflang="${lang === 'en' ? 'nl' : 'en'}">${w.other}</a>
${logo}
<h1>${w.head}</h1><p>${w.about}</p>
<nav><a class="gold" href="${GAME}">${w.play}</a><a class="line" href="#small">${w.small}</a><a class="line" href="${INSTA}">Instagram</a></nav></div></header>
<main class="wrap">
<h2 class="hide">${w.big}</h2>
${big.length ? card(big[0], lang, true) : ''}
<div class="columns"><div class="big">
${big.slice(1).map((p) => card(p, lang)).join('\n')}
</div><section class="small" id="small"><h2>${w.small}</h2>
${days(small.slice(0, DAYS), lang)}
${small.length > DAYS ? `<details><summary>${w.older}</summary>${days(small.slice(DAYS), lang)}</details>` : ''}
</section></div>
</main>
<footer class="wrap"><div><h2>${w.follow}</h2><p>${w.followText}</p></div><nav><a class="line" href="${INSTA}">Instagram</a><a class="line" href="${root}feed.xml">${w.rss}</a><a class="line" href="${REPO}">${w.github}</a></nav><p class="made">${w.made}</p></footer>
</body>
</html>
`;
}
/** One feed, in Dutch: every big update, and the small ones per day. */
function feed(big, small) {
  const entries = [...big.map((p) => ({ date: p.date, id: `${SITE}#${p.id}`, title: p.nl.title, html: p.nl.body.map((x) => `<p>${line(x)}</p>`).join('') })),
    ...small.map((d) => ({ date: d.date, id: `${SITE}#small-${d.date}`, link: `${SITE}#small`, title: `Kleine updates van ${day(d.date, 'nl')}`, html: `<ul>${d.items.map((i) => `<li>${line(i.nl)}</li>`).join('')}</ul>` }))].sort((a, b) => b.date.localeCompare(a.date));
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="nl"><title>${words.nl.title}</title><id>${SITE}</id><link href="${SITE}"/><link rel="self" href="${SITE}feed.xml"/><updated>${entries[0].date}T12:00:00Z</updated><author><name>Grunn op scheuvels</name></author>
${entries.map((e) => `<entry><title>${esc(e.title)}</title><id>${e.id}</id><link href="${e.link ?? e.id}"/><updated>${e.date}T12:00:00Z</updated><content type="html">${esc(e.html)}</content></entry>`).join('\n')}
</feed>
`;
}

// The newest file name first; on the same day the order is by name.
const big = fs.readdirSync(path.join(here, 'big')).filter((f) => f.endsWith('.md')).map(readBig).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)), small = readSmall();
if (new Set([...big.map((p) => p.id), 'small']).size !== big.length + 1) stop('big', 'two updates have the same name');
fs.mkdirSync(path.join(out, 'en'), { recursive: true });
for (const d of ['img', 'fonts']) fs.cpSync(path.join(here, d), path.join(out, d), { recursive: true });
fs.copyFileSync(path.join(here, 'style.css'), path.join(out, 'style.css'));
fs.writeFileSync(path.join(out, 'index.html'), page('nl', big, small)); fs.writeFileSync(path.join(out, 'en/index.html'), page('en', big, small)); fs.writeFileSync(path.join(out, 'feed.xml'), feed(big, small));
console.log(`updates: ${big.length} big, ${small.reduce((n, d) => n + d.items.length, 0)} small -> ${out}`);
