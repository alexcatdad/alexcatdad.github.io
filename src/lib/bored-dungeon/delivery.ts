import { openingLetter, showPrologue } from './prologue';
import { readGameStorage, writeGameStorage } from './storage';
import type { BoredState, RoomType } from './types';

export const DELIVERY_STORAGE_KEY = 'bored-dungeon-delivery-log-v1';

const notes = {
  tomorrow: openingLetter,
  merchant: {
    title: 'A merchant’s receipt',
    text: 'One lantern, one scarf, one minute. All returned. Again.',
  },
  shrine: {
    title: 'A note at the shrine',
    text: 'Leave your lantern here a while. I’ll keep it warm. — Morrow',
  },
  lore: {
    title: 'An unfinished letter',
    text: 'I’ll tell you the rest when I get outside.',
  },
  letter1: {
    title: 'A corner of the letter',
    text: 'Morrow, I borrowed a minute from the hall clock. I’ll put it back. — Nyx',
  },
  letter2: {
    title: 'The feather in the fold',
    text: 'Nyx, the clock sent me to look for you. It sounded worried. — Morrow',
  },
  letter3: {
    title: 'A scrap with a pawprint',
    text: 'Morrow, I lost the minute. I hear ticking under the stairs. — Nyx',
  },
  letter4: {
    title: 'A scrap with a beak mark',
    text: 'Nyx, that was a beetle in wooden shoes. He says sorry. — Morrow',
  },
  letter5: {
    title: 'The warm scrap',
    text: 'Morrow, I found the minute asleep in my lantern. — Nyx',
  },
  letter6: {
    title: 'A note tucked into the fold',
    text: 'Nyx, the clock says you can keep it until morning. — Morrow',
  },
  letter7: {
    title: 'The scrap that smells of rain',
    text: 'Morrow, meet me at the door. I want to spend the minute listening to the rain with you. — Nyx',
  },
  letter8: {
    title: 'The last fold',
    text: 'Nyx, I can see the vault from here. I’ll wait by the door. — Morrow',
  },
};

type NoteId = keyof typeof notes;

const roomNotes: Partial<Record<RoomType, NoteId>> = {
  merchant: 'merchant',
  shrine: 'shrine',
  lore: 'lore',
};

const floorNotes: readonly NoteId[] = [
  'letter1',
  'letter2',
  'letter3',
  'letter4',
  'letter5',
  'letter6',
  'letter7',
  'letter8',
];

const illustrations: Record<NoteId, string> = {
  tomorrow: 'nyx',
  merchant: 'morrow',
  shrine: 'lantern',
  lore: 'letter',
  letter1: 'clock',
  letter2: 'morrow',
  letter3: 'clock',
  letter4: 'morrow',
  letter5: 'lantern',
  letter6: 'clock',
  letter7: 'nyx',
  letter8: 'dawn',
};

