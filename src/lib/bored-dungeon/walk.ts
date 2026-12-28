import './walk.css';
import { actionCatalog } from './catalog';
import { drawNyx } from './nyx';
import type { PlayerArchetype } from './types';

const wall = `<svg viewBox="0 0 960 470" preserveAspectRatio="none" focusable="false" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="nyx-stone" x2="0" y2="1" gradientUnits="objectBoundingBox">
      <stop stop-color="#132326"/><stop offset=".65" stop-color="#443a32"/><stop offset="1" stop-color="#182727"/>
    </linearGradient>
    <radialGradient id="nyx-candle">
      <stop stop-color="#ffc16b" stop-opacity=".85"/><stop offset="1" stop-color="#d16f32" stop-opacity="0"/>
    </radialGradient>
    <pattern id="nyx-brick" width="166" height="74" patternUnits="userSpaceOnUse">
      <path d="M0 0H166M0 37H166M42 0v37m87 0v37" fill="none" stroke="#11141b" stroke-width="3"/>
      <path d="M0 3H166M0 40H166M45 3v34m87 3v34" fill="none" stroke="#856853" stroke-opacity=".28"/>
      <path d="m15 19 14-1 6-7m34 14 29 1m-83 28 16 2m99 5 18-3m-75-7 12-4" fill="none" stroke="#a98168" stroke-opacity=".17"/>
      <path d="m8 6 32 1v25l-27-1zm78 36 40 1v27l-44-2z" fill="#946959" opacity=".09"/>
    </pattern>
    <linearGradient id="nyx-floor" x2="0" y2="1">
      <stop stop-color="#433630"/><stop offset="1" stop-color="#10181e"/>
    </linearGradient>
    <linearGradient id="nyx-column-shade">
      <stop stop-color="#12171b"/><stop offset=".31" stop-color="#43504b"/><stop offset=".6" stop-color="#665545"/><stop offset="1" stop-color="#202c2e"/>
    </linearGradient>
    <g id="nyx-column">
      <path d="M-26 25h52v23H-26zm6 23h40v311h-40zm-9 311h58v17h-58z" fill="#12191e"/>
      <path d="M-23 27h46v16h-46zm6 20h34v311h-34zm-9 315h52v12h-52z" fill="url(#nyx-column-shade)"/>
      <path d="M-23 32h46m-41 83h36m-36 77h36m-36 78h36m-36 77h36m-44 19h52" stroke="#88735a" stroke-opacity=".48" />
      <path d="M-16 51v63m0 4v73m0 5v73m0 5v72" stroke="#b2855a" stroke-opacity=".4" />
    </g>
  </defs>
  <path d="M0 0h960v383H0z" fill="url(#nyx-stone)"/>
  <path d="M0 0h960v383H0z" fill="url(#nyx-brick)"/>
  <path d="M0 366h960v104H0z" fill="url(#nyx-floor)"/>
  <path d="M0 375h960M0 400h960M0 438h960M118 375 16 470m242-95-55 95m216-95-17 95m137-95 15 95m137-95 57 95m94-95 101 95" stroke="#14181d" stroke-width="3" fill="none"/>
  <path d="M0 378h960M0 403h960M0 441h960" stroke="#7b6050" stroke-opacity=".35" fill="none"/>
  <path d="M0 0h55l28 32 62 8 26 37-45-21-46-4-44-25-13 25 12 51-15 58-10-47L0 94ZM960 0h-70l-30 47-50 13-27 53 24-19 20-20 53-4 40-30 13 40-9 58 22-24 14-70Z" fill="#18181c"/>
  <path d="M22 18c55 28 64 1 124 31 16 8 31 24 61 39M935 13c-39 49-50 31-87 48-23 11-27 35-45 54M69 44 82 92l28 21m753-51-7 37-24 39" stroke="#514136" stroke-opacity=".7" stroke-width="3" fill="none"/>
  <path d="M0 417 23 399 35 405 44 429l13-21 26 20 21-1 16 43H0Zm960-18-28-13-19 15-3 22-18-7-11 19-21 3-13 32h113Z" fill="#10171c"/>
  <path d="M0 365h94l-12 5H0Zm867 0h93v5h-86z" fill="#9c7d55" opacity=".22"/>
  <use href="#nyx-column" x="49"/><use href="#nyx-column" x="456" opacity=".8"/>
  <use href="#nyx-column" x="504" opacity=".8"/><use href="#nyx-column" x="911"/>
  <g class="dungeon-walk__stratum dungeon-walk__stratum--upper">
    <path d="M3 47c57 13 202 20 285-20m-132 33c-23 23-22 44-50 67m732-76c44 26 74 29 115 16m-105 55c29-25 34-48 61-64" stroke="#41372d" stroke-width="9" fill="none"/>
    <path d="M0 338c53-13 91 5 142 30H0m960-33c-45-5-89 13-118 33h118" fill="#657346" opacity=".29"/>
    <path d="m161 132 19 9 10-19 20 8m542-44 17-11 7 28 19-16" fill="none" stroke="#8a9360" stroke-opacity=".35" stroke-width="3"/>
  </g>
  <g class="dungeon-walk__stratum dungeon-walk__stratum--cistern">
    <path d="M51 98h858m-832 30h807M66 348h829" stroke="#183333" stroke-width="6" fill="none"/>
    <path d="M51 101h858m-832 30h807M66 351h829" stroke="#58857a" stroke-opacity=".45" fill="none"/>
    <path d="M0 385c141-27 252 25 391 7s181-13 254-5 192 22 315-3v86H0" fill="#287c81" opacity=".22"/>
    <path d="M8 404c36-5 84-5 139 3m642 10c56 4 113-7 171-9m-460 2 47 1" stroke="#8abdb8" stroke-opacity=".36" stroke-width="2" fill="none"/>
    <path d="M126 102v91m8-53v75m687-113v115m-9-67v32" stroke="#72a9a2" stroke-opacity=".26" fill="none"/>
  </g>
  <g class="dungeon-walk__stratum dungeon-walk__stratum--vault">
    <path d="M63 78h834M64 96h832M55 343h850" stroke="#473123" stroke-width="9" fill="none"/>
    <path d="M63 78h834M64 96h832M55 343h850" stroke="#ce9660" stroke-opacity=".52" fill="none"/>
    <path d="m480 118 46 41-46 42-46-42z m0 12 33 29-33 30-33-30z" fill="#402c2a" stroke="#c28e5a" stroke-opacity=".55" fill-rule="evenodd"/>
    <path d="m480 196 6 35h-12zM77 83h15m23 0h15m726 0h15m23 0h14" fill="#9e754b" stroke="#ab7e50" stroke-width="3"/>
  </g>
  <g class="dungeon-walk__flames">
    <g transform="translate(103 360)">
      <ellipse cy="-19" rx="70" ry="76" fill="url(#nyx-candle)" opacity=".55"/>
      <path d="M-15 4v-24h8V2M4 3v-33h9V3m10-1v-12h6V2" fill="#dfbf88"/>
      <path d="M-12-24q-6-4 1-13 5 8-1 13M8-33q-7-3 1-16 6 10-1 16m17 18q-5-3 1-10 4 8-1 10" fill="#ffcc78"/>
    </g>
    <g transform="translate(857 360)">
      <ellipse cy="-19" rx="70" ry="76" fill="url(#nyx-candle)" opacity=".55"/>
      <path d="M-17 3v-13h6V2m9 1v-32h9V3m8 0v-22h8V2" fill="#dfbf88"/>
      <path d="M-14-13q-4-2 0-10 5 6 0 10M2-32q-7-3 1-16 6 10-1 16m17 9q-5-3 0-13 6 8 0 13" fill="#ffcc78"/>
    </g>
  </g>
  <g class="dungeon-walk__dust" fill="#bba079" opacity=".33">
    <circle cx="150" cy="166" r="2"/><circle cx="205" cy="215" r="1"/><circle cx="342" cy="126" r="2"/>
    <circle cx="394" cy="233" r="2"/><circle cx="471" cy="194" r="1.5"/><circle cx="609" cy="110" r="2"/>
    <circle cx="658" cy="197" r="1.5"/><circle cx="838" cy="211" r="1"/><circle cx="790" cy="160" r="2"/>
  </g>
</svg>`;

