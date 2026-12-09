#!/usr/bin/env node
/**
 * Checks the generated dealer directory. Run after build-dealers.mjs:
 *   node tools/validate-dealers.mjs
 * - every JSON-LD block parses and dealer pages carry the required HomeAndConstructionBusiness fields
 * - FAQPage schema matches the FAQs shown on the page
 * - one self-referencing canonical per page, title length, meta description present
 * - every link inside the directory content is a plain <a href> that resolves to a file in the repo
 * - every hub and profile URL is in sitemap.xml, and each multi-state dealer is linked from each of its state hubs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://www.aluminumboatdocks.com';
const { dealers } = JSON.parse(fs.readFileSync(path.join(ROOT, '_data/dealers.json'), 'utf8'));
const { states } = JSON.parse(fs.readFileSync(path.join(ROOT, '_data/states.json'), 'utf8'));
const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');

let problems = 0;
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { problems++; console.error('  FAIL ' + msg); } };

const pages = [];
const hubRel = 'find-aluminum-boat-dock-dealer/index.html';
pages.push({ rel: hubRel, kind: 'hub', url: `${SITE}/find-aluminum-boat-dock-dealer/` });
for (const s of states) {
  const rel = `dealers/${s.slug}/index.html`;
  if (fs.existsSync(path.join(ROOT, rel))) pages.push({ rel, kind: 'state', url: `${SITE}/dealers/${s.slug}/`, state: s });
}
for (const d of dealers.filter((x) => x.profile)) pages.push({ rel: `dealers/${d.slug}/index.html`, kind: 'dealer', url: `${SITE}/dealers/${d.slug}/`, dealer: d });

const types = (node) => [].concat(node['@type'] || []);
const flatten = (blocks) => blocks.flatMap((b) => (b['@graph'] ? b['@graph'] : [b]));

for (const p of pages) {
  const file = path.join(ROOT, p.rel);
  ok(fs.existsSync(file), `${p.rel} exists`);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  console.log(`${p.rel}`);

  // Head tags
  const canon = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]);
  ok(canon.length === 1 && canon[0] === p.url, `${p.rel}: one self-referencing canonical (${canon.join(', ')})`);
  const title = ((html.match(/<title>([^<]*)<\/title>/) || [])[1] || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"'); // count characters, not entities
  ok(title.length > 0 && title.length <= 65, `${p.rel}: title 1-65 chars (${title.length}: "${title}")`);
  ok(/<meta name="description" content="[^"]{50,170}">/.test(html), `${p.rel}: meta description 50-170 chars`);
  ok(!/noindex/.test(html), `${p.rel}: indexable`);
  ok(sitemap.includes(`<loc>${p.url}</loc>`), `${p.rel}: listed in sitemap.xml`);

  // JSON-LD
  const blocks = [];
  for (const m of html.matchAll(/<script type=['"]application\/ld\+json['"]>([\s\S]*?)<\/script>/g)) {
    try { blocks.push(JSON.parse(m[1])); ok(true, ''); } catch (e) { ok(false, `${p.rel}: JSON-LD parse error: ${e.message}`); }
  }
  const nodes = flatten(blocks);

  if (p.kind === 'dealer') {
    const d = p.dealer;
    const biz = nodes.find((n) => types(n).includes('HomeAndConstructionBusiness'));
    ok(!!biz, `${p.rel}: HomeAndConstructionBusiness present`);
    if (biz) {
      ok(biz.name === d.dealer_name, `${p.rel}: schema name`);
      ok(biz.url === p.url, `${p.rel}: schema url = canonical`);
      ok(d.phone ? /^\+1-\d{3}-\d{3}-\d{4}$/.test(biz.telephone || '') : !biz.telephone, `${p.rel}: telephone (${biz.telephone || 'omitted; no dealer phone'})`);
      const a = biz.address || {};
      ok(types(a).includes('PostalAddress') && a.addressLocality && a.addressRegion && a.addressCountry && (!d.zip || a.postalCode === d.zip), `${p.rel}: PostalAddress complete`);
      ok(types(biz.geo || {}).includes('GeoCoordinates') && typeof biz.geo.latitude === 'number' && typeof biz.geo.longitude === 'number', `${p.rel}: GeoCoordinates`);
      const areaNames = (biz.areaServed || []).map((x) => x.name);
      const expected = [...(d.counties_served || []), ...(d.exclusive_lakes || []), ...(d.non_exclusive_lakes || [])];
      ok(expected.every((n) => areaNames.includes(n)) && areaNames.length === expected.length, `${p.rel}: areaServed = counties + exclusive + non-exclusive lakes`);
      ok(biz.parentOrganization?.name === 'Flotation Systems, Inc.' && biz.parentOrganization?.url === 'https://aluminumboatdocks.com', `${p.rel}: parentOrganization`);
    }
    const faq = blocks.find((b) => types(b).includes('FAQPage'));
    if (d.local_faqs?.length) {
      ok(!!faq && faq.mainEntity.length === d.local_faqs.length, `${p.rel}: FAQPage has ${d.local_faqs.length} questions`);
      for (const f of d.local_faqs) ok(html.includes(`<summary>${f.question.replace(/&/g, '&amp;')}</summary>`), `${p.rel}: FAQ "${f.question.slice(0, 40)}..." visible on page`);
    } else ok(!faq, `${p.rel}: no FAQPage without FAQs`);
    ok(nodes.some((n) => types(n).includes('BreadcrumbList')), `${p.rel}: BreadcrumbList`);
    ok(/<h1>Aluminum Boat Docks on .+ \| .+<\/h1>/.test(html), `${p.rel}: H1 pattern`);
    ok(html.includes('class="fsd-quote-embed"') && html.includes('form_embed.js'), `${p.rel}: quote form embed present`);
    ok(/href="tel:\+1\d{10}"/.test(html), `${p.rel}: click-to-call link`);
    // The projects section is optional (only shown when the dealer has documented work).
    const order = ['fsd-breadcrumbs', 'fsd-hero', 'id="territory"', 'id="local-expertise"', 'id="projects"', 'id="reviews-faqs"', 'id="quote"']
      .map((k) => html.indexOf(k)).filter((v, i) => v > 0 || i !== 4);
    ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), `${p.rel}: sections in the required order`);
    ok(html.includes('Local Permit Requirements') && html.includes(d.permit_requirements.slice(0, 40)), `${p.rel}: local permit requirements shown`);
    for (const s of d.permit_sources || []) ok(html.includes(`href="${s.url.replace(/&/g, '&amp;')}"`), `${p.rel}: permit source linked (${s.label})`);
    ok(!/fsd-sample-flag|Sample review/.test(html), `${p.rel}: no sample reviews`);
  }
  if (p.kind === 'state') {
    ok(nodes.some((n) => types(n).includes('CollectionPage')), `${p.rel}: CollectionPage`);
    ok(nodes.some((n) => types(n).includes('BreadcrumbList')), `${p.rel}: BreadcrumbList`);
    for (const d of dealers.filter((x) => x.states_served.includes(p.state.slug))) {
      ok(html.includes(d.dealer_name.replace(/&/g, '&amp;')), `${p.rel}: lists ${d.dealer_name}`);
      if (d.profile) ok(html.includes(`href="../../dealers/${d.slug}/"`), `${p.rel}: links to canonical profile of ${d.dealer_name}`);
    }
  }
  if (p.kind === 'hub') {
    ok(blocks.some((b) => types(b).includes('ItemList')), `${p.rel}: ItemList of state hubs`);
    for (const s of states) if (fs.existsSync(path.join(ROOT, `dealers/${s.slug}/index.html`))) ok(html.includes(`<a href="../dealers/${s.slug}/">`), `${p.rel}: crawlable link to ${s.name} hub`);
  }

  // Links inside the generated directory content must be plain, resolvable <a href>.
  const region = p.kind === 'hub'
    ? html.slice(html.indexOf('DEALER-DIRECTORY:START'), html.indexOf('DEALER-DIRECTORY:END'))
    : html.slice(html.indexOf('<main id="fsd-main">'), html.indexOf('</main>'));
  ok(region.length > 100, `${p.rel}: directory content found`);
  ok(!/href="javascript:|href="#"(?!\w)/.test(region), `${p.rel}: no javascript:/empty-hash links`);
  const dir = path.dirname(file);
  for (const m of region.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    const href = m[1];
    if (/^(https?:|tel:|mailto:|#)/.test(href)) continue;
    const target = path.resolve(dir, href.split('#')[0].split('?')[0]);
    const exists = fs.existsSync(target) && (fs.statSync(target).isFile() || fs.existsSync(path.join(target, 'index.html')));
    ok(exists, `${p.rel}: link ${href} resolves`);
  }
  for (const m of region.matchAll(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/g)) {
    ok(fs.existsSync(path.resolve(dir, decodeURI(m[1]))), `${p.rel}: image ${m[1]} exists`);
    ok(/\balt="[^"]{10,}"/.test(m[0]), `${p.rel}: image ${m[1]} has descriptive alt`);
  }
}

// Multi-state rule: exactly one profile page per dealer, linked from every state it serves.
for (const d of dealers.filter((x) => x.profile && x.states_served.length > 1)) {
  const dupes = fs.readdirSync(path.join(ROOT, 'dealers')).filter((n) => n.startsWith(d.slug));
  ok(dupes.length === 1, `${d.dealer_name}: exactly one profile directory (${dupes.join(', ')})`);
}

console.log(`\n${checks} checks, ${problems} failed.`);
process.exit(problems ? 1 : 0);
