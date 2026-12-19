'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog.json'), 'utf8'));
const nodeJs = fs.readFileSync(
  path.join(root, 'dist/nodes/AgentMarket/AgentMarket.node.js'),
  'utf8',
);
const credJs = fs.readFileSync(
  path.join(root, 'dist/credentials/AgentMarketApi.credentials.js'),
  'utf8',
);

describe('n8n AgentMarket catalog wiring', () => {
  it('has 24 SKUs', () => {
    assert.equal(catalog.skus.length, 24);
  });

  it('compiled node includes all SKU ids', () => {
    for (const sku of catalog.skus) {
      assert.match(nodeJs, new RegExp(`id: '${sku.id}'`));
      assert.match(nodeJs, new RegExp(sku.path.replace(/\//g, '\\/')));
    }
  });

  it('credentials support RapidAPI + official host (no customer baseUrl)', () => {
    assert.match(credJs, /relayrace\.info\/agentmarket/);
    assert.match(credJs, /rapidapi/i);
    assert.match(credJs, /apiKey/);
    assert.doesNotMatch(credJs, /name: 'baseUrl'/);
  });

  it('package is public scoped MIT community node', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    assert.equal(pkg.name, '@agentmarket-ai/n8n-nodes-agentmarket');
    assert.notEqual(pkg.private, true);
    assert.equal(pkg.version, '0.2.1');
    assert.equal(pkg.license, 'MIT');
    assert.ok(pkg.keywords.includes('n8n-community-node-package'));
    assert.equal(pkg.n8n.n8nNodesApiVersion, 1);
    assert.equal(pkg.publishConfig && pkg.publishConfig.access, 'public');
    assert.equal(Object.keys(pkg.dependencies || {}).length, 0);
  });
});

