/**
 * @name SkinLabs-Hide-Locked-&-Show-Custom-Skins
 * @author Miyzuu
 * @description Escolhe skins customizadas na seleção de campeões e esconde as skins oficiais que você não tem.
 * Instalado e atualizado pelo SkinLabs: mudanças feitas aqui são trocadas na próxima abertura dele.
 */

const CHAMP_SELECT = '/lol-champ-select/v1';
const LAST_CALL_MS = 10_000; // nothing is changed this close to the end…
const LAST_CALL_PART = 0.4; // …or in this last part of a short final phase

let bridge = null; // { url, token } of the running SkinLabs
let screen = null; // the API of the champion select
let session = null;
let starting = null;
let selectedSkin = 0;
let championId = 0;
let names = null; // champion id -> name of its archive (`monkeyking`)
let offer = null; // what SkinLabs has for the champion
let message = ''; // what went wrong here
let hideLocked = true;
let open = false;
let working = false;
let ticking = null;
let ui = null;
let rawSkins = null; // the carousel as the client has it
let rawInfo = null;
let wanted; // the choice under way: a mod, or null for none
const listeners = new Set(); // what the client shows its skins with
const FIRST_ID = 900; // the numbers of the custom skins of a champion; the official ones are far below

// --- Requests ---------------------------------------------------------------------------------------------

async function readBridge() {
  // Pengu marks JSON files as good for a year: another address each time.
  const res = await fetch(`https://plugins/SkinLabs/bridge.json?t=${Date.now()}`, { cache: 'no-store' });
  bridge = await res.json();
}

/** Ask SkinLabs. Its port and token change at every start. */
async function ask(method, path, body) {
  for (let attempt = 0; ; attempt += 1) {
    let res = null;
    try {
      if (!bridge || attempt) await readBridge();
      res = await fetch(`${bridge.url}/client/${path}`, {
        method,
        headers: { 'x-magnolia-token': bridge.token, ...(body && { 'content-type': 'application/json' }) },
        body: body && JSON.stringify(body),
      });
    } catch {
      if (attempt) throw new Error('Abra o SkinLabs para usar skins custom.');
      continue;
    }
    if (res.status === 403 && !attempt) continue;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(inWords(data.error));
    return data;
  }
}