const postalClock = `<svg viewBox="0 0 96 128" focusable="false" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="48" cy="64" rx="38" ry="55" fill="#c38449" opacity=".14"/>
  <path d="M22 18q26-25 52 0v62l-8 9v35H30V89l-8-9z" fill="#101819" stroke="#594d3d" stroke-width="3"/>
  <path d="M28 22q20-22 40 0v55l-8 8v33H36V85l-8-8z" fill="#2b2521" stroke="#96754d" stroke-width="2"/>
  <path d="M33 76h30m-25 39h20" stroke="#cd9b62" opacity=".46"/>
  <circle cx="48" cy="46" r="22" fill="#151d22" stroke="#a98151" stroke-width="3"/>
  <circle cx="48" cy="46" r="18" fill="#353c35" stroke="#69543e"/>
  <path d="M48 30v4m0 24v4M32 46h4m24 0h4m-27-11 2 2m18 18 2 2m0-22-2 2M39 55l-2 2" fill="none" stroke="#d1ac77" stroke-opacity=".7"/>
  <path d="M48 46v-11m0 11 8 5" stroke="#f0c991" stroke-linecap="round" stroke-width="1.6"/>
  <circle cx="48" cy="46" r="2" fill="#ffe1aa"/>
  <path d="m40 15 9-5 8 2-7 6-2 7-5-7z" fill="#a37b4c"/>
  <g class="dungeon-walk__clock-weight">
    <path d="M48 74v30" stroke="#bc9762" stroke-width="1.2"/>
    <ellipse cx="48" cy="105" rx="6" ry="7" fill="#9e7447" stroke="#dfae71"/>
    <path d="M46 100v9" stroke="#edba7e" opacity=".65"/>
  </g>
</svg>`;

