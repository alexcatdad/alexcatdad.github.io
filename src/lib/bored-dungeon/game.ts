import { isSafeRoom, STORAGE_KEY } from './catalog';
import { DELIVERY_STORAGE_KEY, initDeliveryLog } from './delivery';
import {
  canResolveRoomChoice,
  createBoredEngine,
  isActionId,
  isBuffKey,
  isMetaUpgradeKey,
  renderGameStateToText,
} from './engine';
import { initFoley } from './foley';
import { makeInteraction } from './interaction';
import {
  createDexieLeaderboardAdapter,
  createLeaderboardEntry,
  type LeaderboardAdapter,
} from './leaderboard';
import { showPrologue } from './prologue';
import { routesFor } from './scenarios';
import { makeScene } from './scene';
import {
  isGameStorageTemporary,
  loadBoredState,
  readGameStorage,
  saveBoredState,
  writeGameStorage,
} from './storage';
import {
  clearTelemetry,
  loadTelemetry,
  recordActionPick,
  recordRunFinish,
  recordScenarioSpawn,
  saveTelemetry,
  telemetrySummaryLines,
} from './telemetry';
import { startIntervalTicker } from './ticker';
import type { ActionId, LastRunState, LeaderboardEntry, TelemetryState } from './types';
import {
  createSidebarController,
  type RenderGameUiOptions,
  readRequiredElement,
  readUiRefs,
  renderGameUi,
  triggerChoiceByIndex,
} from './ui';
import { initWalk } from './walk';

function normalizeAlias(input: string): string {
  const trimmed = input.trim().slice(0, 18);
  return trimmed.length > 0 ? trimmed : 'Nyx';
}

