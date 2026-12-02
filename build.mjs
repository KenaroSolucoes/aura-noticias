// Gerador do site estático de notícias do AuraComex.
// Lê content/*.md e escreve dist/noticias/... (HTML, sitemap, RSS e noticias.json).
// Sem dependências: roda com Node 18+.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://auracomex.app';
const BASE = '/noticias';
const NOME = 'Notícias de comércio exterior | AuraComex';
const SLOGAN = 'Quem move o comex, move com Aura.';

const root = path.dirname(fileURLToPath(import.meta.url));
const contentDir = path.join(root, 'content');
const dist = path.join(root, 'dist');

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const dataBR = (d) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(d + 'T12:00:00Z'),
  );

function parse(file) {
  const raw = fs.readFileSync(path.join(contentDir, file), 'utf8').replace(/\r\n/g, '\n');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error('Sem frontmatter: ' + file);
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i < 0) continue;
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  for (const k of ['titulo', 'resumo', 'fonte', 'fonte_url', 'data', 'categoria']) {
    if (!meta[k]) throw new Error(`Campo "${k}" faltando em ${file}`);
  }
  meta.slug = file.replace(/\.md$/, '');
  meta.body = m[2].trim();
  return meta;
}

function inline(s) {
  let t = esc(s);
  t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
  return t;
}

