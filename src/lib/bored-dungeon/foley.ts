import type { ActionId } from './types';

type FoleyEvent = ActionId | 'door' | 'letter' | 'gift' | 'victory' | 'defeat';
type Stroke = readonly [
  delay: number,
  duration: number,
  startHz: number,
  endHz: number,
  volume: number,
  resonance: number,
];

const STORAGE_KEY = 'nyx-foley-enabled';

const foley = {
  touch: [[0, 0.045, 1600, 570, 0.06, 0.6]],
  door: [
    [0, 0.22, 380, 145, 0.13, 1.8],
    [0.07, 0.27, 820, 390, 0.095, 3.3],
    [0.21, 0.16, 160, 92, 0.13, 0.65],
  ],
  paper: [
    [0, 0.11, 3300, 850, 0.092, 0.9],
    [0.052, 0.15, 1200, 3100, 0.08, 0.8],
    [0.15, 0.13, 2600, 720, 0.057, 0.8],
  ],
  treasure: [
    [0, 0.092, 210, 115, 0.14, 1.1],
    [0.045, 0.15, 4100, 3300, 0.1, 19],
    [0.118, 0.12, 3400, 3700, 0.093, 16],
    [0.175, 0.13, 4800, 4210, 0.078, 20],
  ],
  slash: [
    [0, 0.16, 960, 4500, 0.12, 1.5],
    [0.075, 0.14, 730, 160, 0.17, 0.9],
  ],
  guard: [
    [0, 0.085, 1860, 510, 0.13, 1.15],
    [0.035, 0.17, 230, 120, 0.22, 1.2],
  ],
  shrine: [
    [0, 0.32, 490, 1700, 0.09, 1.3],
    [0.12, 0.23, 1990, 660, 0.08, 1.9],
  ],
  hearth: [
    [0, 0.18, 1140, 320, 0.075, 0.8],
    [0.018, 0.035, 5400, 2600, 0.12, 1.3],
    [0.078, 0.065, 2100, 1550, 0.09, 1.9],
    [0.145, 0.032, 4400, 695, 0.06, 1.2],
  ],
  bottle: [
    [0, 0.14, 2600, 2230, 0.11, 17],
    [0.055, 0.2, 460, 1100, 0.13, 5.2],
  ],
  fall: [
    [0, 0.2, 295, 88, 0.22, 0.7],
    [0.025, 0.31, 1130, 300, 0.079, 1.55],
  ],
} satisfies Record<string, readonly Stroke[]>;

const cues: Record<FoleyEvent, keyof typeof foley> = {
  door: 'door',
  letter: 'paper',
  gift: 'treasure',
  victory: 'treasure',
  defeat: 'fall',
  battle_rush: 'slash',
  battle_guard: 'guard',
  battle_feint: 'slash',
  boss_strike: 'slash',
  boss_guard: 'guard',
  cache_rummage: 'treasure',
  cache_smash: 'guard',
  shrine_bless: 'shrine',
  shrine_pray: 'shrine',
  merchant_tonic: 'bottle',
  merchant_blade: 'treasure',
  merchant_leave: 'touch',
  rest_breathe: 'hearth',
  rest_scout: 'touch',
  trap_disarm: 'touch',
  trap_dash: 'slash',
  trap_salvage: 'treasure',
  lore_study: 'paper',
  lore_pledge: 'paper',
  use_tonic: 'bottle',
  use_smoke: 'shrine',
  idle_whistle: 'touch',
};

const speaker = 'M3 9v6h4l5 4V5L7 9z';
const soundOn = 'M16 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13';
const soundOff = 'm16 10 5 5m0-5-5 5';

