import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_PLANT } from '../src/domain/plant.js';
import { buildHistory } from '../src/domain/simulate.js';
import { buildZoneDocuments, toGraphObject, zoneDocId, GRAPH_OBJECT_TYPE } from '../src/domain/graphdocs.js';
import { zoneStats } from '../src/domain/hotspots.js';

const NOW = Date.parse('2026-12-01T12:00:00Z');
const HISTORY = buildHistory(DEMO_PLANT, NOW);
const HOTSPOTS = [
  { zoneId: 'B7', issueKey: 'SAFE-3', status: 'open' },
  { zoneId: 'A1', issueKey: 'SAFE-1', status: 'effective', actionText: 'Installed dock-door traffic lights' },
];
const docs = buildZoneDocuments({ plant: DEMO_PLANT, events: HISTORY, hotspots: HOTSPOTS, now: NOW, siteUrl: 'https://example.atlassian.net/', projectKey: 'SAFE' });

test('one document per zone with stable, unique ids', () => {
  assert.equal(docs.length, DEMO_PLANT.zones.length);
  assert.equal(new Set(docs.map((d) => d.id)).size, docs.length);
  assert.ok(docs.some((d) => d.id === zoneDocId(DEMO_PLANT, 'B7')));
  assert.equal(GRAPH_OBJECT_TYPE, 'atlassian:document');
});

test('every document has the fields Teamwork Graph requires', () => {
  for (const raw of docs) {
    const d = toGraphObject(raw);
    for (const k of ['schemaVersion', 'id', 'updateSequenceNumber', 'displayName', 'url', 'createdAt', 'lastUpdatedAt', 'permissions']) assert.ok(d[k] != null, `${d.id} ${k}`);
    assert.ok(!('_meta' in d), 'local fields are stripped');
    assert.equal(d['atlassian:document'].content.mimeType, 'text/plain');
    assert.ok(Number.isInteger(d.updateSequenceNumber));
    assert.ok(!Number.isNaN(Date.parse(d.createdAt)) && !Number.isNaN(Date.parse(d.lastUpdatedAt)));
    assert.match(d.url, /^https:\/\/example\.atlassian\.net\/issues\/\?jql=/, 'no double slash after the site');
  }
});

test('documents are visible to the Atlassian workspace, not to an open EVERYONE principal', () => {
  for (const d of docs) assert.deepEqual(d.permissions, [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }]);
});

test('the B7 document states the numbers, the equipment and the hotspot work item', () => {
  const b7 = docs.find((d) => d._meta.zoneId === 'B7');
  const s = zoneStats(HISTORY, DEMO_PLANT.zones, NOW).zones.find((z) => z.zoneId === 'B7');
  const text = b7['atlassian:document'].content.text;
  assert.match(text, new RegExp(`${s.total} close calls in the last 30 days: ${s.machine} logged by machines, ${s.human} reported by people`));
  assert.match(text, /Equipment that logged close calls here: .*AMR-0\d/);
  assert.match(text, /Hotspot work item SAFE-3: needs action\./);
  assert.ok(b7['atlassian:document'].labels.includes('hotspot'));
  assert.equal(b7.displayName, 'Close calls: B7 Rack aisle 7 blind corner (Machine Witness)');
  assert.match(decodeURIComponent(b7.url), /labels = nmr-zone-B7 AND project = SAFE/);
});

test('person report notes never leave the app; matches are described instead', () => {
  const notes = HISTORY.filter((e) => e.note).map((e) => e.note);
  for (const d of docs) {
    const text = d['atlassian:document'].content.text + d.description + d.displayName;
    for (const n of notes) assert.ok(!text.includes(n), `note leaked into ${d.id}`);
  }
  const all = docs.map((d) => d['atlassian:document'].content.text).join('\n');
  assert.match(all, /person report \(note kept in the app\); matches [A-Z]{2,3}-\d\d /, 'device ids keep their case');
  assert.match(all, /\(1 of them matches a machine event\)|\(\d+ of them match a machine event\)/);
});

test('logs are newest first, capped, and the corrective action is included', () => {
  const a1 = docs.find((d) => d._meta.zoneId === 'A1');
  const text = a1['atlassian:document'].content.text;
  assert.match(text, /SAFE-1: closed, fix verified; corrective action: Installed dock-door traffic lights\./);
  const stamps = text.split('\n').filter((l) => /^\d{4}-\d\d-\d\d \d\d:\d\d UTC/.test(l)).map((l) => l.slice(0, 16));
  assert.ok(stamps.length > 0 && stamps.length <= 60);
  assert.deepEqual([...stamps].sort().reverse(), stamps);
});

test('a quiet zone still gets a document that says so', () => {
  const quiet = buildZoneDocuments({ plant: DEMO_PLANT, events: [], now: NOW });
  assert.equal(quiet.length, DEMO_PLANT.zones.length);
  assert.match(quiet[0]['atlassian:document'].content.text, /No machine events in this period\./);
  assert.match(quiet[0].url, /^https:\/\//);
});
