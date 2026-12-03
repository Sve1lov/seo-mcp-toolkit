import { parse } from 'parse5';

function elements(node, result = []) {
  if (node.tagName) result.push(node);
  for (const child of node.childNodes ?? []) elements(child, result);
  return result;
}

function text(node) {
  if (node.nodeName === '#text') return node.value;
  return (node.childNodes ?? []).map(text).join('');
}

const attrs = node => Object.fromEntries((node.attrs ?? []).map(a => [a.name, a.value]));
const clean = value => value.replace(/\s+/gu, ' ').trim();

export function checkJsonLd(source) {
  let data;
  try { data = JSON.parse(source); }
  catch { return { validJson: false, types: [], issues: ['invalid_json'] }; }
  const types = new Set();
  const issues = [];
  const ids = new Set();
  function visit(node) {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== 'object') return;
    for (const kind of [].concat(node['@type'] ?? [])) {
      if (typeof kind === 'string') types.add(kind);
    }
    if (node['@id'] && Object.keys(node).length > 1) {
      if (ids.has(node['@id'])) issues.push(`duplicate_id:${node['@id']}`);
      ids.add(node['@id']);
    }
    if ([].concat(node['@type'] ?? []).includes('Product')) {
      if (!node.name) issues.push('product_missing_name');
      const offers = [].concat(node.offers ?? []);
      for (const offer of offers) {
        if (!offer || typeof offer !== 'object') continue;
        if (offer.price !== undefined && !offer.priceCurrency) issues.push('offer_missing_currency');
        if (node.url && offer.url && node.url !== offer.url) issues.push('product_offer_url_mismatch');
      }
    }
    Object.values(node).forEach(visit);
  }
  if (!data || typeof data !== 'object') issues.push('root_must_be_object_or_array');
  visit(data);
  return { validJson: true, types: [...types].sort(), issues: [...new Set(issues)] };
}

export function auditHtml(html, pageUrl) {
  const page = new URL(pageUrl);
  if (!['http:', 'https:'].includes(page.protocol)) throw new Error('HTTP(S) page URL required');
  const nodes = elements(parse(html));
  const find = tag => nodes.filter(n => n.tagName === tag);
  const titles = find('title').map(n => clean(text(n)));
  const h1 = find('h1').map(n => clean(text(n)));
  const meta = find('meta').map(attrs);
  const descriptions = meta.filter(m => m.name?.toLowerCase() === 'description').map(m => m.content ?? '');
  const robots = meta.filter(m => m.name?.toLowerCase() === 'robots').map(m => m.content ?? '');
  const canonicalTags = find('link').map(attrs).filter(a => a.rel?.toLowerCase().split(/\s+/u).includes('canonical'));
  const baseHref = find('base').map(attrs).find(a => a.href)?.href;
  const issues = [];
  const add = (code, severity = 'warning') => issues.push({ code, severity });
  let base = page.href;
  if (baseHref) {
    try { base = new URL(baseHref, page).href; }
    catch { add('invalid_base_href'); }
  }
  const canonicals = canonicalTags.map(a => {
    try {
      if (!a.href?.trim()) throw new Error();
      const url = new URL(a.href, base);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
      if (url.hash) add('canonical_has_fragment');
      return url.href;
    } catch { add('invalid_canonical', 'error'); return null; }
  });
  if (titles.length !== 1 || !titles[0]) add('title_missing_empty_or_multiple', 'error');
  if (descriptions.length !== 1 || !descriptions[0]?.trim()) add('description_missing_empty_or_multiple');
  if (h1.length !== 1 || !h1[0]) add('h1_missing_empty_or_multiple');
  if (canonicalTags.length !== 1) add('canonical_missing_or_multiple');
  if (robots.some(r => /(?:^|[\s,])(noindex|none)(?:$|[\s,])/iu.test(r))) add('meta_noindex', 'info');
  const missingAlt = find('img').filter(n => !Object.hasOwn(attrs(n), 'alt')).length;
  if (missingAlt) add('images_without_alt');
  const jsonLd = find('script').filter(n => attrs(n).type?.toLowerCase() === 'application/ld+json')
    .map(n => checkJsonLd(text(n)));
  if (jsonLd.some(block => block.issues.length)) add('jsonld_needs_review');
  return { pageUrl: page.href, titles, descriptions, h1, canonicals, robots, imagesWithoutAlt: missingAlt, jsonLd, issues };
}