const strikeTime = actionCatalog.boss_strike.timeCost;
const guardedStrikeTime = actionCatalog.boss_guard.timeCost + strikeTime;

const routes: Record<string, { tile: number; description: string }> = {
  Raider: { tile: 0, description: 'Win 9–14 gold. Risk HP.' },
  Cache: { tile: 1, description: '4–9 gold safely. Risk traps for more.' },
  Pip: { tile: 2, description: 'Win a Mimic Tooth. Risk HP.' },
  Shrine: { tile: 3, description: 'Heal or risk a curse for attack' },
  Morrow: { tile: 4, description: 'Tonic 6 gold. Sharpening 8 gold.' },
  Campfire: { tile: 5, description: 'Heal up to 6 HP or scout for gold' },
  Gauntlet: { tile: 6, description: 'Disarm safely. Risk HP for more gold.' },
  Archives: { tile: 7, description: 'Gain luck or risk a curse for attack' },
  Guardian: {
    tile: 8,
    description: `${strikeTime}s to strike. ${guardedStrikeTime}s to guard then strike.`,
  },
};

const kitText: Record<PlayerArchetype, string> = {
  balanced: 'Balanced · 2 starting tonics',
  bulwark: 'Bulwark · Extra HP and guard',
  blitz: 'Blitz · More attack, less max HP',
  scavenger: 'Scavenger · Extra gold and luck',
};

function roomPreview(tile: number): SVGSVGElement {
  const namespace = 'http://www.w3.org/2000/svg';
  const columns = 3;
  const atlasWidth = 1672;
  const atlasHeight = 941;
  const width = atlasWidth / columns;
  const height = atlasHeight / columns;
  const x = ((tile % columns) + 0.51) * width;
  const y = Math.floor(tile / columns) * height;

  const preview = document.createElementNS(namespace, 'svg');
  preview.classList.add('dungeon-walk__preview');
  preview.setAttribute('viewBox', `${x} ${y} ${0.41 * width} ${height}`);
  preview.setAttribute(
    'preserveAspectRatio',
    tile === routes.Guardian.tile ? 'xMidYMin slice' : 'xMidYMid slice'
  );
  preview.setAttribute('focusable', 'false');

  const image = document.createElementNS(namespace, 'image');
  image.setAttribute('href', '/nyx-rooms.webp');
  image.setAttribute('width', String(atlasWidth));
  image.setAttribute('height', String(atlasHeight));
  preview.append(image);
  return preview;
}

