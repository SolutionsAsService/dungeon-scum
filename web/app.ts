// Browser table for the first slice: you (seat p1) against bots, all running the same engine a server would.
// The UI only ever reads viewFor(): opponents' hands and the decks stay hidden, exactly as over a network.
import { apply, awaiting, createGame, viewFor, BUY_COST } from '../engine/game.ts';
import type { GameView } from '../engine/game.ts';
import { PERSONALITIES, chooseAction, chooseOffer } from '../engine/ai.ts';
import { RACES, CLASSES } from '../engine/cards.ts';
import type { Action, Card, GameState } from '../engine/types.ts';
import { avatar, cardArt } from './art.ts';
import { Session } from './online.ts';
import { isMuted, reactionFor, sfx, toggleMute } from './sound.ts';

let ME = 'p1';
const app = document.getElementById('app')!;
let game: GameState | null = null; // solo mode: the whole game runs in this tab
let online: Session | null = null; // online mode: the server owns the game
let view: GameView | null = null;
let selected: string | null = null;
let give = new Set<string>();
let holdKey = '';
let offeredSerial = 0;
let busy = false;
let helpPrice = 0;
let artIds = new Set<string>();
fetch('art/manifest.json').then((r) => (r.ok ? r.json() : [])).then((ids: string[]) => { artIds = new Set(ids); if (game) render(); }).catch(() => {});

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const persona = (id: string) => PERSONALITIES[(Number(id.slice(1)) - 2 + PERSONALITIES.length) % PERSONALITIES.length];
const isBot = (id: string) => id !== ME;

function tryApply(a: Action): { ok: boolean; error?: string } {
  if (online) return { ok: !online.room?.spectating }; // online: the server decides, and tells us if it refuses
  const r = apply(game, a);
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}
function act(a: Action): void {
  if (online) { online.send({ t: 'action', action: a }); selected = null; give.clear(); return; }
  const r = apply(game!, a);
  if (!r.ok) { flash(r.error); return; }
  game = r.state;
  selected = null;
  give.clear();
  render();
  void drive();
}
function flash(msg: string): void {
  const el = document.getElementById('flash');
  if (el) { el.textContent = msg; setTimeout(() => { if (el.textContent === msg) el.textContent = ''; }, 3500); }
}

// ---- bot driver: bots act one step at a time; the human is waited for and consulted at key moments ----
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function drive(): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    for (let guard = 0; guard < 2000 && game && game.phase !== 'over'; guard++) {
      const s = game;
      if (s.combat?.stage === 'fight' && offeredSerial !== s.combat.serial) {
        offeredSerial = s.combat.serial;
        for (const p of s.players.filter((p) => isBot(p.id))) {
          const o = chooseOffer(game!, p.id, persona(p.id));
          if (o) { const r = apply(game!, o); if (r.ok) game = r.state; }
        }
        render();
        continue;
      }
      const wait = awaiting(s);
      const bots = wait.filter(isBot);
      const hero = s.players[s.active];
      // Pause when a bot is about to fight or flee so the human can offer help or sabotage.
      const key = s.combat ? `${s.combat.serial}:${s.combat.stage}` : '';
      if (s.combat && isBot(hero.id) && (s.combat.stage === 'fight' || s.combat.stage === 'flee') && holdKey !== key) { render(); return; }
      if (!bots.length) { render(); return; }
      await sleep(s.combat ? 700 : 450);
      if (game !== s) continue; // the human acted meanwhile
      const r = apply(game, chooseAction(game, bots[0], persona(bots[0])));
      if (!r.ok) { console.error('bot refused:', r.error); return; }
      game = r.state;
      render();
    }
  } finally { busy = false; render(); }
}

