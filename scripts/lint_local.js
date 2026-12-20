'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const errors = [];

const nameOk =
  pkg.name.startsWith('n8n-nodes-') ||
  /^@[a-z0-9-~._]+\/n8n-nodes-[a-z0-9-~._]+$/.test(pkg.name);
if (!nameOk) {
  errors.push('package name must be n8n-nodes-* or @scope/n8n-nodes-*');
}
if (!(pkg.keywords || []).includes('n8n-community-node-package')) {
  errors.push('missing keyword n8n-community-node-package');
}
if (!pkg.n8n || !pkg.n8n.nodes || !pkg.n8n.credentials) {
  errors.push('package.json missing n8n.nodes / n8n.credentials');
}
if (pkg.n8n && pkg.n8n.n8nNodesApiVersion !== 1) {
  errors.push('n8nNodesApiVersion should be 1 for current community install compatibility');
}
if (pkg.dependencies && Object.keys(pkg.dependencies).length) {
  errors.push('runtime dependencies present — verified nodes require zero runtime deps');
}
if (pkg.license !== 'MIT') errors.push('license should be MIT for verified path');
if (pkg.private === true) errors.push('private:true blocks npm publish');

const nodeSrc = path.join(root, 'nodes/AgentMarket/AgentMarket.node.ts');
const text = fs.readFileSync(nodeSrc, 'utf8');
if (!text.includes("name: 'agentMarket'")) errors.push('node name missing');
if (text.includes('direct_eur') || text.includes('Direct prepaid ~')) {
  errors.push('generated node still presents obsolete Direct prices');
}
if (!text.includes('name: "since"') || !text.includes('name: "since_ts"')) {
  errors.push('NC01 since aliases missing');
}
if (!text.includes('name: "document_b64"') || !text.includes('name: "content_b64"')) {
  errors.push('D01 base64 aliases missing');
}
if (!text.includes('name: "asset_symbol"')) {
  errors.push('C02 public ticker parameter asset_symbol missing');
}
if (text.includes('name: "token"') || text.includes('name: "token_symbol"')) {
  errors.push('C02 parameter name must not be treated as a secret');
}
if ((text.match(/id: 'A04'/) || []).length < 1) errors.push('expected SKU A04 in generated node');
if (!text.includes('usableAsTool: true')) errors.push('usableAsTool missing');
const generic = fs.readFileSync(path.join(root, 'nodes/AgentMarket/GenericFunctions.ts'), 'utf8');
if (!generic.includes('disableFollowRedirect: true')) errors.push('redirect follow is not disabled');
if (!generic.includes('resolveBaseUrl')) errors.push('loopback TEST resolver missing');
const cred = fs.readFileSync(path.join(root, 'credentials/AgentMarketApi.credentials.ts'), 'utf8');
if (!cred.includes('testBaseUrl')) errors.push('TEST base URL credential field missing');
if (!cred.includes('disableFollowRedirect: true')) errors.push('credential test follows redirects');
if (!cred.includes('authMode === "direct"')) errors.push('credential TEST URL is not limited to Direct mode');
for (const sku of [
  'A04',
  'B01',
  'B02',
  'D01',
  'NL01',
  'NS01',
  'NT01',
  'NR01',
  'NM01',
  'NV01',
  'NC01',
  'C01',
  'C02',
  'C03',
  'C04',
  'C05',
  'C06',
  'C07',
  'C08',
  'P01',
  'P02',
  'W01',
  'W02',
  'G01',
]) {
  if (!text.includes(`id: '${sku}'`)) errors.push(`missing SKU ${sku}`);
}

if (errors.length) {
  console.error('LINT FAIL');
  for (const e of errors) console.error('-', e);
  process.exit(1);
}
console.log('lint-local-ok');
