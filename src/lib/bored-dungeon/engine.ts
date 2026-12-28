import {
  actionCatalog,
  buffCatalog,
  collectibleCatalog,
  consumableCatalog,
  corridorFlavors,
  debuffCatalog,
  glowFlavors,
  idleFlavors,
  isSafeRoom,
  metaUpgrades,
} from './catalog';
import { applyIncomingDamage, createStartingCharacter, type StartingCharacter } from './character';
import { getEncounterFlavors, getEntityLabel, getLocationLabel } from './entities';
import { buildScenarioRoom, routesFor } from './scenarios';
import { makeDefaultBoredState } from './storage';
import type {
  ActionId,
  BoredEngine,
  BoredState,
  BuffKey,
  CollectibleKey,
  ConsumableKey,
  DebuffKey,
  EnemyIntent,
  EngineCallbacks,
  EntityKey,
  LastRunState,
  MetaUpgradeKey,
  MetaUpgrades,
  PlayerArchetype,
  RoomState,
  RunState,
} from './types';

const actionSummaryLabels: Partial<Record<ActionId, string>> = {
  cache_rummage: 'Cache searched',
  cache_smash: 'Chest smashed',
  shrine_bless: 'Blessing accepted',
  shrine_pray: 'Prayer offered',
  merchant_tonic: 'Tonic bought',
  merchant_blade: 'Blade sharpened',
  merchant_leave: 'Trade passed',
  rest_breathe: 'Rested',
  rest_scout: 'Paths scouted',
  trap_disarm: 'Disarmed',
  trap_dash: 'Dashed through',
  trap_salvage: 'Salvaged',
  lore_study: 'Runes studied',
  lore_pledge: 'Oath sworn',
  idle_whistle: 'Paused to listen',
  use_tonic: 'Tonic used',
  use_smoke: 'Smoke ready',
};

function actionTotals(run: RunState): Record<string, number> {
  const values: Record<string, number> = {
    s: run.timeLeft,
    HP: Math.max(0, run.hp),
    gold: run.gold,
    attack: run.attack,
    guard: run.guard,
    luck: run.luck,
    'max HP': run.maxHp,
  };
  for (const id of Object.keys(consumableCatalog) as ConsumableKey[]) {
    values[consumableCatalog[id].label] = run.consumables[id] ?? 0;
  }
  for (const id of Object.keys(collectibleCatalog) as CollectibleKey[]) {
    values[collectibleCatalog[id].label] = run.collectibles[id] ?? 0;
  }
  return values;
}

const actionKeys = new Set<ActionId>(Object.keys(actionCatalog) as ActionId[]);
const buffKeys = new Set<BuffKey>(buffCatalog.map((buff) => buff.key));
const metaUpgradeKeys = new Set<MetaUpgradeKey>(metaUpgrades.map((upgrade) => upgrade.key));

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

function chapterTag(
  tag: 'Entered' | 'Encounter' | 'Outcome' | 'Descent' | 'Decision',
  line: string
): string {
  return `[${tag}] ${line}`;
}

function determineArchetype({ vigor, might, instinct }: MetaUpgrades): PlayerArchetype {
  if (might > vigor && might >= instinct) return 'blitz';
  if (vigor > might && vigor >= instinct) return 'bulwark';
  if (instinct > might && instinct > vigor) return 'scavenger';
  return 'balanced';
}

const archetypeBuffWeights: Record<PlayerArchetype, Partial<Record<BuffKey, number>>> = {
  balanced: {
    iron_fur: 1,
    razor_claws: 1,
    bone_guard: 1,
    lucky_whiskers: 1,
    time_pocket: 1,
    scavenger_pouch: 1,
    blood_fangs: 1,
    thick_hide: 1,
  },
  bulwark: {
    iron_fur: 3,
    bone_guard: 3,
    thick_hide: 3,
    time_pocket: 1,
  },
  blitz: {
    razor_claws: 3,
    blood_fangs: 2,
    time_pocket: 2,
    lucky_whiskers: 1,
  },
  scavenger: {
    scavenger_pouch: 3,
    lucky_whiskers: 2,
    time_pocket: 2,
    razor_claws: 1,
  },
};

function archetypeBuffWeight(archetype: PlayerArchetype, buffKey: BuffKey): number {
  return archetypeBuffWeights[archetype][buffKey] || 1;
}

const SCAVENGER_GOLD_PER_ROOM = 2;

export interface StartingKit extends StartingCharacter {
  archetype: PlayerArchetype;
  giftAffinity: string[];
  roomGoldBonus: number;
  timeLeft: number;
  tonics: number;
}

