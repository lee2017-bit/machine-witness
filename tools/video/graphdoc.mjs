// Writes cards/graph-doc.json: the B7 zone document the connector sends, for the video card.
import fs from 'node:fs';
import { DEMO_PLANT } from '../../src/domain/plant.js';
import { buildHistory } from '../../src/domain/simulate.js';
import { buildZoneDocuments } from '../../src/domain/graphdocs.js';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const now = Date.now();
const docs = buildZoneDocuments({ plant: DEMO_PLANT, events: buildHistory(DEMO_PLANT, now), hotspots: [{ zoneId: 'B7', issueKey: 'SAFE-3', status: 'open' }], now, projectKey: 'SAFE' });
const b7 = docs.find((d) => d._meta.zoneId === 'B7');
const lines = b7['atlassian:document'].content.text.split('\n').slice(0, 12);
fs.mkdirSync('cards', { recursive: true });
fs.writeFileSync('cards/graph-doc.json', JSON.stringify({ title: esc(b7.displayName), text: esc(lines.join('\n')) }));
console.log('graph-doc', lines.length, 'lines');
