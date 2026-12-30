export type GameMode = 'checkpoint' | 'survival' | 'mission';
export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type QualityMode = 'auto' | 'mobile' | 'desktop';
export type EffectiveQuality = 'mobile' | 'desktop';

export type GuardTier = 'SPO' | 'POLICE' | 'PARAMILITARY' | 'NAXAL' | 'SYNDICATE' | 'ARMY';
export type GuardRole =
  | 'sentry'
  | 'patrol'
  | 'sniper'
  | 'mg_nest'
  | 'officer'
  | 'medic'
  | 'mechanic'
  | 'off_duty'
  | 'warlord'
  | 'heavy';

export type GuardAIState =
  | 'PATROL'
  | 'SUSPICIOUS'
  | 'INVESTIGATE'
  | 'ALERT'
  | 'COMBAT'
  | 'SEARCH'
  | 'REGROUP'
  | 'SURRENDER'
  | 'RUN_TO_ALARM'
  | 'NEUTRALIZED';

export type StealthStatus = 'HIDDEN' | 'PRONE' | 'CROUCHED' | 'EXPOSED' | 'SUSPICIOUS' | 'COMBAT';

export type WeaponId =
  | 'carbine'
  | 'ak'
  | 'shotgun'
  | 'sniper'
  | 'flamethrower'
  | 'launcher'
  | 'sidearm'
  | 'bow'
  | 'machete';
export type ThrowableId = 'rock' | 'noisemaker' | 'grenade' | 'molotov';
export type AttachmentId = 'suppressor' | 'scope' | 'extmag' | 'grip';

export type MissionType =
  | 'supply_run'
  | 'med_smuggle'
  | 'convoy_ambush'
  | 'depot_sabotage'
  | 'escort_villagers'
  | 'rescue_journalist'
  | 'holdout_defense'
  | 'hunt_forage';

export type FactionId = 'villagers' | 'spo' | 'police' | 'paramilitary' | 'naxal' | 'syndicate';
export type WildlifeKind = 'boar' | 'wolf' | 'snake' | 'bird';
export type VehicleKind = 'jeep' | 'boat' | 'motorbike';
export type SurfaceType = 'mud' | 'grass' | 'asphalt' | 'wood' | 'water' | 'metal' | 'flesh';
export type PostureType = 'stand' | 'crouch' | 'prone' | 'swim' | 'vehicle';

export type SkillId =
  | 'ghost_step'
  | 'quick_hands'
  | 'field_surgeon'
  | 'scavenger'
  | 'steady_aim'
  | 'armor_smith';

export interface GameSettings {
  sensitivity: number;
  volume: number;
  leftHanded: boolean;
  clawFire: boolean;
  damageNumbers: boolean;
  quality: QualityMode;
}

export interface MissionBriefing {
  id: MissionType;
  title: string;
  subtitle: string;
  summary: string;
  optionalObjective: string;
  timeLimitSec: number;
  rupeeReward: number;
  xpReward: number;
  speaker: string;
  briefingLine: string;
}

export interface TaggedMarker {
  id: string;
  label: string;
  sublabel: string;
  kind: 'guard' | 'alarm' | 'freight' | 'flag' | 'mission' | 'vehicle' | 'tower' | 'safehouse' | 'evidence';
  aiState?: GuardAIState;
  x: number; // 0..100 viewport %
  y: number; // 0..100 viewport %
  distance: number;
  visible: boolean;
}

export interface FloatingDamage {
  id: string;
  x: number;
  y: number;
  text: string;
  crit: boolean;
}

export interface RadarBlip {
  x: number;
  z: number;
  kind: 'guard' | 'alarm' | 'freight' | 'flag' | 'drop' | 'outpost' | 'vehicle' | 'wildlife' | 'mission' | 'safehouse';
  alert?: boolean;
  suspicious?: boolean;
}

export interface OutpostStatusSnapshot {
  id: string;
  name: string;
  x: number;
  z: number;
  liberated: boolean;
  alarmCut: boolean;
}

