// node --test plugin/test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { coloursOf, customId, filterCarousel, me, officialFor, owned, status, strongest, tooLate, withCustoms } from './index.js';

test('each champion select starts saved mods once without touching the carousel', async (t) => {
  const { init } = await import('./index.js?session-test');
  const original = globalThis.fetch;
  const posts = [];
  let notify;
  globalThis.window = {};
  globalThis.XMLHttpRequest = class {};
  globalThis.fetch = async (url, options) => {
    if (options?.method === 'POST') posts.push(url);
    const data = url.includes('bridge.json') ? { url: 'http://localhost' }
      : url.endsWith('champion-summary.json') ? [{ id: 233, alias: 'Briar' }]
      : url.endsWith('/mods/briar') ? { mods: [], hide_locked: true } : null;
    return { ok: true, json: async () => data };
  };
  const end = () => notify({ eventType: 'Delete' });
  t.after(() => {
    end();
    globalThis.fetch = original;
    delete globalThis.window;
    delete globalThis.XMLHttpRequest;
  });
  init({ rcp: { postInit() {} }, socket: { observe(path, fn) { if (path.endsWith('/session')) notify = fn; } } });
  const update = (championId, phase = 'PLANNING') => notify({ eventType: 'Update', data: {
    localPlayerCellId: 1, myTeam: [{ cellId: 1, championId }], timer: { phase },
  } });
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  await flush();
  update(0);
  await flush();
  assert.equal(posts.length, 1);
  update(233);
  update(233);
  await flush();
  end();
  update(233);
  await flush();
  assert.equal(posts.length, 2);
  end();
  update(233, 'GAME_STARTING');
  await flush();
  assert.deepEqual(posts, ['http://localhost/client/begin', 'http://localhost/client/begin']);
});

test('locks near the end of the final phase, sooner than the match', () => {
  const at = (left, total, more) => tooLate({ phase: 'FINALIZATION', adjustedTimeLeftInPhase: left, totalTimeInPhase: total, internalNowInEpochMs: 1000, ...more }, 1000);
  assert.equal(at(10_001, 30_000), false);
  assert.equal(at(9_999, 30_000), true);
  assert.equal(at(4_100, 10_000), false); // practice tool
  assert.equal(at(3_900, 10_000), true);
  assert.equal(at(0, 30_000, { isInfinite: true }), false);
  assert.equal(tooLate({ phase: 'FINALIZATION', adjustedTimeLeftInPhase: 30_000, totalTimeInPhase: 30_000, internalNowInEpochMs: 0 }, 21_000), true);
  assert.equal(tooLate({ phase: 'BAN_PICK', adjustedTimeLeftInPhase: 1, internalNowInEpochMs: 0 }, 9), false);
  assert.equal(tooLate({ phase: 'GAME_STARTING' }), true);
});

test('finds the official skin a mod shows on', () => {
  const has = owned([{ id: 233000, isBase: true }, { id: 233001 }, { id: 233020, unlocked: true, childSkins: [{ id: 233025, unlocked: true }, { id: 233026 }] }]);
  assert.deepEqual([...has], [233000, 233020, 233025]);
  assert.equal(officialFor([0], 233, 233025, has), 233000);
  assert.equal(officialFor([0, 25], 233, 233025, has), 233025); // what is selected stays
  assert.equal(officialFor([26, 25, 1], 233, 233000, has), 233025);
  assert.equal(officialFor([1, 26], 233, 233000, has), 0);
  assert.equal(officialFor([0], 233, 62000, has), 233000); // still that of the champion before
  assert.equal(officialFor(null, 233, 233000, has), null);
});

test('the carousel of the champion select only gets the skins the player has', async () => {
  const seen = [];
  class Binding { observe(what, context, callback) { callback.call(context, [{ id: 1, isBase: true }, { id: 2 }, { id: 3, unlocked: true }]); } }
  // As in the client: a promise of a function that has `bindTo`.
  const libs = { getDataBinding: () => Promise.resolve(Object.assign(() => new Binding(), { bindTo: 1 })) };
  filterCarousel(libs);
  const watch = async (plugin, path, what) => {
    (await libs.getDataBinding(plugin))(path).observe(what, 'me', function (skins) { seen.push([this.toString(), skins.map((s) => s.id).join()]); });
  };
  await watch('rcp-fe-lol-champ-select', '/lol-champ-select', '/v1/skin-carousel-skins');
  await watch('rcp-fe-lol-champ-select', '/lol-champ-select', '/v1/other');
  await watch('rcp-fe-lol-store', '/lol-champ-select', '/v1/skin-carousel-skins');
  assert.deepEqual(seen, [['me', '1,3'], ['me', '1,2,3'], ['me', '1,2,3']]);
  assert.equal((await libs.getDataBinding('rcp-fe-lol-champ-select')).bindTo, 1);
});

