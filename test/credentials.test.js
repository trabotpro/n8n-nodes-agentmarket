'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { AgentMarketApi } = require('../dist/credentials/AgentMarketApi.credentials.js');

describe('credential contract', () => {
  it('uses authenticated free probes and password field', () => {
    const cred = new AgentMarketApi();
    assert.equal(cred.name, 'agentMarketApi');
    assert.ok(cred.icon);
    assert.equal(cred.properties.find((p) => p.name === 'apiKey').typeOptions.password, true);
    assert.equal(cred.properties.find((p) => p.name === 'authMode').default, 'rapidapi');
    assert.match(cred.test.request.url, /whoami/);
    assert.match(cred.test.request.url, /healthz/);
    assert.match(cred.test.request.url, /\/health/);
    assert.match(cred.test.request.baseURL, /authMode === "direct"/);
    assert.match(cred.test.request.baseURL, /127/);
    assert.equal(cred.test.request.disableFollowRedirect, true);
    assert.equal(cred.test.rules[0].properties.value, false);
    assert.doesNotMatch(JSON.stringify(cred.test), /\/v1\/data\/validate/);
    assert.equal(cred.authenticate.type, 'generic');
    assert.match(cred.authenticate.properties.headers['X-RapidAPI-Key'], /apiKey/);
    assert.match(cred.authenticate.properties.headers['X-API-Key'], /apiKey/);
  });

  it('does not embed secrets in credential source', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'credentials/AgentMarketApi.credentials.ts'), 'utf8');
    assert.doesNotMatch(src, /am_[A-Za-z0-9]{8,}/);
    assert.doesNotMatch(src, /X-RapidAPI-Key': '[A-Za-z0-9]/);
  });
});
