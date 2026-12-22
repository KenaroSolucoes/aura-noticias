// Gerador do portal estático de notícias do AuraComex.
// Lê content/*.md e escreve dist/noticias/... (home paginada, categorias, busca,
// artigos, sitemap, RSS, noticias.json e search-index.json). Sem dependências: Node 18+.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://www.auracomex.app';
const BASE = '/noticias';
const NOME = 'Notícias de comércio exterior | AuraComex';
const SLOGAN = 'Quem move o comex, move com Aura.';
const EMAIL = 'contato@auracomex.app';
// Perfil do AuraComex no Instagram (ex.: 'https://www.instagram.com/usuario/'). Vazio = links não aparecem.
const INSTAGRAM = 'https://www.instagram.com/auracomex/';
const PER = 10; // notícias por página na home

const root = path.dirname(fileURLToPath(import.meta.url));
const contentDir = path.join(root, 'content');
const dist = path.join(root, 'dist');

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const dataBR = (d) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(d + 'T12:00:00Z'),
  );

// ---------- leitura do conteúdo ----------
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
  meta.cat = slugify(meta.categoria);
  meta.body = m[2].trim();
  meta.atos = (meta.atos || '').split(';').map((a) => a.trim()).filter(Boolean);
  meta.mod = meta.atualizado || meta.data;
  return meta;
}