interface PathSummary {
  archetype?: PlayerArchetype;
  canFindNote?: boolean;
  outcome?: string;
  gold: number;
}

type UpdateWalk = ((labels: string[], floor: number, summary: PathSummary) => void) & {
  destroy: () => void;
};

export function initWalk(
  host: HTMLElement,
  enter: (index: number) => void,
  findNote: () => void
): UpdateWalk {
  const title = document.createElement('h2');
  title.className = 'dungeon-walk__title';
  title.id = 'nyx-path-title';
  title.textContent = 'Where next?';

  const header = document.createElement('header');
  header.className = 'dungeon-walk__header';
  const outcome = document.createElement('p');
  outcome.className = 'dungeon-walk__outcome';
  outcome.setAttribute('role', 'status');
  outcome.hidden = true;
  const kit = document.createElement('p');
  kit.className = 'dungeon-walk__kit';
  kit.hidden = true;
  header.append(title, kit, outcome);

  const scene = document.createElement('div');
  scene.className = 'dungeon-walk__scene';
  const illustration = document.createElement('div');
  illustration.className = 'dungeon-walk__wall';
  illustration.setAttribute('aria-hidden', 'true');
  illustration.innerHTML = wall;

  const clock = document.createElement('div');
  clock.className = 'dungeon-walk__clock';
  clock.setAttribute('aria-hidden', 'true');
  clock.innerHTML = postalClock;

  const nyx = document.createElement('canvas');
  nyx.className = 'dungeon-walk__nyx';
  nyx.width = 320;
  nyx.height = 192;
  nyx.setAttribute('aria-hidden', 'true');
  const context = nyx.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  const choices = document.createElement('div');
  choices.className = 'dungeon-walk__routes';
  choices.setAttribute('role', 'group');
  choices.setAttribute('aria-labelledby', title.id);

  const note = document.createElement('button');
  note.className = 'dungeon-walk__note';
  note.type = 'button';
  const envelope = document.createElement('span');
  envelope.className = 'dungeon-walk__note-icon';
  envelope.setAttribute('aria-hidden', 'true');
  note.append(envelope, 'Collect letter');
  note.hidden = true;

  let destroyed = false;
  let current = '';
  let depth = 0;
  let arrival = 0;
  let frame = 0;
  let facing: 1 | -1 = 1;
  let archetype: PlayerArchetype = 'balanced';
  let selected = 0;
  const found = new Set<number>();
  const canChoose = () => !host.hidden && document.querySelector('dialog[open]') === null;
  note.addEventListener('click', () => {
    if (note.hidden || !canChoose() || arrival || found.has(depth)) return;
    found.add(depth);
    note.hidden = true;
    findNote();
  });

  host.hidden = true;
  scene.append(illustration, clock, choices, nyx, note);
  host.append(scene, header);

  function animate(time: number) {
    if (context) {
      context.clearRect(0, 0, nyx.width, nyx.height);
      drawNyx(
        context,
        160,
        164,
        115,
        time / 1000,
        arrival ? 'walk' : 'idle',
        0,
        1,
        facing,
        archetype
      );
    }
    if (!host.hidden && !reduce.matches) frame = requestAnimationFrame(animate);
  }

  function choose(index: number) {
    if (!canChoose() || arrival) return;
    if (reduce.matches) {
      enter(index);
      return;
    }
    const doors = [...choices.querySelectorAll('button')];
    const door = doors[index];
    if (!door) return;
    const sceneBounds = scene.getBoundingClientRect();
    const doorBounds = door.getBoundingClientRect();
    const goal = doorBounds.left + doorBounds.width / 2 - sceneBounds.left;
    const nyxBounds = nyx.getBoundingClientRect();
    const departure = nyxBounds.left + nyxBounds.width / 2 - sceneBounds.left;
    facing = goal >= departure ? 1 : -1;
    scene.style.setProperty('--nyx-travel', `${goal}px`);
    scene.dataset.travel = 'true';
    door.dataset.open = 'true';
    const route = current;
    arrival = window.setTimeout(() => {
      arrival = 0;
      if (current !== route || host.hidden) return;
      if (canChoose()) {
        enter(index);
      } else {
        delete scene.dataset.travel;
        delete door.dataset.open;
        scene.style.removeProperty('--nyx-travel');
      }
    }, 470);
  }

  function onKeydown(event: KeyboardEvent) {
    if (
      !canChoose() ||
      arrival ||
      event.repeat ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.matches('input, textarea, select')))
    )
      return;
    const doors = [...choices.querySelectorAll('button')];
    if (event.key === '1' || (event.key === '2' && doors.length === 2)) {
      event.preventDefault();
      choose(Number(event.key) - 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      selected = event.key === 'ArrowLeft' ? 0 : doors.length - 1;
      doors[selected]?.focus();
    } else if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      choose(selected);
    }
  }

  window.addEventListener('keydown', onKeydown);

  const update = (labels: string[], floor: number, summary: PathSummary) => {
    if (destroyed) return;
    const nextArchetype = summary.archetype ?? 'balanced';
    const changedArchetype = archetype !== nextArchetype;
    archetype = nextArchetype;
    kit.hidden = floor !== 0 || !labels.length;
    if (!kit.hidden && kit.textContent !== kitText[archetype]) kit.textContent = kitText[archetype];
    const message = summary.outcome ?? '';
    if (outcome.textContent !== message) outcome.textContent = message;
    outcome.hidden = !message;
    note.hidden =
      !labels.length || floor < 1 || floor > 8 || summary.canFindNote === false || found.has(floor);
    const next = labels.length ? JSON.stringify([floor, labels]) : '';
    if (next === current) {
      if (changedArchetype && labels.length && reduce.matches) animate(0);
      return;
    }
    current = next;
    clearTimeout(arrival);
    cancelAnimationFrame(frame);
    arrival = 0;
    selected = 0;
    facing = 1;
    delete scene.dataset.travel;
    scene.style.removeProperty('--nyx-travel');
    host.hidden = !labels.length;
    if (host.hidden) return;
    depth = floor;
    scene.dataset.stratum = floor < 3 ? 'upper' : floor < 6 ? 'cistern' : 'vault';
    const isVaultGate = floor >= 8 && labels.length === 1;
    scene.toggleAttribute('data-vault-gate', isVaultGate);
    title.textContent = isVaultGate
      ? 'The ninth floor'
      : floor === 0
        ? 'Find the ninth-floor vault'
        : 'Where next?';
    if (floor === 0) found.clear();

    choices.dataset.count = String(labels.length);
    choices.replaceChildren(
      ...labels.map((label, index) => {
        const [name, detail] = label.split(' · ');
        const route = routes[name];
        const card = document.createElement('button');
        card.className = 'dungeon-walk__button';
        card.type = 'button';
        card.setAttribute('aria-label', name);

        const art = document.createElement('span');
        art.className = 'dungeon-walk__art';
        art.setAttribute('aria-hidden', 'true');
        art.append(roomPreview(route?.tile ?? 4));

        for (const side of ['left', 'right']) {
          const shutter = document.createElement('span');
          shutter.className = `dungeon-walk__shutter dungeon-walk__shutter--${side}`;
          art.append(shutter);
        }

        const heading = document.createElement('span');
        heading.className = 'dungeon-walk__name';
        const numeral = document.createElement('span');
        numeral.className = 'dungeon-walk__key';
        numeral.setAttribute('aria-hidden', 'true');
        numeral.textContent = String(index + 1);
        heading.append(numeral, name);

        const description = document.createElement('span');
        description.className = 'dungeon-walk__description';
        description.id = `nyx-path-description-${index}`;
        const copy = route?.description ?? detail ?? '';
        description.append(
          ...copy.split(/(\d+(?:–\d+)? gold)/).map((part, index) => {
            if (index % 2 === 0) return part;
            const amount = document.createElement('span');
            amount.className = 'dungeon-walk__amount';
            amount.textContent = part;
            return amount;
          })
        );
        card.setAttribute('aria-describedby', description.id);

        card.append(heading, art, description);
        card.addEventListener('click', () => choose(index));
        return card;
      })
    );
    animate(0);
  };

  update.destroy = () => {
    destroyed = true;
    window.removeEventListener('keydown', onKeydown);
    clearTimeout(arrival);
    cancelAnimationFrame(frame);
    host.hidden = true;
  };

  return update;
}
