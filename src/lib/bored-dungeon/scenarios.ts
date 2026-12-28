import { actionCatalog } from './catalog';
import type {
  ActionId,
  EnemyIntent,
  RoomOption,
  RoomState,
  RoomTag,
  RoomType,
  RunState,
} from './types';

interface ScenarioBuildTools {
  makeActionOption: (id: ActionId, label: string, description: string) => RoomOption;
  withUtilityActions: (run: RunState, roomType: RoomType, options: RoomOption[]) => RoomOption[];
  randomInt: (min: number, max: number) => number;
}

interface ScenarioDefinition {
  id: RoomType;
  tags: RoomTag[];
  canSpawn: (run: RunState) => boolean;
  weight: (run: RunState) => number;
  build: (run: RunState, tools: ScenarioBuildTools) => RoomState;
}

function actionTimeCost(actionId: ActionId): number {
  return actionCatalog[actionId].timeCost;
}

function makeActionOption(id: ActionId, label: string, description: string): RoomOption {
  const cost = actionTimeCost(id);
  const suffix = cost > 0 ? ` Costs ${cost}s.` : ' No time cost.';
  return { id, label, description: `${description}${suffix}` };
}

function withUtilityActions(
  run: RunState,
  roomType: RoomType,
  options: RoomOption[]
): RoomOption[] {
  const next = [...options];

  if (run.consumables.tonic > 0 && run.hp < run.maxHp) {
    next.push(
      makeActionOption('use_tonic', 'Use tonic', `Restore 10 HP (${run.consumables.tonic} left).`)
    );
  }

  if (
    run.consumables.smoke_bomb > 0 &&
    (roomType === 'battle' || roomType === 'boss' || roomType === 'mimic' || roomType === 'trap')
  ) {
    next.push(
      makeActionOption(
        'use_smoke',
        'Throw smoke bomb',
        `Avoid the next hit in this encounter (${run.consumables.smoke_bomb} left).`
      )
    );
  }

  next.push(
    makeActionOption(
      'idle_whistle',
      'Whistle and listen',
      'Once per room, a quiet whistle might reveal a shard.'
    )
  );
  return next;
}

function randomCombatIntent(randomInt: (min: number, max: number) => number): EnemyIntent {
  const roll = randomInt(0, 99);
  if (roll < 40) return 'fast';
  if (roll < 75) return 'heavy';
  return 'debuff';
}

