'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { cleanBody, OFFICIAL_BASE_URL } = require('../dist/nodes/AgentMarket/GenericFunctions.js');

const node = { name: 'AgentMarket', type: 'agentMarket', typeVersion: 1, position: [0, 0] };

describe('cleanBody + official host', () => {
  it('exposes official base URL', () => {
    assert.equal(OFFICIAL_BASE_URL, 'https://relayrace.info/agentmarket');
  });

  it('skips empties and maps news_ref', () => {
    const body = cleanBody({
      news_ref: 'news_example',
      title: '',
      limit: 0,
      tags: [],
    }, node, 0);
    assert.equal(body.news_id, 'news_example');
    assert.equal(body.title, undefined);
    assert.equal(body.limit, 0);
    assert.equal(body.tags, undefined);
  });

  it('parses rows_json', () => {
    const body = cleanBody({ rows_json: '[{"a":1}]' }, node, 0);
    assert.deepEqual(body.rows, [{ a: 1 }]);
  });

  it('maps NC01 since and since_ts aliases', () => {
    const fromAlias = cleanBody({ since_ts: 10 }, node, 0);
    assert.equal(fromAlias.since, 10);
    assert.equal(fromAlias.since_ts, 10);
    const fromCanonical = cleanBody({ since: 11 }, node, 0);
    assert.equal(fromCanonical.since, 11);
    assert.equal(fromCanonical.since_ts, 11);
    const both = cleanBody({ since: 12, since_ts: 12 }, node, 0);
    assert.equal(both.since, 12);
    assert.throws(() => cleanBody({ since: 1, since_ts: 2 }, node, 0), /must match/);
  });

  it('maps D01 document_b64 and content_b64 aliases', () => {
    const fromPublished = cleanBody({ document_b64: 'YQ==' }, node, 0);
    assert.equal(fromPublished.document_b64, 'YQ==');
    assert.equal(fromPublished.content_b64, 'YQ==');
    const fromAlias = cleanBody({ content_b64: 'Yg==' }, node, 0);
    assert.equal(fromAlias.document_b64, 'Yg==');
    assert.equal(fromAlias.content_b64, 'Yg==');
    assert.throws(() => cleanBody({ document_b64: 'YQ==', content_b64: 'Yg==' }, node, 0), /must match/);
  });

  it('maps asset_symbol to API field token', () => {
    const body = cleanBody({ asset_symbol: 'native' }, node, 0);
    assert.equal(body.token, 'native');
    assert.equal(body.asset_symbol, undefined);
  });
});