export function initBoredDungeonGame(): void {
  const state = loadBoredState();
  const telemetryState: TelemetryState = loadTelemetry();
  const leaderboardAdapter: LeaderboardAdapter = createDexieLeaderboardAdapter();
  const els = readUiRefs();
  const cover = readRequiredElement('nyx-cover');
  const dungeon = readRequiredElement('dungeon-root');
  const lantern = readRequiredElement('lantern-status');
  const soundToggle = document.getElementById('nyx-sound');
  const foley = soundToggle instanceof HTMLButtonElement ? initFoley(soundToggle) : undefined;
  const {
    update: updateDeliveryLog,
    canFindNote,
    findNote,
  } = initDeliveryLog(readRequiredElement<HTMLButtonElement>('delivery-log'));

  const storageNotice = document.createElement('p');
  storageNotice.id = 'nyx-storage-notice';
  storageNotice.setAttribute('role', 'status');
  storageNotice.style.cssText =
    'position:fixed;inset:auto 0 1rem;margin:auto;width:max-content;max-width:calc(100% - 2rem);padding:.4rem .7rem;border-radius:.35rem;background:#231b29;color:#fff0cc;font-size:.8rem;text-align:center;z-index:5;pointer-events:none';
  dungeon.before(storageNotice);
  const updateStorageNotice = (): void => {
    const temporary =
      isGameStorageTemporary(STORAGE_KEY) || isGameStorageTemporary(DELIVERY_STORAGE_KEY);
    const message = temporary ? 'Recent progress or letters may be lost if you reload.' : '';
    if (storageNotice.textContent !== message) storageNotice.textContent = message;
    storageNotice.hidden = !temporary;
  };

  const questCue = document.createElement('p');
  questCue.textContent = 'Carry the letter to the vault · Floor 9';
  questCue.style.cssText = 'margin:.25rem 0 0;color:#ffdda1;font-size:.75rem;line-height:1.3';
  dungeon.querySelector('.dungeon-header')?.append(questCue);

  let scene: ReturnType<typeof makeScene> | undefined;
  let interaction: ReturnType<typeof makeInteraction> | undefined;
  let animating = false;
  let pendingEnding: 'victory' | 'defeat' | undefined;
  let disposed = false;
  let leaderboardEntries: LeaderboardEntry[] = [];
  function acknowledgeRecap(run: LastRunState): void {
    if (!disposed && engine.dismissRecap(run)) els.startRunBtn.focus();
  }

  let uiOptions: RenderGameUiOptions = {
    leaderboard: leaderboardEntries,
    leaderboardSource: leaderboardAdapter.name,
    telemetryLines: telemetrySummaryLines(telemetryState),
    onRecapDismiss: acknowledgeRecap,
  };

  const render = (): void => {
    if (animating || disposed) return;
    uiOptions = {
      leaderboard: leaderboardEntries,
      leaderboardSource: leaderboardAdapter.name,
      telemetryLines: telemetrySummaryLines(telemetryState),
      onRecapDismiss: acknowledgeRecap,
    };
    cover.hidden = Boolean(state.run || state.lastRun);
    dungeon.hidden = !cover.hidden;
    renderGameUi(state, els, uiOptions);
    updateDeliveryLog(state);
    updateStorageNotice();
    const run = state.run;
    scene?.show(run);
    interaction?.show(run);
    questCue.hidden = !run;
    const labels = run ? routesFor(run).map((route) => route.label) : [];
    const outcome = labels.length
      ? run?.log
          .slice()
          .reverse()
          .find((line) => line.startsWith('[Outcome]') && line !== '[Outcome] Encounter resolved.')
      : undefined;
    const pathSummary = {
      outcome: run?.lastActionSummary ?? outcome?.slice('[Outcome]'.length).trim(),
      gold: run?.gold ?? 0,
      archetype: run?.archetype,
      canFindNote: canFindNote(run?.depth ?? 0),
    };
    walk(labels, run?.depth ?? 0, pathSummary);
    const room = run?.room;
    const safe = room ? isSafeRoom(room.type) : false;
    const light = run && !safe ? Math.min(1, Math.max(0, run.timeLeft / 60)) : 1;

    if (room || !run || !dungeon.dataset.room) dungeon.dataset.room = room?.type ?? 'post';
    dungeon.dataset.phase = run?.phase ?? 'menu';
    dungeon.style.setProperty('--light', String(light));
    lantern.textContent =
      run?.phase === 'transition'
        ? 'Descending…'
        : safe
          ? 'Lantern resting'
          : run
            ? 'Lantern burning'
            : 'Midnight Postal Service';
  };

  const persist = (): void => {
    saveBoredState(state);
    updateStorageNotice();
  };

  const persistTelemetry = (): void => {
    saveTelemetry(telemetryState);
  };

  const refreshLeaderboard = async (): Promise<void> => {
    try {
      leaderboardEntries = await leaderboardAdapter.getTop(12);
    } catch {
      // The local leaderboard is optional when IndexedDB is unavailable.
      return;
    }
    render();
  };

  const recordRun = async (runSummary: LastRunState, runNumber: number): Promise<void> => {
    recordRunFinish(telemetryState, runSummary);
    persistTelemetry();
    try {
      await leaderboardAdapter.appendEntry(
        createLeaderboardEntry(runSummary, runNumber, state.meta.alias)
      );
    } catch {
      // The completed run is already saved independently of the leaderboard.
      return;
    }
    await refreshLeaderboard();
  };

  const engine = createBoredEngine(state, {
    onStateChange: () => {
      persist();
      render();
    },
    onTransientChange: () => {
      render();
    },
    onScenarioSpawn: (room) => {
      recordScenarioSpawn(telemetryState, room.type);
      persistTelemetry();
      render();
    },
    onActionResolved: (actionId) => {
      foley?.play(actionId);
      recordActionPick(telemetryState, actionId);
      persistTelemetry();
      render();
    },
    onRunFinished: (runSummary, runNumber) => {
      if (runSummary.reason !== 'abandoned') {
        const sound = runSummary.victory ? 'victory' : 'defeat';
        if (animating) pendingEnding = sound;
        else foley?.play(sound);
      }
      void recordRun(runSummary, runNumber);
    },
  });

  const host = document.createElement('div');
  host.id = 'nyx-walk';
  dungeon.querySelector('.dungeon-stage')?.append(host);
  const walk = initWalk(
    host,
    (index) => {
      const depth = state.run?.depth;
      engine.enterRoute(index);
      if (depth !== undefined && state.run?.depth === depth + 1) foley?.play('door');
    },
    () => {
      if (findNote(state.run?.depth ?? 1)) foley?.play('letter');
      updateStorageNotice();
    }
  );

  const sidebar = createSidebarController(els);

  const prologueKey = 'nyx-prologue-seen';
  const introduce = (after: () => void): void => {
    if (readGameStorage(prologueKey)) {
      after();
      return;
    }
    showPrologue(() => {
      writeGameStorage(prologueKey, '1');
      after();
    });
  };
  const start = (): void => {
    if (!state.run && state.meta.runs === 0 && !state.lastRun) introduce(engine.startRun);
    else engine.startRun();
  };

  readRequiredElement('lend-minute').addEventListener('click', start);
  els.startRunBtn.addEventListener('click', engine.startRun);
  els.restartRunBtn.addEventListener('click', engine.startRun);
  els.abandonRunBtn.addEventListener('click', () => {
    if (!animating) engine.abandonRun();
  });

  els.resetBtn.addEventListener('click', () => {
    if (
      !animating &&
      confirm('Reset all dungeon progress? This clears shards, upgrades, and leaderboard.')
    ) {
      engine.resetProgress();
      void leaderboardAdapter
        .clear()
        .then(refreshLeaderboard)
        .catch(() => undefined);
    }
  });

  els.telemetryResetBtn.addEventListener('click', () => {
    clearTelemetry();
    Object.assign(telemetryState, loadTelemetry());
    render();
  });

  els.metaAliasInput.addEventListener('change', () => {
    state.meta.alias = normalizeAlias(els.metaAliasInput.value);
    persist();
    render();
  });

  const targets = document.createElement('div');
  targets.id = 'nyx-targets';

  const resolveChoice = (id: ActionId): void => {
    const run = state.run;
    if (
      animating ||
      disposed ||
      !run ||
      document.querySelector('dialog[open]') ||
      !canResolveRoomChoice(run, id)
    )
      return;
    const { hp, gold, timeLeft, attack } = run;
    const roomScene = scene;
    const animate = Boolean(
      roomScene && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
    animating = animate;
    if (animate) {
      dungeon.dataset.animating = 'true';
      targets.inert = true;
      els.choiceList.inert = true;
    }

    engine.resolveRoomChoice(id);
    const delta = {
      hp: run.hp - hp,
      gold: run.gold - gold,
      time: run.timeLeft - timeLeft,
      attack: run.attack - attack,
      guardianOpening: run.guardianOpening === true,
      relicSecured: run.relicSecured,
    };
    sidebar.closeOnMobile();

    if (roomScene && animate) {
      const finish = (): void => {
        if (!animating || disposed) return;
        animating = false;
        delete dungeon.dataset.animating;
        targets.inert = false;
        els.choiceList.inert = false;
        render();
        if (pendingEnding) foley?.play(pendingEnding);
        pendingEnding = undefined;
      };
      try {
        roomScene.perform(id, delta, finish);
      } catch {
        finish();
      }
      return;
    }

    const changes = [
      [delta.hp, ' HP'],
      [delta.gold, ' gold'],
      [delta.time, 's'],
      [delta.attack, ' attack'],
    ] as const;
    const result = changes
      .filter(([value]) => value !== 0)
      .map(([value, unit]) => (value > 0 ? '+' : '') + value + unit)
      .join('  ·  ');
    if (result) {
      const feedback = document.createElement('output');
      feedback.className = 'nyx-result';
      feedback.textContent = result;
      lantern.parentElement?.querySelector('.nyx-result')?.remove();
      lantern.after(feedback);
      window.setTimeout(() => feedback.remove(), 1400);
    }
  };

  const stage = dungeon.querySelector('.dungeon-stage');
  const canvas = document.createElement('canvas');
  canvas.id = 'nyx-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  if (stage && canvas.getContext('2d')) {
    const world = document.createElement('div');
    world.id = 'nyx-world';
    world.append(canvas, targets);
    stage.append(world);
    try {
      scene = makeScene(canvas);
      interaction = makeInteraction(targets, resolveChoice);
      dungeon.dataset.immersive = 'true';
    } catch {
      scene?.destroy();
      scene = undefined;
      world.remove();
    }
  }

  els.choiceList.addEventListener('click', (event) => {
    const target = event.target;
    if (animating || !(target instanceof HTMLElement)) return;

    const button = target.closest('button');
    if (!(button instanceof HTMLButtonElement)) return;

    const { choiceId, buffKey } = button.dataset;
    if (choiceId && isActionId(choiceId)) {
      resolveChoice(choiceId);
      return;
    }

    if (
      buffKey &&
      isBuffKey(buffKey) &&
      state.run?.phase === 'buff' &&
      state.run.buffChoices.includes(buffKey)
    ) {
      engine.chooseBuff(buffKey);
      foley?.play('gift');
      sidebar.closeOnMobile();
    }
  });

  els.upgradeList.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const button = target.closest('button');
    if (!(button instanceof HTMLButtonElement)) return;

    const { upgradeKey } = button.dataset;
    if (!upgradeKey || !isMetaUpgradeKey(upgradeKey)) return;

    engine.buyUpgrade(upgradeKey);
    sidebar.closeOnMobile();
  });

  els.sidebarToggle.addEventListener('click', sidebar.toggle);
  els.sidebarClose.addEventListener('click', sidebar.close);
  const listeners = new AbortController();
  const { signal } = listeners;
  window.addEventListener('resize', sidebar.applyVisibility, { signal });
  document.addEventListener(
    'focusin',
    (event) => {
      if (event.target instanceof Element && event.target.closest('dialog[open]'))
        interaction?.cancel();
    },
    { signal }
  );

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') interaction?.cancel();
      if (!state.run && event.key === 'Enter' && event.repeat) {
        event.preventDefault();
        return;
      }
      if (
        animating ||
        disposed ||
        !dungeon.isConnected ||
        event.defaultPrevented ||
        state.run?.phase === 'transition' ||
        document.querySelector('dialog[open]') ||
        !els.recapPanel.classList.contains('hidden')
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest('button, input, textarea, select, a, dialog, [contenteditable]')
      )
        return;
      const key = event.key.toLowerCase();

      if (!state.run) {
        if (key === 'enter' || key === ' ' || key === 'spacebar' || key === 's') {
          start();
          event.preventDefault();
        }
        return;
      }

      if (interaction && state.run.phase === 'room') return;

      if (key === 'a' || key === 'arrowleft') {
        if (triggerChoiceByIndex(els.choiceList, 0)) {
          event.preventDefault();
        }
        return;
      }

      if (key === 'b' || key === 'arrowright') {
        if (triggerChoiceByIndex(els.choiceList, 1)) {
          event.preventDefault();
        }
        return;
      }

      if (/^[4-9]$/.test(key)) {
        const index = Number(key) - 1;
        if (
          index < els.choiceList.querySelectorAll('button').length &&
          triggerChoiceByIndex(els.choiceList, index)
        ) {
          event.preventDefault();
        }
        return;
      }

      if (key === 'enter' || key === ' ' || key === 'spacebar') {
        if (triggerChoiceByIndex(els.choiceList, 2) || triggerChoiceByIndex(els.choiceList, 0)) {
          event.preventDefault();
        }
      }
    },
    { signal }
  );

  const saveTicker = startIntervalTicker(() => {
    persist();
  }, 5000);

  const engineTicker = startIntervalTicker(() => {
    engine.tick(100);
  }, 100);

  const cleanup = (): void => {
    if (disposed) return;
    disposed = true;
    listeners.abort();
    scene?.destroy();
    interaction?.destroy();
    foley?.destroy();
    walk.destroy();
    saveTicker.stop();
    engineTicker.stop();
    host.hidden = true;
    persist();
    persistTelemetry();
    window.removeEventListener('beforeunload', cleanup);
  };
  window.addEventListener('beforeunload', cleanup);
  document.addEventListener('astro:before-swap', cleanup, { once: true, signal });

  window.render_game_to_text = () => renderGameStateToText(state);
  window.advanceTime = (ms: number) => {
    engine.tick(ms);
    render();
  };

  sidebar.applyVisibility();
  void refreshLeaderboard();
  render();
  if (state.run) introduce(() => {});
}