export function getStartingKit(upgrades: MetaUpgrades): StartingKit {
  const archetype = determineArchetype(upgrades);
  const kit: StartingKit = {
    ...createStartingCharacter(upgrades),
    archetype,
    giftAffinity: buffCatalog
      .filter(({ key }) => archetypeBuffWeight(archetype, key) > 1)
      .sort((a, b) => archetypeBuffWeight(archetype, b.key) - archetypeBuffWeight(archetype, a.key))
      .map(({ label }) => label),
    roomGoldBonus: 0,
    timeLeft: 60,
    tonics: 1,
  };

  if (archetype === 'bulwark') {
    kit.maxHp += 8;
    kit.hp = Math.min(kit.maxHp, kit.hp + 8);
    kit.guard += 1;
    kit.luck = Math.max(0, kit.luck - 1);
  } else if (archetype === 'blitz') {
    kit.attack += 2;
    kit.maxHp = Math.max(10, kit.maxHp - 4);
    kit.hp = Math.min(kit.maxHp, kit.hp);
    kit.timeLeft += 2;
  } else if (archetype === 'scavenger') {
    kit.gold += 5;
    kit.luck += 1;
    kit.roomGoldBonus = SCAVENGER_GOLD_PER_ROOM;
  } else {
    kit.tonics += 1;
  }
  return kit;
}

export function previewUpgrade(
  upgrades: MetaUpgrades,
  key: MetaUpgradeKey
): { before: StartingKit; after: StartingKit } {
  return {
    before: getStartingKit(upgrades),
    after: getStartingKit({ ...upgrades, [key]: upgrades[key] + 1 }),
  };
}

function summarizeTopBuff(buffs: Partial<Record<BuffKey, number>>): string {
  const sorted = Object.entries(buffs).sort((a, b) => b[1] - a[1]);
  const top = sorted.length > 0 ? sorted[0] : null;
  if (!top) return 'No buff stack';
  return `${top[0]} x${top[1]}`;
}

export function isActionId(value: string): value is ActionId {
  return actionKeys.has(value as ActionId);
}

export function canResolveRoomChoice(run: RunState | null, id: ActionId): boolean {
  if (run?.phase !== 'room' || !run.room) return false;

  if (id === 'use_tonic') return run.consumables.tonic > 0 && run.hp < run.maxHp;
  if (id === 'use_smoke') {
    return (
      run.consumables.smoke_bomb > 0 &&
      run.flags.smokeShield === 0 &&
      (run.room.tags.includes('combat') || run.room.type === 'trap')
    );
  }

  if (!run.room.options.some((option) => option.id === id)) return false;
  if (id === 'idle_whistle') return !run.whistled;
  if (id === 'merchant_tonic') return run.gold >= 6;
  if (id === 'merchant_blade') return run.gold >= 8;
  return true;
}

export function isBuffKey(value: string): value is BuffKey {
  return buffKeys.has(value as BuffKey);
}

export function isMetaUpgradeKey(value: string): value is MetaUpgradeKey {
  return metaUpgradeKeys.has(value as MetaUpgradeKey);
}

export function renderGameStateToText(state: BoredState): string {
  const run = state.run
    ? {
        phase: state.run.phase,
        transitionMsRemaining: state.run.transitionMsRemaining,
        transitionFrame: state.run.transitionFrame,
        timeLeft: Number(state.run.timeLeft.toFixed(2)),
        lastActionSummary: state.run.lastActionSummary,
        guardianOpening: state.run.guardianOpening,
        whistled: state.run.whistled,
        depth: state.run.depth,
        hp: Number(state.run.hp.toFixed(2)),
        maxHp: state.run.maxHp,
        attack: state.run.attack,
        guard: state.run.guard,
        luck: state.run.luck,
        gold: state.run.gold,
        archetype: state.run.archetype,
        seed: state.run.seed,
        buffs: state.run.buffs,
        room: state.run.room,
        buffChoices: state.run.buffChoices,
      }
    : null;

  return JSON.stringify({
    mode: state.run
      ? state.run.phase === 'buff'
        ? 'buff_choice'
        : state.run.phase === 'transition'
          ? 'transition'
          : 'run'
      : 'menu',
    coordinate_system: 'text interface (no spatial coordinates)',
    meta: state.meta,
    run,
    lastRun: state.lastRun,
  });
}

