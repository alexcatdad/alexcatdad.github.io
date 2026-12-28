import {
  actionCatalog,
  buffCatalog,
  collectibleCatalog,
  consumableCatalog,
  debuffCatalog,
  isSafeRoom,
  locationCatalog,
  metaUpgrades,
} from './catalog';
import { previewUpgrade } from './engine';
import type {
  BoredState,
  BuffKey,
  CollectibleKey,
  ConsumableKey,
  DebuffKey,
  LastRunState,
  LeaderboardEntry,
  PlayerArchetype,
  RunState,
  UiRefs,
} from './types';

export interface RenderGameUiOptions {
  leaderboard?: LeaderboardEntry[];
  leaderboardSource?: string;
  telemetryLines?: string[];
  onRecapDismiss?: (run: LastRunState) => void;
}

export function readRequiredElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing required element: ${id}`);
  }
  return element as T;
}

export function readUiRefs(): UiRefs {
  return {
    statTime: readRequiredElement('stat-time'),
    statDepth: readRequiredElement('stat-depth'),
    statHp: readRequiredElement('stat-hp'),
    statAtk: readRequiredElement('stat-atk'),
    statGuard: readRequiredElement('stat-guard'),
    statLuck: readRequiredElement('stat-luck'),
    statGold: readRequiredElement('stat-gold'),
    statGoal: readRequiredElement('stat-goal'),
    statRelic: readRequiredElement('stat-relic'),
    roomTitle: readRequiredElement('room-title'),
    roomDescription: readRequiredElement('room-description'),
    roomIntent: readRequiredElement('room-intent'),
    roomMission: readRequiredElement('room-mission'),
    roomRisk: readRequiredElement('room-risk'),
    transitionAscii: readRequiredElement<HTMLPreElement>('transition-ascii'),
    choiceList: readRequiredElement('choice-list'),
    questRole: readRequiredElement('quest-role'),
    questMotivation: readRequiredElement('quest-motivation'),
    questObjective: readRequiredElement('quest-objective'),
    runSummary: readRequiredElement('run-summary'),
    recapPanel: readRequiredElement('recap-panel'),
    recapTitle: readRequiredElement('recap-title'),
    recapList: readRequiredElement<HTMLUListElement>('recap-list'),
    eventLog: readRequiredElement<HTMLUListElement>('event-log'),
    eventLogViewport: readRequiredElement('event-log-viewport'),
    startRunBtn: readRequiredElement<HTMLButtonElement>('action-start-run'),
    restartRunBtn: readRequiredElement<HTMLButtonElement>('action-restart-run'),
    abandonRunBtn: readRequiredElement<HTMLButtonElement>('action-abandon-run'),
    resetBtn: readRequiredElement<HTMLButtonElement>('action-reset'),
    telemetryResetBtn: readRequiredElement<HTMLButtonElement>('telemetry-reset'),
    metaAliasInput: readRequiredElement<HTMLInputElement>('meta-alias'),
    metaShards: readRequiredElement('meta-shards'),
    metaRuns: readRequiredElement('meta-runs'),
    metaWins: readRequiredElement('meta-wins'),
    metaBestDepth: readRequiredElement('meta-best-depth'),
    inventoryCollectibles: readRequiredElement<HTMLUListElement>('inventory-collectibles'),
    inventoryConsumables: readRequiredElement<HTMLUListElement>('inventory-consumables'),
    inventoryDebuffs: readRequiredElement<HTMLUListElement>('inventory-debuffs'),
    upgradeList: readRequiredElement('upgrade-list'),
    leaderboardList: readRequiredElement<HTMLUListElement>('leaderboard-list'),
    leaderboardStatus: readRequiredElement('leaderboard-status'),
    telemetrySummary: readRequiredElement('telemetry-summary'),
    sidebarPanel: readRequiredElement<HTMLDialogElement>('sidebar-panel'),
    sidebarToggle: readRequiredElement<HTMLButtonElement>('sidebar-toggle'),
    sidebarClose: readRequiredElement<HTMLButtonElement>('sidebar-close'),
  };
}

/* ────────────────────────────────────
   HELPERS
   ──────────────────────────────────── */

/** Remove all children from a DOM element (safe alternative to innerHTML = '') */
function clearChildren(el: HTMLElement): void {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

/* ────────────────────────────────────
   STAT CHANGE TRACKING & FLASH
   ──────────────────────────────────── */

interface StatSnapshot {
  depth: string;
  atk: string;
  guard: string;
  luck: string;
  gold: string;
  relic: string;
}

interface RenderCache {
  prevStats: StatSnapshot | null;
  roomSignature: string;
  upgradeSignature: string;
  logSource: string;
  logCount: number;
  displayedRecap: LastRunState | null;
}

const renderCaches = new WeakMap<UiRefs, RenderCache>();

function roomSignature(state: BoredState): string {
  const run = state.run;
  if (!run) return 'idle';
  if (run.phase === 'buff') return `buff:${run.buffChoices.join(',')}`;
  if (run.phase === 'transition') return 'transition';
  if (!run.room) return 'empty';
  const unavailableMoves = run.room.options
    .filter(({ id }) => actionCatalog[id].timeCost > run.timeLeft)
    .map(({ id }) => id);
  return [
    'room',
    run.room.type,
    run.room.title,
    run.gold,
    run.hp,
    run.consumables.tonic,
    run.consumables.smoke_bomb,
    run.flags.smokeShield,
    run.whistled,
    run.guardianOpening,
    ...unavailableMoves,
  ].join(':');
}

function logSourceKey(state: BoredState): string {
  if (state.run) return `run:${state.run.seed}`;
  if (state.lastRun) return `last:${state.lastRun.seed}`;
  return 'none';
}

/** Update text with a fade animation only when the value changes */
function setTextAnimated(el: HTMLElement, text: string): void {
  if (el.textContent === text) return;
  el.textContent = text;
  el.classList.remove('dungeon-text-swap');
  void el.offsetWidth;
  el.classList.add('dungeon-text-swap');
}

function flashChip(el: HTMLElement): void {
  const chip = el.closest('.dungeon-chip');
  if (!chip) return;
  chip.classList.remove('dungeon-chip--flash');
  void (chip as HTMLElement).offsetWidth;
  chip.classList.add('dungeon-chip--flash');
}

/* ────────────────────────────────────
   CHOICE BUTTON SYSTEM
   ──────────────────────────────────── */

const KEYBOARD_LABELS = ['A', 'B', 'Enter'];

/** Maps action kind to color tint class */
function choiceColorClass(choiceId: string): string {
  if (choiceId.startsWith('battle_') || choiceId.startsWith('boss_') || choiceId === 'use_smoke') {
    return 'dungeon-choice--combat';
  }
  if (choiceId === 'rest_breathe' || choiceId === 'shrine_pray' || choiceId === 'use_tonic') {
    return 'dungeon-choice--safe';
  }
  if (
    choiceId === 'cache_smash' ||
    choiceId === 'trap_dash' ||
    choiceId === 'trap_salvage' ||
    choiceId === 'shrine_bless' ||
    choiceId === 'lore_pledge' ||
    choiceId === 'merchant_leave'
  ) {
    return 'dungeon-choice--risky';
  }
  return 'dungeon-choice--neutral';
}

function choiceColorClassForBuff(): string {
  return 'dungeon-choice--buff';
}

function createChoiceButton(
  label: string,
  description: string,
  dataset: Record<string, string>,
  index: number,
  colorClass: string,
  cost?: string
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `dungeon-choice ${colorClass}`;

  Object.entries(dataset).forEach(([key, value]) => {
    button.dataset[key] = value;
  });

  const top = document.createElement('div');
  top.className = 'dungeon-choice__top';

  const title = document.createElement('span');
  title.className = 'dungeon-choice__label';
  title.textContent = label;

  const kbd = document.createElement('kbd');
  kbd.className = 'dungeon-kbd';
  kbd.textContent = KEYBOARD_LABELS[index] || String(index + 1);

  top.appendChild(title);
  if (cost !== undefined) {
    const costLabel = document.createElement('span');
    costLabel.className = 'dungeon-choice__cost';
    costLabel.textContent = cost;
    top.appendChild(costLabel);
  }
  top.appendChild(kbd);

  const desc = document.createElement('p');
  desc.className = 'dungeon-choice__desc';
  desc.textContent = description;

  button.appendChild(top);
  button.appendChild(desc);
  return button;
}

/* ────────────────────────────────────
   REFRESH FUNCTIONS
   ──────────────────────────────────── */

function refreshMeta(state: BoredState, els: UiRefs): void {
  els.metaShards.textContent = state.meta.shards.toString();
  els.metaRuns.textContent = state.meta.runs.toString();
  els.metaWins.textContent = state.meta.wins.toString();
  els.metaBestDepth.textContent = state.meta.bestDepth.toString();

  if (document.activeElement !== els.metaAliasInput) {
    els.metaAliasInput.value = state.meta.alias;
  }
}

function setInventoryList<T extends string>(
  target: HTMLUListElement,
  entries: Partial<Record<T, number>>,
  fallbackText: string,
  labels: Record<T, { label: string }>
): void {
  clearChildren(target);

  const keys = (Object.keys(entries) as T[]).filter((key) => (entries[key] || 0) > 0);
  if (!keys.length) {
    const empty = document.createElement('li');
    empty.textContent = fallbackText;
    empty.className = 'dungeon-empty-text';
    target.appendChild(empty);
    return;
  }

  keys.forEach((key) => {
    const row = document.createElement('li');
    row.className = 'dungeon-inv-row';

    const name = document.createElement('span');
    name.textContent = labels[key].label;
    name.className = 'dungeon-inv-row__name';

    const count = document.createElement('span');
    count.textContent = `x${entries[key] || 0}`;
    count.className = 'dungeon-inv-row__count';

    row.appendChild(name);
    row.appendChild(count);
    target.appendChild(row);
  });
}

function refreshInventory(state: BoredState, els: UiRefs): void {
  const runOrLast: RunState | LastRunState | null = state.run || state.lastRun;
  const collectibles = runOrLast?.collectibles || {
    relic_shard: 0,
    mimic_tooth: 0,
    guardian_sigil: 0,
  };
  const consumables: Record<ConsumableKey, number> = state.run?.consumables || {
    tonic: 0,
    smoke_bomb: 0,
  };
  const debuffs: Partial<Record<DebuffKey, number>> = state.run?.debuffs || {};

  setInventoryList<CollectibleKey>(
    els.inventoryCollectibles,
    collectibles,
    'No collectibles yet',
    collectibleCatalog
  );
  setInventoryList<ConsumableKey>(
    els.inventoryConsumables,
    consumables,
    'No consumables',
    consumableCatalog
  );
  setInventoryList<DebuffKey>(els.inventoryDebuffs, debuffs, 'No active debuffs', debuffCatalog);
}

function refreshRunStats(state: BoredState, els: UiRefs, cache: RenderCache): void {
  const barTimeFill = document.getElementById('bar-time-fill');
  const barHpFill = document.getElementById('bar-hp-fill');

  els.statGoal.textContent = 'Floor 9';

  if (!state.run) {
    els.statTime.textContent = '60.0';
    els.statDepth.textContent = '1';
    els.statHp.textContent = '0';
    els.statAtk.textContent = '0';
    els.statGuard.textContent = '0';
    els.statLuck.textContent = '0';
    els.statGold.textContent = '0';
    els.statRelic.textContent =
      state.lastRun?.reason === 'relic secured' ? 'Secured (last run)' : 'Missing';

    if (barTimeFill) {
      barTimeFill.style.width = '100%';
      barTimeFill.removeAttribute('data-urgent');
      barTimeFill.removeAttribute('data-critical');
    }
    if (barHpFill) {
      barHpFill.style.width = '100%';
      barHpFill.removeAttribute('data-low');
    }
    cache.prevStats = null;
    return;
  }

  const newStats: StatSnapshot = {
    depth: state.run.floor.toString(),
    atk: state.run.attack.toString(),
    guard: state.run.guard.toString(),
    luck: state.run.luck.toString(),
    gold: state.run.gold.toString(),
    relic: state.run.relicSecured ? 'Secured' : 'Missing',
  };

  // Time bar
  els.statTime.textContent = state.run.timeLeft.toFixed(1);
  const timePct = Math.max(0, (state.run.timeLeft / 60) * 100);
  if (barTimeFill) {
    barTimeFill.style.width = `${timePct}%`;
    if (state.run.timeLeft <= 10) {
      barTimeFill.setAttribute('data-critical', 'true');
      barTimeFill.removeAttribute('data-urgent');
    } else if (state.run.timeLeft <= 25) {
      barTimeFill.setAttribute('data-urgent', 'true');
      barTimeFill.removeAttribute('data-critical');
    } else {
      barTimeFill.removeAttribute('data-urgent');
      barTimeFill.removeAttribute('data-critical');
    }
  }

  // HP bar
  const hpText = `${Math.max(0, Math.round(state.run.hp))}/${Math.round(state.run.maxHp)}`;
  els.statHp.textContent = hpText;
  const hpPct = Math.max(0, (state.run.hp / state.run.maxHp) * 100);
  if (barHpFill) {
    barHpFill.style.width = `${hpPct}%`;
    if (hpPct <= 30) {
      barHpFill.setAttribute('data-low', 'true');
    } else {
      barHpFill.removeAttribute('data-low');
    }
  }

  // Stat chips with flash on change
  const statEntries: [keyof StatSnapshot, HTMLElement][] = [
    ['depth', els.statDepth],
    ['atk', els.statAtk],
    ['guard', els.statGuard],
    ['luck', els.statLuck],
    ['gold', els.statGold],
    ['relic', els.statRelic],
  ];

  statEntries.forEach(([key, el]) => {
    const newVal = newStats[key];
    el.textContent = newVal;
    if (cache.prevStats && cache.prevStats[key] !== newVal) {
      flashChip(el);
    }
  });

  cache.prevStats = newStats;
}

function refreshQuestBrief(state: BoredState, els: UiRefs): void {
  if (!state.run) {
    setTextAnimated(els.questRole, 'You are Nyx, the Lantern Courier.');
    setTextAnimated(els.questMotivation, 'Dawn is missing, and Nyx has a letter to deliver.');
    setTextAnimated(els.questObjective, 'Reach floor 9 and recover the Dawn Relic.');
    return;
  }

  const currentLocation = state.run.room
    ? locationCatalog[state.run.room.locationKey].label
    : locationCatalog.corridor.label;

  setTextAnimated(
    els.questRole,
    `${state.meta.alias} · Floor ${state.run.floor} · ${currentLocation}`
  );
  els.questMotivation.textContent = '';

  if (state.run.phase === 'buff') {
    setTextAnimated(els.questObjective, 'Choose a gift for the journey.');
    return;
  }

  if (state.run.phase === 'transition') {
    setTextAnimated(els.questObjective, 'Choose where Nyx goes next.');
    return;
  }

  setTextAnimated(
    els.questObjective,
    'Only actions spend time. Take your time choosing. Each action costs the seconds shown.'
  );
}

function refreshSummary(state: BoredState, els: UiRefs): void {
  if (state.run) {
    const buffNames = (Object.keys(state.run.buffs) as BuffKey[])
      .map((key) => {
        const buff = buffCatalog.find((entry) => entry.key === key);
        if (!buff) return null;
        const count = state.run?.buffs[key] || 0;
        return count > 1 ? `${buff.label} x${count}` : buff.label;
      })
      .filter((value): value is string => Boolean(value))
      .join(', ');

    const buffText = buffNames.length > 0 ? buffNames : 'None yet';
    const collectibles = (Object.entries(state.run.collectibles) as [CollectibleKey, number][])
      .map(([key, count]) => `${collectibleCatalog[key].label} x${count}`)
      .join(', ');
    const consumables = (Object.entries(state.run.consumables) as [ConsumableKey, number][])
      .map(([key, count]) => `${consumableCatalog[key].label} x${count}`)
      .join(', ');
    const debuffs = (Object.keys(state.run.debuffs) as DebuffKey[])
      .map((key) => debuffCatalog[key].label)
      .join(', ');

    const chainText = state.run.forcedScenario ? ` Next chain: ${state.run.forcedScenario}.` : '';

    setTextAnimated(
      els.runSummary,
      `Floor ${state.run.floor}` +
        ` · Buffs: ${buffText}` +
        ` · Debuffs: ${debuffs || 'none'}` +
        ` · Collectibles: ${collectibles || 'none'}` +
        ` · Consumables: ${consumables || 'none'}` +
        chainText
    );
    return;
  }

  if (!state.lastRun) {
    setTextAnimated(els.runSummary, 'No journey yet. Start when Nyx is ready.');
    return;
  }

  const status = state.lastRun.victory ? 'Victory' : 'Defeat';
  setTextAnimated(
    els.runSummary,
    `${status}: depth ${state.lastRun.depth},` +
      ` earned ${state.lastRun.shardsEarned} ${state.lastRun.shardsEarned === 1 ? 'shard' : 'shards'},` +
      ` ${state.lastRun.timeLeft.toFixed(1)}s left.`
  );
}

function intentLabel(intent: string): string {
  if (intent === 'fast') return 'Fast strike · harder to beat, +1 damage on hit';
  if (intent === 'heavy') return 'Heavy hit · +3 damage on hit';
  if (intent === 'debuff') return 'Dirty trick · greater chance to rattle Nyx';
  return '';
}

function refreshRoom(state: BoredState, els: UiRefs, cache: RenderCache): void {
  const immersiveRoom =
    state.run?.phase === 'room' && Boolean(els.choiceList.closest('[data-immersive]'));
  const sig = immersiveRoom ? 'immersive-room' : roomSignature(state);
  const sigChanged = sig !== cache.roomSignature;
  cache.roomSignature = sig;

  // Default: hide transition art
  els.transitionAscii.classList.add('hidden');
  els.transitionAscii.textContent = '';

  if (!state.run) {
    setTextAnimated(els.roomTitle, 'Another letter waits');
    setTextAnimated(
      els.roomDescription,
      'Spend shards in your satchel or light the lantern for another delivery.'
    );
    els.roomIntent.textContent = '';
    els.roomMission.textContent = '';
    els.roomRisk.textContent = '';
    if (sigChanged) {
      clearChildren(els.choiceList);
    }
    return;
  }

  if (state.run.phase === 'buff') {
    setTextAnimated(els.roomTitle, 'A gift for Nyx');
    setTextAnimated(
      els.roomDescription,
      state.run.floor === 3
        ? 'The letter is safe, but dawn is still missing. Choose a gift for the journey.'
        : state.run.floor === 6
          ? 'Nyx carries the letter deeper, closer to the missing dawn. Choose a gift for the journey.'
          : 'Choose one gift for this journey.'
    );
    setTextAnimated(els.roomMission, 'This gift lasts for the journey.');
    els.roomIntent.textContent = '';
    els.roomRisk.textContent = '';

    if (sigChanged) {
      clearChildren(els.choiceList);
      state.run.buffChoices.forEach((buffKey, index) => {
        const buff = buffCatalog.find((entry) => entry.key === buffKey);
        if (!buff) return;
        const btn = createChoiceButton(
          buff.label,
          buff.description,
          { buffKey },
          index,
          choiceColorClassForBuff()
        );
        btn.classList.add('dungeon-choice--enter');
        btn.style.animationDelay = `${index * 0.06}s`;
        els.choiceList.appendChild(btn);
      });
    }
    return;
  }

  if (state.run.phase === 'transition') {
    const frames = [
      '[ @............. ]\n  /|\\  echoes\n  / \\  in stone',
      '[ .@............ ]\n  /|\\  echoes\n  / \\  in stone',
      '[ ..@........... ]\n  /|\\  echoes\n  / \\  in stone',
      '[ ...@.......... ]\n  /|\\  echoes\n  / \\  in stone',
      '[ ....@......... ]\n  /|\\  echoes\n  / \\  in stone',
      '[ .....@........ ]\n  /|\\  echoes\n  / \\  in stone',
      '[ ......@....... ]\n  /|\\  echoes\n  / \\  in stone',
      '[ .......@...... ]\n  /|\\  echoes\n  / \\  in stone',
    ] as const;

    const frame = frames[state.run.transitionFrame % frames.length];
    setTextAnimated(els.roomTitle, 'Choose a destination');
    setTextAnimated(els.roomDescription, 'Where should Nyx go next?');
    els.roomIntent.textContent = '';
    els.roomMission.textContent = '';
    els.roomRisk.textContent = '';
    els.transitionAscii.textContent = frame;
    els.transitionAscii.classList.remove('hidden');

    if (sigChanged) {
      clearChildren(els.choiceList);
    }
    return;
  }

  if (!state.run.room) {
    setTextAnimated(els.roomTitle, 'The dungeon is quiet');
    setTextAnimated(els.roomDescription, 'No room is active.');
    els.roomIntent.textContent = '';
    els.roomMission.textContent = '';
    els.roomRisk.textContent = '';
    if (sigChanged) {
      clearChildren(els.choiceList);
    }
    return;
  }

  const guardianExposed = state.run.room.type === 'boss' && state.run.guardianOpening === true;
  const safeStop =
    isSafeRoom(state.run.room.type) &&
    state.run.room.options.length > 0 &&
    state.run.room.options.every(({ id }) => actionCatalog[id].timeCost === 0);
  els.roomIntent.toggleAttribute('data-opening', guardianExposed);
  els.roomIntent.toggleAttribute('data-safe-stop', safeStop);
  setTextAnimated(els.roomTitle, state.run.room.title);
  setTextAnimated(
    els.roomDescription,
    state.run.room.type === 'merchant'
      ? `${state.run.room.description} You have ${state.run.gold} gold.`
      : state.run.room.description
  );
  const strikeCost = actionCatalog.boss_strike.timeCost;
  const openingCue =
    state.run.timeLeft < strikeCost
      ? `Exposed gear · Strike needs ${strikeCost}s`
      : 'Exposed gear · Strike now';
  const warning = state.run.room.tags.includes('combat') ? intentLabel(state.run.room.intent) : '';
  setTextAnimated(
    els.roomIntent,
    guardianExposed ? openingCue : safeStop ? 'Safe stop · 0s per action' : warning
  );
  setTextAnimated(els.roomMission, state.run.room.mission);
  setTextAnimated(els.roomRisk, state.run.room.risk);

  if (sigChanged) clearChildren(els.choiceList);

  if (sigChanged && !immersiveRoom) {
    const gold = state.run.gold;
    const run = state.run;
    const room = state.run.room;
    const options = room.options.filter(
      (option) =>
        option.id !== 'use_tonic' && option.id !== 'use_smoke' && option.id !== 'idle_whistle'
    );
    if (run.consumables.tonic > 0 && run.hp < run.maxHp) {
      options.push({
        id: 'use_tonic',
        label: 'Use tonic',
        description: `Restore up to 10 HP (${run.consumables.tonic} left).`,
      });
    }
    if (
      run.consumables.smoke_bomb > 0 &&
      run.flags.smokeShield === 0 &&
      ['battle', 'boss', 'mimic', 'trap'].includes(room.type)
    ) {
      options.push({
        id: 'use_smoke',
        label: 'Throw smoke bomb',
        description: `Avoid the next hit (${run.consumables.smoke_bomb} left).`,
      });
    }
    const whistle = room.options.find((option) => option.id === 'idle_whistle');
    if (whistle && !run.whistled) options.push(whistle);
    options.forEach((option, index) => {
      const price = option.id === 'merchant_tonic' ? 6 : option.id === 'merchant_blade' ? 8 : 0;
      const timeCost = actionCatalog[option.id].timeCost;
      const unaffordable = price > gold;
      const label = option.label.replace(/ \(\d+ gold\)$/, '');
      let description = option.description.replace(/ (?:Costs \d+s\.|No time cost\.)$/, '');
      if (option.id === 'battle_guard')
        description = 'Weaker hit. Take up to 3 less damage if it fails.';
      if (option.id === 'boss_guard') {
        description = run.guardianOpening
          ? 'Take up to 3 less damage. Guard cannot finish the fight.'
          : 'Take up to 3 less damage and expose the gear if Nyx survives with time left.';
      }
      if (option.id === 'boss_strike' && run.guardianOpening)
        description = 'Strike the exposed gear to secure the relic.';
      if (option.id === 'idle_whistle') description = 'You might find a shard. Once per room.';
      if (unaffordable) description = `${description} You need ${price - gold} more gold.`;
      if (timeCost > run.timeLeft)
        description = 'Not enough time. Choosing this move ends the run.';
      const btn = createChoiceButton(
        label,
        description,
        { choiceId: option.id },
        index,
        choiceColorClass(option.id),
        price ? `${price} gold` : `${timeCost}s`
      );
      btn.disabled = unaffordable;
      btn.classList.add('dungeon-choice--enter');
      btn.style.animationDelay = `${index * 0.06}s`;
      els.choiceList.appendChild(btn);
    });
  }
}

/** CSS class for color-coded log tag */
function logTagClass(line: string): string {
  if (line.startsWith('[Outcome]')) return 'dungeon-log-entry__tag--outcome';
  if (line.startsWith('[Encounter]')) return 'dungeon-log-entry__tag--encounter';
  if (line.startsWith('[Decision]')) return 'dungeon-log-entry__tag--decision';
  if (line.startsWith('[Descent]')) return 'dungeon-log-entry__tag--descent';
  if (line.startsWith('[Entered]')) return 'dungeon-log-entry__tag--entered';
  return 'dungeon-log-entry__tag--default';
}

function createLogItem(line: string, index: number, isNewest: boolean): HTMLLIElement {
  const item = document.createElement('li');
  item.dataset.logIndex = String(index);
  item.className = `dungeon-log-entry${isNewest ? ' dungeon-log-entry--newest' : ''}`;

  const tagMatch = line.match(/^\[(\w+)\]/);
  if (tagMatch) {
    const tag = document.createElement('span');
    tag.textContent = `${tagMatch[0]} `;
    tag.className = `dungeon-log-entry__tag ${logTagClass(line)}`;
    const rest = document.createElement('span');
    rest.textContent = line.slice(tagMatch[0].length + 1);
    rest.className = 'dungeon-log-entry__text';
    item.appendChild(tag);
    item.appendChild(rest);
  } else {
    item.textContent = line;
    item.className += ' dungeon-log-entry__text';
  }

  return item;
}

function refreshLog(state: BoredState, els: UiRefs, cache: RenderCache): void {
  const lines = state.run?.log || state.lastRun?.log || [];
  const sourceKey = logSourceKey(state);
  const sourceChanged = sourceKey !== cache.logSource;

  // Source changed (new run / run ended) → full rebuild
  if (sourceChanged) {
    cache.logSource = sourceKey;
    cache.logCount = 0;
    clearChildren(els.eventLog);
  }

  // Log was truncated (engine caps at 80) → full rebuild
  if (lines.length < cache.logCount) {
    cache.logCount = 0;
    clearChildren(els.eventLog);
  }

  // Empty state
  if (!lines.length) {
    if (els.eventLog.childElementCount === 0) {
      const empty = document.createElement('li');
      empty.textContent = 'No events yet.';
      empty.className = 'dungeon-empty-text';
      els.eventLog.appendChild(empty);
    }
    cache.logCount = 0;
    return;
  }

  // Clear placeholder when first real entries arrive
  if (cache.logCount === 0 && els.eventLog.childElementCount > 0) {
    clearChildren(els.eventLog);
  }

  // Remove newest-highlight from previous tail entry
  if (cache.logCount > 0) {
    const prev = els.eventLog.lastElementChild;
    if (prev instanceof HTMLElement) {
      prev.classList.remove('dungeon-log-entry--newest');
    }
  }

  // Append only new entries
  const isIncremental = cache.logCount > 0;
  for (let i = cache.logCount; i < lines.length; i++) {
    const isLast = i === lines.length - 1;
    const item = createLogItem(lines[i], i, isLast);

    if (isIncremental) {
      item.classList.add('dungeon-log-entry--new');
      item.addEventListener(
        'animationend',
        () => {
          item.classList.remove('dungeon-log-entry--new');
        },
        { once: true }
      );
    }

    els.eventLog.appendChild(item);
  }

  cache.logCount = lines.length;
  els.eventLogViewport.scrollTop = els.eventLogViewport.scrollHeight;
}

function refreshRecap(
  state: BoredState,
  els: UiRefs,
  cache: RenderCache,
  onDismiss?: (run: LastRunState) => void
): void {
  const recap = state.lastRun;
  if (state.run || !recap || recap.recapDismissed) {
    cache.displayedRecap = null;
    els.recapPanel.classList.add('hidden');
    clearChildren(els.recapList);
    return;
  }

  if (cache.displayedRecap === state.lastRun) return;
  cache.displayedRecap = state.lastRun;
  const satchel = document.getElementById('sidebar-panel');
  if (satchel instanceof HTMLDialogElement && satchel.open) satchel.close();
  els.recapPanel.classList.remove('hidden');
  const secured = recap.reason === 'relic secured';
  els.recapPanel.dataset.victory = String(secured);
  els.recapTitle.textContent = secured ? 'Dawn delivered' : 'Back at the post';
  clearChildren(els.recapList);

  const encouragement =
    recap.reason === 'time expired'
      ? 'The lantern went out before Nyx could finish the delivery.'
      : recap.reason === 'repelled by the guardian'
        ? 'The Guardian held the vault. The letter can wait for the next delivery.'
        : recap.reason === 'defeated'
          ? 'Nyx needs a rest after that fight. The post will keep the letter safe.'
          : 'Nyx brought the letter back safely. He can try again when he’s ready.';
  const story = document.createElement('li');
  story.className = 'dungeon-recap-story';
  story.textContent = secured
    ? 'The vault opened and dawn returned to the city. Nyx can finish his rounds.'
    : encouragement;
  els.recapList.appendChild(story);

  const buffs = (Object.entries(recap.buffs) as [BuffKey, number][])
    .map(([key, count]) => {
      const buff = buffCatalog.find((entry) => entry.key === key);
      return buff ? `${buff.label}${count > 1 ? ` ×${count}` : ''}` : null;
    })
    .filter((name): name is string => Boolean(name));
  const seconds = Number(recap.timeLeft.toFixed(1));
  const receipt = [
    { label: 'Lantern time left', value: `${seconds}s` },
    { label: 'Shards saved', value: `+${recap.shardsEarned}` },
    ...(!secured ? [{ label: 'Floor reached', value: String(recap.floor) }] : []),
    { label: 'Gifts gathered', value: buffs.length ? buffs.join(' · ') : 'None', wide: true },
  ];
  receipt.forEach(({ label, value, wide }) => {
    const item = document.createElement('li');
    item.className = 'dungeon-recap-item';
    if (wide) item.classList.add('dungeon-recap-item--wide');
    const caption = document.createElement('span');
    caption.textContent = label;
    const entry = document.createElement('strong');
    entry.textContent = value;
    item.append(caption, entry);
    els.recapList.appendChild(item);
  });

  const dismissBtn = els.recapPanel.querySelector<HTMLButtonElement>(
    '.dungeon-recap-overlay__dismiss'
  );
  const dismiss = () => {
    if (els.recapPanel.classList.contains('hidden')) return;
    els.recapPanel.classList.add('hidden');
    onDismiss?.(recap);
  };
  if (dismissBtn) {
    dismissBtn.onclick = dismiss;
    dismissBtn.focus();
  }
  const backdrop = els.recapPanel.querySelector<HTMLElement>('.dungeon-recap-overlay__backdrop');
  if (backdrop) backdrop.onclick = dismiss;
}

function refreshControlState(state: BoredState, els: UiRefs): void {
  const running = Boolean(state.run);
  els.startRunBtn.disabled = running;
  els.restartRunBtn.disabled = running;
  els.abandonRunBtn.disabled = !running;

  if (running) {
    els.startRunBtn.classList.add('dungeon-btn--hidden');
    els.restartRunBtn.classList.add('dungeon-btn--hidden');
    els.abandonRunBtn.classList.remove('dungeon-btn--hidden');
  } else {
    els.startRunBtn.classList.remove('dungeon-btn--hidden');
    els.restartRunBtn.classList.remove('dungeon-btn--hidden');
    els.abandonRunBtn.classList.add('dungeon-btn--hidden');
  }
}

const kitNames: Record<PlayerArchetype, string> = {
  balanced: 'Balanced',
  bulwark: 'Bulwark',
  blitz: 'Blitz',
  scavenger: 'Scavenger',
};

const kitEffects: Record<PlayerArchetype, string> = {
  balanced: 'Starts with an extra tonic. No gift preference.',
  bulwark: 'More starting HP and guard, less luck. Favors protective gifts.',
  blitz: 'More starting attack and time, less HP. Favors offensive gifts.',
  scavenger: 'More starting gold and luck, plus gold per room. Favors loot and luck gifts.',
};

function refreshConditionKit(run: RunState | null, els: UiRefs): void {
  const section = els.statAtk.closest('.satchel-condition');
  if (!section) return;
  let kit = section.querySelector<HTMLElement>('.satchel-condition__kit');
  if (!run) {
    kit?.remove();
    return;
  }
  if (!kit) {
    kit = document.createElement('p');
    kit.className = 'satchel-condition__kit';
    section.append(kit);
  }
  const description = `${kitNames[run.archetype]} kit. ${kitEffects[run.archetype]}`;
  if (kit.textContent !== description) kit.textContent = description;
}

const kitStats = [
  ['maxHp', 'HP'],
  ['attack', 'attack'],
  ['guard', 'guard'],
  ['luck', 'luck'],
  ['gold', 'starting gold'],
  ['tonics', 'starting tonic'],
  ['timeLeft', 'seconds'],
  ['roomGoldBonus', 'gold per room'],
] as const;

function refreshUpgrades(state: BoredState, els: UiRefs, cache: RenderCache): void {
  const shards = state.meta.shards;
  const running = Boolean(state.run);
  const levels = metaUpgrades.map((upgrade) => state.meta.upgrades[upgrade.key] || 0);
  const signature = `${running}:${shards}:${levels.join(',')}`;
  if (cache.upgradeSignature === signature) return;
  cache.upgradeSignature = signature;

  const focusedKey =
    els.upgradeList.querySelector<HTMLButtonElement>('button:focus')?.dataset.upgradeKey;
  clearChildren(els.upgradeList);

  metaUpgrades.forEach((upgrade, index) => {
    const level = levels[index];
    const cost = upgrade.cost(level);
    const missing = cost - shards;
    const lockedReason = running
      ? 'Available between deliveries'
      : missing > 0
        ? `Need ${missing} more ${missing === 1 ? 'shard' : 'shards'}`
        : '';

    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'satchel-upgrade';
    item.dataset.upgradeKey = upgrade.key;
    if (lockedReason) {
      item.setAttribute('aria-disabled', 'true');
      item.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
      });
    }

    const title = document.createElement('span');
    title.className = 'satchel-upgrade__title';
    title.textContent = level > 0 ? `${upgrade.label} · Rank ${level}` : upgrade.label;

    const price = document.createElement('span');
    price.className = 'satchel-upgrade__price';
    price.textContent = `${lockedReason ? '' : 'Buy for '}${cost} shards`;

    const { before, after } = previewUpgrade(state.meta.upgrades, upgrade.key);
    const kit = document.createElement('span');
    kit.className = 'satchel-upgrade__kit';
    kit.textContent = `Kit: ${kitNames[after.archetype]}`;
    if (before.archetype !== after.archetype) {
      const affinity = after.giftAffinity.length
        ? `Favors ${after.giftAffinity.slice(0, 2).join(' and ')}`
        : 'No gift preference';
      kit.textContent = `${kitNames[before.archetype]} → ${kitNames[after.archetype]} · ${affinity}`;
    }

    const effect = document.createElement('span');
    effect.className = 'satchel-upgrade__effect';
    for (const [stat, name] of kitStats) {
      const delta = after[stat] - before[stat];
      if (!delta) continue;
      const change = document.createElement('span');
      change.dataset.direction = delta > 0 ? 'gain' : 'loss';
      const plural = stat === 'tonics' && Math.abs(delta) !== 1 ? 's' : '';
      change.textContent = `${delta > 0 ? '+' : '−'}${Math.abs(delta)} ${name}${plural}`;
      effect.append(change);
    }

    item.append(title, price, kit, effect);
    if (lockedReason) {
      const reason = document.createElement('span');
      reason.className = 'satchel-upgrade__reason';
      reason.textContent = lockedReason;
      item.append(reason);
    }
    els.upgradeList.append(item);
    if (focusedKey === upgrade.key) item.focus({ preventScroll: true });
  });
}

function formatDate(createdAt: number): string {
  return new Date(createdAt).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function refreshLeaderboard(
  els: UiRefs,
  leaderboard: LeaderboardEntry[],
  leaderboardSource: string
): void {
  clearChildren(els.leaderboardList);
  els.leaderboardStatus.textContent =
    leaderboard.length > 0 ? `${leaderboardSource} · top ${leaderboard.length}` : leaderboardSource;

  if (leaderboard.length === 0) {
    const empty = document.createElement('li');
    empty.textContent = 'No completed runs yet.';
    empty.className = 'dungeon-empty-text';
    els.leaderboardList.appendChild(empty);
    return;
  }

  leaderboard.forEach((entry, index) => {
    const item = document.createElement('li');
    item.className = 'dungeon-lb-row';

    const top = document.createElement('p');
    top.className = 'dungeon-lb-row__top';
    top.textContent = `#${index + 1} ${entry.alias} · ${entry.shardsEarned} shards · d${entry.depth}`;

    const bottom = document.createElement('p');
    bottom.className = 'dungeon-lb-row__bottom';
    bottom.textContent = `${entry.archetype} · seed ${entry.seed} · ${formatDate(entry.createdAt)}`;

    item.appendChild(top);
    item.appendChild(bottom);
    els.leaderboardList.appendChild(item);
  });
}