const scenarioCatalog: ScenarioDefinition[] = [
  {
    id: 'boss',
    tags: ['boss', 'combat'],
    canSpawn: (run) => run.depth >= 10,
    weight: () => 50,
    build: (run, tools) => ({
      type: 'boss',
      tags: ['boss', 'combat'],
      locationKey: 'vault_gate',
      entityKey: 'vault_guardian',
      title: 'Vault Guardian',
      description: 'A brass owl guards the last door.',
      intent: randomCombatIntent(tools.randomInt),
      mission: 'Get past the Guardian and secure the Dawn Relic.',
      risk: 'A blocked attack can hurt. Try again while time and HP remain.',
      options: tools.withUtilityActions(run, 'boss', [
        tools.makeActionOption(
          'boss_strike',
          'All-in strike',
          'Strong hit. No protection if it fails.'
        ),
        tools.makeActionOption(
          'boss_guard',
          'Guard',
          'Take up to 3 less damage from the counterattack and expose the gear if you survive with time left.'
        ),
      ]),
    }),
  },
  {
    id: 'battle',
    tags: ['combat'],
    canSpawn: () => true,
    weight: (run) => (run.depth < 4 ? 42 : 30),
    build: (run, tools) => ({
      type: 'battle',
      tags: ['combat'],
      locationKey: 'corridor',
      entityKey: 'tunnel_raider',
      title: 'Snarl in the dark',
      description: 'A raider eyes Nyx’s scarf from the shadows.',
      intent: randomCombatIntent(tools.randomInt),
      mission: 'Get past the raider.',
      risk: 'A failed attack costs HP.',
      options: tools.withUtilityActions(run, 'battle', [
        tools.makeActionOption(
          'battle_rush',
          'Rush attack',
          'Strong hit. A failed attack adds 2 to incoming damage.'
        ),
        tools.makeActionOption(
          'battle_guard',
          'Guarded stance',
          'Weaker hit. Take up to 3 less damage if it fails.'
        ),
        tools.makeActionOption(
          'battle_feint',
          'Feint and stab',
          'Unpredictable hit. It can be stronger than a rush or much weaker.'
        ),
      ]),
    }),
  },
  {
    id: 'mimic',
    tags: ['combat', 'loot'],
    canSpawn: () => true,
    weight: (run) => 6 + run.depth * 0.9,
    build: (run, tools) => ({
      type: 'mimic',
      tags: ['combat', 'loot'],
      locationKey: 'cache',
      entityKey: 'mimic',
      title: 'Grinning mimic',
      description: 'Pip the chest grins. Those are definitely teeth.',
      intent: randomCombatIntent(tools.randomInt),
      mission: 'Defeat Pip and claim a Mimic Tooth.',
      risk: 'A failed attack costs HP.',
      options: tools.withUtilityActions(run, 'mimic', [
        tools.makeActionOption(
          'battle_rush',
          'Crack it fast',
          'Strong hit. A failed attack adds 2 to incoming damage.'
        ),
        tools.makeActionOption(
          'battle_guard',
          'Circle carefully',
          'Weaker hit. Take up to 3 less damage if it fails.'
        ),
        tools.makeActionOption(
          'battle_feint',
          'Bait the bite',
          'Unpredictable hit. It can be stronger than a rush or much weaker.'
        ),
      ]),
    }),
  },
  {
    id: 'cache',
    tags: ['loot'],
    canSpawn: () => true,
    weight: (run) => (run.depth <= 4 ? 24 : 14),
    build: (run, tools) => ({
      type: 'cache',
      tags: ['loot'],
      locationKey: 'cache',
      entityKey: 'none',
      title: 'Dusty cache',
      description: 'A dusty chest waits for a curious paw.',
      intent: 'none',
      mission: 'Search the chest for gold and supplies.',
      risk: 'A hasty grab can trigger a trap.',
      options: tools.withUtilityActions(run, 'cache', [
        tools.makeActionOption(
          'cache_rummage',
          'Rummage carefully',
          'Find 4–9 gold, recover up to 3 HP, and maybe find a tonic.'
        ),
        tools.makeActionOption(
          'cache_smash',
          'Smash and grab',
          'Find 7–13 gold. A trap may hurt or rattle you.'
        ),
      ]),
    }),
  },
  {
    id: 'trap',
    tags: ['trap'],
    canSpawn: (run) => run.depth >= 2,
    weight: (run) => (run.depth < 5 ? 8 : 15),
    build: (run, tools) => ({
      type: 'trap',
      tags: ['trap'],
      locationKey: 'gauntlet',
      entityKey: 'wire_snare',
      title: 'Blade gauntlet',
      description: 'An axe swings over a bed of spikes.',
      intent: 'heavy',
      mission: 'Get Nyx and his scarf through in one piece.',
      risk: 'Dashing or salvaging can cost HP.',
      options: tools.withUtilityActions(run, 'trap', [
        tools.makeActionOption(
          'trap_disarm',
          'Disarm methodically',
          'Disarm it safely and find 2–5 gold.'
        ),
        tools.makeActionOption('trap_dash', 'Dash through', 'Risk damage and save time.'),
        tools.makeActionOption(
          'trap_salvage',
          'Salvage gears',
          'Find 7–12 gold, risk damage, and find a cache next.'
        ),
      ]),
    }),
  },
  {
    id: 'shrine',
    tags: ['lore', 'recovery'],
    canSpawn: () => true,
    weight: (run) => (run.depth >= 3 ? 16 : 10),
    build: (run, tools) => ({
      type: 'shrine',
      tags: ['lore', 'recovery'],
      locationKey: 'shrine',
      entityKey: 'shrine_wisp',
      title: 'Shrine of ash',
      description: 'A shrine wisp whispers to Nyx.',
      intent: 'debuff',
      mission: 'Choose a blessing or a quiet moment of recovery.',
      risk: 'A blessing costs HP and may curse Nyx for two floors.',
      options: tools.withUtilityActions(run, 'shrine', [
        tools.makeActionOption(
          'shrine_bless',
          'Take blessing',
          'Gain 1 attack. Risk damage and a curse.'
        ),
        tools.makeActionOption('shrine_pray', 'Quiet prayer', 'Recover 4 seconds and 3 HP.'),
      ]),
    }),
  },
  {
    id: 'lore',
    tags: ['lore'],
    canSpawn: (run) => run.depth >= 3,
    weight: (run) => (run.depth >= 6 ? 15 : 8),
    build: (run, tools) => ({
      type: 'lore',
      tags: ['lore'],
      locationKey: 'archives',
      entityKey: 'echo_scribe',
      title: 'Rune archives',
      description: 'An old book opens itself for Nyx.',
      intent: 'none',
      mission: 'Gather knowledge or make an oath for the journey ahead.',
      risk: 'The oath sends Nyx to a shrine next.',
      options: tools.withUtilityActions(run, 'lore', [
        tools.makeActionOption(
          'lore_study',
          'Study inscriptions',
          'Gain 1 luck and 2 seconds, with a chance to find a relic shard.'
        ),
        tools.makeActionOption(
          'lore_pledge',
          'Swear a blood oath',
          'Gain 1 attack, risk a curse, and visit a shrine next.'
        ),
      ]),
    }),
  },
  {
    id: 'merchant',
    tags: ['merchant'],
    canSpawn: () => true,
    weight: (run) => (run.gold > 8 ? 16 : 10),
    build: (run, tools) => ({
      type: 'merchant',
      tags: ['merchant'],
      locationKey: 'market',
      entityKey: 'shadow_merchant',
      title: 'Shadow merchant',
      description: 'Morrow sets two treasures on his counter.',
      intent: 'none',
      mission: 'Spend gold on healing supplies or a sharper weapon.',
      risk: 'Leaving sends Nyx into an ambush next.',
      options: tools.withUtilityActions(run, 'merchant', [
        tools.makeActionOption(
          'merchant_tonic',
          'Buy tonic',
          'Recover 5 HP now and add a tonic to your pack.'
        ),
        tools.makeActionOption('merchant_blade', 'Sharpen weapon', 'Gain 2 attack.'),
        tools.makeActionOption(
          'merchant_leave',
          'Keep moving',
          'Keep your gold and face an ambush in the next room.'
        ),
      ]),
    }),
  },
  {
    id: 'rest',
    tags: ['recovery'],
    canSpawn: () => true,
    weight: (run) => (run.hp < run.maxHp / 2 ? 18 : 8),
    build: (run, tools) => ({
      type: 'rest',
      tags: ['recovery'],
      locationKey: 'alcove',
      entityKey: 'none',
      title: 'Quiet alcove',
      description: 'Nyx curls up beside his lantern.',
      intent: 'none',
      mission: 'Patch up or scout the route ahead.',
      risk: 'Scouting can lead Nyx to the rune archives.',
      options: tools.withUtilityActions(run, 'rest', [
        tools.makeActionOption(
          'rest_breathe',
          'Patch wounds',
          'Recover 6 HP and clear active debuffs.'
        ),
        tools.makeActionOption(
          'rest_scout',
          'Scout ahead',
          'Find 3–7 gold and gain 1 luck. You may find a smoke bomb.'
        ),
      ]),
    }),
  },
];

