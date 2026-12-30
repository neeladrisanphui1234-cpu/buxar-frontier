import { FactionId, GuardRole, GuardTier, MissionBriefing, MissionType, VehicleKind } from '../types/game';

export interface BoxZone {
  x: number;
  z: number;
  w: number;
  d: number;
  thinWood?: boolean; // Can be penetrated by AK/Rifle/Sniper rounds
}

// 4x+ expanded frontier arena (-125..125 X, -125..125 Z)
export const PLAYABLE_BOUNDS = {
  minX: -120,
  maxX: 120,
  minZ: -120,
  maxZ: 118,
};

export interface GrassZoneSpec extends BoxZone {
  variant: 'short' | 'medium' | 'tall';
}

export const GRASS_ZONES: GrassZoneSpec[] = [
  { x: -24, z: 20, w: 16, d: 10, variant: 'tall' },
  { x: -10, z: 21, w: 12, d: 8, variant: 'tall' },
  { x: 18, z: 20, w: 16, d: 10, variant: 'tall' },
  { x: 24, z: -22, w: 18, d: 14, variant: 'tall' },
  { x: -25, z: -20, w: 16, d: 14, variant: 'medium' },
  { x: -58, z: 16, w: 18, d: 12, variant: 'medium' },
  { x: 64, z: -28, w: 22, d: 18, variant: 'tall' },
  { x: 58, z: 22, w: 16, d: 12, variant: 'medium' },
  { x: -46, z: -58, w: 22, d: 16, variant: 'tall' },
  { x: -64, z: 68, w: 18, d: 12, variant: 'short' },
  { x: 54, z: 66, w: 18, d: 14, variant: 'tall' },
  { x: -12, z: -6, w: 18, d: 8, variant: 'short' },
];

export const COLLIDER_BOXES: BoxZone[] = [
  // Central Karmanasha Checkpost
  { x: -12, z: -12, w: 7.4, d: 5.5 },
  { x: 11.5, z: -7.5, w: 8.8, d: 3.1 },
  { x: 24, z: -4, w: 2.9, d: 2.9 },
  { x: -16, z: 8.5, w: 3.6, d: 0.9 },
  { x: 10, z: 8.5, w: 3.6, d: 0.9 },
  { x: -3.5, z: -24, w: 3.6, d: 0.9 },
  { x: 28, z: 7, w: 4.2, d: 4.5 },

  // Rail Yard Depot (North)
  { x: -18, z: -70, w: 8.2, d: 5.6 },
  { x: -6, z: -79, w: 14.0, d: 3.2 }, // Boxcar

  // Naxal Forest Ridge (NE)
  { x: 66, z: -58, w: 7.4, d: 5.4 },
  { x: 78, z: -50, w: 3.2, d: 3.2 }, // Ridge Tower

  // Quarry Smuggler Yard (East)
  { x: 74, z: 10, w: 7.4, d: 5.5 },
  { x: 64, z: 16, w: 3.8, d: 1.1 },

  // Canal Lock Battery (SE)
  { x: 66, z: 74, w: 7.4, d: 5.5 },

  // Naya Tola Village Huts (West)
  { x: -74, z: 10, w: 5.8, d: 4.8, thinWood: true },
  { x: -62, z: -4, w: 5.8, d: 4.8, thinWood: true },

  // Sister's NGO Medical Camp (SW Safe House)
  { x: -72, z: 80, w: 8.0, d: 5.8 },
];

export const INTERACT_NODES = {
  alarmBox: { x: -4.2, z: -10.5 },
  freightTruck: { x: 13.6, z: -6.1 },
  outpostFlag: { x: 0.5, z: -19.5 },
  ngoSafeHouse: { x: -72, z: 84 },
};

export interface OutpostSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  faction: FactionId;
  alarmX: number;
  alarmZ: number;
  flagX: number;
  flagZ: number;
}