function refreshTelemetry(els: UiRefs, lines: string[]): void {
  clearChildren(els.telemetrySummary);
  lines.forEach((line) => {
    const row = document.createElement('p');
    row.className = 'dungeon-telemetry__line';
    row.textContent = line;
    els.telemetrySummary.appendChild(row);
  });
}

/* ────────────────────────────────────
   MAIN RENDER
   ──────────────────────────────────── */

export function renderGameUi(
  state: BoredState,
  els: UiRefs,
  options: RenderGameUiOptions = {}
): void {
  let cache = renderCaches.get(els);
  if (!cache) {
    cache = {
      prevStats: null,
      roomSignature: '',
      upgradeSignature: '',
      logSource: '',
      logCount: 0,
      displayedRecap: null,
    };
    renderCaches.set(els, cache);
  }

  const leaderboard = options.leaderboard || [];
  const leaderboardSource = options.leaderboardSource || 'Local IndexedDB';
  const telemetryLines = options.telemetryLines || ['Runs 0 · Win 0% · Avg time left 0.0s'];

  refreshMeta(state, els);
  refreshInventory(state, els);
  refreshRunStats(state, els, cache);
  refreshConditionKit(state.run, els);
  refreshQuestBrief(state, els);
  refreshSummary(state, els);
  refreshRoom(state, els, cache);
  const debuffEffects = document.getElementById('decision-debuffs');
  const latestOutcome = document.getElementById('latest-outcome');
  if (debuffEffects) {
    const effects: string[] = [];
    if (state.run?.debuffs.rattled) effects.push('Rattled · +1 damage taken');
    if (state.run?.debuffs.cursed) effects.push('Cursed Mark · −1 combat attack');
    const status = effects.join(' / ');
    if (debuffEffects.textContent !== status) debuffEffects.textContent = status;
    if (latestOutcome && debuffEffects.nextElementSibling === latestOutcome) {
      debuffEffects.before(latestOutcome);
    }
  }
  if (latestOutcome) {
    const run = state.run?.phase === 'room' ? state.run : null;
    const reversed = [...(run?.log ?? [])].reverse();
    const entry = reversed.findIndex((line) => line.startsWith('[Encounter] Location:'));
    const decision = reversed.findIndex((line) => line.startsWith('[Decision]'));
    const hasCurrentDecision = decision >= 0 && (entry < 0 || decision < entry);
    const guardianSummary =
      hasCurrentDecision && run?.room?.type === 'boss' ? run.lastActionSummary : undefined;
    const outcome = hasCurrentDecision
      ? reversed
          .slice(0, decision)
          .find((line) => line.startsWith('[Outcome]') && line !== '[Outcome] Encounter resolved.')
      : undefined;
    const feedback = guardianSummary
      ? guardianSummary
          .split(' · ')
          .filter(
            (part) =>
              !(run?.debuffs.rattled && part === 'Rattled') &&
              !(run?.debuffs.cursed && part === 'Cursed Mark')
          )
          .join(' · ')
      : (outcome?.slice('[Outcome]'.length).trim() ?? '');
    if (latestOutcome.textContent !== feedback) latestOutcome.textContent = feedback;
  }
  refreshRecap(state, els, cache, options.onRecapDismiss);
  refreshLog(state, els, cache);
  refreshControlState(state, els);
  refreshUpgrades(state, els, cache);
  refreshLeaderboard(els, leaderboard, leaderboardSource);
  refreshTelemetry(els, telemetryLines);
}

