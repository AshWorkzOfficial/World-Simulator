// Unit tests for the deterministic world engine and the main-process data layer.
// Run with: npm run test:unit
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  createWorld, serializeWorld, sanitizeLoadedWorld, addHuman, addMemory,
  STRUCTURES, findHuman, isLandAt
} from '../src/renderer/engine/world.mjs';
import { simulate, assignBuild, startBuild } from '../src/renderer/engine/sim.mjs';
import {
  applyInterpretation, buildAiContext, inferBuildIntent, sanitizeChatResult
} from '../src/renderer/engine/actions.mjs';
import {
  mulberry32, hashString, cleanText, escapeHtml, slugify, formatClock, roman
} from '../src/renderer/engine/util.mjs';
import {
  initWorldLife, buildRelationMap, dedicationWorkRate, workQuality, stageFor,
  makePrayer, PRAYER_KINDS
} from '../src/renderer/engine/life.mjs';
import {
  createInhabitant, updateAppearance, observeHuman, bless, heal, disaster, answerPrayer
} from '../src/renderer/engine/powers.mjs';

const require = createRequire(import.meta.url);
const { Store } = require('../src/main/store.js');
const { OpenRouter, normalizeBaseUrl, providerConfig } = require('../src/main/openrouter.js');
const { compareVersions, parseVersion, manifestUrlFrom, safeArtifactName } = require('../src/main/updater.js');

function makeWorld(over) {
  return createWorld(Object.assign({
    name: 'Unit Valley', seedLabel: 'UNIT-SEED', size: 'small', climate: 'temperate', humansStart: true
  }, over || {}));
}

test('PRNG and noise helpers are deterministic and well bounded', () => {
  const a = mulberry32(12345);
  const b = mulberry32(12345);
  const av = [a(), a(), a()];
  const bv = [b(), b(), b()];
  assert.deepEqual(av, bv);
  assert.notDeepEqual(av, [mulberry32(12346)(), mulberry32(12346)(), mulberry32(12346)()]);
  for (const v of av) assert.ok(v >= 0 && v < 1);
  assert.equal(hashString('hello'), hashString('hello'));
  assert.notEqual(hashString('hello'), hashString('hellp'));
});

test('small text helpers are safe', () => {
  assert.equal(cleanText('  a\n\n b\t c  ', 20), 'a b c');
  assert.equal(cleanText('x'.repeat(50), 8).length, 8);
  assert.equal(escapeHtml('<script>&"'), '&lt;script&gt;&amp;&quot;');
  assert.equal(slugify('  Åshfall Reach!  '), 'ashfall-reach');
  assert.equal(formatClock(0.5), '12:00');
  assert.equal(roman(9), 'IX');
});

test('world generation is deterministic for the terrain and seed', () => {
  const a = makeWorld({ seedLabel: 'DETERMINISTIC' });
  const b = makeWorld({ seedLabel: 'DETERMINISTIC' });
  assert.equal(a.size, 64);
  assert.equal(a.tiles.length, 64 * 64);
  assert.deepEqual(a.tiles, b.tiles);
  assert.equal(a.seed, b.seed);
  assert.ok(a.tiles.some(t => t !== a.tiles[0]));
});

test('world presets, climate and the no-humans option work', () => {
  const small = makeWorld({ size: 'small' });
  const medium = makeWorld({ size: 'medium', seedLabel: 'MEDIUM' });
  const large = makeWorld({ size: 'large', seedLabel: 'LARGE' });
  assert.equal(small.size, 64);
  assert.equal(medium.size, 96);
  assert.equal(large.size, 128);
  const empty = makeWorld({ humansStart: false, seedLabel: 'EMPTY' });
  assert.equal(empty.humans.length, 0);
  assert.notEqual(empty.climate, undefined);
  for (const climate of ['temperate', 'lush', 'arid', 'frost', 'volcanic']) {
    const w = makeWorld({ climate, seedLabel: 'CLIMATE-' + climate });
    assert.equal(w.climate, climate);
    assert.equal(w.tiles.length, w.size * w.size);
    assert.ok(w.tiles.some(t => t !== w.tiles[0]), climate + ' should produce varied terrain');
  }
});