const logo = () => 'DUNGEON SCUM'.split('').map((ch) => (ch === ' ' ? ' ' : `<span>${ch}</span>`)).join('');
let seenLog = 0;
function react(lines: string[]): void {
  const hit = [...lines].reverse().map(reactionFor).find(Boolean);
  if (!hit) return;
  sfx[hit.sound]();
  const el = document.createElement('div');
  el.className = `burst ${hit.kind}`;
  el.setAttribute('role', 'status');
  el.textContent = hit.word;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

// ---- rendering -------------------------------------------------------------------------------
function cardHtml(c: Card, extra = ''): string {
  const num = c.kind === 'monster' ? c.level : c.kind === 'item' ? `+${c.bonus}` : '';
  const kind = c.kind === 'item' ? c.slot : c.kind;
  // Contributors: add web/art/<card-id>.svg and list the id in web/art/manifest.json; it replaces the doodle below.
  return `<div class="card kind-${c.kind} rarity-${c.rarity} ${selected === c.uid ? 'sel' : ''} ${give.has(c.uid) ? 'give' : ''} ${extra}" data-uid="${esc(c.uid)}" title="${esc(c.name)}">
    ${num !== '' ? `<div class="n">${num}</div>` : ''}<div class="t">${esc(c.name)}</div>
    <div class="art">${cardArt(c)}${artIds.has(c.id) ? `<img src="art/${esc(c.id)}.svg" alt="">` : ''}<div class="k">${esc(kind)}</div></div><div class="x">${esc(c.text)}</div></div>`;
}
function sumHtml(title: string, b: { total: number; lines: { label: string; value: number }[] }, cls = ''): string {
  return `<div class="sum"><div class="name">${esc(title)}</div><div class="total ${cls}">${b.total}</div>${b.lines.filter((l) => l.value !== 0 || l.label.includes('(')).map((l) => `<div class="l"><span>${esc(l.label)}</span><span class="${l.value < 0 ? 'neg' : 'pos'}">${l.value > 0 ? '+' : ''}${l.value}</span></div>`).join('')}</div>`;
}

function seatHtml(p: GameView['players'][number], v: GameView): string {
  const rc = p.race ? RACES[p.race].name : 'No race', cl = p.cls ? CLASSES[p.cls].name : 'No class';
  return `<div class="seat ${v.players[v.active].id === p.id ? 'active' : ''} ${p.id === ME ? 'me' : ''}">
    <div class="ava">${avatar(p.name)}</div>
    <h3><span>${esc(p.name)}${p.id === ME ? ' (you)' : ''}</span><span class="lv">Lv ${p.level}</span></h3>
    <div class="sub">${rc} · ${cl} · 🪙${p.gold} · 🃏${p.handCount}</div>
    <div>${p.equipped.map((i) => `<span class="chip" title="${esc(i.text)}">${esc(i.name)} +${i.bonus}</span>`).join('')}${p.curses.map((c) => `<span class="chip curse" title="${esc(c.name)}">☠ ${esc(c.name)}${c.turnsLeft !== undefined ? ` (${c.turnsLeft})` : ''}</span>`).join('')}</div></div>`;
}

function candidates(c: Card, v: GameView): { label: string; a: Action }[] {
  const out: { label: string; a: Action }[] = [];
  const others = v.players.filter((p) => p.id !== ME);
  if (c.kind === 'item') out.push({ label: 'Equip', a: { type: 'equip', player: ME, cardId: c.uid } });
  if (c.kind === 'race' || c.kind === 'class') out.push({ label: `Become ${c.name}`, a: { type: 'setIdentity', player: ME, cardId: c.uid } });
  if (c.kind === 'monster') {
    out.push({ label: 'Look for trouble', a: { type: 'lookForTrouble', player: ME, cardId: c.uid } });
    out.push({ label: 'Add to the fight', a: { type: 'addMonster', player: ME, cardId: c.uid } });
  }
  if (c.kind === 'curse') for (const o of others) out.push({ label: `Curse ${o.name}`, a: { type: 'playCurse', player: ME, cardId: c.uid, target: o.id } });
  if (c.kind === 'action') {
    if (c.effect.type === 'steal') for (const o of others) out.push({ label: `Steal from ${o.name}`, a: { type: 'playAction', player: ME, cardId: c.uid, target: o.id } });
    else out.push({ label: 'Play', a: { type: 'playAction', player: ME, cardId: c.uid } });
  }
  return out;
}

function render(): void {
  if (online) { view = online.view; ME = view?.me ?? ''; }
  else if (game) view = viewFor(game, ME);
  else view = null;
  if (!view) { online ? renderLobby() : renderSetup(); return; }
  if (view.log.length < seenLog) seenLog = 0;
  if (view.log.length > seenLog) { react(view.log.slice(seenLog)); seenLog = view.log.length; }
  const v = view;
  const me = v.players.find((p) => p.id === ME) ?? v.players[0]; // spectators watch from seat 1's side (hand hidden)
  const watching = !!online?.room?.spectating;
  const hero = v.players[v.active];
  const wait = v.awaiting;
  const myTurn = hero.id === ME;
  const c = v.combat;
  const sel = me.hand.find((x) => x.uid === selected) ?? me.equipped.find((x) => x.uid === selected);
  const excess = me.hand.length - me.handLimit;

  // centre
  let centre = '';
  if (c) {
    const h = v.combatInfo!.hero, m = v.combatInfo!.monster;
    const winning = h.total > m.total;
    const stage = c.stage === 'fight' ? 'The fight is on: boost, recruit help, or sabotage.' : c.stage === 'response' ? 'Response window: everyone may pass or play a card.' : 'The hero lost and must flee!';
    centre = `<h2>${esc(hero.name)} fights — ${esc(stage)}</h2>
      <div class="fightrow">${c.monsters.map((m) => cardHtml(m as Card)).join('')}
      ${sumHtml(`${hero.name}${c.helper ? ' + ' + v.players.find((p) => p.id === c.helper!.id)!.name : ''}`, h, winning ? 'win' : 'lose')}
      <div class="vs">VS</div>${sumHtml('The dungeon', m, winning ? 'lose' : 'win')}</div>
      <div class="hint">${c.helper ? `Helper: ${esc(v.players.find((p) => p.id === c.helper!.id)!.name)} for ${c.helper.price} treasure(s). ` : ''}${c.proposal ? `Offer pending from ${esc(v.players.find((p) => p.id === c.proposal!.id)!.name)} (${c.proposal.price} treasure(s)). ` : ''}${winning ? 'Hero is winning.' : 'Ties go to the dungeon.'}${c.stage === 'flee' ? ` Escape needs a ${escapeTarget(game, c)}+ on a d6.` : ''}</div>`;
  } else {
    centre = `<h2>${esc(hero.name)}'s turn ${v.turnNumber}</h2><div class="hint">${({ door: 'Waiting to open the door.', postDoor: 'A quiet room. Look for trouble with a monster from your hand, or loot the room.', charity: 'End of turn.', over: 'Game over.' } as Record<string, string>)[v.phase] ?? ''}</div>`;
  }
  if (v.rule) centre += `<div class="rule">⚡ Today's rule: ${esc(v.rule.name)}</div>`;
  // primary actions
  const btn = (label: string, a: Action, cls = '') => `<button class="${cls}" data-act='${esc(JSON.stringify(a))}' ${tryApply(a).ok ? '' : 'disabled'}>${esc(label)}</button>`;
  let bar = '';
  if (v.phase === 'door' && myTurn) bar = btn('🚪 Open the door', { type: 'openDoor', player: ME }, 'big');
  else if (v.phase === 'postDoor' && myTurn) bar = btn('Loot the room (draw a card)', { type: 'lootRoom', player: ME }) + btn('End turn', { type: 'endTurn', player: ME }, 'alt');
  else if (v.phase === 'charity' && myTurn) bar = excess > 0
    ? `<span class="hint">Hand limit ${me.handLimit}: click cards to mark ${excess} to give away.</span><button data-give="1" ${give.size >= 1 && give.size <= excess ? '' : 'disabled'}>Give ${give.size} card(s) to the lowest-level player</button>`
    : btn('End turn', { type: 'endTurn', player: ME }, 'big');
  else if (c?.stage === 'fight' && myTurn) bar = c.proposal ? btn('Accept help', { type: 'answerHelp', player: ME, accept: true }) + btn('Decline', { type: 'answerHelp', player: ME, accept: false }, 'alt') : btn('⚔️ Ready — fight!', { type: 'ready', player: ME }, 'big');
  else if (c?.stage === 'fight' && !myTurn) {
    const total = c.monsters.reduce((n, m) => n + m.rewardTreasures, 0);
    bar = `<span class="hint">Help ${esc(hero.name)} for</span><select id="price">${Array.from({ length: total + 1 }, (_, i) => `<option value="${i}" ${i === helpPrice ? 'selected' : ''}>${i} treasure(s)</option>`).join('')}</select><button data-offer="1">Offer help</button>${isBot(hero.id) ? '<button class="alt" data-hold="1">Let the fight proceed ▶</button>' : ''}`;
  }
  else if (c?.stage === 'response' && wait.includes(ME)) bar = btn('Pass', { type: 'pass', player: ME }, 'big');
  else if (c?.stage === 'response') bar = '<span class="hint">Waiting for the table…</span>';
  else if (c?.stage === 'flee' && myTurn) bar = btn('🎲 Roll to escape', { type: 'rollEscape', player: ME }, 'big');
  else if (c?.stage === 'flee') bar = '<button class="alt" data-hold="1">Watch the escape roll ▶</button>';
  else if (!myTurn && !c) bar = '<span class="hint">Waiting for the bots…</span>';

  const detail = sel ? `<div class="panel detail"><h3>${esc(sel.name)}</h3><div class="k">${esc(sel.kind)} · ${esc(sel.rarity)}</div><div>${esc(sel.text)}</div><div class="flavor">${esc(sel.flavor)}</div>
      <div class="btns">${me.equipped.some((i) => i.uid === sel.uid) ? btn('Unequip', { type: 'unequip', player: ME, cardId: sel.uid }) : candidates(sel, v).map((x) => btn(x.label, x.a)).join('')}
      ${excess > 0 && v.phase !== 'door' && myTurn && me.hand.includes(sel) ? `<button class="alt" data-togglegive="${esc(sel.uid)}">${give.has(sel.uid) ? 'Keep' : 'Mark to give away'}</button>` : ''}</div></div>` : '<div class="panel detail hint">Click a card to see what you can do with it.</div>';

  app.innerHTML = `<div class="table">
    <div class="top"><div class="logo">${logo()}</div><div class="meta"><span class="pill">🚪 ${v.doorDeckCount} · 💰 ${v.treasureDeckCount}</span><span class="pill">Race to Lv ${v.winLevel}</span>${online ? `<span class="pill" title="Share this code or the invite link">Room ${esc(online.room!.code)}</span><span class="pill" id="clock"></span>${watching ? '<span class="pill">👀 Watching</span>' : ''}` : `<span class="pill" title="Type this seed on the setup screen to replay the same deal">Seed ${game!.seed}</span>`}<span class="pill">Turn ${v.turnNumber}</span><button class="alt" data-mute="1" aria-label="Toggle sound">${isMuted() ? '🔇' : '🔊'}</button><button class="alt" data-restart="1">${online ? 'Leave' : 'New game'}</button></div></div>
    <div class="main"><div class="opps">${v.players.filter((p) => p.id !== me.id).map((p) => seatHtml(p, v)).join('')}</div>
      <div class="center">${centre}<div class="actions">${bar}</div><div id="flash" class="hint"></div></div>
      <div class="mine">${seatHtml(me, v)}<div>${me.equipped.map((i) => `<span class="chip eq" data-uid="${esc(i.uid)}">${esc(i.name)} +${i.bonus}</span>`).join('') || '<span class="hint">No equipment. Yet.</span>'}</div>
        ${me.gold >= BUY_COST && myTurn && ['door', 'postDoor', 'charity'].includes(v.phase) ? btn(`Buy a level (${BUY_COST} gold)`, { type: 'buyLevel', player: ME }) : ''}</div>
      <div class="hand">${me.hand.map((x) => cardHtml(x)).join('') || '<span class="hint">Your hand is empty.</span>'}</div></div>
    <div class="side">${detail}<div class="panel log">${v.log.slice(-40).map((l) => `<div>${esc(l)}</div>`).join('')}</div></div></div>
    ${v.phase === 'over' ? `<div class="overlay"><div class="box"><div class="mascots">${avatar(v.players.find((p) => p.id === v.winner)!.name)}</div><h1>${esc(v.players.find((p) => p.id === v.winner)!.name)} wins the dungeon!</h1><p>Level ${v.winLevel}, won the hard way: by beating a monster.</p>${online ? `${watching ? '' : `<button class="big" data-online='{"t":"rematch"}'>${online.room!.seats.find((x) => x.id === ME)?.ready ? 'Waiting for the others…' : 'Rematch'}</button>`}<button class="alt" data-restart="1">Leave table</button>` : '<button class="big" data-restart="1">Play again</button>'}</div></div>` : ''}`;
  const log = app.querySelector('.log'); if (log) log.scrollTop = log.scrollHeight;
}

let tab: 'solo' | 'online' = 'solo';
const savedName = () => localStorage.getItem('dungeon-scum-name') ?? 'Adventurer';
const nameInput = () => ((document.getElementById('name') as HTMLInputElement | null)?.value.trim() || savedName()).slice(0, 16);
const inviteUrl = () => `${location.origin}${location.pathname}?room=${online?.room?.code ?? ''}`;
const modeRadios = () => `<div class="modes" role="radiogroup" aria-label="Game mode">
      <label class="mode"><input type="radio" name="mode" value="10" checked>Standard Dungeon<small>Race to Level 10</small></label>
      <label class="mode"><input type="radio" name="mode" value="7">Quick Crawl<small>Level 7, bonus level per win</small></label></div>`;
const chosenMode = () => Number((document.querySelector('input[name=mode]:checked') as HTMLInputElement | null)?.value ?? 10);

function onlineCmd(m: { t: string; [k: string]: unknown }): void {
  if (m.t === 'connect') {
    const name = nameInput(); localStorage.setItem('dungeon-scum-name', name);
    online?.close();
    online = new Session(name, () => render(), () => { online?.close(); online = null; view = null; render(); });
    const first = m.first as object;
    // send the first command as soon as the hello round-trip completes
    const t = setInterval(() => { if (online?.status === 'online') { clearInterval(t); online.send(first); online.send({ t: 'rooms' }); } }, 50);
    seenLog = 0; render(); return;
  }
  if (m.t === 'create') { m.winLevel = chosenMode(); m.bots = Number((document.getElementById('obots') as HTMLSelectElement | null)?.value ?? 0); m.public = (document.getElementById('opublic') as HTMLInputElement | null)?.checked ?? false; }
  if (m.t === 'join' && !m.code) m.code = (document.getElementById('code') as HTMLInputElement).value;
  online?.send(m);
}

function renderLobby(): void {
  const o = online!;
  const r = o.room;
  if (!r) { app.innerHTML = `<div class="setup"><span class="logo">${logo()}</span><p class="hint">${o.status === 'online' ? 'Finding a table…' : 'Connecting to the dungeon…'}</p>${o.error ? `<p class="hint" role="alert">${esc(o.error)}</p>` : ''}<button class="alt" data-restart="1">Back</button></div>`; return; }
  app.innerHTML = `<div class="setup lobby"><span class="logo">${logo()}</span>
    <h2>Room <span class="code">${esc(r.code)}</span></h2>
    <p class="hint">Share the code, or <button class="alt" id="copy">copy the invite link</button>. ${r.public ? 'This table is public.' : 'This table is private.'}</p>
    <ul class="seats">${r.seats.map((x) => `<li class="${x.online ? '' : 'away'}">${avatar(x.name)}<b>${esc(x.name)}</b>${x.host ? ' 👑' : ''}${x.bot ? ' 🤖' : ''}<span class="pill">${x.bot || x.host || x.ready ? 'ready' : 'not ready'}</span></li>`).join('')}</ul>
    ${r.spectating ? '<p class="hint">👀 You are watching this table.</p>' : ''}
    <div class="btns">${r.isHost ? `<button data-online='{"t":"addBot"}' ${r.seats.length >= 6 ? 'disabled' : ''}>Add bot</button><button class="alt" data-online='{"t":"removeBot"}'>Remove bot</button>
      <button data-online='{"t":"mode","winLevel":${r.winLevel === 10 ? 7 : 10}}' class="alt">Mode: ${r.winLevel === 10 ? 'Standard (Lv 10)' : 'Quick Crawl (Lv 7)'}</button>
      <button class="alt" data-online='{"t":"visibility","public":${!r.public}}'>${r.public ? 'Make private' : 'Make public'}</button>
      <button class="big" data-online='{"t":"start"}' ${r.seats.length < 2 ? 'disabled' : ''}>Start the game</button>`
      : r.spectating ? '' : `<button class="big" data-online='{"t":"ready","ready":${!r.seats[r.seat]?.ready}}'>Ready / not ready</button>`}
      <button class="alt" data-restart="1">Leave</button></div>
    <div id="flash" class="hint" role="alert">${esc(o.error)}</div></div>`;
}

function renderSetup(): void {
  const tabs = `<div class="tabs" role="tablist"><button role="tab" aria-selected="${tab === 'solo'}" data-tab="solo" class="${tab === 'solo' ? '' : 'alt'}">Solo vs bots</button><button role="tab" aria-selected="${tab === 'online'}" data-tab="online" class="${tab === 'online' ? '' : 'alt'}">Online</button></div>`;
  if (tab === 'online') {
    app.innerHTML = `<div class="setup"><span class="logo">${logo()}</span>${tabs}
    <label>Your name <input id="name" value="${esc(savedName())}" maxlength="16"></label>
    <button class="big" data-online='{"t":"connect","first":{"t":"quick"}}'>⚡ Quick match</button>
    <p class="hint">Or host a table for friends:</p>${modeRadios()}
    <label>Bot seats <select id="obots"><option>0</option><option>1</option><option>2</option></select></label>
    <label class="check"><input type="checkbox" id="opublic"> Public table (anyone can quick-match in)</label>
    <button id="ocreate">Create a table</button>
    <label>Have a code? <input id="code" placeholder="ABCD" maxlength="4" autocapitalize="characters" autocomplete="off"></label>
    <button class="alt" id="ojoin">Join with code</button></div>`;
    return;
  }
  app.innerHTML = `<div class="setup"><span class="logo">${logo()}</span>${tabs}
    <div class="mascots">${avatar('Gelatinous')}${avatar('Sir Reginald')}${avatar('Tax Collector')}</div>
    <p>Open the door. Beat the monster. <b>Betray your friends.</b> Be the first to reach the top level by beating a monster. Everyone else will help you right up until they won't.</p>
    <label>Your name <input id="name" value="${esc(savedName())}" maxlength="16"></label>
    <div class="modes" role="radiogroup" aria-label="Game mode">
      <label class="mode"><input type="radio" name="mode" value="10" checked>Standard Dungeon<small>Race to Level 10</small></label>
      <label class="mode"><input type="radio" name="mode" value="7">Quick Crawl<small>Level 7, bonus level per win</small></label></div>
    <label>Bots <select id="bots"><option>1</option><option selected>2</option><option>3</option><option>4</option><option>5</option></select></label>
    <label>Seed (blank = random) <input id="seed" placeholder="e.g. 42" inputmode="numeric"></label>
    <button class="big" id="start">Enter the dungeon!</button>
    <p class="hint">Want real people? Try the Online tab: quick match, or invite friends with a code.</p></div>`;
}

function start(): void {
  const name = nameInput(); localStorage.setItem('dungeon-scum-name', name);
  const bots = Number((document.getElementById('bots') as HTMLSelectElement).value);
  const seedRaw = (document.getElementById('seed') as HTMLInputElement).value.trim();
  const seed = seedRaw ? Number(seedRaw) || 1 : Math.floor(Math.random() * 2 ** 31);
  const winLevel = Number((document.querySelector('input[name=mode]:checked') as HTMLInputElement).value);
  game = createGame({ seed, winLevel, names: [name, ...Array.from({ length: bots }, (_, i) => PERSONALITIES[i % PERSONALITIES.length].name)] });
  holdKey = ''; offeredSerial = 0; selected = null; give.clear(); seenLog = game.log.length;
  render();
  void drive();
}

app.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-mute]')) { toggleMute(); return render(); }
  if (t.closest('#start')) { sfx.click(); return start(); }
  if (t.closest('#ocreate')) return onlineCmd({ t: 'connect', first: { t: 'create', winLevel: chosenMode(), bots: Number((document.getElementById('obots') as HTMLSelectElement).value), public: (document.getElementById('opublic') as HTMLInputElement).checked } });
  if (t.closest('#ojoin')) { const code = (document.getElementById('code') as HTMLInputElement).value.trim(); if (code) return onlineCmd({ t: 'connect', first: { t: 'join', code } }); return; }
  if (t.closest('[data-restart]')) { if (online) { online.send({ t: 'leave' }); online.close(); online = null; history.replaceState(null, '', location.pathname); } game = null; view = null; return render(); }
  if (t.closest('[data-tab]')) { tab = (t.closest('[data-tab]') as HTMLElement).dataset.tab as 'solo' | 'online'; return render(); }
  const ob = t.closest('[data-online]') as HTMLElement | null;
  if (ob) { onlineCmd(JSON.parse(ob.dataset.online!)); return; }
  if (t.closest('#copy')) { void navigator.clipboard?.writeText(inviteUrl()); flash('Invite link copied!'); return; }
  const b = t.closest('button') as HTMLButtonElement | null;
  if (b?.dataset.act) return act(JSON.parse(b.dataset.act));
  if (b?.dataset.give) return act({ type: 'charity', player: ME, cardIds: [...give] });
  if (b?.dataset.togglegive) { const u = b.dataset.togglegive; give.has(u) ? give.delete(u) : give.add(u); return render(); }
  if (b?.dataset.offer) { const price = Number((document.getElementById('price') as HTMLSelectElement).value); helpPrice = price; return act({ type: 'proposeHelp', player: ME, price }); }
  if (b?.dataset.hold && game?.combat) { holdKey = `${game.combat.serial}:${game.combat.stage}`; render(); return void drive(); }
  const card = t.closest('[data-uid]') as HTMLElement | null;
  if (card && view) {
    const uid = card.dataset.uid!;
    selected = selected === uid ? null : uid;
    render();
  }
});

setInterval(() => {
  const el = document.getElementById('clock');
  const d = online?.room?.deadline;
  if (el) el.textContent = d && view && view.phase !== 'over' ? `⏱ ${Math.max(0, Math.ceil((d - Date.now()) / 1000))}s` : '';
}, 500);
const invited = new URLSearchParams(location.search).get('room');
if (invited) { tab = 'online'; render(); onlineCmd({ t: 'connect', first: { t: 'join', code: invited } }); } else render();