export interface HudSnapshot {
  mode: GameMode;
  missionType: MissionType;
  missionTitle: string;
  missionObjectiveText: string;
  optionalObjectiveText: string;
  optionalObjectiveDone: boolean;
  missionTimer: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  posture: PostureType;
  vehicleKind: VehicleKind | null;
  vehicleSpeed: number;
  stealthStatus: StealthStatus;
  crouched: boolean;
  prone: boolean;
  sprinting: boolean;
  inGrass: boolean;
  inWater: boolean;
  reconActive: boolean;
  adsActive: boolean;
  slowMoActive: boolean;
  weaponId: WeaponId;
  weaponMode: 'rifle' | 'dart';
  magAmmo: number;
  magSize: number;
  reserveAmmo: number;
  reloading: boolean;
  weaponJam: boolean;
  throwableId: ThrowableId;
  throwableCounts: Record<ThrowableId, number>;
  attachments: Record<AttachmentId, boolean>;
  ammo: number;
  suppressedDarts: number;
  rocks: number;
  medkits: number;
  scrap: number;
  herbs: number;
  hides: number;
  rupees: number;
  xp: number;
  level: number;
  skillPoints: number;
  skills: Record<SkillId, boolean>;
  pouchLevel: number;
  factions: Record<FactionId, number>;
  escalationTier: 1 | 2 | 3 | 4;
  alarmCut: boolean;
  truckSabotaged: boolean;
  postCaptured: boolean;
  outpostsLiberated: number;
  totalOutposts: number;
  outpostStatuses: OutpostStatusSnapshot[];
  towersSynced: number;
  totalTowers: number;
  aliveGuards: number;
  totalGuards: number;
  escortNpc: { name: string; hp: number; maxHp: number; dist: number } | null;
  activePrompt: string | null;
  activeActionType:
    | 'TAKEDOWN'
    | 'ALARM'
    | 'TRUCK'
    | 'CAPTURE'
    | 'CAPTURE_LOCKED'
    | 'SCAVENGE'
    | 'VEHICLE'
    | 'TOWER'
    | 'SAFEHOUSE'
    | 'EVIDENCE'
    | 'MISSION_NODE'
    | null;
  toastMessage: string | null;
  feedEvent: string | null;
  subtitle: { speaker: string; text: string } | null;
  hitmarker: 'none' | 'hit' | 'kill';
  damageDirectionDeg: number | null;
  taggedMarkers: TaggedMarker[];
  floatingDamages: FloatingDamage[];
  radarBlips: RadarBlip[];
  takedowns: number;
  kills: number;
  score: number;
  wave: number;
  waveTimer: number;
  comboCount: number;
  uavReady: boolean;
  uavActive: boolean;
  rocksUsed: number;
  shotsFired: number;
  timeElapsed: number;
  timeOfDayLabel: string;
  weatherLabel: string;
  villagerTrust: number;
  pointerLocked: boolean;
  playerYaw: number;
  playerX: number;
  playerZ: number;
  debugStats: {
    fps: number;
    entities: number;
    projectiles: number;
    particles: number;
    activeOutposts: number;
    effectiveQuality: EffectiveQuality;
  };
}

export interface SaveSlotData {
  version: number;
  savedAt: string;
  rupees: number;
  xp: number;
  level: number;
  skillPoints: number;
  pouchLevel: number;
  skills: Record<SkillId, boolean>;
  attachments: Record<AttachmentId, boolean>;
  factions: Record<FactionId, number>;
  liberatedOutposts: string[];
  syncedTowers: string[];
  completedMissions: MissionType[];
  collectedNotes: string[];
  highScore: number;
}

export interface FieldDossierNote {
  id: string;
  title: string;
  category: 'Lore' | 'Intel' | 'Dev Note' | 'Mission Log';
  body: string;
  updatedAt: string;
  syncedToKeep?: boolean;
}

export interface GroundingSource {
  uri: string;
  title: string;
}

export interface GeneratedMediaItem {
  id: string;
  kind: 'image' | 'video' | 'music';
  prompt: string;
  url: string;
  meta: string;
  lyrics?: string;
  createdAt: string;
}