test('initial humans have unique names and distinct appearances', () => {
  const w = makeWorld({ seedLabel: 'PEOPLE' });
  assert.equal(w.humans.length, 4);
  const names = w.humans.map(h => h.name.toLowerCase());
  assert.equal(new Set(names).size, names.length);
  const looks = w.humans.map(h => h.appearance.skin + h.appearance.hair + h.appearance.outfit);
  assert.equal(new Set(looks).size, looks.length);
  for (const h of w.humans) {
    assert.ok(h.personality.length > 4);
    assert.ok(Array.isArray(h.memory) && h.memory.length);
    assert.ok(isLandAt(w, h.x, h.y), 'human should start on land');
  }
  const extra = addHuman(w, { name: 'Wren Ash', x: 10, y: 10, _rng: mulberry32(9) });
  assert.equal(extra.name, 'Wren Ash');
  const duplicate = addHuman(w, { name: 'Wren Ash', x: 11, y: 11, _rng: mulberry32(10) });
  assert.notEqual(duplicate.name, 'Wren Ash');
});

test('short-term memory is capped at twelve notes', () => {
  const w = makeWorld({ seedLabel: 'MEMORY' });
  const h = w.humans[0];
  for (let i = 0; i < 20; i++) addMemory(h, 'note ' + i);
  assert.equal(h.memory.length, 12);
  assert.equal(h.memory[h.memory.length - 1], 'note 19');
});

test('serialize and sanitize preserve a playable world', () => {
  const w = makeWorld({ seedLabel: 'ROUNDTRIP' });
  const json = serializeWorld(w);
  assert.notEqual(json, w);
  const loaded = sanitizeLoadedWorld(JSON.parse(JSON.stringify(json)));
  assert.ok(loaded);
  assert.equal(loaded.name, w.name);
  assert.equal(loaded.size, w.size);
  assert.equal(loaded.tiles.length, w.tiles.length);
  assert.equal(loaded.humans.length, w.humans.length);
  assert.equal(sanitizeLoadedWorld(null), null);
  assert.equal(sanitizeLoadedWorld({}), null);
});

test('a hut is assigned by hand and is not complete on the first tick', () => {
  const w = makeWorld({ seedLabel: 'BUILD' });
  const human = w.humans[0];
  const res = assignBuild(w, { kind: 'hut', humanName: human.name, fast: true });
  assert.equal(res.ok, true);
  assert.ok(res.structure);
  assert.equal(res.structure.complete, false);
  assert.equal(w.tasks.length, 1);
  assert.equal(w.tasks[0].stage, 'gather');
  assert.ok(human.memory.some(m => /asked me to build/i.test(m)));
  assert.equal(assignBuild(w, { kind: 'well', humanName: human.name }).ok, false);
  let guard = 0;
  while (w.tasks.length && guard++ < 120) simulate(w, 1, 0.1);
  assert.equal(w.tasks.length, 0, 'task should finish within two simulated minutes');
  const built = w.structures.find(s => s.id === res.structure.id);
  assert.equal(built.complete, true);
  assert.equal(built.progress, 100);
  assert.equal(built.builderId, human.id);
  assert.equal(human.taskId, null);
});

test('a world without humans cannot build', () => {
  const w = makeWorld({ humansStart: false, seedLabel: 'ALONE' });
  const res = assignBuild(w, { kind: 'tower' });
  assert.equal(res.ok, false);
  assert.match(res.message, /no one/i);
});

test('wishes never spawn an instantly completed building', () => {
  const w = makeWorld({ seedLabel: 'WISH-BUILD' });
  const outcome = applyInterpretation(w, {
    narration: 'A home begins at the edge of the meadow.',
    actions: [{ type: 'assign_build', kind: 'hut', human: w.humans[0].name }]
  });
  assert.equal(outcome.applied.length, 1);
  assert.equal(outcome.applied[0].type, 'assign_build');
  const built = w.structures[w.structures.length - 1];
  assert.equal(built.complete, false);
  assert.equal(built.stage, 'gathering');
  assert.equal(w.tasks.length, 1);
});

