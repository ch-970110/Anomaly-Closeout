'use strict';

/** Plain text to a minimal Atlassian Document Format document (one paragraph per line). */
function textToAdf(text) {
  const lines = String(text == null ? '' : text).split(/\r?\n/);
  return {
    type: 'doc',
    version: 1,
    content: lines.map((line) => ({
      type: 'paragraph',
      content: line === '' ? [] : [{ type: 'text', text: line }],
    })),
  };
}

/** Best-effort ADF to plain text (descriptions can be nested). */
function adfToText(node) {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  const parts = [];
  const walk = (n) => {
    if (!n) return;
    if (n.type === 'text' && n.text) parts.push(n.text);
    if (n.type === 'hardBreak') parts.push('\n');
    if (Array.isArray(n.content)) {
      n.content.forEach(walk);
      if (['paragraph', 'heading', 'listItem', 'codeBlock', 'tableRow'].includes(n.type)) parts.push('\n');
    }
  };
  walk(node);
  return parts.join('').replace(/\n{3,}/g, '\n\n').trim();
}

module.exports = { textToAdf, adfToText };