async function lcu(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body && { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.status === 204 ? null : res.json().catch(() => null);
}

function inWords(error) {
  if (/is running/i.test(error || '')) return 'A partida já abriu: não dá mais para trocar.';
  if (/already open/i.test(error || '')) return 'A janela de arquivos já está aberta.';
  return error || 'O SkinLabs não respondeu.';
}

// --- The champion select ----------------------------------------------------------------------------------

export const me = (s) => s?.myTeam?.find((p) => p.cellId === s.localPlayerCellId);

/** Whether it is too late to change anything. */
export function tooLate(timer, now = Date.now()) {
  if (timer?.phase === 'GAME_STARTING') return true;
  if (timer?.phase !== 'FINALIZATION' || timer.isInfinite) return false;
  const left = timer.adjustedTimeLeftInPhase - (now - timer.internalNowInEpochMs);
  return left < Math.min(LAST_CALL_MS, timer.totalTimeInPhase * LAST_CALL_PART);
}

/** The official skins the player has, chromas included. */
export function owned(carousel) {
  const ids = new Set();
  for (const s of carousel || []) {
    if (s.unlocked || s.isBase) ids.add(s.id);
    for (const c of s.childSkins || []) if (c.unlocked) ids.add(c.id);
  }
  return ids;
}

/** The official skin a mod for the skins `numbers` needs: the selected one (`null`: any will do) when it
 * shows on it, else the first the player has. 0: none. */
export function officialFor(numbers, champion, selected, has) {
  if (!numbers?.length) return null;
  if (Math.floor(selected / 1000) === champion && numbers.includes(selected % 1000)) return selected;
  return [...numbers].sort((a, b) => a - b).map((n) => champion * 1000 + n).find((id) => has.has(id)) ?? 0;
}

const showsOnSelected = (mod) => !mod.skins?.length || !selectedSkin
  || Math.floor(selectedSkin / 1000) !== championId || mod.skins.includes(selectedSkin % 1000);

const alias = () => names?.get(championId) || '';

function onSession(next) {
  const fresh = next && (!session || (next.gameId && session.gameId && next.gameId !== session.gameId));
  session = next;
  const id = me(next)?.championId || 0;
  if (!next) {
    starting = null;
    clearInterval(ticking);
    ticking = null;
  } else if (!ticking) {
    ticking = setInterval(render, 250);
  }
  if (fresh || id !== championId) {
    championId = id;
    offer = null;
    wanted = undefined;
    message = '';
    // Restore the saved choices once, including global mods before a champion is picked.
    if (fresh) {
      starting = tooLate(next.timer) ? null : ask('POST', 'begin').catch((e) => console.warn('[SkinLabs]', e.message));
    }
    if (id > 0) load();
  }
  render();
}

async function load() {
  const forChampion = championId;
  const pending = starting;
  try {
    if (!names) {
      const all = await lcu('GET', '/lol-game-data/assets/v1/champion-summary.json');
      names = new Map(all.filter((c) => c.id > 0).map((c) => [c.id, String(c.alias).toLowerCase()]));
    }
    await pending;
    if (starting !== pending || championId !== forChampion || !alias()) return;
    const answer = await ask('GET', `mods/${encodeURIComponent(alias())}`);
    if (starting === pending && accept(answer, forChampion)) {
      await follow(forChampion, () => starting !== pending || working);
    }
  } catch (e) {
    if (starting === pending && forChampion === championId) message = e.message;
  }
  render();
}

function accept(answer, forChampion) {
  if (forChampion !== championId) return false;
  const before = JSON.stringify(offer?.mods?.map((m) => [m.id, m.name, m.enabled, m.chroma, m.parent]));
  offer = answer;
  message = '';
  if (hideLocked !== answer.hide_locked) {
    hideLocked = answer.hide_locked;
    window.DataStore?.set('skinlabs-hide-locked', hideLocked);
  }
  if (before !== JSON.stringify(offer.mods.map((m) => [m.id, m.name, m.enabled, m.chroma, m.parent]))) {
    replay();
    lookAtPictures(offer.mods);
  }
  return true;
}

/** Follow the work of SkinLabs until it is done. */
async function follow(forChampion, changed = () => false) {
  while (offer?.busy && !changed() && forChampion === championId && session) {
    await new Promise((done) => setTimeout(done, 600));
    if (changed() || forChampion !== championId || !session) return;
    const answer = await ask('GET', `mods/${encodeURIComponent(alias())}`);
    if (changed() || !accept(answer, forChampion)) return;
    render();
  }
}

async function putOfficialSkin(mod) {
  const carousel = await lcu('GET', `${CHAMP_SELECT}/skin-carousel-skins`);
  const skin = officialFor(mod.skins, championId, selectedSkin, owned(carousel));
  if (skin === 0) throw new Error('Ela só aparece em skins oficiais que você não tem.');
  if (skin && skin !== selectedSkin) await lcu('PATCH', `${CHAMP_SELECT}/session/my-selection`, { selectedSkinId: skin });
}

/** Run one change at a time, with its error in the panel. */
async function change(work) {
  if (working || tooLate(session?.timer)) return;
  working = true;
  message = '';
  render();
  try {
    await work(championId);
  } catch (e) {
    message = e.message;
  }
  working = false;
  render();
}

/** Put `mod` on, or none. A choice made meanwhile follows; `official`: the client selects the official skin. */
async function choose(mod, official = false) {
  if (tooLate(session?.timer)) {
    replay();
    return;
  }
  wanted = mod;
  replay();
  if (working) return;
  await change(async (forChampion) => {
    while (wanted !== undefined && forChampion === championId) {
      const now = wanted;
      if (now && !official) await putOfficialSkin(now);
      const answer = await ask('POST', 'select', { champion: alias(), id: now?.id ?? null });
      if (!accept(answer, forChampion)) return;
      render();
      await follow(forChampion, () => wanted !== now);
      official = true;
      if (wanted === now) wanted = undefined;
    }
  });
  wanted = undefined;
  replay();
}

const add = () => change(async (forChampion) => {
  const answer = await ask('POST', 'add', { champion: alias() });
  if (!accept(answer, forChampion)) return;
  const { problems = [], already = [], new: added = [] } = answer.imported || {};
  const here = added.filter((a) => offer.mods.some((m) => m.id === a.id)).length;
  if (problems.length) message = 'Um arquivo não pôde ser lido: não é um mod .fantome ou .modpkg.';
  else if (already.length) message = 'Você já tem esta skin.';
  else if (added.length > here) message = 'Adicionada à biblioteca, mas não é uma skin deste campeão.';
});

// --- Leaving out the skins the player does not have ---------------------------------------------------------

export const withoutLocked = (skins) => (hideLocked && Array.isArray(skins)
  ? skins.filter((s) => s.unlocked || s.isBase) : skins);

// --- Custom skins in the client's own carousel ----------------------------------------------------------------

/** The number of a custom skin among those of `champion`. */
export const customId = (champion, mods, mod) => champion * 1000 + FIRST_ID + mods.indexOf(mod);

// The first letters of the names of colours, in English and Portuguese.
const COLOURS = [
  [/^(purple|violet|rox[oa]|violeta|lil[aá][sc]?$)/, '#8b3ff0'], [/^(pink|rosa|magenta)/, '#ff5fb0'], [/^(red|crimson|vermelh|ruby|rubi)/, '#d9252b'],
  [/^(blue|azul|sapphire|safira)/, '#2b6cf0'], [/^(cyan|ciano|teal|turquoise|turquesa|aqua)/, '#22c7d6'], [/^(green|verde|emerald|esmeralda)/, '#25b04b'],
  [/^(yellow|amarel)/, '#ffd83a'], [/^(gold|golden|dourad[oa]|ouro)$/, '#d9a520'], [/^(orange|laranja)/, '#ff8a1f'], [/^(brown|marrom)/, '#7a4a24'],
  [/^(black|pret[oa]|obsidian|obsidiana)$/, '#16161a'], [/^(white|branc[oa]|pearl|p[ée]rola)$/, '#f4f4f4'], [/^(gr[ae]y|silver|cinza|prata)/, '#a7adb5'],
];
const seenColours = new Map(); // of the pictures, by mod

/** The colours of a chroma for its button: those its name says (not those of the skin it belongs to), else the one of its picture. */
export function coloursOf(mod, parentName = '', seen = seenColours.get(mod.id)) {
  const name = mod.name.toLowerCase();
  const own = name.startsWith(parentName.toLowerCase()) ? name.slice(parentName.length) : name;
  const said = own.split(/[^a-zà-ú]+/).map((word) => COLOURS.find(([starts]) => starts.test(word))?.[1]).filter(Boolean);
  return said.length ? [...new Set(said)].slice(0, 2) : [seen || '#f2559c'];
}

/** The strongest colour of the pixels `rgba`: of twelve hues, the one with the most colour in it. */
export function strongest(rgba) {
  const hues = Array.from({ length: 12 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < rgba.length; i += 4) {
    const [r, g, b] = rgba.subarray(i, i + 3);
    const max = Math.max(r, g, b);
    const vivid = max - Math.min(r, g, b);
    if (rgba[i + 3] < 128 || vivid < 40) continue;
    const hue = max === r ? (g - b) / vivid : max === g ? 2 + (b - r) / vivid : 4 + (r - g) / vivid;
    const sum = hues[Math.round(((hue + 6) % 6) * 2) % 12];
    [r, g, b, 1].forEach((v, k) => { sum[k] += v * vivid; });
  }
  const best = hues.reduce((a, b) => (b[3] > a[3] ? b : a));
  return best[3] ? `rgb(${best.slice(0, 3).map((v) => Math.round(v / best[3])).join(', ')})` : '#8a8f98';
}

/** Look at the pictures of the chromas whose name says no colour. */
async function lookAtPictures(mods) {
  for (const mod of mods.filter((m) => m.chroma && m.has_thumb && !seenColours.has(m.id))) {
    try {
      const res = await fetch(`${bridge.url}/client/thumb/${encodeURIComponent(mod.id)}`, { headers: { 'x-magnolia-token': bridge.token } });
      if (!res.ok) continue;
      const canvas = Object.assign(document.createElement('canvas'), { width: 32, height: 32 });
      const draw = canvas.getContext('2d');
      draw.drawImage(await createImageBitmap(await res.blob()), 0, 0, 32, 32);
      seenColours.set(mod.id, strongest(draw.getImageData(0, 0, 32, 32).data));
      replay();
    } catch (e) {
      console.warn('[SkinLabs]', e);
    }
  }
}

/** The skins of the client with the custom `mods` among them: each as a skin of the champion, or as a chroma of
 * the skin it belongs to. */
export function withCustoms(skins, champion, mods, picture) {
  if (!Array.isArray(skins) || !mods?.length || Math.floor((skins[0]?.id || 0) / 1000) !== champion) return skins;
  const has = owned(skins);
  const base = skins.find((s) => s.isBase) || skins[0];
  const out = skins.map((s) => ({ ...s, childSkins: [...(s.childSkins || [])] }));
  const officialOf = (mod) => {
    const id = officialFor(mod.skins, champion, base.id, has);
    if (id === 0) return null;
    return skins.find((s) => s.id === id || s.childSkins?.some((c) => c.id === id)) || base;
  };
  const made = (mod, like) => ({
    ...like, id: customId(champion, mods, mod), name: mod.name, championId: champion, isBase: false, unlocked: true, disabled: false,
    stillObtainable: false, productType: null, rarityGemPath: '', emblems: [], splashVideoPath: null, groupSplash: '',
    ownership: { ...like.ownership, owned: true, loyaltyReward: false }, childSkins: [], colors: [], chromaPreviewPath: null,
    parentSkinId: undefined, tilePath: picture(mod) || like.tilePath,
  });
  for (const mod of mods.filter((m) => !m.chroma)) {
    const like = officialOf(mod);
    if (like) out.push(made(mod, like));
  }
  for (const mod of mods.filter((m) => m.chroma)) {
    const like = officialOf(mod);
    const parent = mod.parent ? out.find((s) => s.id === customId(champion, mods, mods.find((m) => m.id === mod.parent)))
      : like && out.find((s) => s.id === like.id);
    if (!like || !parent) continue;
    const image = picture(mod);
    // A skin without chromas gets a wheel: the client looks for the picture of its own preview.
    parent.chromaPreviewPath ||= parent.tilePath;
    parent.childSkins.push({
      ...made(mod, like), parentSkinId: parent.id, chromaPreviewPath: image || like.tilePath, chromaPath: image || like.tilePath,
      colors: coloursOf(mod, mods.find((m) => m.id === mod.parent)?.name),
    });
  }
  return out;
}

const picture = (mod) => (mod.has_thumb && bridge ? `${bridge.url}/api/thumb/${encodeURIComponent(mod.id)}` : '');
const modOf = (id) => offer?.mods?.find((m) => customId(championId, offer.mods, m) === id);

const shownSkins = () => withCustoms(withoutLocked(rawSkins), championId, offer?.stopped ? [] : offer?.mods, picture);

/** The client is told that the custom skin in use is the one selected. */
function shownInfo() {
  const mod = wanted === undefined ? offer?.mods?.find((m) => m.enabled) : offer?.mods?.find((m) => m.id === wanted?.id);
  if (!rawInfo || !mod || offer.stopped || (wanted === undefined && !showsOnSelected(mod))) return rawInfo;
  return { ...rawInfo, selectedSkinId: customId(championId, offer.mods, mod) };
}

/** Show the skins again, after something changed here. */
function replay() {
  for (const what of ['skins', 'info']) {
    for (const l of listeners) {
      const data = what === 'skins' ? rawSkins : rawInfo;
      if (l.what !== what || !data || l.context?.isDestroyed || l.context?.isDestroying) continue;
      try {
        l.show(what === 'skins' ? shownSkins() : shownInfo());
      } catch (e) {
        console.warn('[SkinLabs]', e);
      }
    }
  }
}

/** The client selects skins with a request: one for a custom skin becomes that of the official skin below it. */
function translateSelection(body) {
  let asked;
  try {
    asked = JSON.parse(body);
  } catch {
    return body;
  }
  if (!asked?.selectedSkinId) return body;
  const mod = modOf(asked.selectedSkinId);
  if (!mod) {
    if (wanted || offer?.mods?.some((m) => m.enabled)) setTimeout(() => choose(null, true));
    return body;
  }
  const official = officialFor(mod.skins, championId, selectedSkin, owned(rawSkins)) ?? selectedSkin;
  setTimeout(() => choose(mod, true));
  return JSON.stringify({ ...asked, selectedSkinId: official || selectedSkin });
}

function watchSelections() {
  const { open: openRequest, send } = XMLHttpRequest.prototype;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.skinlabs = /^patch$/i.test(method) && String(url).endsWith(`${CHAMP_SELECT}/session/my-selection`);
    return openRequest.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (body) {
    return send.call(this, this.skinlabs && typeof body === 'string' ? translateSelection(body) : body);
  };
}

/** The carousel gets its skins from `getDataBinding` of the client's own library: ours are put among them. */
export function filterCarousel(libs) {
  const original = libs.getDataBinding;
  if (typeof original !== 'function') return;
  libs.getDataBinding = function getDataBinding(plugin, ...rest) {
    const made = original.call(this, plugin, ...rest);
    return plugin === 'rcp-fe-lol-champ-select' ? Promise.resolve(made).then(withFilter) : made;
  };
  function withFilter(bind) {
    const filtered = (self, [path, ...others]) => {
      const binding = Reflect.apply(bind, self, [path, ...others]);
      if (path !== '/lol-champ-select' || binding.skinlabs) return binding;
      const observe = binding.observe;
      binding.skinlabs = true;
      binding.observe = function (what, context, callback, ...more) {
        const kind = { '/v1/skin-carousel-skins': 'skins', '/v1/skin-selector-info': 'info' }[what];
        if (!kind || typeof callback !== 'function') return observe.call(this, what, context, callback, ...more);
        const listener = { what: kind, context, show: (data) => callback.call(context, data) };
        listeners.add(listener);
        return observe.call(this, what, context, (data) => {
          if (kind === 'skins') rawSkins = data;
          else {
            rawInfo = data;
            selectedSkin = data?.selectedSkinId || 0;
          }
          listener.show(kind === 'skins' ? shownSkins() : shownInfo());
        }, ...more);
      };
      const { unobserve } = binding;
      binding.unobserve = function (what, context, ...more) {
        for (const l of listeners) if (l.context === context) listeners.delete(l);
        return unobserve?.call(this, what, context, ...more);
      };
      return binding;
    };
    // A proxy: everything else the function has (`bindTo`) stays as it is.
    return new Proxy(bind, { apply: (_, self, args) => filtered(self, args) });
  }
}

// --- What the player sees -----------------------------------------------------------------------------------

const CSS = `
/* Beside the middle, where the chroma wheel of the skin in the centre is. */
.skinlabs-open { position: absolute; left: 0; bottom: -34px; z-index: 5; }
.skinlabs-btn { font-family: var(--font-body, 'Spiegel', sans-serif); font-size: 12px; font-weight: 700; line-height: 1;
  padding: 7px 14px; color: #cdbe91; background: #1e2328; border: 1px solid #785a28; border-radius: 2px;
  cursor: pointer; white-space: nowrap; pointer-events: auto; }
.skinlabs-btn:hover:not(:disabled), .skinlabs-btn:focus-visible { color: #f0e6d2; border-color: #c8aa6e; background: #2a2f36; outline: none; }
.skinlabs-btn:disabled { color: #7e7b70; border-color: #3c3c41; cursor: default; }
.skinlabs-panel { position: absolute; left: 50%; bottom: 190px; transform: translateX(-50%); z-index: 50; box-sizing: border-box;
  width: 460px; padding: 14px; color: #f0e6d2; background: #010a13; border: 1px solid #785a28; pointer-events: auto;
  font-family: var(--font-body, 'Spiegel', sans-serif); font-size: 12px; }
.skinlabs-list { display: flex; flex-wrap: wrap; gap: 8px; max-height: 250px; margin: 0 0 12px; padding: 0; overflow-y: auto; list-style: none; }
.skinlabs-mod { display: block; box-sizing: border-box; width: 100px; padding: 0; text-align: center; color: #cdbe91; background: #1e2328;
  border: 2px solid #3c3c41; font: inherit; cursor: pointer; }
.skinlabs-mod:hover:not(:disabled), .skinlabs-mod:focus-visible { border-color: #785a28; color: #f0e6d2; outline: none; }
.skinlabs-mod[aria-pressed="true"] { border-color: #c8aa6e; color: #f0e6d2; }
.skinlabs-mod:disabled { cursor: default; opacity: .55; }
.skinlabs-mod[aria-pressed="true"]:disabled { opacity: 1; }
.skinlabs-pic { display: flex; align-items: center; justify-content: center; height: 72px; overflow: hidden; background: #0a1428; font-size: 22px; }
.skinlabs-pic img { width: 100%; height: 100%; object-fit: cover; }
.skinlabs-name { display: block; padding: 5px 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.skinlabs-foot { display: flex; align-items: center; gap: 10px; }
.skinlabs-said { flex: 1; min-width: 0; line-height: 1.35; color: #cdbe91; }
.skinlabs-said[data-kind="good"] { color: #0acbe6; }
.skinlabs-said[data-kind="bad"] { color: #ff8f8f; }
`;

function el(tag, className, text) {
  const e = document.createElement(tag);
  e.className = className;
  if (text !== undefined) e.textContent = text;
  if (tag === 'button') e.type = 'button';
  return e;
}

function build() {
  const style = el('style', 'skinlabs-style', CSS);
  document.head.append(style);
  const button = el('button', 'skinlabs-btn skinlabs-open', 'Skins custom');
  button.onclick = () => {
    open = !open;
    render();
    if (open && !working) load();
  };
  const panel = el('div', 'skinlabs-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Skins custom');
  const list = el('ul', 'skinlabs-list');
  const foot = el('div', 'skinlabs-foot');
  const more = el('button', 'skinlabs-btn', '+ Adicionar');
  more.onclick = add;
  const said = el('span', 'skinlabs-said');
  said.setAttribute('role', 'status');
  const back = el('button', 'skinlabs-btn', 'Voltar à skin certa');
  back.onclick = () => change(() => putOfficialSkin(offer.mods.find((m) => m.enabled)));
  foot.append(more, said, back);
  panel.append(list, foot);
  document.addEventListener('mousedown', (e) => {
    if (open && !panel.contains(e.target) && !button.contains(e.target)) {
      open = false;
      render();
    }
  });
  return { button, panel, list, more, said, back, shown: '' };
}

/** What the panel says, and how it is meant. */
export function status({ offer: o, message: m, working: w, late, shows }) {
  if (m) return [m, 'bad'];
  if (!o) return ['Procurando suas skins…', ''];
  if (o.stopped) return ['Os mods estão desligados desde a última partida. Religue-os na janela do SkinLabs.', 'bad'];
  const on = o.mods.find((x) => x.enabled);
  if (w || o.busy) return [/download/i.test(o.step || '') ? 'Preparando… (baixando arquivos)' : 'Aplicando…', ''];
  if (on?.applied && !shows) return ['A custom não aparece na skin oficial escolhida.', 'bad'];
  if (on?.applied && !o.notice) return ['Pronta.', 'good'];
  if (on) return ['Escolhida, mas ainda fora do jogo. Clique nela de novo para aplicar.', 'bad'];
  if (o.problem) return ['Esta skin não pôde ser aplicada. Veja o motivo no SkinLabs.', 'bad'];
  if (late) return ['Tarde demais para trocar nesta partida.', ''];
  return [o.mods.length ? '' : 'Nenhuma skin habilitada para este campeão.', ''];
}

function render() {
  const home = screen?.getElement('skin-carousel');
  const visible = !!home && !!session && championId > 0 && !!alias();
  if (!visible) {
    open = false;
    ui?.button.remove();
    ui?.panel.remove();
    return;
  }
  ui ||= build();
  if (ui.button.parentNode !== home) {
    if (getComputedStyle(home).position === 'static') home.style.position = 'relative';
    home.append(ui.button);
  }
  ui.button.setAttribute('aria-expanded', String(open));
  const inUse = offer?.mods?.find((m) => m.enabled);
  const label = message ? 'Skins custom: ver problema' : working || offer?.busy ? 'Aplicando skin…'
    : inUse?.applied && showsOnSelected(inUse) ? 'Skin custom pronta' : 'Skins custom';
  if (ui.button.textContent !== label) ui.button.textContent = label;
  if (!open) {
    ui.panel.remove();
    return;
  }
  const around = screen.getElement('main-container') || document.body;
  if (ui.panel.parentNode !== around) around.append(ui.panel);

  const late = tooLate(session.timer);
  const mods = offer?.mods || [];
  const on = mods.find((m) => m.enabled);
  const blocked = late || working || !offer || offer.stopped;
  // Built again only when it changes, or a click would miss its button.
  const key = JSON.stringify([bridge?.url, mods.map((m) => [m.id, m.name, m.has_thumb, m.enabled, m.others]), !!offer]);
  if (key !== ui.shown) {
    ui.shown = key;
    ui.list.replaceChildren(...(offer ? [null, ...mods] : []).map((mod) => {
      const tile = el('button', 'skinlabs-mod');
      const picture = el('span', 'skinlabs-pic', mod ? (mod.has_thumb ? '' : mod.name.slice(0, 2)) : '∅');
      if (mod?.has_thumb) {
        const img = el('img', '');
        img.alt = '';
        img.src = `${bridge.url}/api/thumb/${encodeURIComponent(mod.id)}`;
        img.onerror = () => { picture.textContent = mod.name.slice(0, 2); };
        picture.append(img);
      }
      tile.append(picture, el('span', 'skinlabs-name', mod ? mod.name : 'Sem custom'));
      tile.title = !mod ? 'Usar a skin oficial' : mod.name + (mod.others?.length ? ` (também muda: ${mod.others.join(', ')})` : '');
      tile.setAttribute('aria-pressed', String(mod ? !!mod.enabled : !on));
      tile.onclick = () => (working ? undefined : choose(mod));
      const item = el('li', '');
      item.append(tile);
      return item;
    }));
  }
  ui.list.querySelectorAll('button').forEach((b) => { b.disabled = blocked; });
  ui.more.disabled = late || working || !offer;
  const [text, kind] = status({ offer, message, working, late, shows: !on || showsOnSelected(on) });
  if (ui.said.textContent !== text) ui.said.textContent = text;
  ui.said.dataset.kind = kind;
  ui.back.hidden = !on || showsOnSelected(on) || late || working;
}

// --- Start --------------------------------------------------------------------------------------------------

/** Called by Pengu Loader, which holds the client back until this returns: nothing is waited for here. */
export function init(context) {
  const rcp = context?.rcp || window.rcp;
  const socket = context?.socket;
  hideLocked = window.DataStore?.get('skinlabs-hide-locked') ?? true;
  rcp.postInit('rcp-fe-common-libs', (libs) => {
    try {
      filterCarousel(libs);
    } catch (e) {
      console.warn('[SkinLabs] the carousel stays as it is:', e);
    }
  });
  watchSelections();
  rcp.postInit('rcp-fe-lol-champ-select', (api) => {
    screen = api;
    api.addEventListener('show', render);
    api.addEventListener('hide', render);
  });
  socket.observe(`${CHAMP_SELECT}/session`, (e) => onSession(e.eventType === 'Delete' ? null : e.data));
  socket.observe(`${CHAMP_SELECT}/skin-selector-info`, (e) => {
    selectedSkin = e.data?.selectedSkinId || 0;
    render();
  });
  // The client was reloaded during a champion select.
  lcu('GET', `${CHAMP_SELECT}/session`).then(async (s) => {
    selectedSkin = (await lcu('GET', `${CHAMP_SELECT}/skin-selector-info`))?.selectedSkinId || 0;
    if (!session) onSession(s);
  }).catch(() => {});
}