test('a failed build wish reports why instead of a false narration', () => {
  const w = makeWorld({ humansStart: false, seedLabel: 'NOBODY' });
  const outcome = applyInterpretation(w, {
    narration: 'A pale tower rises.',
    actions: [{ type: 'add_structure', kind: 'tower' }]
  });
  assert.equal(outcome.applied.length, 0);
  assert.match(outcome.narration, /no one/i);
  assert.equal(w.structures.filter(s => s.kind === 'tower' && !s.complete).length, 0);
});

test('interpretation creates props, animals and people within safe limits', () => {
  const w = makeWorld({ seedLabel: 'WISH-MISC' });
  const beforeProps = w.props.length;
  const outcome = applyInterpretation(w, {
    narration: 'A small grove and three deer arrive.',
    actions: [
      { type: 'add_prop', kind: 'pine', count: 500, area: 'near_water' },
      { type: 'add_animal', species: 'deer', count: 500, area: 'near_forest' },
      { type: 'spawn_human', count: 9, name: 'Test Person', area: 'near_water' }
    ]
  });
  assert.equal(outcome.ok, true);
  assert.ok(w.props.length > beforeProps);
  assert.ok(w.props.length <= beforeProps + 12);
  assert.ok(w.animals.length >= 3);
  assert.ok(w.humans.some(h => h.name === 'Test Person'));
  assert.ok(outcome.applied.length >= 3);
});

test('chat results and build intent are sanitized', () => {
  const intent = sanitizeChatResult({}, null, {
    reply: 'I could do that.', mood: 'hacked', intent: { type: 'build', kind: 'not-a-kind', label: '<b>x</b>' }
  });
  assert.equal(intent.reply, 'I could do that.');
  assert.equal(intent.mood, 'calm');
  assert.equal(intent.intent.kind, 'hut');
  assert.ok(STRUCTURES[intent.intent.kind]);
  assert.equal(inferBuildIntent('Please build a quiet well by the path').kind, 'well');
  assert.equal(inferBuildIntent('Good morning'), null);
  const context = buildAiContext(makeWorld({ seedLabel: 'CTX' }), null);
  assert.ok(Array.isArray(context.humans) && context.humans.length === 4);
});

class FakeStorage {
  isEncryptionAvailable() { return true; }
  encryptString(text) { return Buffer.from('enc:' + text, 'utf8'); }
  decryptString(buf) { return buf.toString('utf8').replace(/^enc:/, ''); }
}

test('starting stores, custom inhabitants and dedication shape a new life', () => {
  const scarce = makeWorld({ startingResources: 0 });
  const abundant = makeWorld({ startingResources: 0.85 });
  assert.ok(abundant.settlement.resources.food > scarce.settlement.resources.food + 40);
  assert.ok(abundant.settlement.resources.wood > scarce.settlement.resources.wood + 40);

  const world = makeWorld();
  const human = createInhabitant(world, {
    name: 'Mira Thorn', ageYears: 37, dedication: 0.92,
    interests: ['nature', 'stories'], socialStyle: 'introvert', speechStyle: 'poetic',
    fear: 'deep water', habit: 'leaves a little bread out for the birds',
    appearance: { skin: '#c58e6a', hair: '#3b2a22', outfit: '#41604f', hairStyle: 'braid', accessory: 'flower' }
  });
  assert.equal(human.name, 'Mira Thorn');
  assert.equal(human.stage, stageFor(37));
  assert.equal(human.dedication, 0.92);
  assert.deepEqual(human.interests, ['nature', 'stories']);
  assert.equal(human.socialStyle, 'introvert');
  assert.equal(human.speechStyle, 'poetic');
  assert.equal(human.fears[0], 'deep water');
  assert.equal(human.habits[0], 'leaves a little bread out for the birds');
  assert.equal(human.appearance.hairStyle, 'braid');

  const low = { dedication: 0.15 };
  assert.ok(dedicationWorkRate({ dedication: 0.95 }) > dedicationWorkRate(low) + 0.5);
  assert.equal(workQuality(low), 'rough');
  assert.ok(['sturdy', 'masterwork'].includes(workQuality({ dedication: 0.95 })));

  const changed = updateAppearance(world, human.id, { hairStyle: 'bun', accessory: 'scarf', skin: 'not-a-colour' });
  assert.equal(changed.ok, true);
  assert.equal(human.appearance.hairStyle, 'bun');
  assert.equal(human.appearance.accessory, 'scarf');
  assert.equal(human.appearance.skin, '#c58e6a');

  const info = observeHuman(world, human.id);
  assert.equal(info.name, 'Mira Thorn');
  assert.match(info.dedication, /Devoted/);
  assert.ok(info.thought.length > 0);
  assert.ok(info.relationships.some(r => r.name !== human.name));
});


