import './interaction.css';
import { actionCatalog } from './catalog';
import type { ActionId, RoomOption, RunState } from './types';

const utilityIds: ActionId[] = ['use_tonic', 'use_smoke', 'idle_whistle'];
const iconPaths: Record<string, string> = {
  sword: '<path d="M5 19 17 7m-1-3 4 4-2 2-4-4zM4 16l4 4M3 21l3-3"/>',
  shield: '<path d="M12 3 19 6v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM12 7v9"/>',
  feint: '<path d="M4 17c2-7 6-10 14-9M15 5l4 3-3 4M5 12l-2 5 5 1"/>',
  chest: '<path d="M4 10V8a8 8 0 0 1 16 0v2M3 10h18v9H3zM10 10v4h4v-4"/>',
  heart: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>',
  book: '<path d="M3 5c4-2 7-1 9 1 2-2 5-3 9-1v14c-4-2-7-1-9 1-2-2-5-3-9-1zM12 6v14"/>',
  quill: '<path d="M5 20c1-8 5-14 14-16-1 8-5 12-12 12M5 20l9-10"/>',
  hammer: '<path d="m6 19 8-8M12 6l3-3 5 5-3 3zM4 20l3-3"/>',
  key: '<circle cx="8" cy="9" r="4"/><path d="m11 12 8 8m-3-3 2-2m-5-1 2-2"/>',
  paw: '<circle cx="7" cy="7" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="17" cy="7" r="2"/><path d="M6 17c0-3 3-5 6-5s6 2 6 5-3 3-6 2-6 1-6-2z"/>',
  flask: '<path d="M9 3h6M10 3v6l-4 7a3 3 0 0 0 3 4h6a3 3 0 0 0 3-4l-4-7V3M8 15h8"/>',
  smoke: '<path d="M5 18a4 4 0 0 1 1-8 5 5 0 0 1 10-1 4 4 0 0 1 2 8H8M10 14c0-2 2-3 3-2"/>',
  whistle: '<path d="M4 10h12a4 4 0 0 1 0 8H9a5 5 0 0 1-5-5zM16 10V7h4v3M9 14h1"/>',
};
function iconFor(id: ActionId): string {
  if (id === 'use_tonic' || id === 'merchant_tonic') return 'flask';
  if (id === 'use_smoke') return 'smoke';
  if (id === 'idle_whistle') return 'whistle';
  if (id.includes('guard') || id === 'trap_disarm') return 'shield';
  if (id.includes('feint')) return 'feint';
  if (id.includes('rush') || id === 'boss_strike' || id === 'merchant_blade') return 'sword';
  if (id === 'cache_rummage' || id === 'trap_salvage') return 'chest';
  if (id === 'cache_smash') return 'hammer';
  if (id === 'rest_breathe' || id === 'shrine_pray') return 'heart';
  if (id === 'lore_study') return 'book';
  if (id === 'lore_pledge') return 'quill';
  if (id === 'shrine_bless') return 'key';
  return 'paw';
}

