'use strict';
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', 'nodes', 'AgentMarket', 'agentmarket.temporary.svg');
const destDir = path.join(__dirname, '..', 'dist', 'nodes', 'AgentMarket');
fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, path.join(destDir, 'agentmarket.temporary.svg'));
console.log('copied temporary icon to dist');
