'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { cleanBody, OFFICIAL_BASE_URL } = require('../dist/nodes/AgentMarket/GenericFunctions.js');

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
    });
    assert.equal(body.news_id, 'news_example');
    assert.equal(body.title, undefined);
    // 0 is a valid number — keep
    assert.equal(body.limit, 0);
    assert.equal(body.tags, undefined);
  });

  it('parses rows_json', () => {
    const body = cleanBody({ rows_json: '[{"a":1}]' });
    assert.deepEqual(body.rows, [{ a: 1 }]);
  });
});