/** Scene targets share the engine's room actions and update whenever the run changes. */
export function makeInteraction(
  host: HTMLElement,
  choose: (id: ActionId) => void
): {
  show: (run: RunState | null) => void;
  destroy: () => void;
  cancel: () => void;
} {
  const info = document.createElement('div');
  info.className = 'nyx-interaction-info';
  const heading = host.closest('.dungeon-stage')?.querySelector<HTMLElement>('.dungeon-encounter');
  heading?.append(info);
  const measure = () => {
    if (!heading || !host.isConnected) return;
    host.style.setProperty(
      '--nyx-encounter-bottom',
      `${Math.max(0, heading.getBoundingClientRect().bottom - host.getBoundingClientRect().top)}px`
    );
  };
  const observer = new ResizeObserver(measure);
  if (heading) observer.observe(heading);
  let current: RunState | null = null;
  let interacted = false;
  let dragLearned = false;
  let trapLearned = false;
  let drag: { pointerId: number; x: number; y: number; moved: boolean } | null = null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('nyx-sparks');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  svg.append(line);

  function cancel(): void {
    if (drag) {
      const handle = host.querySelector<HTMLButtonElement>('.nyx-drag');
      if (handle?.hasPointerCapture(drag.pointerId)) handle.releasePointerCapture(drag.pointerId);
      drag = null;
    }
    line.classList.remove('is-visible');
    host.querySelector('.nyx-drag-ghost')?.classList.remove('is-visible');
    host.querySelectorAll('.nyx-target--ready').forEach((item) => {
      item.classList.remove('nyx-target--ready');
    });
    info.querySelector('.nyx-preview')?.classList.remove('is-visible');
    host.dispatchEvent(new CustomEvent('nyx-aim', { bubbles: true, detail: { active: false } }));
  }
  function show(run: RunState | null): void {
    const focused =
      document.activeElement instanceof HTMLElement && host.contains(document.activeElement)
        ? document.activeElement.dataset.choiceId
        : undefined;
    cancel();
    current = run;
    host.replaceChildren();
    info.replaceChildren();
    host.append(svg);
    line.classList.remove('is-visible');
    if (!run || run.phase !== 'room' || !run.room) {
      delete host.dataset.room;
      return;
    }
    host.dataset.room = run.room.type;

    const activeRun = run;
    const room = run.room;
    const options = room.options.filter((option) => !utilityIds.includes(option.id));
    if (run.consumables.tonic > 0 && run.hp < run.maxHp) {
      options.push({ id: 'use_tonic', label: 'Tonic', description: 'Restore up to 10 HP.' });
    }
    if (
      run.consumables.smoke_bomb > 0 &&
      run.flags.smokeShield === 0 &&
      ['battle', 'boss', 'mimic', 'trap'].includes(room.type)
    ) {
      options.push({ id: 'use_smoke', label: 'Smoke', description: 'Avoid the next hit.' });
    }
    const whistle = room.options.find((option) => option.id === 'idle_whistle');
    if (whistle && !(run as RunState & { whistled?: boolean }).whistled) options.push(whistle);
    const isUtility = (option: RoomOption) =>
      utilityIds.includes(option.id) ||
      (room.type === 'merchant' && option.id === 'merchant_leave');
    const main = options.filter((option) => !isUtility(option));
    const utilities = options.filter(isUtility);
    const primary = main[0];
    const belt = document.createElement('div');
    belt.className = 'nyx-belt';
    const ribbon = document.createElement('div');
    ribbon.className = 'nyx-preview';
    ribbon.setAttribute('aria-hidden', 'true');
    info.append(ribbon);

    function add(option: RoomOption, position: string, index: number): void {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `nyx-target ${position}`;
      button.dataset.choiceId = option.id;
      const price = option.id === 'merchant_tonic' ? 6 : option.id === 'merchant_blade' ? 8 : 0;
      const unavailable = price > activeRun.gold;
      if (unavailable) button.setAttribute('aria-disabled', 'true');
      const count =
        option.id === 'use_tonic'
          ? activeRun.consumables.tonic
          : option.id === 'use_smoke'
            ? activeRun.consumables.smoke_bomb
            : null;
      const cost = price ? `${price} gold` : `${actionCatalog[option.id].timeCost}s`;
      const opening =
        room.type === 'boss' &&
        Boolean((activeRun as RunState & { guardianOpening?: boolean }).guardianOpening);
      const label =
        (
          {
            use_tonic: 'Tonic',
            use_smoke: 'Smoke',
            idle_whistle: 'Whistle',
            lore_study: 'Study',
            lore_pledge: 'Swear oath',
            battle_rush: 'Rush',
            battle_guard: 'Guard',
            battle_feint: 'Feint',
            boss_strike: 'Strike',
            boss_guard: 'Guard',
            cache_rummage: 'Rummage',
            cache_smash: 'Smash',
            trap_disarm: 'Disarm',
            trap_dash: 'Dash',
            trap_salvage: 'Salvage',
            shrine_bless: 'Blessing',
            shrine_pray: 'Pray',
            merchant_tonic: 'Buy tonic',
            merchant_blade: 'Sharpen',
            merchant_leave: 'Leave',
            rest_breathe: 'Rest',
            rest_scout: 'Scout',
          } as Partial<Record<ActionId, string>>
        )[option.id] || option.label.replace(/ \(\d+ gold\)$/, '');
      const description =
        option.id === 'boss_strike'
          ? opening
            ? 'The Guardian is open. With at least 8 seconds, this strike secures the relic.'
            : 'A strong strike may win. If blocked, Nyx takes a hit and reveals a weak spot if HP and time remain.'
          : option.id === 'boss_guard'
            ? opening
              ? 'The Guardian is already open. Guard cannot finish the fight.'
              : 'Guard cannot win. It reduces incoming damage by up to 3 and reveals a weak spot if HP and time remain.'
            : option.id === 'battle_guard'
              ? 'Weaker hit. Take up to 3 less damage if it fails.'
              : option.description.replace(/ (?:Costs \d+s\.|No time cost\.)$/, '');
      const timeShort = actionCatalog[option.id].timeCost > activeRun.timeLeft;
      const guardLeavesNoStrike =
        option.id === 'boss_guard' && activeRun.timeLeft >= 10 && activeRun.timeLeft < 18;
      const guardWarning = guardLeavesNoStrike
        ? ' Guard leaves too little time to strike. Strike now is your only chance.'
        : '';
      const reward =
        room.type === 'battle' && option.id.startsWith('battle_')
          ? ' Win 9–14 gold.'
          : room.type === 'mimic' && option.id.startsWith('battle_')
            ? ' Win 4–9 gold and a Mimic Tooth.'
            : '';
      const hint = unavailable
        ? `${description}${reward}${guardWarning} Need ${price - activeRun.gold} more gold.`
        : timeShort
          ? `${description}${reward}${guardWarning} Only ${activeRun.timeLeft.toFixed(1)}s left. This action ends the run.`
          : `${description}${reward}${guardWarning}`;
      const displayLabel = option.id === 'boss_strike' && opening ? 'Hit gear' : label;
      button.setAttribute(
        'aria-label',
        `${displayLabel}. ${cost}. ${hint}${count === null ? '' : ` ${count} left.`}`
      );
      button.title = hint;
      const marker = document.createElement('span');
      marker.className = 'nyx-target__marker';
      marker.setAttribute('aria-hidden', 'true');
      marker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${iconPaths[iconFor(option.id)]}</svg>`;
      const caption = document.createElement('span');
      caption.className = 'nyx-target__caption';
      const captionLabel =
        option.id === 'merchant_tonic'
          ? 'Tonic'
          : option.id === 'merchant_blade'
            ? 'Blade'
            : displayLabel;
      const captionCost = price ? `${price}g` : cost;
      caption.textContent = `${captionLabel}${count === null ? '' : ` ×${count}`} · ${captionCost}${unavailable ? ` · need ${price - activeRun.gold}` : timeShort ? ' · time short' : guardLeavesNoStrike ? ' · no time to strike' : ''}`;
      const brief = (
        {
          battle_rush: 'More damage if blocked',
          battle_guard: 'Up to 3 less damage',
          battle_feint: 'Unpredictable hit',
          boss_strike: 'Stronger hit',
          boss_guard: 'Up to 3 less damage',
          cache_rummage: 'Gold and healing',
          cache_smash: 'More gold. Trap risk',
          merchant_tonic: '+5 HP and tonic',
          merchant_blade: '+2 attack',
          shrine_bless: '+1 attack. Curse risk',
          shrine_pray: '+4s and +3 HP',
          rest_breathe: '+6 HP',
          lore_study: '+1 luck and +2s',
          lore_pledge: '+1 attack. Curse risk',
        } as Partial<Record<ActionId, string>>
      )[option.id];
      const visibleBrief =
        option.id === 'boss_strike' && opening
          ? 'Wins with 8s left'
          : option.id === 'boss_guard'
            ? 'Opens a weak spot'
            : brief;
      if (visibleBrief && !unavailable) {
        const short = document.createElement('span');
        short.className = 'nyx-target__brief';
        short.textContent = visibleBrief;
        caption.append(short);
      }
      const detail = document.createElement('span');
      detail.className = 'nyx-target__detail';
      detail.textContent = hint;
      button.append(marker, caption, detail);
      const preview = () => {
        ribbon.textContent = hint;
        ribbon.classList.add('is-visible');
      };
      const hidePreview = () => ribbon.classList.remove('is-visible');
      button.addEventListener('focus', preview);
      button.addEventListener('blur', hidePreview);
      button.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'mouse') preview();
      });
      button.addEventListener('pointerleave', hidePreview);
      let holdTimer: ReturnType<typeof setTimeout> | undefined;
      let held = false;
      button.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        host.querySelectorAll('.nyx-target--preview').forEach((item) => {
          item.classList.remove('nyx-target--preview');
        });
        held = false;
        holdTimer = setTimeout(() => {
          held = true;
          button.classList.add('nyx-target--preview');
          preview();
        }, 500);
      });
      const clearHold = () => {
        if (holdTimer) clearTimeout(holdTimer);
      };
      button.addEventListener('pointerup', clearHold);
      button.addEventListener('pointercancel', () => {
        clearHold();
        held = false;
        hidePreview();
      });
      button.addEventListener('pointerleave', clearHold);
      button.addEventListener('click', (event) => {
        if (held || unavailable) {
          event.preventDefault();
          held = false;
          return;
        }
        interacted = true;
        if (!utilityIds.includes(option.id) && ['battle', 'boss', 'mimic'].includes(room.type))
          dragLearned = true;
        if (!utilityIds.includes(option.id) && room.type === 'trap') trapLearned = true;
        choose(option.id);
      });
      if (position === 'nyx-target--utility')
        button.style.setProperty('--utility-index', String(index));
      (position === 'nyx-target--utility' ? belt : host).append(button);
    }

    main.forEach((option, index) => {
      add(
        option,
        ['nyx-target--primary', 'nyx-target--second', 'nyx-target--third'][index] ||
          'nyx-target--third',
        index
      );
    });
    utilities.forEach((option, index) => {
      add(option, 'nyx-target--utility', index);
    });
    host.append(belt);
    if (focused && !host.inert)
      host.querySelector<HTMLButtonElement>(`[data-choice-id="${focused}"]`)?.focus();

    if (room.type === 'merchant') {
      const clue = document.createElement('span');
      clue.className = 'nyx-drag-clue';
      clue.textContent = 'Tap or drag to an item. Hold for details.';
      info.append(clue);
    } else if (room.type === 'trap' && !trapLearned) {
      const clue = document.createElement('span');
      clue.className = 'nyx-drag-clue';
      clue.textContent = 'Drag the lantern to the brake, or tap the axe.';
      info.append(clue);
    } else if (!interacted && !['battle', 'boss', 'mimic', 'cache', 'trap'].includes(room.type)) {
      const clue = document.createElement('span');
      clue.className = 'nyx-drag-clue';
      clue.textContent = 'Hover or focus to preview. On touch, hold a choice.';
      info.append(clue);
    }
    if (
      primary &&
      ['battle', 'boss', 'mimic', 'cache', 'merchant', 'trap', 'shrine', 'lore'].includes(room.type)
    ) {
      const handle = document.createElement('button');
      handle.type = 'button';
      handle.className = 'nyx-drag';
      handle.setAttribute(
        'aria-label',
        `Drag Nyx to ${room.type === 'cache' ? 'the chest' : room.type === 'merchant' ? 'an item' : 'the target'} or tap the glowing target. ${primary.label}, ${actionCatalog[primary.id].timeCost}s.`
      );
      handle.title = `Drag to ${room.type === 'cache' ? 'the chest' : room.type === 'merchant' ? 'an item' : 'the target'} · ${actionCatalog[primary.id].timeCost}s`;
      handle.textContent = '✧';
      const ghost = document.createElement('span');
      ghost.className = 'nyx-drag-ghost';
      ghost.setAttribute('aria-hidden', 'true');
      ghost.textContent = '✦ · ✧';
      host.append(ghost);
      const aim = (active: boolean, event?: PointerEvent, choiceId?: ActionId) => {
        const rect = host.getBoundingClientRect();
        host.dispatchEvent(
          new CustomEvent('nyx-aim', {
            bubbles: true,
            detail: {
              active,
              choiceId,
              x: event ? (event.clientX - rect.left) / rect.width : undefined,
              y: event ? (event.clientY - rect.top) / rect.height : undefined,
            },
          })
        );
      };
      const clearAim = () => {
        line.classList.remove('is-visible');
        ghost.classList.remove('is-visible');
        host.querySelectorAll('.nyx-target--ready').forEach((item) => {
          item.classList.remove('nyx-target--ready');
        });
        aim(false);
      };
      handle.addEventListener('click', (event) => {
        if (event.detail === 0 && current === run) {
          interacted = true;
          dragLearned = true;
          if (room.type === 'trap') trapLearned = true;
          choose(primary.id);
        }
      });
      handle.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
        handle.setPointerCapture(event.pointerId);
      });
      const targetAt = (event: PointerEvent) =>
        Array.from(
          host.querySelectorAll<HTMLButtonElement>(
            '.nyx-target--primary, .nyx-target--second, .nyx-target--third'
          )
        ).find((target) => {
          const box = target.getBoundingClientRect();
          const caption = target
            .querySelector<HTMLElement>('.nyx-target__caption')
            ?.getBoundingClientRect();
          const inCaption =
            !!caption &&
            event.clientX >= caption.left &&
            event.clientX <= caption.right &&
            event.clientY >= caption.top &&
            event.clientY <= caption.bottom;
          return (
            target.getAttribute('aria-disabled') !== 'true' &&
            (inCaption ||
              (event.clientX >= box.left &&
                event.clientX <= box.right &&
                event.clientY >= box.top &&
                event.clientY <= box.bottom))
          );
        });
      handle.addEventListener('pointermove', (event) => {
        if (!drag || drag.pointerId !== event.pointerId) return;
        const rect = host.getBoundingClientRect();
        drag.moved ||= Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8;
        if (!drag.moved) return;
        const target = targetAt(event);
        const choiceId = target?.dataset.choiceId as ActionId | undefined;
        aim(true, event, choiceId);
        ghost.style.left = `${event.clientX - rect.left}px`;
        ghost.style.top = `${event.clientY - rect.top}px`;
        ghost.classList.add('is-visible');
        host.querySelectorAll('.nyx-target--ready').forEach((item) => {
          item.classList.remove('nyx-target--ready');
        });
        target?.classList.add('nyx-target--ready');
        ribbon.textContent = target
          ? `Release for ${target.querySelector('.nyx-target__caption')?.textContent || 'this action'}`
          : 'Move over a glowing object, then release';
        ribbon.classList.add('is-visible');
        const actorHeight = Math.min(rect.height * 0.39, rect.width * 0.24);
        line.setAttribute('x1', String(rect.width * 0.26 + actorHeight * 0.35));
        line.setAttribute('y1', String(rect.height * 0.77 - actorHeight * 0.4));
        line.setAttribute('x2', String(event.clientX - rect.left));
        line.setAttribute('y2', String(event.clientY - rect.top));
        line.classList.add('is-visible');
      });
      const end = (event: PointerEvent) => {
        if (!drag || drag.pointerId !== event.pointerId) return;
        const target = targetAt(event);
        const choiceId = target?.dataset.choiceId as ActionId | undefined;
        if (drag.moved && choiceId && current === run) {
          interacted = true;
          dragLearned = true;
          if (room.type === 'trap') trapLearned = true;
          choose(choiceId);
        }
        if (drag.moved && !choiceId) {
          ribbon.textContent = 'Cancelled. No action used.';
          ribbon.classList.add('is-visible');
          setTimeout(() => ribbon.classList.remove('is-visible'), 1600);
        } else ribbon.classList.remove('is-visible');
        drag = null;
        clearAim();
      };
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', () => {
        if (drag?.moved) {
          ribbon.textContent = 'Cancelled. No action used.';
          ribbon.classList.add('is-visible');
          setTimeout(() => ribbon.classList.remove('is-visible'), 1600);
        }
        drag = null;
        clearAim();
      });
      host.append(handle);
      if (!dragLearned && ['battle', 'boss', 'mimic'].includes(room.type)) {
        const clue = document.createElement('span');
        clue.className = 'nyx-drag-clue';
        clue.textContent = 'Drag to the foe or shield. Hold for details.';
        info.append(clue);
      }
    }
  }
  return {
    show,
    cancel,
    destroy: () => {
      cancel();
      current = null;
      observer.disconnect();
      info.remove();
      host.replaceChildren();
    },
  };
}