function md(body) {
  const out = [];
  let list = null;
  const flush = () => {
    if (list) {
      out.push(`</${list}>`);
      list = null;
    }
  };
  for (const line of body.split('\n')) {
    if (!line.trim()) {
      flush();
      continue;
    }
    let m;
    if ((m = line.match(/^##\s+(.*)/))) {
      flush();
      out.push(`<h2>${inline(m[1])}</h2>`);
    } else if ((m = line.match(/^-\s+(.*)/))) {
      if (list !== 'ul') {
        flush();
        out.push('<ul>');
        list = 'ul';
      }
      out.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = line.match(/^\d+\.\s+(.*)/))) {
      if (list !== 'ol') {
        flush();
        out.push('<ol>');
        list = 'ol';
      }
      out.push(`<li>${inline(m[1])}</li>`);
    } else {
      flush();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  flush();
  return out.join('\n');
}

const CSS = `
:root{--navy:#0b1f3a;--navy2:#13315c;--cyan:#19c3e6;--bg:#f4f7fb;--ink:#14213d;--mut:#5b6b82;--line:#dbe3ee}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.65 Ubuntu,system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:#0a6fa3}
header.top{background:var(--navy);color:#fff}
header.top .in{max-width:880px;margin:0 auto;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
header.top a{color:#fff;text-decoration:none}
.brand{font-weight:700;font-size:22px;letter-spacing:.2px}
.brand span{color:var(--cyan)}
nav a{margin-left:18px;font-size:15px;opacity:.9}
main{max-width:880px;margin:0 auto;padding:28px 20px 56px}
h1{font-size:30px;line-height:1.25;margin:.2em 0 .4em;color:var(--navy)}
h2{font-size:21px;margin:1.6em 0 .4em;color:var(--navy2)}
.lead{color:var(--mut);margin:0 0 24px}
.card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:18px 20px;margin:0 0 14px}
.card h2{margin:6px 0 6px;font-size:19px}
.card h2 a{text-decoration:none;color:var(--navy)}
.card p{margin:0;color:var(--mut);font-size:15.5px}
.meta{font-size:13.5px;color:var(--mut)}
.chip{display:inline-block;background:#e3f6fb;color:#06617a;border-radius:99px;padding:1px 10px;font-size:12.5px;margin-right:8px}
article ul,article ol{padding-left:22px}
.src{background:#fff;border:1px solid var(--line);border-left:4px solid var(--cyan);border-radius:8px;padding:12px 16px;margin:28px 0;font-size:15.5px}
.cta{background:var(--navy);color:#fff;border-radius:12px;padding:22px;margin:32px 0}
.cta a.b{display:inline-block;background:var(--cyan);color:var(--navy);font-weight:700;text-decoration:none;border-radius:8px;padding:10px 18px;margin-top:10px}
.aviso{font-size:13.5px;color:var(--mut);margin-top:24px}
footer{border-top:1px solid var(--line);padding:22px 20px;text-align:center;color:var(--mut);font-size:14px}
`;

function layout({ title, desc, path: p, body, jsonld, type = 'website' }) {
  const url = SITE + p;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${url}">
<link rel="alternate" type="application/rss+xml" title="${esc(NOME)}" href="${SITE}${BASE}/rss.xml">
<meta property="og:type" content="${type}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="AuraComex">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Ubuntu:wght@400;700&display=swap" rel="stylesheet">
<style>${CSS}</style>
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
</head>
<body>
<header class="top"><div class="in">
<a class="brand" href="${SITE}">Aura<span>Comex</span></a>
<nav><a href="${BASE}/">Notícias</a><a href="${SITE}">Conheça o Aura</a></nav>
</div></header>
<main>
${body}
</main>
<footer>${esc(SLOGAN)}<br>© AuraComex, um produto Kenaro Soluções Ltda.</footer>
</body>
</html>
`;
}

const write = (rel, content) => {
  const f = path.join(dist, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
};

// ---- build ----
fs.rmSync(dist, { recursive: true, force: true });
const items = fs
  .readdirSync(contentDir)
  .filter((f) => f.endsWith('.md'))
  .map(parse)
  .sort((a, b) => (a.data === b.data ? b.slug.localeCompare(a.slug) : b.data.localeCompare(a.data)));

for (const it of items) {
  const p = `${BASE}/${it.slug}/`;
  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: it.titulo,
    description: it.resumo,
    datePublished: it.data,
    dateModified: it.data,
    inLanguage: 'pt-BR',
    articleSection: it.categoria,
    mainEntityOfPage: SITE + p,
    isBasedOn: it.fonte_url,
    author: { '@type': 'Organization', name: 'AuraComex', url: SITE },
    publisher: { '@type': 'Organization', name: 'AuraComex', url: SITE },
  };
  const body = `<article>
<p class="meta"><span class="chip">${esc(it.categoria)}</span>${esc(dataBR(it.data))}</p>
<h1>${esc(it.titulo)}</h1>
<p class="lead">${esc(it.resumo)}</p>
${md(it.body)}
<div class="src"><strong>Fonte:</strong> <a href="${esc(it.fonte_url)}" rel="noopener">${esc(it.fonte)}</a>. Confira sempre o texto original antes de agir.</div>
</article>
<div class="cta"><strong>Gerencie seus processos de importação e exportação em um só lugar.</strong><br>${esc(SLOGAN)}<br><a class="b" href="${SITE}">Conheça o AuraComex</a></div>
<p class="aviso">Conteúdo informativo, resumido pela equipe AuraComex a partir da fonte indicada. Não substitui a consulta ao texto oficial nem a orientação de um profissional habilitado.</p>
<p><a href="${BASE}/">&larr; Todas as notícias</a></p>`;
  write(`${BASE}/${it.slug}/index.html`, layout({ title: `${it.titulo} | AuraComex`, desc: it.resumo, path: p, body, jsonld, type: 'article' }));
}

const listHtml = items
  .map(
    (it) => `<div class="card">
<div class="meta"><span class="chip">${esc(it.categoria)}</span>${esc(dataBR(it.data))} · ${esc(it.fonte)}</div>
<h2><a href="${BASE}/${it.slug}/">${esc(it.titulo)}</a></h2>
<p>${esc(it.resumo)}</p>
</div>`,
  )
  .join('\n');
write(
  `${BASE}/index.html`,
  layout({
    title: NOME,
    desc: 'Notícias de comércio exterior: comunicados do Siscomex, regras de importação, Duimp, licenciamento e balança comercial, com o que muda na prática.',
    path: `${BASE}/`,
    body: `<h1>Notícias de comércio exterior</h1>
<p class="lead">Comunicados do Siscomex, regras de importação e exportação, Duimp, licenciamento e números do comércio, com o que muda na prática. Atualizado de segunda a sexta.</p>
${listHtml}
<p class="aviso">Conteúdo informativo, resumido a partir das fontes indicadas em cada notícia. Confira sempre o texto oficial.</p>`,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: NOME,
      url: `${SITE}${BASE}/`,
      inLanguage: 'pt-BR',
    },
  }),
);

const lastmod = items[0]?.data;
write(
  `${BASE}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}${BASE}/</loc><lastmod>${lastmod}</lastmod></url>
${items.map((it) => `<url><loc>${SITE}${BASE}/${it.slug}/</loc><lastmod>${it.data}</lastmod></url>`).join('\n')}
</urlset>
`,
);

write(
  `${BASE}/rss.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${esc(NOME)}</title>
<link>${SITE}${BASE}/</link>
<description>Notícias de comércio exterior com o que muda na prática.</description>
<language>pt-BR</language>
${items
  .slice(0, 30)
  .map(
    (it) => `<item><title>${esc(it.titulo)}</title><link>${SITE}${BASE}/${it.slug}/</link><guid>${SITE}${BASE}/${it.slug}/</guid><pubDate>${new Date(it.data + 'T12:00:00Z').toUTCString()}</pubDate><description>${esc(it.resumo)}</description></item>`,
  )
  .join('\n')}
</channel></rss>
`,
);

// Índice leve para o Aura (cartão "Últimas notícias").
write(
  `${BASE}/noticias.json`,
  JSON.stringify(
    {
      atualizado_em: new Date().toISOString(),
      itens: items.slice(0, 12).map((it) => ({
        titulo: it.titulo,
        resumo: it.resumo,
        fonte: it.fonte,
        data: it.data,
        categoria: it.categoria,
        url: `${BASE}/${it.slug}/`,
      })),
    },
    null,
    2,
  ),
);

write('index.html', `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${BASE}/"><link rel="canonical" href="${SITE}${BASE}/">`);

console.log(`OK: ${items.length} notícias em dist/`);