export function initFoley(button: HTMLButtonElement): {
  play: (event: FoleyEvent) => void;
  destroy: () => void;
} {
  let enabled = false;
  try {
    enabled = localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    // Sound remains optional when storage is disabled.
  }

  const svgNs = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(svgNs, 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('width', '18');
  icon.setAttribute('height', '18');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('stroke', 'currentColor');
  icon.setAttribute('stroke-width', '1.6');
  icon.setAttribute('stroke-linecap', 'round');
  icon.setAttribute('stroke-linejoin', 'round');
  const outline = document.createElementNS(svgNs, 'path');
  outline.setAttribute('d', speaker);
  const indicator = document.createElementNS(svgNs, 'path');
  icon.append(outline, indicator);
  button.replaceChildren(icon);

  let context: AudioContext | undefined;
  let noise: AudioBuffer | undefined;
  let output: GainNode | undefined;
  let destroyed = false;
  let failed = false;
  let resuming: Promise<void> | undefined;
  const active = new Set<AudioBufferSourceNode>();

  const updateToggle = () => {
    button.setAttribute('aria-label', 'Sound effects');
    button.setAttribute('aria-pressed', String(enabled));
    button.title = enabled ? 'Mute sound effects' : 'Enable sound effects';
    indicator.setAttribute('d', enabled ? soundOn : soundOff);
  };

  const enableAudio = () => {
    if (!enabled || destroyed || failed) return;
    try {
      if (!context) {
        context = new AudioContext();
        output = context.createGain();
        output.gain.value = 0.42;
        output.connect(context.destination);

        noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.7), context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
      }
      if (context.state !== 'running' && !resuming) {
        resuming = context
          .resume()
          .catch(() => undefined)
          .finally(() => {
            resuming = undefined;
          });
      }
    } catch {
      failed = true;
    }
  };

  const playCue = (cue: keyof typeof foley) => {
    if (!enabled || destroyed || failed || !context || !noise || !output || active.size > 10) {
      return;
    }
    const audio = context;
    const buffer = noise;
    const destination = output;
    if (audio.state !== 'running' && !resuming) return;

    try {
      const now = audio.currentTime + 0.006;
      for (const [delay, duration, startHz, endHz, volume, resonance] of foley[cue]) {
        const start = now + delay;
        const end = start + duration;
        const source = audio.createBufferSource();
        const filter = audio.createBiquadFilter();
        const envelope = audio.createGain();
        source.buffer = buffer;
        filter.type = 'bandpass';
        filter.Q.value = resonance;
        filter.frequency.setValueAtTime(startHz, start);
        filter.frequency.exponentialRampToValueAtTime(endHz, end);
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.exponentialRampToValueAtTime(volume, start + duration * 0.16);
        envelope.gain.exponentialRampToValueAtTime(0.0001, end);
        source.connect(filter).connect(envelope).connect(destination);
        source.onended = () => {
          source.disconnect();
          filter.disconnect();
          envelope.disconnect();
          active.delete(source);
        };
        source.start(start, Math.random() * 0.32, duration);
        active.add(source);
      }
    } catch {
      // Playback can be interrupted when the page or audio device loses focus.
    }
  };

  const stop = () => {
    for (const source of active) {
      try {
        source.stop();
      } catch {
        // The sound may already have ended.
      }
    }
    active.clear();
  };

  const toggle = () => {
    enabled = !enabled;
    updateToggle();
    try {
      localStorage.setItem(STORAGE_KEY, String(enabled));
    } catch {
      // Keep the new setting for this visit.
    }
    if (!enabled) {
      stop();
      return;
    }
    enableAudio();
    playCue('touch');
  };

  const unlock = (event: Event) => {
    if (event.target instanceof Node && button.contains(event.target)) return;
    if (event.isTrusted) enableAudio();
  };
  const keepShortcutLocal = (event: KeyboardEvent) => event.stopPropagation();

  updateToggle();
  button.addEventListener('click', toggle);
  button.addEventListener('keydown', keepShortcutLocal);
  document.addEventListener('click', unlock, true);
  document.addEventListener('keydown', unlock, true);

  return {
    play: (event) => playCue(cues[event]),
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      button.removeEventListener('click', toggle);
      button.removeEventListener('keydown', keepShortcutLocal);
      document.removeEventListener('click', unlock, true);
      document.removeEventListener('keydown', unlock, true);
      stop();
      output?.disconnect();
      if (context && context.state !== 'closed') void context.close().catch(() => undefined);
      context = undefined;
      output = undefined;
      noise = undefined;
    },
  };
}
