'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { AgentMarket } = require('../dist/nodes/AgentMarket/AgentMarket.node.js');

const root = path.join(__dirname, '..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog.json'), 'utf8'));

function resourceFor(sku) {
  const node = new AgentMarket();
  for (const prop of node.description.properties) {
    if (prop.name !== 'operation' || !prop.options) continue;
    if (prop.options.some((opt) => opt.value === sku.id)) {
      return prop.displayOptions.show.resource[0];
    }
  }
  throw new Error('missing resource for ' + sku.id);
}

describe('24 operations execute without network', () => {
  it('calls each SKU path once with RapidAPI auth and an idempotency key', async () => {
    const nodeType = new AgentMarket();
    const calls = [];
    const ctx = {
      getInputData: () => catalog.skus.map((sku) => ({ json: { sku: sku.id } })),
      getNodeParameter: (name, index) => {
        const sku = catalog.skus[index];
        if (name === 'operation') return sku.id;
        if (name === 'resource') return resourceFor(sku);
        if (name === 'limit') return 50;
        if (name === 'since' || name === 'since_ts') return 0;
        if (name === 'rows_json') return '[{"a":1}]';
        if (name === 'challenge_json') return '{"ok":true}';
        return 'sample';
      },
      getCredentials: async () => ({ authMode: 'rapidapi', apiKey: 'rapid-test-key' }),
      getNode: () => ({ name: 'AgentMarket', type: 'agentMarket', typeVersion: 1, position: [0, 0] }),
      continueOnFail: () => false,
      getExecutionId: () => 'exec-test',
      helpers: {
        httpRequestWithAuthentication: async function (_cred, options) {
          calls.push(options);
          return { ok: true, path: options.url };
        },
        httpRequest: async () => {
          throw new Error('httpRequest must not be used');
        },
      },
    };

    const result = await nodeType.execute.call(ctx);
    assert.equal(result[0].length, 24);
    assert.equal(calls.length, 24);
    for (let i = 0; i < catalog.skus.length; i++) {
      const sku = catalog.skus[i];
      assert.equal(calls[i].url, 'https://agentmarket1.p.rapidapi.com' + sku.path);
      assert.equal(calls[i].method, 'POST');
      assert.equal(calls[i].headers['Idempotency-Key'], `n8n:${sku.id}:exec-test:${i}`);
      assert.equal(calls[i].headers['X-RapidAPI-Key'], undefined);
      assert.equal(result[0][i].json._agentmarket.sku, sku.id);
      assert.equal(result[0][i].json._agentmarket.live_usdc, sku.live_usdc);
    }
    const indexOf = (id) => catalog.skus.findIndex((sku) => sku.id === id);
    const c02 = calls[indexOf('C02')].body;
    assert.equal(c02.token, 'sample');
    assert.equal(c02.asset_symbol, undefined);
    const nc01 = calls[indexOf('NC01')].body;
    assert.equal(nc01.since, 0);
    assert.equal(nc01.since_ts, 0);
    const d01 = calls[indexOf('D01')].body;
    assert.equal(d01.document_b64, 'sample');
    assert.equal(d01.content_b64, 'sample');
  });

  it('rejects Direct mode when the key is not an am_ key', async () => {
    const nodeType = new AgentMarket();
    const ctx = {
      getInputData: () => [{ json: {} }],
      getNodeParameter: (name) => (name === 'operation' ? 'G01' : 1),
      getCredentials: async () => ({ authMode: 'direct', apiKey: 'not-direct' }),
      getNode: () => ({ name: 'AgentMarket', type: 'agentMarket', typeVersion: 1, position: [0, 0] }),
      continueOnFail: () => false,
      helpers: {
        httpRequestWithAuthentication: async () => {
          throw new Error('must not call');
        },
      },
    };
    await assert.rejects(() => nodeType.execute.call(ctx), /Direct mode requires/);
  });
});
