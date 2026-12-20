'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { resolveBaseUrl } = require('../dist/nodes/AgentMarket/GenericFunctions.js');
const { AgentMarket } = require('../dist/nodes/AgentMarket/AgentMarket.node.js');

function directCtx(creds, calls) {
  return {
    getInputData: () => [{ json: {} }],
    getNodeParameter: (name) => {
      if (name === 'operation') return 'C08';
      if (name === 'resource') return 'crypto';
      if (name === 'text') return 'jolly-lab-test';
      return '';
    },
    getCredentials: async () => creds,
    getNode: () => ({ name: 'AgentMarket', type: 'agentMarket', typeVersion: 1, position: [0, 0] }),
    continueOnFail: () => false,
    getExecutionId: () => 'exec-loop',
    helpers: {
      httpRequestWithAuthentication: async function (_cred, options) {
        calls.push(options);
        return { ok: true };
      },
    },
  };
}

describe('loopback TEST isolation', () => {
  it('accepts only loopback http URLs in the allowed port range', () => {
    assert.equal(resolveBaseUrl(''), '');
    assert.equal(resolveBaseUrl('http://127.0.0.1:18107/'), 'http://127.0.0.1:18107');
    assert.equal(resolveBaseUrl('http://localhost:1024'), 'http://localhost:1024');
    assert.equal(resolveBaseUrl('http://127.0.0.1:65535'), 'http://127.0.0.1:65535');
    for (const bad of [
      'https://127.0.0.1:18107',
      'http://example.com:18107',
      'http://127.0.0.1',
      'http://127.0.0.1:18107/health',
      'http://user:pass@127.0.0.1:18107',
      'http://127.0.0.1:80',
      'http://127.0.0.1:1023',
      'http://0.0.0.0:18107',
      'http://[::1]:18107',
    ]) {
      assert.throws(() => resolveBaseUrl(bad), /TEST base URL/);
    }
  });

  it('sends Direct TEST calls only to loopback and does not follow redirects', async () => {
    const calls = [];
    const node = new AgentMarket();
    await node.execute.call(
      directCtx(
        { authMode: 'direct', apiKey: 'am_synth_loop_direct', testBaseUrl: 'http://127.0.0.1:18107' },
        calls,
      ),
    );
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'http://127.0.0.1:18107/v1/crypto/hash');
    assert.equal(calls[0].disableFollowRedirect, true);
    assert.equal(calls[0].headers['X-AgentMarket-Channel'], 'direct');
    assert.equal(calls[0].headers['X-AgentMarket-Env'], 'test');
    assert.equal(calls[0].headers['X-RapidAPI-Key'], undefined);
  });

  it('refuses RapidAPI mode when a TEST URL is set and makes no request', async () => {
    const calls = [];
    const node = new AgentMarket();
    await assert.rejects(
      () =>
        node.execute.call(
          directCtx(
            { authMode: 'rapidapi', apiKey: 'rapid-synth-loop', testBaseUrl: 'http://127.0.0.1:18107' },
            calls,
          ),
        ),
      /RapidAPI keys are not sent to loopback/,
    );
    assert.equal(calls.length, 0);
  });
});