export function initDeliveryLog(button: HTMLButtonElement) {
  const found = new Map<NoteId, 'unread' | 'read'>();
  try {
    const saved: unknown = JSON.parse(readGameStorage(DELIVERY_STORAGE_KEY) ?? '[]');
    if (Array.isArray(saved)) {
      for (const entry of saved) {
        if (!Array.isArray(entry)) continue;
        const [id, status] = entry;
        if (
          typeof id === 'string' &&
          Object.hasOwn(notes, id) &&
          (status === 'unread' || status === 'read')
        ) {
          found.set(id as NoteId, status);
        }
      }
    }
  } catch {
    // An invalid saved log starts fresh.
  }

  const persist = () => {
    writeGameStorage(DELIVERY_STORAGE_KEY, JSON.stringify([...found]));
  };

  const dialog = document.createElement('dialog');
  dialog.className = 'bored-delivery-log';
  dialog.id = 'bored-delivery-log';
  dialog.setAttribute('aria-labelledby', 'bored-delivery-log-title');
  const header = document.createElement('div');
  header.className = 'bored-delivery-log__header';
  const heading = document.createElement('h2');
  heading.id = 'bored-delivery-log-title';
  heading.textContent = 'Delivery Log';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.autofocus = true;
  closeButton.textContent = 'Close';
  const original = document.createElement('button');
  original.type = 'button';
  original.className = 'bored-delivery-log__original';
  original.textContent = 'Open original letter';
  original.setAttribute('aria-haspopup', 'dialog');
  original.addEventListener('click', () => showPrologue());
  header.append(heading, original, closeButton);

  const empty = document.createElement('p');
  empty.className = 'bored-delivery-log__empty';
  empty.textContent = 'Nothing tucked away yet.';

  const book = document.createElement('div');
  book.className = 'bored-delivery-log__book';
  const entries = document.createElement('ul');
  entries.className = 'bored-delivery-log__letters';
  entries.setAttribute('aria-label', 'Letters on the open pages');

  const turns = document.createElement('nav');
  turns.className = 'bored-delivery-log__turns';
  turns.setAttribute('aria-label', 'Turn pages');
  const previous = document.createElement('button');
  previous.type = 'button';
  previous.textContent = '←';
  previous.setAttribute('aria-label', 'Previous page');
  const next = document.createElement('button');
  next.type = 'button';
  next.textContent = '→';
  next.setAttribute('aria-label', 'Next page');
  const position = document.createElement('span');
  position.setAttribute('role', 'status');
  turns.append(previous, position, next);
  book.append(entries, turns);
  dialog.append(header, empty, book);

  const notice = document.createElement('p');
  notice.className = 'bored-delivery-notice';
  notice.setAttribute('role', 'status');
  document.body.append(dialog, notice);
  let noticeTimeout: ReturnType<typeof setTimeout> | undefined;
  const clearNotice = () => {
    if (noticeTimeout === undefined) return;
    clearTimeout(noticeTimeout);
    noticeTimeout = undefined;
    notice.textContent = '';
  };

  const badge = document.createElement('span');
  badge.className = 'bored-delivery-log__new';
  badge.textContent = 'New';
  button.append(badge);
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', dialog.id);

  const updateBadge = () => {
    badge.hidden = ![...found.values()].includes('unread');
  };

  const wide = window.matchMedia('(min-width: 42rem)');
  let page = 0;
  let dawnReturned = false;

  const orderedNotes = () => {
    const ids = [...found.keys()].filter((id) => id !== 'tomorrow');
    const fragments = floorNotes.filter((id) => found.has(id));
    let fragment = 0;
    const ordered = ids.map((id) => (floorNotes.includes(id) ? fragments[fragment++] : id));
    if (found.has('tomorrow')) ordered.unshift('tomorrow');
    return ordered;
  };

  const renderNotes = () => {
    const ids = orderedNotes();
    empty.hidden = ids.length > 0;
    book.hidden = ids.length === 0;
    original.hidden = !found.has('tomorrow');
    entries.replaceChildren();
    if (ids.length === 0) return;

    const pageSize = wide.matches ? 2 : 1;
    const first = Math.floor(page / pageSize) * pageSize;
    const visible = ids.slice(first, first + pageSize);
    let read = false;

    for (const id of visible) {
      const row = document.createElement('li');
      const title = document.createElement('h3');
      const text = document.createElement('p');
      title.textContent = notes[id].title;
      text.textContent = notes[id].text;
      const letter = document.createElement('article');
      letter.append(title, text);
      if (found.get(id) === 'unread') {
        row.setAttribute('data-unread', '');
        found.set(id, 'read');
        read = true;
      }
      if (id === 'tomorrow') {
        const clock = document.createElement('p');
        clock.textContent = openingLetter.clock;
        letter.append(clock);
      } else if (id === 'letter8' && dawnReturned) {
        const postscript = document.createElement('p');
        postscript.textContent = 'P.S. The sun is up. — Morrow';
        letter.append(postscript);
      }
      const illustration = document.createElement('div');
      illustration.className = 'bored-delivery-log__illustration';
      illustration.dataset.subject = illustrations[id];
      illustration.setAttribute('aria-hidden', 'true');
      row.append(letter, illustration);
      entries.append(row);
    }

    const last = first + visible.length;
    previous.setAttribute('aria-disabled', String(first === 0));
    next.setAttribute('aria-disabled', String(last >= ids.length));
    const range = visible.length === 1 ? String(first + 1) : `${first + 1}–${last}`;
    position.textContent = `${range} of ${ids.length}`;
    if (read) {
      persist();
      updateBadge();
    }
  };

  const goToPage = (index: number) => {
    page = Math.max(0, Math.min(found.size - 1, index));
    renderNotes();
    dialog.scrollTop = 0;
  };

  const turn = (direction: -1 | 1) => {
    const control = direction === -1 ? previous : next;
    if (control.getAttribute('aria-disabled') === 'true') return;
    const pageSize = wide.matches ? 2 : 1;
    goToPage((Math.floor(page / pageSize) + direction) * pageSize);
  };

  const openLog = () => {
    const newest = [...found].reverse().find(([, status]) => status === 'unread')?.[0];
    goToPage(newest ? orderedNotes().indexOf(newest) : page);
    if (!dialog.open) dialog.showModal();
  };

  previous.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  wide.addEventListener('change', () => {
    if (dialog.open) renderNotes();
  });
  let touchStart: Touch | undefined;
  entries.addEventListener(
    'touchstart',
    (event) => {
      touchStart = event.touches.length === 1 ? event.touches[0] : undefined;
    },
    { passive: true }
  );
  entries.addEventListener(
    'touchend',
    (event) => {
      const end = event.changedTouches[0];
      if (!touchStart || !end) return;
      const dx = end.clientX - touchStart.clientX;
      const dy = end.clientY - touchStart.clientY;
      touchStart = undefined;
      if (Math.abs(dx) >= 55 && Math.abs(dx) > 2 * Math.abs(dy)) turn(dx < 0 ? 1 : -1);
    },
    { passive: true }
  );

  button.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('keydown', (event) => {
    event.stopPropagation();
    switch (event.key) {
      case 'ArrowLeft':
        turn(-1);
        break;
      case 'ArrowRight':
        turn(1);
        break;
      case 'Home':
        goToPage(0);
        break;
      case 'End':
        goToPage(found.size - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  });
  closeButton.addEventListener('click', () => dialog.close());
  button.addEventListener('click', openLog);
  updateBadge();

  const update = (state: BoredState) => {
    const { run } = state;
    if (run?.phase !== 'transition') clearNotice();
    const victoryRevealed = !dawnReturned && state.meta.wins > 0;
    dawnReturned = state.meta.wins > 0;
    const hasStarted = Boolean(run || state.lastRun || state.meta.runs > 0);
    const roomNote = run?.phase === 'room' && run.room ? roomNotes[run.room.type] : undefined;
    const discovered = [hasStarted ? 'tomorrow' : undefined, roomNote] as const;
    let changed = false;
    for (const id of discovered) {
      if (!id || found.has(id)) continue;
      found.set(id, 'unread');
      changed = true;
    }
    if (changed) {
      persist();
      updateBadge();
    }
    if (dialog.open && (changed || victoryRevealed)) renderNotes();
  };

  const canFindNote = (floor: number): boolean => {
    const id = floorNotes[floor - 1];
    return Boolean(id && !found.has(id));
  };

  const findNote = (floor: number): boolean => {
    const id = floorNotes[floor - 1];
    if (!id || found.has(id)) return false;
    found.set(id, 'unread');
    persist();
    updateBadge();
    clearNotice();
    notice.textContent = 'Letter fragment tucked into your Delivery Log.';
    noticeTimeout = setTimeout(clearNotice, 3500);
    return true;
  };

  return { update, canFindNote, findNote };
}