function pickWeightedScenario(
  run: RunState,
  random: () => number,
  forcedType: RoomType | null,
  exclude: readonly RoomType[] = []
): ScenarioDefinition {
  if (forcedType) {
    const forced = scenarioCatalog.find((scenario) => scenario.id === forcedType);
    if (forced) return forced;
  }

  const candidates = scenarioCatalog.filter(
    (scenario) => !exclude.includes(scenario.id) && scenario.canSpawn(run)
  );
  const weighted = candidates.map((scenario) => ({
    scenario,
    weight: Math.max(0, scenario.weight(run)),
  }));
  const total = weighted.reduce((sum, entry) => sum + entry.weight, 0);

  if (total <= 0 || weighted.length === 0) {
    return scenarioCatalog.find((entry) => entry.id === 'battle') || scenarioCatalog[0];
  }

  let roll = random() * total;
  for (const entry of weighted) {
    roll -= entry.weight;
    if (roll <= 0) {
      return entry.scenario;
    }
  }

  return weighted[weighted.length - 1].scenario;
}

export function buildScenarioRoom(
  run: RunState,
  random: () => number,
  randomInt: (min: number, max: number) => number,
  forcedType: RoomType | null = null
): RoomState {
  const tools: ScenarioBuildTools = {
    makeActionOption,
    withUtilityActions,
    randomInt,
  };

  const scenario = pickWeightedScenario(run, random, forcedType);
  return scenario.build(run, tools);
}

