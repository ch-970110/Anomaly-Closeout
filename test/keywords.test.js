'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { extractKeywords, escapeJql, searchText } = require('../src/lib/keywords');
const { textToAdf, adfToText } = require('../src/lib/adf');

test('keywords favour domain terms and drop stopwords/numbers', () => {
  const k = extractKeywords('EPS bus voltage drops to 6.1 V when UHF transmitter keys up');
  assert.ok(k.includes('voltage'));
  assert.ok(!k.includes('the') && !k.includes('6.1'));
  assert.ok(k.length <= 6);
});
test('empty input gives no keywords', () => assert.deepEqual(extractKeywords(''), []));
test('escapeJql neutralises quotes and backslashes', () => {
  assert.equal(escapeJql('a"b\\c'), 'a\\"b\\\\c');
});
test('searchText strips JQL operators', () => {
  assert.equal(searchText(['bus"', 'volt*age', 'OR(x)']), 'bus voltage ORx');
});
test('adf roundtrip', () => {
  assert.equal(adfToText(textToAdf('one\ntwo')), 'one\ntwo');
  assert.equal(adfToText(null), '');
});