function inline(s) {
  let t = esc(s);
  t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
  t = t.replace(/\[([^\]]+)\]\((\/noticias\/[^)\s]*)\)/g, '<a href="$2">$1</a>');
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
    if ((m = line.match(/^###\s+(.*)/))) {
      flush();
      out.push(`<h3>${inline(m[1])}</h3>`);
    } else if ((m = line.match(/^##\s+(.*)/))) {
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

// ---------- capas geradas (sem fotos de terceiros) ----------
const COVERS = {
  licenciamento: ['#0e2b36', '#1b5fa8', 'doc'],
  duimp: ['#0e2b36', '#17708f', 'docs'],
  'regimes-aduaneiros': ['#163a47', '#1b5fa8', 'house'],
  'balanca-comercial': ['#0e2b36', '#2c7a58', 'bars'],
  portos: ['#0e2b36', '#1b5fa8', 'ship'],
  frete: ['#163a47', '#1b5fa8', 'box'],
  tributacao: ['#0e2b36', '#b4452b', 'pct'],
  'acordos-comerciais': ['#0e2b36', '#17708f', 'globe'],
};
const GLYPH = {
  doc: '<path d="M24 10h36l16 16v64H24z"/><path d="M60 10v16h16"/><path d="M36 48h28M36 60h28M36 72h18"/>',
  docs: '<path d="M34 8h30l14 14v52H34z"/><path d="M64 8v14h14"/><path d="M22 22v68h44"/><path d="M44 44h24M44 56h24"/>',
  house: '<path d="M10 44 50 14l40 30"/><path d="M18 40v46h64V40"/><path d="M40 86V58h20v28"/>',
  bars: '<path d="M14 88h74"/><path d="M24 88V56M44 88V36M64 88V48M84 88V22"/>',
  ship: '<path d="M8 62h84l-12 22H22z"/><path d="M26 62V44h16v18M46 62V36h16v26M66 62V48h12v14"/>',
  box: '<rect x="12" y="26" width="76" height="52" rx="3"/><path d="M28 26v52M44 26v52M60 26v52M76 26v52"/>',
  pct: '<circle cx="30" cy="30" r="10"/><circle cx="70" cy="70" r="10"/><path d="M78 20 22 80"/>',
  globe: '<circle cx="50" cy="50" r="38"/><path d="M12 50h76"/><ellipse cx="50" cy="50" rx="18" ry="38"/><path d="M20 30q30 10 60 0M20 70q30-10 60 0"/>',
};
// Fotos reais: Pexels (licença livre, uso comercial, sem crédito obrigatório). IDs de fotos.
// Escolha por tema: lê título + resumo + categoria. Sem tema claro, usa foto neutra (globo/mapa).
const THEMES = [
  { nome: 'porto', ids: [6595779, 36652835, 34168857],
    re: /\b(porto|portuari|terminal|conteiner|navio|maritim|cabotagem|antaq|santos|paranagua|tecon|frete maritimo)/ },
  { nome: 'armazem', ids: [30625283, 34221998],
    re: /\b(armazem|armazens|recinto|recintos|entreposto|deposito alfandegado|drawback|reporto|recof|admissao temporaria|zona franca|redex|estoque)/ },
  { nome: 'financeiro', ids: [7545311, 8296953],
    re: /\b(tribut|imposto|icms|pis|cofins|ipi|aliquota|cambio|cambial|pagamento|taxa|antidumping|multa|custo|valor aduaneiro)/ },
  { nome: 'documentos', ids: [5520296, 5273559, 8085931],
    re: /\b(licenc|lpco|duimp|di\b|anuencia|inmetro|anvisa|ibama|portaria|instrucao normativa|siscomex|ncm|atributo|habilita|certificad|declaracao|procedimento)/ },
  { nome: 'mundo', ids: [8828607, 8828605, 19342693],
    re: /\b(balanca|exporta|importa|acordo|mercosul|tarifa externa|pais|paises|mercado externo|superavit|deficit|comercio exterior)/ },
];
const NEUTRO = [19342693, 8828607]; // globo/mapa: tema geral de comex, sem aludir a outra área
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const pexels = (id, w = 800) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
function hash(k) { let h = 0; for (const c of String(k || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
// frontmatter `imagem: <id Pexels>` manda; senão tema por palavras; senão neutra.
function photoFor(it) {
  if (it.imagem) return Number(it.imagem);
  const txt = norm(`${it.titulo} ${it.resumo} ${it.categoria}`);
  const t = THEMES.find((x) => x.re.test(txt));
  const list = t ? t.ids : NEUTRO;
  return list[hash(it.slug) % list.length];
}
// foto por cima da capa SVG; se a foto falhar, some e a capa SVG aparece
function cover(cat, label, id, alt) {
  const svg = coverSvg(cat, label);
  if (!id) return svg;
  return svg + `<img class="ph" src="${pexels(id)}" alt="${esc(alt || label)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`;
}
let coverN = 0;
function coverSvg(cat, label) {
  const [a, b, g] = COVERS[cat] || ['#0b1f3a', '#13315c', 'globe'];
  const id = 'g' + ++coverN;
  return `<svg class="cv" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(label)}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="640" height="360" fill="url(#${id})"/><circle cx="560" cy="50" r="150" fill="#fff" opacity=".06"/><circle cx="80" cy="330" r="130" fill="#fff" opacity=".05"/><g transform="translate(250 90) scale(1.4)" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" opacity=".92">${GLYPH[g]}</g></svg>`;
}

// ---------- visual ----------
const CSS = `
:root{--navy:#0e2b36;--navy2:#163a47;--cyan:#f2b01e;--azul:#1b5fa8;--bg:#f8faf9;--nevoa:#eaefed;--ink:#0e2b36;--mut:#46606a;--line:#c3cfcc;--w:1140px;--disp:"Big Shoulders Display","Arial Narrow",Impact,sans-serif;--corpo:"Public Sans",system-ui,-apple-system,"Segoe UI",sans-serif}
*{box-sizing:border-box}
body{margin:0;background:var(--nevoa);color:var(--ink);font:16px/1.6 var(--corpo);-webkit-font-smoothing:antialiased}
a{color:var(--azul)}
a:focus-visible{outline:3px solid var(--azul);outline-offset:2px}
.wrap{max-width:var(--w);margin:0 auto;padding:0 20px}
.ticker{display:none;border-bottom:1px solid var(--line);font-size:13px;background:#fff}.ticker.on{display:block}
.ticker .wrap{display:flex;gap:0;min-height:36px;align-items:center;flex-wrap:wrap}
.tk{padding:6px 18px 6px 0;margin-right:18px;border-right:1px solid var(--line);white-space:nowrap}
.tk:last-child{border:0}
.tk b{font-size:12px;letter-spacing:.3px;margin-right:6px}
.pill{font-style:normal;background:var(--navy2);color:#fff;border-radius:99px;padding:1px 9px;font-size:11.5px;margin:0 4px 0 6px}
.tk small{color:var(--mut);margin-left:6px}
.bar2{border-bottom:1px solid var(--line);background:#fff}
.logo{background:#fff;border-bottom:1px solid var(--line);margin:0 0 0;}
.bar2 .wrap{display:flex;justify-content:flex-end;align-items:center;gap:10px;padding-top:10px;padding-bottom:10px}
.bar2 a{font-size:11.5px;letter-spacing:.4px;text-transform:uppercase;text-decoration:none;padding:7px 14px;border-radius:3px}
.bar2 a.c{background:var(--nevoa);color:var(--ink)}
.bar2 a.p{background:var(--cyan);color:var(--navy);font-weight:700}
.logo{padding:22px 0 18px}
.logo a{text-decoration:none;display:inline-flex;align-items:center;gap:16px;color:var(--navy)}
.logo .em{width:76px;height:76px;overflow:hidden;flex:none;border-radius:50%}
.logo .em img{display:block;width:166px;height:166px;max-width:none;margin:-8px 0 0 -45px}
.logo .t1{font:800 44px/1 var(--disp);letter-spacing:.2px;display:block;color:var(--azul);text-transform:uppercase}
.logo .t1 span{color:#6b7f87;text-transform:none;font-weight:700}
.logo .t1 em{font-style:normal;color:var(--navy);margin-left:10px}
.logo .t2{font-size:15px;color:var(--mut);display:block;margin-top:6px}
nav.menu{background:var(--navy)}
nav.menu .wrap{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
nav.menu ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap}
nav.menu li a{display:block;color:#fff;text-decoration:none;font-size:14.5px;font-weight:600;padding:16px 16px}
nav.menu li a:hover,nav.menu li a.on{color:var(--cyan)}
.sf{display:flex}
.sf input{border:0;background:#163a47;color:#fff;padding:10px 14px;border-radius:4px 0 0 4px;font:inherit;font-size:14px;min-width:0;width:100%}
.sf input::placeholder{color:#a3b8bf}
.sf button{border:0;background:var(--cyan);color:var(--navy);padding:0 14px;border-radius:0 4px 4px 0;cursor:pointer;display:grid;place-items:center}
.sf button svg{width:18px;height:18px}
nav.menu .sf{width:260px;margin:8px 0}
.layout{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:44px;padding-top:30px;padding-bottom:56px}
@media(max-width:900px){.layout{grid-template-columns:1fr}}
.sec{font:800 24px/1.1 var(--disp);letter-spacing:.3px;text-transform:uppercase;margin:0 0 22px;padding-bottom:12px;border-bottom:1px solid var(--line);position:relative}
.sec::after{content:"";position:absolute;left:0;bottom:-1px;width:32px;height:3px;background:var(--cyan)}
.post{display:grid;grid-template-columns:340px 1fr;gap:26px;margin:0 0 34px}
@media(max-width:640px){.post{grid-template-columns:1fr;gap:14px}}
.th{position:relative;display:block;aspect-ratio:16/10;overflow:hidden;border-radius:2px;background:var(--navy)}
.cv{width:100%;height:100%;display:block}
.cr{font-size:12px;color:var(--mut);margin:-18px 0 20px}
.ph{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.bd{position:absolute;left:0;top:14px;background:var(--cyan);color:var(--navy);font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;padding:4px 12px}
.post h2{font:800 34px/1.05 var(--disp);margin:0 0 10px}
.post h2 a{color:var(--navy);text-decoration:none}
.post h2 a:hover{color:var(--azul)}
.by{font-size:11.5px;letter-spacing:.3px;text-transform:uppercase;color:var(--mut);margin:0 0 12px}
.by b{color:var(--azul)}
.ex{color:var(--mut);font-size:15px;margin:0 0 14px}
.rm{display:inline-block;border:1px solid var(--line);color:var(--ink);text-decoration:none;font-size:11.5px;letter-spacing:.4px;text-transform:uppercase;padding:9px 18px}
.rm:hover{border-color:var(--cyan)}
.pager{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 0}
.pager a,.pager span{border:1px solid var(--line);padding:8px 14px;font-size:14px;text-decoration:none;color:var(--ink)}
.pager .cur{background:var(--navy);color:#fff;border-color:var(--navy)}
.side .w{margin:0 0 38px}
.side .sec{font-size:21px}
.side .sf input{background:#fff;border:1px solid var(--line);color:var(--ink)}
.side .sf input::placeholder{color:#6f8790}
.side p{font-size:14.5px;color:var(--mut);margin:0}
.rank{list-style:none;margin:0;padding:0}
.rank li{display:flex;gap:14px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--line)}
.rank li:last-child{border:0}
.rank .n{flex:none;width:36px;height:36px;border-radius:50%;background:#dde6e3;display:grid;place-items:center;font-style:italic;font-size:15px;color:var(--mut)}
.rank a{color:var(--ink);text-decoration:none;font-size:14.5px;line-height:1.4}
.rank a:hover{color:var(--azul)}
.top1 .th{aspect-ratio:16/8;margin-bottom:12px}
.top1 a.tt{font:800 24px/1.1 var(--disp);color:var(--navy);text-decoration:none}
.cats{list-style:none;margin:0;padding:0}
.cats li{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line);font-size:14px}
.cats a{color:var(--navy);font-weight:700;text-transform:uppercase;text-decoration:none;font-size:13.5px}
.cats span{color:var(--mut)}
.box{background:var(--navy);color:#fff;border-radius:10px;padding:22px}
.box a.b{display:inline-block;background:var(--cyan);color:var(--navy);font-weight:700;text-decoration:none;border-radius:6px;padding:10px 18px;margin-top:12px}
.crumb{font-size:13px;color:var(--mut);margin:0 0 14px}
.crumb a{color:var(--mut)}
article.a h1{font:800 52px/1.02 var(--disp);margin:.1em 0 .3em;color:var(--navy)}
article.a .lead{font-size:19px;color:var(--mut);margin:0 0 22px}
article.a .th{aspect-ratio:16/8;margin:0 0 26px}
article.a h2{font:800 32px/1.05 var(--disp);margin:1.5em 0 .35em;color:var(--navy)}
article.a ul,article.a ol{padding-left:22px}
.src{border:1px solid var(--line);border-left:4px solid var(--cyan);border-radius:6px;padding:12px 16px;margin:28px 0;font-size:15px;background:var(--bg)}
.share{display:flex;gap:10px;flex-wrap:wrap;margin:22px 0}
.share a{background:#dde6e3;color:var(--ink);text-decoration:none;font-size:13px;padding:8px 14px;border-radius:4px}
.aviso{font-size:13px;color:var(--mut);margin:22px 0}
article.a h3{font:700 19px/1.3 var(--corpo);margin:1.3em 0 .2em;color:var(--navy)}
.cta{margin:28px 0}
.cta p{margin:0}
.share button{background:#dde6e3;color:var(--ink);border:0;font:inherit;font-size:13px;padding:8px 14px;border-radius:4px;cursor:pointer}
.atos{font-size:13.5px;color:var(--mut)}
.lista{list-style:none;padding:0}
.lista li{padding:12px 0;border-bottom:1px solid var(--line)}
.rel{margin-top:34px}
.rel .post{margin-bottom:22px}
@media(max-width:560px){.logo a{gap:10px}.logo .em{width:56px;height:56px}.logo .em img{width:122px;height:122px;margin:-6px 0 0 -33px}.logo .t1{font-size:28px}.logo .t1 em{margin-left:6px}.logo .t2{font-size:13px}.logo a>span:last-child{min-width:0}}
footer{background:var(--navy);color:#cbd6e6;padding:34px 0;font-size:14px}
footer .wrap{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}
footer a{color:#fff}
`;

const SEARCH_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';

const LOGO_SVG =
  '<svg viewBox="0 0 48 48" fill="none" stroke="#19c3e6" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="18"/><path d="M6 24h36"/><ellipse cx="24" cy="24" rx="8" ry="18"/><path d="M10 14q14 6 28 0M10 34q14-6 28 0"/></svg>';

// Cotação PTAX (Banco Central) carregada no navegador; se falhar, a barra fica escondida.
const TICKER_JS = String.raw`(function(){
function f(d){var m=('0'+(d.getMonth()+1)).slice(-2),x=('0'+d.getDate()).slice(-2);return m+'-'+x+'-'+d.getFullYear()}
var e=new Date(),s=new Date(e.getTime()-10*864e5);
var base='https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/';
var q='&$orderby=dataHoraCotacao%20desc&$top=1&$format=json';
function br(n){return 'R$ '+Number(n).toFixed(4).replace('.',',')}
function go(url,id){fetch(url).then(function(r){return r.json()}).then(function(j){
var v=j.value&&j.value[0];if(!v)return;
document.getElementById(id+'-v').textContent=br(v.cotacaoVenda);
document.getElementById(id+'-c').textContent=br(v.cotacaoCompra);
document.getElementById(id).hidden=false;document.querySelector('.ticker').className='ticker on';
}).catch(function(){})}
var ini="@dataInicial='"+f(s)+"'&@dataFinalCotacao='"+f(e)+"'";
go(base+'CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?'+ini+q,'usd');
go(base+"CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@moeda='EUR'&"+ini+q,'eur');
})();`;

let ALL = []; // preenchido no build
let CATS = []; // [{cat, nome, n}]

function head({ active }) {
  const menu = [
    `<li><a href="${BASE}/"${active === 'home' ? ' class="on"' : ''}>Home</a></li>`,
    ...CATS.map(
      (c) => `<li><a href="${BASE}/categoria/${c.cat}/"${active === c.cat ? ' class="on"' : ''}>${esc(c.nome)}</a></li>`,
    ),
  ].join('');
  return `<div class="ticker"><div class="wrap">
<span class="tk" id="usd" hidden><b>DÓLAR (PTAX)</b><i class="pill">Venda</i><span id="usd-v"></span><i class="pill">Compra</i><span id="usd-c"></span></span>
<span class="tk" id="eur" hidden><b>EURO (PTAX)</b><i class="pill">Venda</i><span id="eur-v"></span><i class="pill">Compra</i><span id="eur-c"></span></span>
</div></div>
<div class="bar2"><div class="wrap"><a class="c" href="mailto:${EMAIL}">Contato</a>${INSTAGRAM ? `<a class="c" href="${INSTAGRAM}" rel="noopener">Instagram</a>` : ''}<a class="p" href="${SITE}">Conheça o AuraComex</a></div></div>
<div class="logo"><div class="wrap"><a href="${BASE}/"><span class="em"><img src="https://pqiuxojgjmqhdajdhgqk.supabase.co/storage/v1/object/public/company-logos/platform/logo-light.png" alt="" width="166" height="166"></span><span><span class="t1">Aura<span> comex</span><em>Notícias</em></span><span class="t2">Comércio exterior, com o que muda na prática</span></span></a></div></div>
<nav class="menu"><div class="wrap"><ul>${menu}</ul>
<form class="sf" action="${BASE}/busca/" method="get" role="search"><input type="search" name="q" placeholder="Buscar…" aria-label="Buscar notícias"><button type="submit" aria-label="Buscar">${SEARCH_SVG}</button></form>
</div></nav>`;
}

function card(it) {
  const url = `${BASE}/${it.slug}/`;
  return `<article class="post">
<a class="th" href="${url}" tabindex="-1" aria-hidden="true">${cover(it.cat, it.categoria, photoFor(it), it.titulo)}<span class="bd">${esc(it.categoria)}</span></a>
<div class="tx">
<h2><a href="${url}">${esc(it.titulo)}</a></h2>
<p class="by">Por <b>Equipe AuraComex</b> · ${esc(dataBR(it.data))} · Fonte: ${esc(it.fonte)}</p>
<p class="ex">${esc(it.resumo)}</p>
<a class="rm" href="${url}">Leia mais</a>
</div>
</article>`;
}

function sidebar() {
  const top = ALL.slice(0, 5);
  const first = top[0];
  const rankFirst = first
    ? `<li class="top1" style="display:block;border:0;padding:0 0 14px"><a class="th" href="${BASE}/${first.slug}/" tabindex="-1" aria-hidden="true">${cover(first.cat, first.categoria, photoFor(first))}<span class="bd">${esc(first.categoria)}</span></a><a class="tt" href="${BASE}/${first.slug}/">${esc(first.titulo)}</a></li>`
    : '';
  const rest = top
    .slice(1)
    .map(
      (it, i) =>
        `<li><span class="n">0${i + 2}</span><a href="${BASE}/${it.slug}/">${esc(it.titulo)}</a></li>`,
    )
    .join('');
  return `<aside class="side">
<section class="w"><h3 class="sec">Pesquisar</h3><form class="sf" action="${BASE}/busca/" method="get" role="search"><input type="search" name="q" placeholder="Buscar notícias…" aria-label="Buscar notícias"><button type="submit" aria-label="Buscar">${SEARCH_SVG}</button></form></section>
<section class="w"><h3 class="sec">Quem somos</h3><p>Notícias de comércio exterior com o que muda na prática, de segunda a sexta. Resumimos comunicados do Siscomex, regras de importação e exportação, Duimp, licenciamento e números do comércio, sempre com link para a fonte oficial. Um serviço do AuraComex, o sistema de gestão de frete e comex da Kenaro.</p></section>
<section class="w"><h3 class="sec">Em destaque</h3><ul class="rank">${rankFirst}${rest}</ul></section>
<section class="w"><h3 class="sec">Atos citados</h3><p><a href="${BASE}/atos/">Resoluções, portarias, decretos e comunicados já noticiados</a></p></section>
<section class="w"><h3 class="sec">Categorias</h3><ul class="cats">${CATS.map((c) => `<li><a href="${BASE}/categoria/${c.cat}/">${esc(c.nome)}</a><span>(${c.n})</span></li>`).join('')}</ul></section>
<section class="w box"><strong>Seus processos de importação e exportação em um só lugar.</strong><br>${esc(SLOGAN)}<br><a class="b" href="${SITE}">Conheça o AuraComex</a></section>
</aside>`;
}

function trimDesc(d, max = 155) { d = String(d || '').trim(); if (d.length <= max) return d; const c = d.slice(0, max - 1); return c.slice(0, c.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '') + '…'; }
const OG_DEFAULT = 'https://pqiuxojgjmqhdajdhgqk.supabase.co/storage/v1/object/public/company-logos/platform/logo-light.png';
function page({ title, desc, path: p, main, jsonld, type = 'website', active = 'home', noindex = false, extraHead = '', script = '', image = '' }) {
  const url = SITE + p;
  const ogImg = image || OG_DEFAULT;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(trimDesc(desc))}">
<meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large'}">
<link rel="canonical" href="${url}">
<link rel="alternate" type="application/rss+xml" title="${esc(NOME)}" href="${SITE}${BASE}/rss.xml">
<meta property="og:type" content="${type}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="AuraComex Notícias">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${esc(ogImg)}">
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(ogImg)}">
<meta name="theme-color" content="#0e2b36">
<link rel="icon" type="image/png" sizes="32x32" href="https://auracomex.app/favicon-32x32.png">
<link rel="apple-touch-icon" href="https://auracomex.app/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800&family=Public+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap" rel="stylesheet">
<style>${CSS}</style>
${extraHead}
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
</head>
<body>
${head({ active })}
<div class="wrap layout">
<main>
${main}
</main>
${sidebar()}
</div>
<footer><div class="wrap"><div><strong>AuraComex Notícias</strong><br>${esc(SLOGAN)}</div><div>© AuraComex, um produto Kenaro Soluções Ltda.<br><a href="${SITE}">auracomex.app</a> · <a href="${BASE}/rss.xml">RSS</a>${INSTAGRAM ? ` · <a href="${INSTAGRAM}" rel="noopener">Instagram</a>` : ''} · <a href="mailto:${EMAIL}">${EMAIL}</a></div></div></footer>
<script>${TICKER_JS}</script>
<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>
<script defer src="/_vercel/insights/script.js"></script>
${script}
</body>
</html>
`;
}

const write = (rel, content) => {
  const f = path.join(dist, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
};

function pager(cur, total, hrefOf) {
  if (total < 2) return '';
  const parts = [];
  if (cur > 1) parts.push(`<a href="${hrefOf(cur - 1)}" rel="prev">&larr; Anteriores</a>`);
  for (let n = 1; n <= total; n++) parts.push(n === cur ? `<span class="cur">${n}</span>` : `<a href="${hrefOf(n)}">${n}</a>`);
  if (cur < total) parts.push(`<a href="${hrefOf(cur + 1)}" rel="next">Próximas &rarr;</a>`);
  return `<nav class="pager" aria-label="Paginação">${parts.join('')}</nav>`;
}

// ---------- build ----------
fs.rmSync(dist, { recursive: true, force: true });
ALL = fs
  .readdirSync(contentDir)
  .filter((f) => f.endsWith('.md'))
  .map(parse)
  .sort((a, b) => (a.data === b.data ? b.slug.localeCompare(a.slug) : b.data.localeCompare(a.data)));

const catMap = new Map();
for (const it of ALL) {
  const c = catMap.get(it.cat) || { cat: it.cat, nome: it.categoria, n: 0 };
  c.n++;
  catMap.set(it.cat, c);
}
CATS = [...catMap.values()].sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR'));

// Home paginada
const totalPages = Math.max(1, Math.ceil(ALL.length / PER));
const homeHref = (n) => (n === 1 ? `${BASE}/` : `${BASE}/pagina/${n}/`);
for (let n = 1; n <= totalPages; n++) {
  const slice = ALL.slice((n - 1) * PER, n * PER);
  write(
    n === 1 ? `${BASE}/index.html` : `${BASE}/pagina/${n}/index.html`,
    page({
      title: n === 1 ? NOME : `Notícias, página ${n} | AuraComex`,
      desc: 'Notícias de comércio exterior: comunicados do Siscomex, regras de importação, Duimp, licenciamento e balança comercial, com o que muda na prática.',
      path: homeHref(n),
      active: 'home',
      main: `<h1 class="sec">Últimos posts</h1>
${slice.map(card).join('\n')}
${pager(n, totalPages, homeHref)}`,
      jsonld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: NOME, url: SITE + homeHref(n), inLanguage: 'pt-BR' },
    }),
  );
}

// Categorias
for (const c of CATS) {
  const list = ALL.filter((i) => i.cat === c.cat);
  write(
    `${BASE}/categoria/${c.cat}/index.html`,
    page({
      title: `${c.nome}: notícias de comércio exterior | AuraComex`,
      desc: `Notícias de ${c.nome.toLowerCase()} no comércio exterior, com o que muda na prática.`,
      path: `${BASE}/categoria/${c.cat}/`,
      active: c.cat,
      main: `<h1 class="sec">${esc(c.nome)}</h1>
${list.map(card).join('\n')}`,
    }),
  );
}

// Chamada para o AuraComex conforme o assunto da notícia
const CTAS = {
  tributacao: 'Mudou o tributo? No AuraComex você organiza a estimativa de custo e as taxas de cada processo de importação.',
  'balanca-comercial': 'Com o volume em alta, centralize cotações e embarques em um só lugar no AuraComex.',
  frete: 'Frete oscilando? No AuraComex suas cotações saem organizadas e com apresentação profissional.',
  duimp: 'No AuraComex o embarque fica centralizado, com documentos e andamento de cada processo.',
  licenciamento: 'Acompanhe cada processo com documentos e status em um só lugar no AuraComex.',
};
const CTA_PADRAO = 'O AuraComex centraliza seu embarque, da cotação à entrega ao importador.';

// Atos (frontmatter `atos:`)
const ATOS = new Map();
for (const it of ALL) for (const a of it.atos) {
  const k = slugify(a);
  if (!ATOS.has(k)) ATOS.set(k, { nome: a, k, itens: [] });
  ATOS.get(k).itens.push(it);
}
// Página própria só com 2 ou mais notícias, para não criar página fina
const atoHref = (a) => (ATOS.get(slugify(a)).itens.length > 1 ? `${BASE}/ato/${slugify(a)}/` : `${BASE}/atos/#${slugify(a)}`);

const palavras = (it) => new Set(norm(it.titulo).split(/[^a-z0-9]+/).filter((w) => w.length > 4));
const ncms = (it) => new Set(it.body.match(/\b\d{4}\.\d{2}\.\d{2}\b/g) || []);
const emComum = (a, b) => [...a].filter((x) => b.has(x)).length;
function relacionadas(it) {
  const at = new Set(it.atos), pw = palavras(it), nc = ncms(it);
  return ALL.filter((x) => x.slug !== it.slug)
    .map((x, i) => ({ x, i, s: 10 * emComum(at, new Set(x.atos)) + 5 * emComum(nc, ncms(x)) + 2 * emComum(pw, palavras(x)) + (x.cat === it.cat ? 3 : 0) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, 3)
    .map((r) => r.x);
}

// Artigos
for (const it of ALL) {
  const p = `${BASE}/${it.slug}/`;
  const rel = relacionadas(it);
  const shareUrl = encodeURIComponent(SITE + p);
  const shareTxt = encodeURIComponent(it.titulo);
  const jsonld = [
    {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: it.titulo,
      description: it.resumo,
      image: [pexels(photoFor(it), 1200)],
      datePublished: it.data,
      dateModified: it.mod,
      inLanguage: 'pt-BR',
      articleSection: it.categoria,
      mainEntityOfPage: SITE + p,
      isBasedOn: it.fonte_url,
      author: { '@type': 'Organization', name: 'AuraComex', url: SITE },
      publisher: { '@type': 'Organization', name: 'AuraComex', url: SITE },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Notícias', item: `${SITE}${BASE}/` },
        { '@type': 'ListItem', position: 2, name: it.categoria, item: `${SITE}${BASE}/categoria/${it.cat}/` },
        { '@type': 'ListItem', position: 3, name: it.titulo, item: SITE + p },
      ],
    },
  ];
  write(
    `${BASE}/${it.slug}/index.html`,
    page({
      title: it.titulo.length + 12 <= 66 ? `${it.titulo} | AuraComex` : it.titulo,
      desc: it.resumo,
      path: p,
      type: 'article',
      active: it.cat,
      image: pexels(photoFor(it), 1200),
      extraHead: `<meta property="article:published_time" content="${it.data}">\n<meta property="article:section" content="${esc(it.categoria)}">\n<meta property="article:modified_time" content="${it.mod}">`,
      jsonld,
      main: `<p class="crumb"><a href="${BASE}/">Notícias</a> &rsaquo; <a href="${BASE}/categoria/${it.cat}/">${esc(it.categoria)}</a></p>
<article class="a">
<h1>${esc(it.titulo)}</h1>
<p class="by">Por <b>Equipe AuraComex</b> · ${esc(dataBR(it.data))}${it.atualizado ? ` · <b>Atualizado em ${esc(dataBR(it.atualizado))}</b>` : ''} · Fonte: ${esc(it.fonte)}</p>
<div class="th">${cover(it.cat, it.categoria, photoFor(it), it.titulo)}<span class="bd">${esc(it.categoria)}</span></div>
<p class="cr">Imagem ilustrativa, de banco de imagens livre (<a href="https://www.pexels.com/" rel="noopener">Pexels</a>).</p>
<p class="lead">${esc(it.resumo)}</p>
${md(it.body)}
<div class="src"><strong>Fonte:</strong> <a href="${esc(it.fonte_url)}" rel="noopener">${esc(it.fonte)}</a>. Confira sempre o texto original antes de agir.</div>
${it.atos.length ? `<p class="atos">Atos citados: ${it.atos.map((a) => `<a href="${atoHref(a)}">${esc(a)}</a>`).join(' · ')}</p>` : ''}
<div class="box cta"><p><strong>${esc(CTAS[it.cat] || CTA_PADRAO)}</strong></p><a class="b" href="${SITE}">Conheça o AuraComex</a></div>
<div class="share"><a href="https://wa.me/?text=${shareTxt}%20${shareUrl}" rel="noopener">Enviar no WhatsApp</a><a href="https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}" rel="noopener">Compartilhar no LinkedIn</a><button type="button" onclick="var b=this;navigator.clipboard.writeText('${SITE + p}').then(function(){b.textContent='Link copiado'})">Copiar link</button>${INSTAGRAM ? `<a href="${INSTAGRAM}" rel="noopener">Siga o AuraComex no Instagram</a>` : ''}</div>
<p class="aviso">Conteúdo informativo, resumido pela equipe AuraComex a partir da fonte indicada. Não substitui a consulta ao texto oficial nem a orientação de um profissional habilitado.</p>
</article>
${rel.length ? `<section class="rel"><h2 class="sec">Leia também</h2>${rel.map(card).join('\n')}</section>` : ''}`,
    }),
  );
}

// Índice de atos e página por ato
const listaNoticias = (itens) => itens.map((it) => `<a href="${BASE}/${it.slug}/">${esc(it.titulo)}</a> <small>(${esc(dataBR(it.data))})</small>`).join('<br>');
const atosOrd = [...ATOS.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
write(
  `${BASE}/atos/index.html`,
  page({
    title: 'Resoluções Gecex, portarias e comunicados | AuraComex',
    desc: 'Índice das Resoluções Gecex, portarias, decretos e comunicados do Siscomex noticiados pelo AuraComex, com link para cada notícia.',
    path: `${BASE}/atos/`,
    active: '',
    main: `<h1 class="sec">Atos citados nas notícias</h1>
<ul class="lista">${atosOrd.map((a) => `<li id="${a.k}"><strong>${esc(a.nome)}</strong><br>${listaNoticias(a.itens)}</li>`).join('\n')}</ul>`,
  }),
);
const atosComPagina = atosOrd.filter((a) => a.itens.length > 1);
for (const a of atosComPagina) {
  write(
    `${BASE}/ato/${a.k}/index.html`,
    page({
      title: `${a.nome}: o que foi noticiado | AuraComex`,
      desc: `${a.nome}: notícias e o que muda na prática no comércio exterior.`,
      path: `${BASE}/ato/${a.k}/`,
      active: '',
      main: `<h1 class="sec">${esc(a.nome)}</h1>\n${a.itens.map(card).join('\n')}`,
    }),
  );
}

// Busca (no navegador, sobre search-index.json)
const SEARCH_JS = String.raw`(function(){
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function norm(s){return s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase()}
var p=new URLSearchParams(location.search).get('q')||'';
var inp=document.getElementById('q');inp.value=p;
var out=document.getElementById('res');
var terms=norm(p).split(/\s+/).filter(Boolean);
if(!terms.length){out.innerHTML='<p>Digite um termo para buscar.</p>';return}
fetch('/noticias/search-index.json').then(function(r){return r.json()}).then(function(list){
var hits=list.filter(function(x){var t=norm(x.titulo+' '+x.resumo+' '+x.categoria+' '+x.atos);return terms.every(function(w){return t.indexOf(w)>-1})});
out.innerHTML=hits.length?hits.map(function(x){return '<article class="post" style="display:block"><h2><a href="'+esc(x.url)+'">'+esc(x.titulo)+'</a></h2><p class="by">'+esc(x.categoria)+' · '+esc(x.data_fmt)+'</p><p class="ex">'+esc(x.resumo)+'</p></article>'}).join(''):'<p>Nada encontrado para "'+esc(p)+'".</p>';
}).catch(function(){out.innerHTML='<p>Não foi possível carregar a busca agora.</p>'});
})();`;
write(
  `${BASE}/busca/index.html`,
  page({
    title: 'Buscar notícias | AuraComex',
    desc: 'Busque notícias de comércio exterior no AuraComex.',
    path: `${BASE}/busca/`,
    noindex: true,
    active: '',
    main: `<h1 class="sec">Buscar notícias</h1>
<form class="sf" action="${BASE}/busca/" method="get" role="search" style="margin-bottom:26px"><input id="q" type="search" name="q" style="background:#fff;border:1px solid var(--line);color:var(--ink)" placeholder="Buscar notícias…" aria-label="Buscar"><button type="submit" aria-label="Buscar">${SEARCH_SVG}</button></form>
<div id="res"></div>`,
    script: `<script>${SEARCH_JS}</script>`,
  }),
);
write(
  `${BASE}/search-index.json`,
  JSON.stringify(
    ALL.map((it) => ({ titulo: it.titulo, resumo: it.resumo, categoria: it.categoria, atos: it.atos.join(' '), data: it.data, data_fmt: dataBR(it.data), url: `${BASE}/${it.slug}/` })),
  ),
);

// Sitemap, RSS e índice para o Aura
const lastmod = ALL.map((i) => i.mod).sort().pop();
const urls = [
  { loc: `${SITE}${BASE}/`, lastmod },
  ...Array.from({ length: totalPages - 1 }, (_, i) => ({ loc: `${SITE}${homeHref(i + 2)}`, lastmod })),
  ...CATS.map((c) => ({ loc: `${SITE}${BASE}/categoria/${c.cat}/`, lastmod: ALL.find((i) => i.cat === c.cat).data })),
  { loc: `${SITE}${BASE}/atos/`, lastmod },
  ...atosComPagina.map((a) => ({ loc: `${SITE}${BASE}/ato/${a.k}/`, lastmod })),
  ...ALL.map((it) => ({ loc: `${SITE}${BASE}/${it.slug}/`, lastmod: it.mod })),
];
write(
  `${BASE}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod></url>`).join('\n')}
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
${ALL.slice(0, 30)
  .map(
    (it) => `<item><title>${esc(it.titulo)}</title><link>${SITE}${BASE}/${it.slug}/</link><guid>${SITE}${BASE}/${it.slug}/</guid><pubDate>${new Date(it.data + 'T12:00:00Z').toUTCString()}</pubDate><category>${esc(it.categoria)}</category><description>${esc(it.resumo)}</description></item>`,
  )
  .join('\n')}
</channel></rss>
`,
);
write(
  `${BASE}/noticias.json`,
  JSON.stringify(
    {
      atualizado_em: new Date().toISOString(),
      itens: ALL.slice(0, 12).map((it) => ({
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

// Links internos quebrados derrubam o build
const quebrados = [];
for (const f of fs.readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.html'))) {
  for (const [, href] of fs.readFileSync(path.join(dist, f), 'utf8').matchAll(/href="(\/noticias\/[^"#?]*)/g)) {
    const alvo = path.join(dist, href.endsWith('/') ? href + 'index.html' : href);
    if (!fs.existsSync(alvo)) quebrados.push(`${f} -> ${href}`);
  }
}
if (quebrados.length) throw new Error('Links internos quebrados:\n' + [...new Set(quebrados)].join('\n'));

console.log(`OK: ${ALL.length} notícias, ${CATS.length} categorias, ${totalPages} página(s) em dist/`);