test('a careless builder finishes early and rough; a devoted one takes longer and cares', () => {
  function buildWith(dedication) {
    const world = makeWorld({ seedLabel: 'DEDICATION-' + dedication });
    const human = world.humans[0];
    human.dedication = dedication;
    const out = startBuild(world, human, 'monument', 'A test stone', { fromStores: true, silent: true });
    human.x = out.structure.x;
    human.y = out.structure.y + 0.9;
    let seconds = 0;
    while (!out.structure.complete && seconds < 300) {
      simulate(world, 1, 0.1);
      seconds += 1;
    }
    return { seconds, quality: out.structure.quality, complete: out.structure.complete };
  }
  const lazy = buildWith(0.15);
  const devoted = buildWith(0.95);
  assert.equal(lazy.complete, true);
  assert.equal(devoted.complete, true);
  assert.equal(lazy.quality, 'rough');
  assert.ok(devoted.quality === 'sturdy' || devoted.quality === 'masterwork');
  assert.ok(devoted.seconds > lazy.seconds * 1.5, 'devoted work should take measurably longer');
});

test('prayers, blessings and disasters leave accountable history', () => {
  const world = makeWorld();
  const human = world.humans[0];
  const prayer = makePrayer(world, human, PRAYER_KINDS[0].id);
  assert.equal(world.prayers.length, 1);
  assert.equal(prayer.status, 'open');
  const answered = answerPrayer(world, prayer.id, 'match');
  assert.equal(answered.ok, true);
  assert.equal(world.prayers.find(p => p.id === prayer.id).status, 'answered');
  assert.ok(world.divine.answered >= 1);

  const beforeBlessing = human.blessedUntil;
  assert.equal(bless(world, human.id).ok, true);
  assert.ok(human.blessedUntil > beforeBlessing);
  assert.equal(heal(world, human.id).ok, true);
  assert.ok(world.history.some(h => h.kind === 'blessing' || h.kind === 'miracle'));

  const fire = disaster(world, 'wildfire', { x: world.settlement.center.x, y: world.settlement.center.y }, 5);
  assert.equal(fire.ok, true);
  assert.ok(world.hazards.fires.length >= 3);
  assert.ok(world.history.some(h => h.kind === 'disaster'));
  assert.equal(disaster(world, 'meteor', null, 3).ok, false);
});

test('update versions and URLs are parsed without trusting unsafe links', () => {
  assert.deepEqual(parseVersion('v1.2.3'), { major: 1, minor: 2, patch: 3 });
  assert.equal(parseVersion('1.2'), null);
  assert.equal(compareVersions('1.0.1', '1.0.10'), -1);
  assert.equal(compareVersions('2.0.0', '1.9.9'), 1);
  assert.equal(compareVersions('bad', '1.0.0'), 0);
  assert.equal(manifestUrlFrom('http://evil.example/manifest.json', false), '');
  assert.equal(manifestUrlFrom('http://127.0.0.1:8123/manifest.json', true), 'http://127.0.0.1:8123/manifest.json');
  assert.match(manifestUrlFrom('https://example.com/manifest.json', false), /^https:/);
  assert.equal(safeArtifactName('1.2.3', 'https://example.com/WorldSimulator.exe'), 'WorldSimulator-1.2.3-Setup.exe');
  assert.equal(safeArtifactName('1.2.3', 'https://example.com/thing.msi'), 'WorldSimulator-1.2.3-Setup.msi');
  assert.equal(safeArtifactName('1.2.3', 'https://example.com/thing.zip'), 'WorldSimulator-1.2.3-Setup.exe');
});