export const OUTPOSTS: OutpostSpec[] = [
  {
    id: 'outpost-checkpost',
    name: 'Karmanasha Checkpost',
    x: 0,
    z: -10,
    faction: 'spo',
    alarmX: -4.2,
    alarmZ: -10.5,
    flagX: 0.5,
    flagZ: -19.5,
  },
  {
    id: 'outpost-railyard',
    name: 'Buxar Rail Freight Depot',
    x: -16,
    z: -66,
    faction: 'police',
    alarmX: -12,
    alarmZ: -66,
    flagX: -24,
    flagZ: -64,
  },
  {
    id: 'outpost-ridge',
    name: 'Mahua Forest Ridge',
    x: 68,
    z: -56,
    faction: 'naxal',
    alarmX: 60,
    alarmZ: -56,
    flagX: 74,
    flagZ: -62,
  },
  {
    id: 'outpost-quarry',
    name: 'Silt Quarry Smuggler Yard',
    x: 74,
    z: 8,
    faction: 'syndicate',
    alarmX: 68,
    alarmZ: 8,
    flagX: 80,
    flagZ: 4,
  },
  {
    id: 'outpost-lock',
    name: 'Old Canal Lock Battery',
    x: 66,
    z: 74,
    faction: 'paramilitary',
    alarmX: 60,
    alarmZ: 72,
    flagX: 74,
    flagZ: 70,
  },
];

export interface TowerSpec {
  id: string;
  name: string;
  x: number;
  z: number;
}

export const RADIO_TOWERS: TowerSpec[] = [
  { id: 'tower-checkpost', name: 'East Canal Watchtower', x: 24, z: -4 },
  { id: 'tower-ridge', name: 'Mahua Ridge Relay', x: 78, z: -50 },
];

export interface VehicleSpawnSpec {
  id: string;
  kind: VehicleKind;
  x: number;
  z: number;
  yaw: number;
}

export const INITIAL_VEHICLES: VehicleSpawnSpec[] = [
  { id: 'veh-jeep-1', kind: 'jeep', x: -34, z: 5, yaw: -Math.PI / 2 },
  { id: 'veh-moto-1', kind: 'motorbike', x: -58, z: 14, yaw: 0.4 },
  { id: 'veh-boat-1', kind: 'boat', x: -16, z: 36, yaw: Math.PI / 2 },
  { id: 'veh-jeep-2', kind: 'jeep', x: 54, z: 4, yaw: Math.PI / 2 },
];

export interface EvidenceNoteSpec {
  id: string;
  x: number;
  z: number;
  title: string;
  speaker: string;
  text: string;
}

export const EVIDENCE_NOTES: EvidenceNoteSpec[] = [
  {
    id: 'note-forged-pass',
    x: -11,
    z: -8.5,
    title: 'Forged Transit Manifest #419',
    speaker: 'Journalist Kabir (Audio Tape)',
    text: 'Checkpost SPO guards are stamping fake NGO medical permits to cover midnight narcotics shipments from Silt Quarry.',
  },
  {
    id: 'note-drug-trial',
    x: -18,
    z: -62,
    title: 'Cold-Chain Drug Trial Ledger',
    speaker: 'Dr. Ananya (Radio Decrypt)',
    text: 'Unlabeled ampoules from the Rail Depot are causing severe liver toxicity in Naya Tola. Get them out of circulation.',
  },
  {
    id: 'note-naxal-truce',
    x: 64,
    z: -52,
    title: 'Forest Corridor Dispatch',
    speaker: 'Local Courier',
    text: 'The ridge cell blocks paramilitary sweeps because villagers pay them rice tax. Avoid lethal crossfire here if possible.',
  },
];

export interface ScavengeSpot {
  id: string;
  x: number;
  z: number;
  scrap: number;
  herbs: number;
}

export const SCAVENGE_SPOTS: ScavengeSpot[] = [
  { id: 'crate-sw', x: -19.5, z: 14.5, scrap: 2, herbs: 1 },
  { id: 'crate-ne', x: 22.0, z: -12.0, scrap: 2, herbs: 2 },
  { id: 'crate-nw', x: -21.0, z: -15.0, scrap: 1, herbs: 2 },
  { id: 'crate-vil', x: -66.0, z: 14.0, scrap: 2, herbs: 2 },
  { id: 'crate-rail', x: -14.0, z: -60.0, scrap: 3, herbs: 1 },
  { id: 'crate-quarry', x: 70.0, z: 15.0, scrap: 3, herbs: 2 },
  { id: 'crate-ngo', x: -64.0, z: 76.0, scrap: 2, herbs: 3 },
];

