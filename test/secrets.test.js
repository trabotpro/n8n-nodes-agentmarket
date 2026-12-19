'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const skip = new Set(['node_modules', 'dist', '.git']);

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

describe('secret scan', () => {
  it('finds no live keys or private material in package sources', () => {
    const files = walk(root).filter((file) => /\.(ts|js|json|md|yml|svg)$/.test(file));
    const patterns = [
      /-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/,
      /\bam_[A-Za-z0-9]{16,}\b/,
      /\b(?:sk|rk)_live_[A-Za-z0-9]+\b/,
      /NPM_TOKEN\s*[:=]\s*['"][^'"]+['"]/,
    ];
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      for (const pattern of patterns) {
        assert.equal(pattern.test(text), false, `${path.relative(root, file)} matched ${pattern}`);
      }
    }
  });
});