export function triggerChoiceByIndex(choiceRoot: HTMLElement, index: number): boolean {
  const choices = Array.from(choiceRoot.querySelectorAll('button'));
  if (!choices.length) return false;

  const safeIndex = Math.max(0, Math.min(index, choices.length - 1));
  const choice = choices[safeIndex];
  if (!(choice instanceof HTMLButtonElement) || choice.disabled) return false;
  choice.click();
  return true;
}

export interface SidebarController {
  applyVisibility: () => void;
  closeOnMobile: () => void;
  toggle: () => void;
  close: () => void;
}

export function createSidebarController(els: UiRefs): SidebarController {
  const applyVisibility = (): void => {
    els.sidebarToggle.setAttribute('aria-expanded', String(els.sidebarPanel.open));
  };

  const close = (): void => {
    els.sidebarPanel.close();
    applyVisibility();
  };

  const closeOnMobile = (): void => {
    if (!window.matchMedia('(min-width: 1024px)').matches) close();
  };

  const toggle = (): void => {
    if (els.sidebarPanel.open) {
      close();
      return;
    }
    els.sidebarPanel.showModal();
    applyVisibility();
  };

  els.sidebarPanel.addEventListener('close', applyVisibility);

  return { applyVisibility, closeOnMobile, toggle, close };
}