test('only says it is ready when it is', () => {
  const said = (offer, more) => status({ offer, message: '', working: false, late: false, shows: true, ...more })[0];
  const mod = { id: 'a', enabled: true, applied: true };
  assert.equal(said({ mods: [mod] }), 'Pronta.');
  assert.equal(said({ mods: [mod], busy: true }), 'Aplicando…');
  assert.notEqual(said({ mods: [mod], notice: 'taken out' }), 'Pronta.');
  assert.notEqual(said({ mods: [{ ...mod, applied: false }] }), 'Pronta.');
  assert.notEqual(said({ mods: [mod] }, { shows: false }), 'Pronta.');
  assert.match(said({ mods: [] }), /Nenhuma skin/);
});

test('finds the player', () => {
  assert.equal(me({ localPlayerCellId: 2, myTeam: [{ cellId: 1 }, { cellId: 2, championId: 7 }] }).championId, 7);
  assert.equal(me(null), undefined);
});

test('custom skins are skins of the champion, recolours are chromas', () => {
  const skins = [
    { id: 233000, isBase: true, unlocked: true, name: 'Briar', tilePath: 'base', splashPath: 'splash', childSkins: [] },
    { id: 233010, unlocked: true, name: 'Primordiana', tilePath: 't', chromaPreviewPath: 'p', childSkins: [{ id: 233011, unlocked: true }] },
  ];
  const mods = [
    { id: 'pump', name: 'Pumpkin', skins: [0], has_thumb: true },
    { id: 'pump-purple', name: 'Pumpkin Purple', skins: [0], chroma: true, parent: 'pump', has_thumb: true },
    { id: 'red', name: 'Red', skins: [0], chroma: true, parent: null },
    { id: 'ten', name: 'Ten', skins: [10], chroma: true, parent: null },
    { id: 'none', name: 'None', skins: [55] },
  ];
  const before = JSON.stringify(skins);
  const out = withCustoms(skins, 233, mods, (m) => (m.has_thumb ? `pic-${m.id}` : ''));
  assert.equal(JSON.stringify(skins), before);
  assert.deepEqual(out.map((s) => s.name), ['Briar', 'Primordiana', 'Pumpkin']); // nothing without its official skin
  const [base, ten, pump] = out;
  assert.deepEqual([pump.id, pump.tilePath, pump.splashPath, pump.unlocked, pump.isBase], [233900, 'pic-pump', 'splash', true, false]);
  assert.deepEqual(pump.childSkins.map((c) => [c.name, c.parentSkinId]), [['Pumpkin Purple', 233900]]);
  assert.ok(pump.chromaPreviewPath && base.chromaPreviewPath); // both get a wheel
  assert.deepEqual(base.childSkins.map((c) => [c.name, c.parentSkinId, c.id]), [['Red', 233000, customId(233, mods, mods[2])]]);
  assert.deepEqual(ten.childSkins.map((c) => c.name ?? c.id), [233011, 'Ten']);
  assert.equal(withCustoms(skins, 62, mods, () => ''), skins); // the skins of the champion before
});

test('the button of a chroma has its colour', () => {
  const of = (name, parent, seen) => coloursOf({ id: 'x', name }, parent, seen);
  assert.deepEqual(of('Jack o Valentine Briar Purple Chroma', 'Jack o Valentine Briar'), ['#8b3ff0']);
  assert.deepEqual(of('Red Riding Briar Azul', 'Red Riding Briar'), ['#2b6cf0']);
  assert.deepEqual(of('Briar preto e dourado'), ['#16161a', '#d9a520']);
  assert.deepEqual(of('Briar v2', 'Briar', 'rgb(1, 2, 3)'), ['rgb(1, 2, 3)']);
  assert.equal(strongest(Uint8ClampedArray.of(255, 255, 255, 255, 120, 20, 200, 255, 120, 20, 200, 255, 200, 20, 20, 255)), 'rgb(120, 20, 200)');
  assert.equal(strongest(Uint8ClampedArray.of(9, 9, 9, 255)), '#8a8f98');
});