export interface InitialGuardSpec {
  id: string;
  tier: GuardTier;
  role: GuardRole;
  outpostId: string;
  waypoints: [number, number][];
}

export const INITIAL_GUARDS: InitialGuardSpec[] = [
  // --- Outpost 1: Karmanasha Checkpost (8 guards with varied roles) ---
  {
    id: 'cp-patrol-1',
    tier: 'SPO',
    role: 'patrol',
    outpostId: 'outpost-checkpost',
    waypoints: [[-10, 4], [-21, 4], [-21, -7], [-10, -7]],
  },
  {
    id: 'cp-patrol-2',
    tier: 'SPO',
    role: 'patrol',
    outpostId: 'outpost-checkpost',
    waypoints: [[5, 4], [20, 4], [20, -13], [5, -13]],
  },
  {
    id: 'cp-officer',
    tier: 'POLICE',
    role: 'officer',
    outpostId: 'outpost-checkpost',
    waypoints: [[-3, -14], [4, -14], [4, -6], [-3, -6]],
  },
  {
    id: 'cp-sentry-bridge',
    tier: 'SPO',
    role: 'sentry',
    outpostId: 'outpost-checkpost',
    waypoints: [[2, 14], [-3, 14]],
  },
  {
    id: 'cp-sniper-tower',
    tier: 'POLICE',
    role: 'sniper',
    outpostId: 'outpost-checkpost',
    waypoints: [[24, -4], [24, -4]],
  },
  {
    id: 'cp-medic',
    tier: 'SPO',
    role: 'medic',
    outpostId: 'outpost-checkpost',
    waypoints: [[-14, -6], [-8, -6]],
  },
  {
    id: 'cp-mechanic',
    tier: 'SPO',
    role: 'mechanic',
    outpostId: 'outpost-checkpost',
    waypoints: [[11, -3], [16, -5]],
  },
  {
    id: 'cp-offduty',
    tier: 'SPO',
    role: 'off_duty',
    outpostId: 'outpost-checkpost',
    waypoints: [[-16, -13], [-16, -13]],
  },

  // --- Outpost 2: Buxar Rail Freight Depot (6 guards) ---
  { id: 'rail-off', tier: 'POLICE', role: 'officer', outpostId: 'outpost-railyard', waypoints: [[-14, -64], [-22, -64]] },
  { id: 'rail-p1', tier: 'POLICE', role: 'patrol', outpostId: 'outpost-railyard', waypoints: [[-26, -58], [-6, -58], [-6, -72], [-26, -72]] },
  { id: 'rail-p2', tier: 'SPO', role: 'sentry', outpostId: 'outpost-railyard', waypoints: [[0, -68], [0, -76]] },
  { id: 'rail-hv', tier: 'PARAMILITARY', role: 'heavy', outpostId: 'outpost-railyard', waypoints: [[-18, -75], [-10, -75]] },
  { id: 'rail-med', tier: 'POLICE', role: 'medic', outpostId: 'outpost-railyard', waypoints: [[-22, -68], [-22, -60]] },
  { id: 'rail-sn', tier: 'POLICE', role: 'sniper', outpostId: 'outpost-railyard', waypoints: [[-6, -77], [-6, -77]] },

  // --- Outpost 3: Mahua Forest Ridge (5 guards) ---
  { id: 'rdg-wl', tier: 'NAXAL', role: 'warlord', outpostId: 'outpost-ridge', waypoints: [[66, -54], [72, -54]] },
  { id: 'rdg-p1', tier: 'NAXAL', role: 'patrol', outpostId: 'outpost-ridge', waypoints: [[56, -48], [76, -48], [76, -64], [56, -64]] },
  { id: 'rdg-sn', tier: 'NAXAL', role: 'sniper', outpostId: 'outpost-ridge', waypoints: [[78, -50], [78, -50]] },
  { id: 'rdg-p2', tier: 'NAXAL', role: 'patrol', outpostId: 'outpost-ridge', waypoints: [[62, -62], [72, -46]] },
  { id: 'rdg-med', tier: 'NAXAL', role: 'medic', outpostId: 'outpost-ridge', waypoints: [[68, -52], [62, -52]] },

  // --- Outpost 4: Silt Quarry Smuggler Yard (5 guards) ---
  { id: 'qry-wl', tier: 'SYNDICATE', role: 'warlord', outpostId: 'outpost-quarry', waypoints: [[72, 6], [78, 6]] },
  { id: 'qry-p1', tier: 'SYNDICATE', role: 'patrol', outpostId: 'outpost-quarry', waypoints: [[62, 0], [82, 0], [82, 16], [62, 16]] },
  { id: 'qry-mg', tier: 'SYNDICATE', role: 'mg_nest', outpostId: 'outpost-quarry', waypoints: [[64, 14], [64, 14]] },
  { id: 'qry-mech', tier: 'SYNDICATE', role: 'mechanic', outpostId: 'outpost-quarry', waypoints: [[76, 14], [70, 14]] },
  { id: 'qry-p2', tier: 'SYNDICATE', role: 'sentry', outpostId: 'outpost-quarry', waypoints: [[56, 4], [56, 10]] },

  // --- Outpost 5: Old Canal Lock Battery (5 guards) ---
  { id: 'lck-off', tier: 'PARAMILITARY', role: 'officer', outpostId: 'outpost-lock', waypoints: [[66, 70], [72, 70]] },
  { id: 'lck-hv', tier: 'PARAMILITARY', role: 'heavy', outpostId: 'outpost-lock', waypoints: [[58, 66], [76, 66]] },
  { id: 'lck-p1', tier: 'PARAMILITARY', role: 'patrol', outpostId: 'outpost-lock', waypoints: [[54, 62], [78, 62], [78, 82], [54, 82]] },
  { id: 'lck-med', tier: 'PARAMILITARY', role: 'medic', outpostId: 'outpost-lock', waypoints: [[68, 78], [62, 78]] },
  { id: 'lck-sn', tier: 'PARAMILITARY', role: 'sniper', outpostId: 'outpost-lock', waypoints: [[74, 82], [74, 82]] },
];

