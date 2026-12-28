import { expect, test } from '@playwright/test';
import { createBoredEngine } from '../src/lib/bored-dungeon/engine';
import {
  loadBoredState,
  makeDefaultBoredState,
  saveBoredState,
} from '../src/lib/bored-dungeon/storage';

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

test.beforeEach(() => {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
});

test.afterEach(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});

function startRun() {
  const state = makeDefaultBoredState();
  const engine = createBoredEngine(state, { onStateChange: () => saveBoredState(state) });
  engine.startRun();
  const run = state.run;
  if (!run) throw new Error('Expected a new run');
  return { engine, state, run };
}

test('starter Nyx makes and saves a Guardian opening, heals, and wins on the last second', () => {
  const { engine, run } = startRun();
  Object.assign(run, { depth: 8, floor: 8, timeLeft: 18 });
  engine.enterRoute(0);
  if (!run.room) throw new Error('Expected the Guardian room');
  run.room.intent = 'fast';
  run.rngState = 50;
  expect(run).toMatchObject({ attack: 4, luck: 1, hp: 28 });

  engine.resolveRoomChoice('boss_guard');
  expect(run).toMatchObject({ guardianOpening: true, depth: 9, timeLeft: 8 });
  expect(run.hp).toBeLessThan(28);
  expect(run.hp).toBeGreaterThan(0);

  const saved = loadBoredState();
  const resumed = createBoredEngine(saved, { onStateChange: () => saveBoredState(saved) });
  expect(saved.run).toMatchObject({ guardianOpening: true, timeLeft: 8 });
  resumed.resolveRoomChoice('use_tonic');
  expect(saved.run?.hp).toBeGreaterThan(run.hp);
  expect(saved.run).toMatchObject({
    guardianOpening: true,
    timeLeft: 8,
    consumables: { tonic: 1 },
  });

  resumed.resolveRoomChoice('boss_strike');
  expect(saved.run).toBeNull();
  expect(saved.lastRun).toMatchObject({ reason: 'relic secured', victory: true, timeLeft: 0 });
  expect(saved.meta).toMatchObject({ runs: 1, wins: 1 });
});

test('a short clock expires before loot, healing, or RNG changes', () => {
  const { engine, run, state } = startRun();
  engine.enterRoute(1);
  run.timeLeft = 5;
  const { gold, hp, rngState } = run;
  const items = { ...run.consumables };

  engine.resolveRoomChoice('cache_rummage');
  expect(run).toMatchObject({ gold, hp, rngState, timeLeft: 0, consumables: items });
  expect(state.run).toBeNull();
  expect(state.lastRun).toMatchObject({ reason: 'time expired', gold, victory: false });
});

for (const [seed, shards, message] of [
  [1, 0, 'Nothing found'],
  [8, 1, 'Relic Shard'],
] as const) {
  test(`whistle ${shards ? 'finds a shard' : 'can miss'}, persists once, and resets in the next room`, () => {
    const { engine, run } = startRun();
    engine.enterRoute(1);
    run.rngState = seed;
    engine.resolveRoomChoice('idle_whistle');
    expect(run).toMatchObject({
      whistled: true,
      timeLeft: 60,
      collectibles: { relic_shard: shards },
      debuffs: {},
    });
    expect(run.lastActionSummary).toContain(message);

    const saved = loadBoredState();
    const resumed = createBoredEngine(saved, { onStateChange: () => saveBoredState(saved) });
    const once = JSON.stringify(saved);
    resumed.resolveRoomChoice('idle_whistle');
    expect(JSON.stringify(saved)).toBe(once);
    resumed.resolveRoomChoice('cache_rummage');
    resumed.enterRoute(0);
    expect(saved.run?.whistled).toBeUndefined();
  });
}

test('recap dismissal survives reload without changing rewards or future recaps', () => {
  const { engine, state } = startRun();
  engine.abandonRun();
  const recap = state.lastRun;
  if (!recap) throw new Error('Expected a finished run');
  const meta = { ...state.meta };
  expect(loadBoredState().lastRun?.recapDismissed).toBeUndefined();
  expect(engine.dismissRecap(recap)).toBe(true);
  expect(engine.dismissRecap(recap)).toBe(false);

  const saved = loadBoredState();
  const resumed = createBoredEngine(saved, { onStateChange: () => saveBoredState(saved) });
  expect(saved.lastRun?.recapDismissed).toBe(true);
  expect(saved.meta).toEqual(meta);
  resumed.startRun();
  expect(saved.run).toMatchObject({ depth: 0, timeLeft: 60 });
  expect(saved.meta).toEqual(meta);
  resumed.abandonRun();
  expect(saved.lastRun?.recapDismissed).toBeUndefined();
});
