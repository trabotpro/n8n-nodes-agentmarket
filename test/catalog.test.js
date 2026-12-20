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
const nodeSrc = fs.readFileSync(path.join(root, 'nodes/AgentMarket/AgentMarket.node.ts'), 'utf8');

describe('n8n AgentMarket catalog wiring', () => {
  it('has 24 SKUs with LIVE USDC prices and no Direct EUR list', () => {
    assert.equal(catalog.skus.length, 24);
    for (const sku of catalog.skus) {
      assert.equal(sku.direct_eur, undefined);
      assert.match(String(sku.live_usdc), /^\d+\.\d{3}$/);
    }
  });

  it('compiled node includes all SKU ids and paths', () => {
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
    assert.match(credJs, /name: 'testBaseUrl'/);
    assert.match(credJs, /disableFollowRedirect/);
  });

  it('credential test does not use public origin healthz', () => {
    assert.match(credJs, /\/v1\/direct\/whoami/);
    assert.match(credJs, /agentmarket1\.p\.rapidapi\.com/);
    assert.doesNotMatch(credJs, /healthz['"]\s*,\s*method:\s*['"]GET['"][\s\S]*relayrace/);
    assert.match(credJs, /whoami/);
  });

  it('package is public scoped MIT community node', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    assert.equal(pkg.name, '@agentmarket-ai/n8n-nodes-agentmarket');
    assert.notEqual(pkg.private, true);
    assert.equal(pkg.license, 'MIT');
    assert.ok(pkg.keywords.includes('n8n-community-node-package'));
    assert.equal(pkg.n8n.n8nNodesApiVersion, 1);
    assert.equal(pkg.publishConfig && pkg.publishConfig.access, 'public');
    assert.equal(Object.keys(pkg.dependencies || {}).length, 0);
  });

  it('generated sources do not present Direct EUR prices as current commercial prices', () => {
    for (const text of [nodeSrc, nodeJs, JSON.stringify(catalog)]) {
      assert.doesNotMatch(text, /Direct prepaid ~€/);
      assert.doesNotMatch(text, /direct_eur/);
      assert.doesNotMatch(text, /€0\./);
    }
  });

  it('NC01 and D01 expose LIVE aliases', () => {
    const nc01 = catalog.skus.find((sku) => sku.id === 'NC01');
    const d01 = catalog.skus.find((sku) => sku.id === 'D01');
    const ncKeys = [...(nc01.required || []), ...(nc01.optional || [])].map((f) => f.key);
    const dKeys = [...(d01.required || []), ...(d01.optional || [])].map((f) => f.key);
    assert.ok(ncKeys.includes('since_ts'));
    assert.ok(ncKeys.includes('since'));
    assert.ok(dKeys.includes('document_b64'));
    assert.ok(dKeys.includes('content_b64'));
    assert.match(nodeSrc, /name: "since_ts"/);
    assert.match(nodeSrc, /name: "since"/);
    assert.match(nodeSrc, /name: "document_b64"/);
    assert.match(nodeSrc, /name: "content_b64"/);
  });

  it('C02 exposes a visible ticker parameter and keeps the API field token', () => {
    assert.match(nodeSrc, /name: "asset_symbol"/);
    assert.doesNotMatch(nodeSrc, /name: "token"/);
    assert.doesNotMatch(nodeSrc, /name: "token_symbol"/);
    const c02 = catalog.skus.find((sku) => sku.id === 'C02');
    assert.equal(c02.path, '/v1/crypto/balance');
  });
});