export function listScenarioIds(): RoomType[] {
  return scenarioCatalog.map((scenario) => scenario.id);
}
const destinations: Record<RoomType, string> = {
  battle: 'Raider · Fight',
  mimic: 'Pip · Fight',
  trap: 'Gauntlet · Salvage',
  shrine: 'Shrine · Blessing',
  lore: 'Archives · Knowledge',
  merchant: 'Morrow · Trade',
  rest: 'Campfire · Heal',
  cache: 'Cache · Loot',
  boss: 'Guardian · Dawn Relic',
};

export function routesFor(run: RunState) {
  if (run.phase !== 'transition') return [];
  if (run.depth === 0) {
    return [
      { type: 'battle' as const, label: destinations.battle },
      { type: 'cache' as const, label: destinations.cache },
    ];
  }
  const preview = { ...run, depth: run.depth + 1 };
  const random = () => {
    preview.rngState = (Math.imul(1664525, preview.rngState) + 1013904223) >>> 0;
    return preview.rngState / 4294967296;
  };
  const forced = preview.depth >= 9 ? 'boss' : run.forcedScenario;
  if (forced) {
    const { id } = pickWeightedScenario(preview, random, forced);
    return [{ type: id, label: destinations[id] }];
  }

  const eligible = scenarioCatalog
    .filter((scenario) => scenario.canSpawn(preview))
    .map(({ id }) => id);
  const recent = run.previousRoom;
  const previousPair = run.previousRouteOffer ?? [];
  const withoutRecent = eligible.filter((id) => id !== recent);
  const canAvoidRecent =
    withoutRecent.length >= 2 &&
    (withoutRecent.length > 2 || !withoutRecent.every((id) => previousPair.includes(id)));
  const excluded = recent && canAvoidRecent ? [recent] : [];
  const first = pickWeightedScenario(preview, random, null, excluded).id;
  const excludeSecond = [...excluded, first];
  if (
    previousPair.length === 2 &&
    previousPair.includes(first) &&
    eligible.some((id) => !excludeSecond.includes(id) && !previousPair.includes(id))
  ) {
    const otherPrevious = previousPair.find((id) => id !== first);
    if (otherPrevious) excludeSecond.push(otherPrevious);
  }
  const second = pickWeightedScenario(preview, random, null, excludeSecond).id;
  return [first, second].map((type) => ({ type, label: destinations[type] }));
}