export const REINFORCEMENT_ROUTES: Record<2 | 3, InitialGuardSpec[]> = {
  2: [
    {
      id: 'pol-qrt-1',
      tier: 'POLICE',
      role: 'patrol',
      outpostId: 'outpost-checkpost',
      waypoints: [[36, 1], [15, 2], [2, 1], [16, 11]],
    },
    {
      id: 'pol-qrt-2',
      tier: 'POLICE',
      role: 'medic',
      outpostId: 'outpost-checkpost',
      waypoints: [[36, -14], [18, -14], [4, -12], [18, -3]],
    },
  ],
  3: [
    {
      id: 'para-qrt-1',
      tier: 'PARAMILITARY',
      role: 'heavy',
      outpostId: 'outpost-checkpost',
      waypoints: [[38, 3], [12, 3], [-8, 3], [10, -10]],
    },
    {
      id: 'para-qrt-2',
      tier: 'PARAMILITARY',
      role: 'officer',
      outpostId: 'outpost-checkpost',
      waypoints: [[0, -34], [0, -18], [-11, -7], [9, -7]],
    },
  ],
};

export const MISSION_BRIEFINGS: MissionBriefing[] = [
  {
    id: 'supply_run',
    title: 'Supply Run',
    subtitle: 'Hijack Freight Vehicle → NGO Medical Camp',
    summary: 'Seize the parked convoy jeep near Karmanasha Checkpost and drive it across the bridge west to Dr. Ananya’s NGO Camp.',
    optionalObjective: 'Cut the Checkpost Alarm before taking the wheel',
    timeLimitSec: 210,
    rupeeReward: 450,
    xpReward: 240,
    speaker: 'Dr. Ananya (NGO Camp)',
    briefingLine: 'Brother, the clinic is down to sterile saline. Grab a highway jeep and bring supplies to the southwest camp.',
  },
  {
    id: 'med_smuggle',
    title: 'Medicine Smuggle',
    subtitle: 'Rail Depot Cold-Chain → Southwest Camp',
    summary: 'Recover the antibiotic crate at Buxar Rail Freight Depot while Police QRT sweeps the north corridor, then deliver to the NGO Camp.',
    optionalObjective: 'Complete without triggering Tier 3 alarm',
    timeLimitSec: 240,
    rupeeReward: 520,
    xpReward: 280,
    speaker: 'Dr. Ananya (NGO Camp)',
    briefingLine: 'Forged passes put real medicine in Rail Depot locks. Retrieve the cold-chain box and watch the highway patrol.',
  },
  {
    id: 'convoy_ambush',
    title: 'Highway Convoy Ambush',
    subtitle: 'Intercept & Destroy Tanker Convoy',
    summary: 'Syndicate fuel drums and armored escort patrol the central highway. Blow the tanker drums and eliminate the convoy crew.',
    optionalObjective: 'Detonate a fuel barrel to wipe out multiple escorts',
    timeLimitSec: 180,
    rupeeReward: 500,
    xpReward: 260,
    speaker: 'Informant (Naya Tola)',
    briefingLine: 'Syndicate tankers roll through Checkpost highway every hour. Hit their drums before they cross the canal.',
  },
  {
    id: 'depot_sabotage',
    title: 'Silt Quarry Sabotage',
    subtitle: 'Destroy 3 Contraband Caches + Radio',
    summary: 'Infiltrate Silt Quarry Yard on the east flank, smash or burn 3 drug-trial supply crates, and cut the Quarry radio alarm.',
    optionalObjective: 'Burn a crate with Molotov or Barrel blast',
    timeLimitSec: 210,
    rupeeReward: 480,
    xpReward: 260,
    speaker: 'Journalist Kabir',
    briefingLine: 'They store the adulterated trial batches in Silt Quarry. Smash three crates and cut their relay.',
  },
  {
    id: 'escort_villagers',
    title: 'Karmanasha River Escort',
    subtitle: 'Guide Villagers to Naya Tola Safety',
    summary: 'Meet stranded villagers at the east canal bank and escort them safely west across the bridge into Naya Tola village.',
    optionalObjective: 'Keep all escorted villagers alive',
    timeLimitSec: 220,
    rupeeReward: 460,
    xpReward: 250,
    speaker: 'Village Elder',
    briefingLine: 'SPO patrols blocked the ghat path! Clear the crossing and walk our people safely back to Naya Tola.',
  },
  {
    id: 'rescue_journalist',
    title: 'Rescue the Journalist',
    subtitle: 'Extract Kabir from Checkpost Detention',
    summary: 'Free Kabir near the Karmanasha Guardhouse and bring him safely to the NGO Medical Camp south of the river.',
    optionalObjective: 'Perform at least 2 Silent Takedowns',
    timeLimitSec: 240,
    rupeeReward: 550,
    xpReward: 300,
    speaker: 'Journalist Kabir',
    briefingLine: 'They have me locked behind the guardhouse sandbags! Get me south to your sister’s clinic with the flash drive.',
  },
  {
    id: 'holdout_defense',
    title: 'NGO Camp Hold-Out',
    subtitle: 'Repel Escalating Enemy Waves',
    summary: 'Hold the perimeter against escalating SPO, Police, and Paramilitary waves. Use barrels, traps, and UAV sweeps to survive.',
    optionalObjective: 'Clear 3 consecutive waves without dropping below 40 HP',
    timeLimitSec: 0,
    rupeeReward: 600,
    xpReward: 350,
    speaker: 'Dr. Ananya (NGO Camp)',
    briefingLine: 'They found our clinic radio frequency! Hold the courtyard perimeter until the storm forces them back.',
  },
  {
    id: 'hunt_forage',
    title: 'Frontier Hunt & Forage',
    subtitle: 'Harvest Wildlife Hides & Sal Herbs',
    summary: 'Track wild boars and wolves in the Mahua woods and harvest medicinal herbs to upgrade your ammo pouch and trauma kits.',
    optionalObjective: 'Score a silent Bow kill on wildlife',
    timeLimitSec: 200,
    rupeeReward: 380,
    xpReward: 220,
    speaker: 'Naya Tola Hunter',
    briefingLine: 'Watch for snakes and boars near the tall jhala reeds. Bring back three hides and three herbs before dusk.',
  },
];