test('the store encrypts keys, persists settings, and round-trips saves', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-unit-store-'));
  const app = { getPath: () => dir };
  const store = new Store({ app, safeStorage: new FakeStorage(), test: false });
  store.init();
  assert.equal(store.keyStatus().saved, false);
  assert.equal(store.saveKey('sk-or-v1-unitvalid').ok, true);
  assert.equal(store.keyStatus().saved, true);
  assert.equal(store.getKey(), 'sk-or-v1-unitvalid');
  const rawFile = fs.readFileSync(store.keyPath, 'utf8');
  assert.ok(!rawFile.includes('sk-or-v1-unitvalid'));
  store.setSettings({ audio: { volume: 2 }, display: { reduceMotion: true }, model: 'openai/gpt-4o-mini' });
  assert.equal(store.getSettings().audio.volume, 1);
  assert.equal(store.getSettings().display.reduceMotion, true);
  const w = makeWorld({ seedLabel: 'STORE' });
  const save = store.saveWorld(w.id, { world: serializeWorld(w), thumbnail: 'data:image/jpeg;base64,AAAA' });
  assert.equal(save.ok, true);
  assert.equal(store.listSaves().length, 1);
  assert.equal(store.listSaves()[0].name, 'Unit Valley');
  const loaded = store.loadWorld(w.id);
  assert.equal(loaded.ok, true);
  assert.equal(loaded.world.name, 'Unit Valley');
  assert.equal(store.saveWorld('../../evil', { world: w }).ok, false);
  assert.equal(store.loadWorld('../../evil').ok, false);
  assert.equal(store.deleteSave(w.id).ok, true);
  assert.equal(store.listSaves().length, 0);
  assert.equal(store.clearKey().ok, true);
  assert.equal(store.keyStatus().saved, false);
  fs.rmSync(dir, { recursive: true, force: true });
});


test('custom OpenAI-compatible providers are normalized and kept local-safe', () => {
  assert.equal(normalizeBaseUrl('https://example.com/v1/'), 'https://example.com/v1');
  assert.equal(normalizeBaseUrl('https://example.com/v1/chat/completions'), 'https://example.com/v1');
  assert.equal(normalizeBaseUrl('http://127.0.0.1:11434/v1'), 'http://127.0.0.1:11434/v1');
  assert.equal(normalizeBaseUrl('http://localhost:1234/v1'), 'http://localhost:1234/v1');
  assert.equal(normalizeBaseUrl('http://example.com/v1'), null);
  assert.equal(normalizeBaseUrl('https://user:secret@example.com/v1'), null);
  assert.equal(normalizeBaseUrl('file:///tmp/model'), null);
  const config = providerConfig({ provider: 'custom', baseUrl: 'https://models.example/v1', customModel: 'local-model' });
  assert.equal(config.ok, true);
  assert.equal(config.endpoint, 'https://models.example/v1/chat/completions');
  assert.equal(config.model, 'local-model');
  assert.equal(providerConfig({ provider: 'custom', baseUrl: 'https://models.example/v1', customModel: '' }).ok, false);
});

test('OpenRouter validates keys in test mode and returns guarded actions', async () => {
  const store = {
    hasKey: () => true,
    getKey: () => 'sk-or-v1-testvalid',
    getSettings: () => ({ model: 'openai/gpt-4o-mini' })
  };
  const ai = new OpenRouter();
  ai.init(store, true);
  const bad = await ai.validateKey('not-a-key');
  assert.equal(bad.ok, false);
  const good = await ai.validateKey('sk-or-v1-testvalid');
  assert.equal(good.ok, true);
  const interp = await ai.interpret({ command: 'plant a pine grove', context: { humans: ['Fen'] } });
  assert.equal(interp.ok, true);
  assert.ok(interp.data.actions.length > 0);
  assert.ok(interp.data.actions.every(a => typeof a.type === 'string'));
  const chat = await ai.converse({
    human: { name: 'Fen', personality: 'curious', mood: 'calm', memory: [], godHistory: [] },
    world: { name: 'Unit Valley', day: 1, weather: 'clear', climate: 'temperate' },
    message: 'Could you build me a small shrine?', history: [], others: []
  });
  assert.equal(chat.ok, true);
  assert.equal(chat.data.intent.type, 'build');
  assert.equal(chat.data.intent.kind, 'shrine');
  assert.ok(chat.data.reply.length > 0);
});
