import { expect, test } from '@playwright/test';
import { createBoredEngine, getStartingKit, previewUpgrade } from '../src/lib/bored-dungeon/engine';
import { routesFor } from '../src/lib/bored-dungeon/scenarios';
import { makeDefaultBoredState } from '../src/lib/bored-dungeon/storage';

test.describe("I'm bored page", () => {
  test('chooses routes directly and saves recovered letters and progress across runs', async ({
    page,
  }) => {
    await page.goto('/bored');
    await expect(page.getByRole('heading', { name: /Nyx\s+The Borrowed Minute/i })).toBeVisible();

    const gameState = () =>
      page.evaluate(() => {
        const snapshot = window.render_game_to_text?.();
        if (!snapshot) throw new Error('Expected the game state bridge');
        return JSON.parse(snapshot) as {
          mode: string;
          run: { timeLeft: number; depth: number; buffs: Record<string, number> } | null;
          meta: { runs: number; shards: number };
        };
      });
    const advanceTime = (ms: number) =>
      page.evaluate((duration) => {
        if (!window.advanceTime) throw new Error('Expected the game clock bridge');
        window.advanceTime(duration);
      }, ms);

    await page.waitForFunction(() => window.render_game_to_text && window.advanceTime);
    await page.getByRole('button', { name: 'Lend him a minute' }).click();
    const prologue = page.getByRole('dialog', { name: 'For Nyx, the last courier' });
    await expect(prologue.getByRole('button')).toHaveCount(1);
    await prologue.getByRole('button', { name: 'Take the letter' }).press('Enter');
    await expect(prologue).toBeHidden();

    const dungeon = page.locator('#dungeon-root');
    const walk = page.locator('#nyx-walk');
    const log = page.getByRole('dialog', { name: 'Delivery Log' });
    const logButton = page.getByRole('button', { name: /Delivery Log/ });
    const expectLetter = async (text: string) => {
      const letter = log.getByText(text, { exact: false }).first();
      for (const name of ['Previous page', 'Next page']) {
        const turn = log.getByRole('button', { name });
        while (
          !(await letter.isVisible()) &&
          (await turn.isVisible()) &&
          (await turn.isEnabled())
        ) {
          await turn.click();
        }
      }
      await expect(letter).toBeVisible();
    };

    await expect(walk).toBeVisible();
    await expect(walk.getByRole('heading', { name: 'Find the ninth-floor vault' })).toBeVisible();
    await expect(walk.getByRole('button', { name: /Collect letter/ })).toHaveCount(0);
    await expect(walk.getByRole('button', { name: /Raider/ })).toBeVisible();
    await walk.getByRole('button', { name: /Cache/ }).click();
    await expect(walk).toBeHidden();
    await expect(dungeon).toHaveAttribute('data-room', 'cache');

    await logButton.click();
    await expectLetter('Morning missed its rounds');
    const beforeReading = await gameState();
    await log.getByRole('button', { name: 'Open original letter' }).click();
    await expect(prologue).toBeVisible();
    await prologue.getByRole('button', { name: 'Put the letter back' }).click();
    await expect(prologue).toBeHidden();
    expect(await gameState()).toEqual(beforeReading);
    await page.keyboard.press('Escape');
    await expect(log).toBeHidden();

    const scene = page.locator('#nyx-targets');
    const rummage = scene.locator('button[data-choice-id="cache_rummage"]');
    const whistle = scene.locator('button[data-choice-id="idle_whistle"]');
    await whistle.click();
    await expect(whistle).toHaveCount(0);
    expect((await gameState()).run?.timeLeft).toBe(60);
    const savedRoom = (await gameState()).run;
    await page.reload();
    await expect(rummage).toBeVisible();
    await expect(whistle).toHaveCount(0);
    expect((await gameState()).run).toEqual(savedRoom);

    await logButton.click();
    await expect(log).toBeVisible();
    await rummage.dispatchEvent('click');
    expect((await gameState()).run).toEqual(savedRoom);
    await page.keyboard.press('Escape');
    await expect(log).toBeHidden();

    await page.keyboard.press('4');
    expect((await gameState()).run).toEqual(savedRoom);
    await rummage.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(walk).toBeVisible();
    expect((await gameState()).run?.timeLeft).toBe(54);
    await expect(dungeon).toHaveAttribute('data-phase', 'transition');

    const before = await gameState();
    expect(before.run?.depth).toBe(1);
    await advanceTime(12_000);
    const after = await gameState();
    expect(after.run).toEqual(before.run);
    await expect(walk).toBeVisible();

    await walk.getByRole('button', { name: 'Collect letter' }).click();
    await expect(page.getByText('Letter fragment tucked into your Delivery Log.')).toBeVisible();
    await expect(log).toBeHidden();
    await logButton.click();
    await expectLetter('I borrowed a minute from the hall clock');
    await log.getByRole('button', { name: 'Close' }).click();

    const roomByDestination: Record<string, string> = {
      Raider: 'battle',
      Pip: 'mimic',
      Gauntlet: 'trap',
      Shrine: 'shrine',
      Archives: 'lore',
      Morrow: 'merchant',
      Campfire: 'rest',
      Cache: 'cache',
      Guardian: 'boss',
    };
    const destination = walk.locator('.dungeon-walk__routes button').last();
    const name = (await destination.getAttribute('aria-label')) ?? '';
    expect(roomByDestination[name]).toBeDefined();
    await destination.click();
    await expect(walk).toBeHidden();
    await expect(dungeon).toHaveAttribute('data-room', roomByDestination[name]);
    expect((await gameState()).run?.depth).toBe(2);

    await page.getByRole('button', { name: 'Satchel' }).click();
    await page
      .getByRole('dialog', { name: 'Satchel' })
      .getByRole('button', { name: 'Abandon' })
      .click();
    const finished = await gameState();
    expect(finished.mode).toBe('menu');
    expect(finished.run).toBeNull();
    expect(finished.meta.runs).toBeGreaterThan(0);
    expect(finished.meta.shards).toBeGreaterThan(0);

    await page.reload();
    await page.waitForFunction(() => window.render_game_to_text && window.advanceTime);
    expect((await gameState()).meta).toMatchObject({
      runs: finished.meta.runs,
      shards: finished.meta.shards,
    });

    const recap = page.locator('#recap-panel');
    await expect(recap).toBeVisible();
    await recap.getByRole('button', { name: /Continue/ }).click();
    await expect(recap).toBeHidden();
    await page.reload();
    await page.waitForFunction(() => window.render_game_to_text && window.advanceTime);
    await expect(recap).toBeHidden();
    expect((await gameState()).meta).toMatchObject({
      runs: finished.meta.runs,
      shards: finished.meta.shards,
    });

    await logButton.click();
    await expectLetter('Morning missed its rounds');
    await expectLetter('I borrowed a minute from the hall clock');
    await log.getByRole('button', { name: 'Close' }).click();

    await page.getByRole('button', { name: /Start run/ }).click();
    await expect(walk).toBeVisible();
    await expect(page.getByRole('button', { name: 'Take the letter' })).toHaveCount(0);
    expect((await gameState()).run).toMatchObject({ depth: 0, timeLeft: 60 });

    // Resume just before floor 3 so the draft is reached through normal play.
    await page.addInitScript(() => {
      const storageKey = 'bored-dungeon-v3';
      const raw = localStorage.getItem(storageKey);
      if (!raw) throw new Error('Expected to resume the active run');
      const saved = JSON.parse(raw);
      Object.assign(saved.run, { depth: 2, floor: 2, forcedScenario: 'cache' });
      localStorage.setItem(storageKey, JSON.stringify(saved));
    });
    await page.reload();
    await walk.getByRole('button', { name: /Cache/ }).click();
    await rummage.click();
    await expect(dungeon).toHaveAttribute('data-phase', 'buff');
    await expect(scene).toBeHidden();
    const buff = page.locator('#choice-list button[data-buff-key]').first();
    const buffKey = await buff.getAttribute('data-buff-key');
    if (!buffKey) throw new Error('Expected an offered gift');
    await buff.focus();
    await page.keyboard.press('Enter');
    await expect(walk).toBeVisible();
    expect((await gameState()).run?.buffs[buffKey]).toBe(1);
  });

  test('commits Guard once after a successful drop and cancels a drag when Satchel opens', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/bored');
    await page.waitForFunction(() => window.render_game_to_text && window.advanceTime);
    await page.getByRole('button', { name: 'Lend him a minute' }).click();
    await page.getByRole('button', { name: 'Take the letter' }).click();
    await page.locator('#nyx-walk').getByRole('button', { name: 'Raider' }).click();

    const targets = page.locator('#nyx-targets');
    const guard = targets.locator('[data-choice-id="battle_guard"]');
    const lantern = targets.locator('.nyx-drag');
    const ghost = targets.locator('.nyx-drag-ghost');
    const timeLeft = () =>
      page.evaluate(() => {
        const snapshot = window.render_game_to_text?.();
        if (!snapshot) throw new Error('Expected the game state bridge');
        return JSON.parse(snapshot).run.timeLeft as number;
      });
    const beginDrag = async () => {
      const start = await lantern.boundingBox();
      const destination = await guard.boundingBox();
      if (!start || !destination) throw new Error('Expected both drag targets to be visible');
      await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        destination.x + destination.width / 2,
        destination.y + destination.height / 2,
        {
          steps: 8,
        }
      );
    };

    await expect(guard).toBeVisible();
    await beginDrag();
    await expect(ghost).toHaveClass(/is-visible/);
    await page.evaluate(() => {
      document.querySelector<HTMLDialogElement>('#sidebar-panel')?.showModal();
    });
    const satchel = page.getByRole('dialog', { name: 'Satchel' });
    await expect(satchel).toBeVisible();
    await expect(ghost).not.toHaveClass(/is-visible/);
    await page.mouse.up();
    expect(await timeLeft()).toBe(60);
    await page.keyboard.press('Escape');
    await expect(satchel).toBeHidden();

    await beginDrag();
    await page.mouse.up();
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('#nyx-targets [data-choice-id="battle_rush"]')?.click();
    });
    await expect(page.locator('#nyx-walk')).toBeVisible();
    expect(await timeLeft()).toBe(51);
  });

  test('varies seeded routes while preserving forced rooms, milestones, and Raider rewards', () => {
    const pairs = new Set<string>();
    const reachable = new Set<string>();
    const rewards = new Set<number>();
    for (let seed = 1; seed <= 64; seed++) {
      const state = makeDefaultBoredState();
      const engine = createBoredEngine(state, { onStateChange() {} });
      engine.startRun();
      const run = state.run;
      if (!run) throw new Error('Expected a started run');
      run.rngState = Math.imul(seed, 2654435761) >>> 0;
      run.attack = 100;
      expect(routesFor(run).map(({ type }) => type)).toEqual(['battle', 'cache']);

      engine.enterRoute(0);
      const goldBefore = run.gold;
      engine.resolveRoomChoice('battle_rush');
      rewards.add(run.gold - goldBefore);
      const offer = routesFor(run).map(({ type }) => type);
      expect(offer).toHaveLength(2);
      expect(new Set(offer).size).toBe(2);
      expect(offer).not.toContain('battle');
      expect(routesFor(run).map(({ type }) => type)).toEqual(offer);
      for (const type of offer) reachable.add(type);
      pairs.add(offer.sort().join(','));

      // Treat the previous pair as swapped to exercise order-independent comparison.
      run.previousRoom = undefined;
      run.previousRouteOffer = [...offer].reverse();
      expect(
        routesFor(run)
          .map(({ type }) => type)
          .sort()
      ).not.toEqual(offer);
    }
    expect(pairs.size).toBeGreaterThan(5);
    expect([...reachable].sort()).toEqual(['cache', 'merchant', 'mimic', 'rest', 'shrine', 'trap']);
    expect([...rewards].sort((a, b) => a - b)).toEqual([9, 10, 11, 12, 13, 14]);

    const lossState = makeDefaultBoredState();
    const lossEngine = createBoredEngine(lossState, { onStateChange() {} });
    lossEngine.startRun();
    lossEngine.enterRoute(0);
    const lostFight = lossState.run;
    if (!lostFight) throw new Error('Expected a Raider encounter');
    lostFight.attack = -50;
    const goldBeforeLoss = lostFight.gold;
    lossEngine.resolveRoomChoice('battle_rush');
    expect(lostFight.gold).toBe(goldBeforeLoss);

    for (const floor of [3, 6]) {
      const state = makeDefaultBoredState();
      const engine = createBoredEngine(state, { onStateChange() {} });
      engine.startRun();
      const run = state.run;
      if (!run) throw new Error('Expected a started run');
      Object.assign(run, {
        depth: floor - 1,
        floor: floor - 1,
        forcedScenario: 'cache',
        previousRoom: 'cache',
      });
      expect(routesFor(run).map(({ type }) => type)).toEqual(['cache']);
      engine.enterRoute(0);
      engine.resolveRoomChoice('cache_rummage');
      expect(run.phase).toBe('buff');
      expect(run.depth).toBe(floor);
      engine.chooseBuff(run.buffChoices[0]);

      Object.assign(run, { depth: 8, floor: 8, forcedScenario: 'cache' });
      expect(routesFor(run).map(({ type }) => type)).toEqual(['boss']);
    }
  });

  test('compares starting kits accurately before and after an upgrade', () => {
    const base = { vigor: 0, might: 0, instinct: 0 };
    const vigor = previewUpgrade(base, 'vigor');
    expect(vigor.before).toMatchObject({
      archetype: 'balanced',
      hp: 28,
      attack: 4,
      guard: 1,
      luck: 1,
      gold: 3,
      tonics: 2,
      timeLeft: 60,
      giftAffinity: [],
    });
    expect(vigor.after).toMatchObject({
      archetype: 'bulwark',
      hp: 41,
      attack: 4,
      guard: 2,
      luck: 0,
      gold: 3,
      tonics: 1,
      giftAffinity: ['Iron Fur', 'Bone Guard', 'Thick Hide'],
    });
    expect(base.vigor).toBe(0);
    expect(previewUpgrade({ ...base, vigor: 1 }, 'vigor').after).toMatchObject({
      hp: 46,
      guard: 3,
    });
    expect(getStartingKit({ vigor: 2, might: 2, instinct: 1 }).archetype).toBe('balanced');
    expect(getStartingKit({ vigor: 1, might: 2, instinct: 2 }).archetype).toBe('blitz');
    expect(getStartingKit({ vigor: 2, might: 1, instinct: 2 }).archetype).toBe('bulwark');

    const state = makeDefaultBoredState();
    state.meta.upgrades = { vigor: 1, might: 0, instinct: 2 };
    const kit = getStartingKit(state.meta.upgrades);
    const engine = createBoredEngine(state, { onStateChange() {} });
    engine.startRun();
    expect(state.run).toMatchObject({
      archetype: 'scavenger',
      hp: kit.hp,
      maxHp: kit.maxHp,
      attack: kit.attack,
      guard: kit.guard,
      luck: kit.luck,
      gold: kit.gold,
      timeLeft: kit.timeLeft,
      consumables: { tonic: kit.tonics },
    });
    expect(kit).toMatchObject({
      roomGoldBonus: 2,
      giftAffinity: ['Scavenger Pouch', 'Lucky Whiskers', 'Time Pocket'],
    });
    engine.enterRoute(1);
    expect(state.run?.gold).toBe(kit.gold + kit.roomGoldBonus);
  });
});