export function createBoredEngine(state: BoredState, callbacks: EngineCallbacks): BoredEngine {
  const savedRun = state.run;
  if (savedRun?.phase === 'room' && savedRun.room && isSafeRoom(savedRun.room.type)) {
    const room = buildScenarioRoom(
      savedRun,
      () => runRandom(savedRun),
      (min, max) => randomInt(savedRun, min, max),
      savedRun.room.type
    );
    savedRun.room = room;
  }

  const commit = (): void => {
    callbacks.onStateChange();
  };

  const appendLog = (text: string): void => {
    if (!state.run) return;
    state.run.log.push(text);
    if (state.run.log.length > 80) {
      state.run.log = state.run.log.slice(-80);
    }
  };

  const runRandom = (run: RunState): number => {
    run.rngState = (Math.imul(1664525, run.rngState) + 1013904223) >>> 0;
    return run.rngState / 4294967296;
  };

  const randomInt = (run: RunState, min: number, max: number): number =>
    Math.floor(runRandom(run) * (max - min + 1)) + min;

  const pickRandom = <T>(run: RunState, items: readonly T[]): T =>
    items[randomInt(run, 0, items.length - 1)];

  const consumeTime = (run: RunState, seconds: number): void => {
    run.timeLeft = clamp(run.timeLeft - seconds, 0, 90);
  };

  const recoverHp = (run: RunState, amount: number): number => {
    const previousHp = run.hp;
    run.hp = Math.min(run.maxHp, run.hp + amount);
    return Math.max(0, run.hp - previousHp);
  };

  const addCollectible = (run: RunState, key: CollectibleKey, amount = 1): void => {
    run.collectibles[key] += amount;
  };

  const addConsumable = (run: RunState, key: ConsumableKey, amount = 1): void => {
    run.consumables[key] += amount;
  };

  const applyDebuff = (run: RunState, key: DebuffKey, floors = 2): void => {
    run.debuffs[key] = Math.max(run.debuffs[key] || 0, floors + 1);
  };

  const tickDebuffs = (run: RunState): void => {
    (Object.keys(run.debuffs) as DebuffKey[]).forEach((key) => {
      const remaining = (run.debuffs[key] || 0) - 1;
      if (remaining <= 0) {
        delete run.debuffs[key];
      } else {
        run.debuffs[key] = remaining;
      }
    });
  };

  const applyRunDamage = (run: RunState, rawDamage: number): number => {
    const smokeShielded = run.flags.smokeShield > 0;
    const damage = applyIncomingDamage(run, rawDamage);
    if (smokeShielded) {
      appendLog(chapterTag('Outcome', 'Smoke bomb absorbs the blow.'));
    }
    return damage;
  };

  const resolveBattle = (
    run: RunState,
    mode: 'battle_rush' | 'battle_guard' | 'battle_feint' | 'boss_strike' | 'boss_guard',
    intent: EnemyIntent,
    boss = false,
    enemyKey: EntityKey = 'tunnel_raider'
  ): boolean => {
    const enemyBonus = enemyKey === 'mimic' ? 2 : enemyKey === 'vault_guardian' ? 4 : 0;
    const intentPower =
      intent === 'fast' ? 2 : intent === 'heavy' ? 1 : intent === 'debuff' ? 1 : 0;
    const enemyPower = boss
      ? randomInt(
          run,
          10 + run.depth + enemyBonus + intentPower,
          16 + run.depth + enemyBonus + intentPower
        )
      : randomInt(
          run,
          5 + run.depth + enemyBonus + intentPower,
          10 + run.depth + enemyBonus + intentPower
        );

    const offensePenalty = run.debuffs.cursed ? 1 : 0;
    const offense = run.attack - offensePenalty + randomInt(run, 0, run.luck + 2);
    const momentum =
      mode === 'battle_rush' || mode === 'boss_strike'
        ? 3
        : mode === 'battle_feint'
          ? randomInt(run, -1, 4)
          : 1;

    const net = offense + momentum - Math.floor(enemyPower / 2);

    const won = boss ? mode === 'boss_strike' && (run.guardianOpening || net >= 0) : net >= 0;
    if (won) {
      const reward = boss
        ? randomInt(run, 14, 22)
        : enemyKey === 'tunnel_raider'
          ? randomInt(run, 9, 14)
          : randomInt(run, 4, 9);
      run.gold += reward;
      appendLog(chapterTag('Outcome', `You win the fight and loot ${reward} gold.`));

      if (enemyKey === 'mimic') {
        addCollectible(run, 'mimic_tooth', 1);
        appendLog(chapterTag('Outcome', 'You pull a Mimic Tooth from the wreckage.'));
      }

      if (run.flags.leech > 0) {
        const recovered = recoverHp(run, 2 * run.flags.leech);
        if (recovered > 0) {
          appendLog(chapterTag('Outcome', `Blood Fangs restore ${recovered} HP after the kill.`));
        }
      }

      if (boss) {
        run.relicSecured = true;
        delete run.guardianOpening;
        addCollectible(run, 'guardian_sigil', 1);
        appendLog(chapterTag('Outcome', 'The vault guardian falls. The relic is yours.'));
      }
      return true;
    }

    const heavyPenalty = intent === 'heavy' ? 3 : 0;
    const fastPenalty = intent === 'fast' ? 1 : 0;
    const danger = boss ? randomInt(run, 10, 16) : randomInt(run, 4, 11);
    const damage = applyRunDamage(
      run,
      danger +
        heavyPenalty +
        fastPenalty +
        (mode === 'battle_rush' ? 2 : 0) -
        (mode === 'battle_guard' || mode === 'boss_guard' ? 3 : 0)
    );
    if (damage > 0) appendLog(chapterTag('Outcome', `You survive, but take ${damage} damage.`));
    else appendLog(chapterTag('Outcome', 'You fend off the attack unhurt.'));

    const debuffChance = intent === 'debuff' ? 0.55 : 0.3;
    if (runRandom(run) < debuffChance) {
      applyDebuff(run, 'rattled', 2);
      appendLog(chapterTag('Outcome', 'Debuff gained: Rattled (-1 guard) for 2 floors.'));
    }
    return false;
  };

  const chooseWeightedBuff = (run: RunState, pool: BuffKey[]): BuffKey => {
    const weighted = pool.map((key) => ({
      key,
      weight: Math.max(1, archetypeBuffWeight(run.archetype, key)),
    }));
    const total = weighted.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = runRandom(run) * total;
    for (const entry of weighted) {
      roll -= entry.weight;
      if (roll <= 0) return entry.key;
    }
    return weighted[weighted.length - 1].key;
  };

  const maybeDraftBuff = (run: RunState): boolean => {
    if (run.depth % 3 !== 0) return false;

    const pool = buffCatalog
      .filter((buff) => buff.stackable || !run.buffs[buff.key])
      .map((buff) => buff.key);

    if (pool.length === 0) return false;

    run.phase = 'buff';
    run.room = null;
    run.buffChoices = [];

    while (run.buffChoices.length < Math.min(3, pool.length)) {
      const next = chooseWeightedBuff(
        run,
        pool.filter((key) => !run.buffChoices.includes(key))
      );
      if (!run.buffChoices.includes(next)) {
        run.buffChoices.push(next);
      }
    }

    appendLog(chapterTag('Encounter', 'A relic draft appears. Choose one buff.'));
    return true;
  };

  const beginNextRoom = (): void => {
    if (!state.run) return;

    state.run.transitionMsRemaining = 0;
    state.run.transitionFrame = 0;
    delete state.run.lastActionSummary;
    delete state.run.guardianOpening;
    delete state.run.whistled;
    state.run.depth += 1;
    state.run.floor = state.run.depth;
    state.run.locationKey = 'stairwell';

    appendLog(chapterTag('Entered', `Floor ${state.run.floor}.`));

    if (state.run.depth > 1) {
      appendLog(chapterTag('Descent', `You descend the stairs to floor ${state.run.floor}.`));
    }

    tickDebuffs(state.run);

    if (state.run.flags.scavenger > 0) {
      const bonus = SCAVENGER_GOLD_PER_ROOM * state.run.flags.scavenger;
      state.run.gold += bonus;
      appendLog(chapterTag('Outcome', `Scavenger Pouch finds ${bonus} gold.`));
    }

    state.run.phase = 'room';
    const forcedType = state.run.forcedScenario;
    state.run.room = buildScenarioRoom(
      state.run,
      () => runRandom(state.run as RunState),
      (min, max) => randomInt(state.run as RunState, min, max),
      forcedType
    );
    state.run.forcedScenario = null;
    state.run.locationKey = state.run.room.locationKey;

    appendLog(
      chapterTag('Encounter', `Depth ${state.run.depth}: ${pickRandom(state.run, corridorFlavors)}`)
    );
    appendLog(chapterTag('Encounter', pickRandom(state.run, glowFlavors)));
    appendLog(
      chapterTag('Encounter', pickRandom(state.run, getEncounterFlavors(state.run.room.type)))
    );

    const entityLabel = getEntityLabel(state.run.room.entityKey);
    const locationLabel = getLocationLabel(state.run.room.locationKey);
    appendLog(chapterTag('Encounter', `Location: ${locationLabel}. Encounter: ${entityLabel}.`));

    callbacks.onScenarioSpawn?.(state.run.room, state.run);
  };

  const finishRun = (reason: string): void => {
    if (!state.run) return;

    const run = state.run;
    const victory = run.relicSecured;
    const collectibleScore = (
      Object.entries(run.collectibles) as [CollectibleKey, number][]
    ).reduce((sum, [key, count]) => sum + collectibleCatalog[key].score * count, 0);

    const shardsEarned = Math.max(
      1,
      Math.floor(run.depth / 2) +
        Math.floor(run.gold / 10) +
        Math.floor(collectibleScore / 2) +
        (victory ? 4 : 0)
    );

    state.meta.shards += shardsEarned;
    state.meta.runs += 1;
    if (victory) {
      state.meta.wins += 1;
    }
    state.meta.bestDepth = Math.max(state.meta.bestDepth, run.depth);

    const highlights = [
      `Seed ${run.seed}`,
      `Archetype ${run.archetype}`,
      `Depth reached ${run.depth}`,
      `Time left ${run.timeLeft.toFixed(1)}s`,
      `Top buff ${summarizeTopBuff(run.buffs)}`,
      `Relic ${run.relicSecured ? 'secured' : 'not secured'}`,
    ];

    const lastRun: LastRunState = {
      reason,
      depth: run.depth,
      gold: run.gold,
      floor: run.floor,
      victory,
      shardsEarned,
      timeLeft: run.timeLeft,
      seed: run.seed,
      archetype: run.archetype,
      buffs: { ...run.buffs },
      highlights,
      collectibles: { ...run.collectibles },
      log: [...run.log],
    };

    state.lastRun = lastRun;
    state.run = null;
    callbacks.onRunFinished?.(lastRun, state.meta.runs);
    commit();
  };

  const finalizeRoomAction = (): void => {
    if (!state.run) return;
    if (state.run.hp <= 0) {
      finishRun('defeated');
      return;
    }

    if (state.run.relicSecured) {
      finishRun('relic secured');
      return;
    }

    if (state.run.timeLeft <= 0) {
      finishRun('time expired');
      return;
    }

    if (maybeDraftBuff(state.run)) {
      commit();
      return;
    }

    state.run.phase = 'transition';
    state.run.room = null;
    state.run.transitionMsRemaining = 0;
    state.run.transitionFrame = 0;
    appendLog(chapterTag('Descent', 'You move through the corridor toward the next chamber.'));
    commit();
  };

  const startRun = (): void => {
    if (state.run) return;

    const kit = getStartingKit(state.meta.upgrades);
    const archetype = kit.archetype;
    const seed = (Date.now() ^ Math.imul(state.meta.runs + 1, 2654435761)) >>> 0;

    state.run = {
      active: true,
      phase: 'transition',
      transitionMsRemaining: 0,
      transitionFrame: 0,
      timeLeft: kit.timeLeft,
      depth: 0,
      floor: 1,
      locationKey: 'stairwell',
      hp: kit.hp,
      maxHp: kit.maxHp,
      attack: kit.attack,
      guard: kit.guard,
      luck: kit.luck,
      gold: kit.gold,
      room: null,
      log: [
        chapterTag('Entered', `Run seed ${seed}.`),
        chapterTag('Entered', `Archetype ${archetype}.`),
        chapterTag('Entered', 'Quest: retrieve the Dawn Relic from depth 9.'),
      ],
      buffs: {},
      buffChoices: [],
      collectibles: {
        relic_shard: 0,
        mimic_tooth: 0,
        guardian_sigil: 0,
      },
      consumables: {
        tonic: kit.tonics,
        smoke_bomb: 0,
      },
      debuffs: {},
      idleBeats: 0,
      flags: {
        scavenger: kit.roomGoldBonus / SCAVENGER_GOLD_PER_ROOM,
        leech: 0,
        damageReduction: 0,
        smokeShield: 0,
      },
      relicSecured: false,
      archetype,
      seed,
      rngState: seed,
      forcedScenario: null,
    };

    commit();
  };

  const abandonRun = (): void => {
    if (!state.run) return;
    appendLog(chapterTag('Outcome', 'You retreat early.'));
    finishRun('abandoned');
  };

  const dismissRecap = (run: LastRunState): boolean => {
    if (state.run || state.lastRun !== run || run.recapDismissed) return false;
    run.recapDismissed = true;
    commit();
    return true;
  };

  const buyUpgrade = (upgradeKey: MetaUpgradeKey): void => {
    if (state.run) return;
    const definition = metaUpgrades.find((upgrade) => upgrade.key === upgradeKey);
    if (!definition) return;

    const level = state.meta.upgrades[upgradeKey] || 0;
    const cost = definition.cost(level);
    if (state.meta.shards < cost) return;

    state.meta.shards -= cost;
    state.meta.upgrades[upgradeKey] = level + 1;
    commit();
  };

  const resetProgress = (): void => {
    const defaults = makeDefaultBoredState();
    state.version = defaults.version;
    state.meta = defaults.meta;
    state.run = defaults.run;
    state.lastRun = defaults.lastRun;
    commit();
  };

  const resolveRoomChoice = (choiceId: ActionId): void => {
    const run = state.run;
    if (!run?.room || !canResolveRoomChoice(run, choiceId)) return;

    const roomSnapshot: RoomState = { ...run.room };

    const before = actionTotals(run);
    const marksBefore = { ...run.debuffs };
    const smokeBefore = run.flags.smokeShield;
    let summaryLabel = actionSummaryLabels[choiceId] ?? '';
    const recordResolved = (): void => {
      const after = actionTotals(run);
      const parts = [summaryLabel];
      if (run.flags.smokeShield < smokeBefore) parts.push('Smoke blocked a hit');
      for (const [label, value] of Object.entries(after)) {
        const delta = Number((value - before[label]).toFixed(2));
        if (delta) {
          const unit = label === 's' ? label : ` ${label}`;
          parts.push(`${delta > 0 ? '+' : '−'}${Math.abs(delta)}${unit}`);
        }
      }
      for (const key of Object.keys(debuffCatalog) as DebuffKey[]) {
        const previous = marksBefore[key] ?? 0;
        const current = run.debuffs[key] ?? 0;
        const label = debuffCatalog[key].label;
        if (current > previous) parts.push(previous ? `${label} renewed` : label);
        if (!current && previous) parts.push(`${label} cleared`);
      }
      run.lastActionSummary = parts.filter(Boolean).join(' · ');
      callbacks.onActionResolved?.(choiceId, roomSnapshot, run);
    };

    appendLog(chapterTag('Decision', `Action selected: ${choiceId}.`));

    if (choiceId === 'idle_whistle') {
      run.whistled = true;
      run.idleBeats += 1;
      appendLog(chapterTag('Outcome', pickRandom(run, idleFlavors)));
      if (runRandom(run) < 0.18) {
        addCollectible(run, 'relic_shard', 1);
        appendLog(chapterTag('Outcome', 'While idling, you notice and pocket a Relic Shard.'));
      } else {
        summaryLabel = 'Whistled · Nothing found';
        appendLog(chapterTag('Outcome', 'The echo fades. There’s nothing to pick up.'));
      }
      recordResolved();
      commit();
      return;
    }

    if (choiceId === 'use_tonic') {
      run.consumables.tonic -= 1;
      const recovered = recoverHp(run, 10);
      appendLog(chapterTag('Outcome', `You drink a tonic and recover ${recovered} HP.`));
      recordResolved();
      commit();
      return;
    }

    if (choiceId === 'use_smoke') {
      run.consumables.smoke_bomb -= 1;
      run.flags.smokeShield += 1;
      appendLog(chapterTag('Outcome', 'Smoke fills the room. Your next hit will be negated.'));
      recordResolved();
      commit();
      return;
    }

    const timeCost = actionCatalog[choiceId].timeCost;
    if (timeCost > 0) consumeTime(run, timeCost);

    if (before.s < timeCost) {
      delete run.guardianOpening;
      summaryLabel = 'Time ran out before the move';
      appendLog(chapterTag('Outcome', 'The lantern goes out before Nyx can make the move.'));
      recordResolved();
      finalizeRoomAction();
      return;
    }

    switch (choiceId) {
      case 'battle_rush':
      case 'battle_guard':
      case 'battle_feint': {
        const won = resolveBattle(
          run,
          choiceId,
          roomSnapshot.intent,
          false,
          roomSnapshot.entityKey
        );
        if (won) summaryLabel = roomSnapshot.type === 'mimic' ? 'Pip defeated' : 'Raider defeated';
        else summaryLabel = run.hp === before.HP ? 'Got past unhurt' : 'Fought through';
        break;
      }
      case 'boss_strike':
      case 'boss_guard': {
        const won = resolveBattle(run, choiceId, roomSnapshot.intent, true, 'vault_guardian');
        summaryLabel = won
          ? 'Dawn Relic secured'
          : choiceId === 'boss_guard'
            ? 'Held guard'
            : 'Strike blocked';
        break;
      }
      case 'cache_rummage': {
        const gold = randomInt(run, 4, 9);
        const recovered = recoverHp(run, randomInt(run, 0, 3));
        run.gold += gold;
        const recovery = recovered > 0 ? ` and recover ${recovered} HP` : '';
        appendLog(chapterTag('Outcome', `You gather ${gold} gold${recovery}.`));
        if (runRandom(run) < 0.35) {
          addConsumable(run, 'tonic', 1);
          appendLog(chapterTag('Outcome', 'You find a sealed tonic in the chest.'));
        }
        break;
      }
      case 'cache_smash': {
        const gold = randomInt(run, 7, 13);
        run.gold += gold;
        const trap = randomInt(run, 0, 10);
        if (trap > run.luck + 4) {
          summaryLabel = 'Chest trapped';
          const damage = applyRunDamage(run, randomInt(run, 3, 8));
          appendLog(
            chapterTag('Outcome', `Trap springs. You gain ${gold} gold but lose ${damage} HP.`)
          );
          if (runRandom(run) < 0.4) {
            applyDebuff(run, 'rattled', 2);
            appendLog(chapterTag('Outcome', 'The blast leaves you rattled for 2 floors.'));
          }
        } else {
          appendLog(chapterTag('Outcome', `You smash the chest and collect ${gold} gold.`));
          if (runRandom(run) < 0.25) {
            addConsumable(run, 'smoke_bomb', 1);
            appendLog(chapterTag('Outcome', 'You recover a working smoke bomb.'));
          }
        }
        if (runRandom(run) < 0.2) {
          addCollectible(run, 'relic_shard', 1);
          appendLog(chapterTag('Outcome', 'Hidden under splinters: a Relic Shard.'));
        }
        break;
      }
      case 'shrine_bless': {
        run.attack += 1;
        const damage = applyRunDamage(run, randomInt(run, 2, 5));
        appendLog(
          chapterTag('Outcome', `Dark blessing grants +1 attack at the cost of ${damage} HP.`)
        );
        if (runRandom(run) < 0.4) {
          applyDebuff(run, 'cursed', 2);
          appendLog(
            chapterTag('Outcome', 'The blessing brands you with a Cursed Mark for 2 floors.')
          );
        }
        break;
      }
      case 'shrine_pray': {
        const seconds = Math.min(4, Math.max(0, 90 - run.timeLeft));
        run.timeLeft += seconds;
        const recovered = recoverHp(run, 3);
        const gains = [seconds > 0 ? `+${seconds}s` : '', recovered > 0 ? `+${recovered} HP` : '']
          .filter(Boolean)
          .join(' and ');
        appendLog(
          chapterTag('Outcome', gains ? `A calm prayer gives ${gains}.` : 'You pause to pray.')
        );
        if (runRandom(run) < 0.25) {
          addCollectible(run, 'relic_shard', 1);
          appendLog(chapterTag('Outcome', 'A shard flakes from the shrine into your hand.'));
        }
        break;
      }
      case 'merchant_tonic': {
        run.gold -= 6;
        const recovered = recoverHp(run, 5);
        addConsumable(run, 'tonic', 1);
        const recovery = recovered > 0 ? ` and recover ${recovered} HP on the spot` : '';
        appendLog(chapterTag('Outcome', `You buy a tonic${recovery}.`));
        break;
      }
      case 'merchant_blade': {
        run.gold -= 8;
        run.attack += 2;
        appendLog(chapterTag('Outcome', 'Your weapon is sharpened: +2 attack.'));
        break;
      }
      case 'merchant_leave': {
        run.forcedScenario = 'battle';
        appendLog(
          chapterTag('Outcome', 'You leave the trader behind. A raider shadow follows your route.')
        );
        break;
      }
      case 'rest_breathe': {
        const recovered = recoverHp(run, 6);
        appendLog(
          chapterTag(
            'Outcome',
            recovered > 0 ? `You rest and recover ${recovered} HP.` : 'You rest by the fire.'
          )
        );
        if (run.debuffs.rattled || run.debuffs.cursed) {
          delete run.debuffs.rattled;
          delete run.debuffs.cursed;
          appendLog(chapterTag('Outcome', 'The rest clears your active debuffs.'));
        }
        break;
      }
      case 'rest_scout': {
        const found = randomInt(run, 3, 7);
        run.gold += found;
        run.luck += 1;
        appendLog(chapterTag('Outcome', `Scouting finds ${found} gold and raises luck by 1.`));
        if (runRandom(run) < 0.3) {
          addConsumable(run, 'smoke_bomb', 1);
          appendLog(chapterTag('Outcome', 'You scout an escape lane and pocket a smoke bomb.'));
        }
        if (runRandom(run) < 0.22) {
          run.forcedScenario = 'lore';
          appendLog(chapterTag('Descent', 'Your route map points to a rune archive next.'));
        }
        break;
      }
      case 'trap_disarm': {
        const gold = randomInt(run, 2, 5);
        run.gold += gold;
        appendLog(chapterTag('Outcome', `You disarm the mechanism and salvage ${gold} gold.`));
        break;
      }
      case 'trap_dash': {
        const damage = applyRunDamage(run, randomInt(run, 3, 7));
        if (!damage && !smokeBefore) summaryLabel = 'Dashed through unhurt';
        appendLog(
          chapterTag('Outcome', `You dash through and take ${damage} damage to save time.`)
        );
        break;
      }
      case 'trap_salvage': {
        const gold = randomInt(run, 7, 12);
        run.gold += gold;
        const damage = applyRunDamage(run, randomInt(run, 1, 5));
        if (!damage && !smokeBefore) summaryLabel = 'Salvaged unhurt';
        run.forcedScenario = 'cache';
        appendLog(chapterTag('Outcome', `You salvage ${gold} gold and take ${damage} damage.`));
        appendLog(chapterTag('Descent', 'The torn chamber reveals a nearby supply cache.'));
        break;
      }
      case 'lore_study': {
        run.luck += 1;
        run.timeLeft = Math.min(90, run.timeLeft + 2);
        appendLog(chapterTag('Outcome', 'Rune study grants +1 luck and +2s.'));
        if (runRandom(run) < 0.35) {
          addCollectible(run, 'relic_shard', 1);
          appendLog(chapterTag('Outcome', 'You decode a clue and recover a Relic Shard.'));
        }
        break;
      }
      case 'lore_pledge': {
        run.attack += 1;
        run.forcedScenario = 'shrine';
        appendLog(
          chapterTag('Outcome', 'You swear an oath: +1 attack, path bends toward a shrine.')
        );
        if (runRandom(run) < 0.35) {
          applyDebuff(run, 'cursed', 2);
          appendLog(chapterTag('Outcome', 'The oath leaves a Cursed Mark for 2 floors.'));
        }
        break;
      }
      default:
        break;
    }

    if (roomSnapshot.type === 'boss' && !run.relicSecured) {
      const canContinue = run.hp > 0 && run.timeLeft > 0;
      if (canContinue) {
        run.guardianOpening = true;
        appendLog(
          chapterTag(
            'Outcome',
            'The Guardian overextends. Strike the exposed gear to finish the fight.'
          )
        );
      } else {
        delete run.guardianOpening;
        appendLog(
          chapterTag('Outcome', 'The Guardian holds the gate. The Dawn Relic stays behind.')
        );
      }
      recordResolved();
      if (canContinue) commit();
      else finalizeRoomAction();
      return;
    }

    recordResolved();
    appendLog(chapterTag('Outcome', 'Encounter resolved.'));
    run.previousRoom = roomSnapshot.type;
    run.room = null;
    finalizeRoomAction();
  };

  const chooseBuff = (buffKey: BuffKey): void => {
    if (!state.run || state.run.phase !== 'buff') return;
    if (!state.run.buffChoices.includes(buffKey)) return;
    const buff = buffCatalog.find((entry) => entry.key === buffKey);
    if (!buff) return;

    state.run.buffs[buff.key] = (state.run.buffs[buff.key] || 0) + 1;
    buff.apply(state.run);
    const gift = `Gift: ${buff.label}`;
    const action = state.run.lastActionSummary;
    if (!action || action.length + gift.length <= 130) {
      state.run.lastActionSummary = action ? `${action} · ${gift}` : gift;
    }

    appendLog(chapterTag('Outcome', `Buff chosen: ${buff.label}.`));
    appendLog(chapterTag('Descent', 'The relic settles in your pack. The path forward opens.'));

    state.run.phase = 'transition';
    state.run.buffChoices = [];
    state.run.transitionMsRemaining = 0;
    state.run.transitionFrame = 0;

    if (state.run.hp <= 0) {
      finishRun('defeated');
      return;
    }

    commit();
  };

  const enterRoute = (index: number): void => {
    const run = state.run;
    if (run?.phase !== 'transition' || !Number.isInteger(index)) return;
    const offer = routesFor(run);
    const route = offer[index];
    if (!route) return;

    run.previousRouteOffer = offer.map(({ type }) => type);
    run.forcedScenario = route.type;
    beginNextRoom();
    commit();
  };

  const tick = (): void => {
    if (state.run && state.run.phase !== 'transition' && state.run.timeLeft <= 0) {
      finishRun('time expired');
    }
  };

  return {
    startRun,
    enterRoute,
    abandonRun,
    dismissRecap,
    buyUpgrade,
    resetProgress,
    resolveRoomChoice,
    chooseBuff,
    tick,
  };
}
