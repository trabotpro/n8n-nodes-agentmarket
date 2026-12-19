'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const copies = [
	['nodes/AgentMarket/agentmarket.temporary.svg', 'dist/nodes/AgentMarket/agentmarket.temporary.svg'],
	['nodes/AgentMarket/agentmarket.temporary.dark.svg', 'dist/nodes/AgentMarket/agentmarket.temporary.dark.svg'],
	['credentials/agentmarket.temporary.svg', 'dist/credentials/agentmarket.temporary.svg'],
	['credentials/agentmarket.temporary.dark.svg', 'dist/credentials/agentmarket.temporary.dark.svg'],
];

for (const [from, to] of copies) {
	const dest = path.join(root, to);
	fs.mkdirSync(path.dirname(dest), { recursive: true });
	fs.copyFileSync(path.join(root, from), dest);
}
console.log('copied icons to dist');
