import test from 'node:test';
import assert from 'node:assert/strict';
import { auditHtml, checkJsonLd } from '../src/audit.js';

test('parses HTML entities, case, relative canonical and decorative alt', () => {
  const result = auditHtml('<title>Tea &amp; Coffee</title><META NAME="DESCRIPTION" content="Shop"><link rel="CANONICAL" href="/tea"><h1>Tea</h1><img alt="">', 'https://example.com/tea');
  assert.equal(result.titles[0], 'Tea & Coffee');
  assert.deepEqual(result.canonicals, ['https://example.com/tea']);
  assert.deepEqual(result.issues, []);
});
test('reports duplicates, noindex, missing alt and invalid canonical', () => {
  const result = auditHtml('<title>A</title><title>B</title><meta name="robots" content="NOINDEX,follow"><link rel="canonical" href="javascript:alert(1)"><img>', 'https://example.com');
  const codes = result.issues.map(i => i.code);
  for (const code of ['title_missing_empty_or_multiple', 'meta_noindex', 'images_without_alt', 'invalid_canonical']) assert.ok(codes.includes(code));
});
test('resolves canonical against the document base', () => {
  assert.deepEqual(auditHtml('<base href="/catalog/"><link rel="canonical" href="tea">', 'https://example.com').canonicals, ['https://example.com/catalog/tea']);
});
test('handles malformed JSON and nested graph consistency', () => {
  assert.equal(checkJsonLd('{').validJson, false);
  const result = checkJsonLd(JSON.stringify({ '@graph': [{ '@type': 'Product', url: '/a', offers: { '@type': 'Offer', url: '/b', price: 100 } }] }));
  assert.deepEqual(result.types, ['Offer', 'Product']);
  assert.ok(result.issues.includes('product_offer_url_mismatch'));
  assert.ok(result.issues.includes('offer_missing_currency'));
});
test('allows @id references but detects multiple definitions', () => {
  const result = checkJsonLd('[{"@id":"x","name":"One"},{"@id":"x"},{"@id":"x","name":"Two"}]');
  assert.deepEqual(result.issues, ['duplicate_id:x']);
});
