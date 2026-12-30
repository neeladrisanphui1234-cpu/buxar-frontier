import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AttachmentId,
  EffectiveQuality,
  FactionId,
  FloatingDamage,
  GameMode,
  GamePhase,
  GameSettings,
  GuardAIState,
  GuardRole,
  GuardTier,
  HudSnapshot,
  MissionType,
  PostureType,
  RadarBlip,
  SaveSlotData,
  SkillId,
  StealthStatus,
  SurfaceType,
  TaggedMarker,
  ThrowableId,
  VehicleKind,
  WeaponId,
  WildlifeKind,
} from '../types/game';
import { soundEngine } from '../services/audioSynth';
import { createProceduralMaterials, ProceduralMaterialSet, terrainHeightAt } from './proceduralMaterials';
import {
  buildAlarmBox,
  buildBambooCluster,
  buildBarrier,
  buildBreakableCrate,
  buildCanalBridge,
  buildEscortNpc,
  buildFallenLog,
  buildFernBush,
  buildFirstPersonViewmodel,
  buildFreightTruck,
  buildFuelDrum,
  buildGhatSteps,
  buildGuardhouse,
  buildGuardModel,
  buildLampPost,
  buildLootDrop,
  buildMahuaTree,
  buildOutpostFlag,
  buildPalmTree,
  buildRailCar,
  buildSalTree,
  buildSupplyCrate,
  buildVehicle,
  buildVillageHut,
  buildWatchtower,
  buildWildlife,
} from './proceduralModels';
import {
  BoxZone,
  COLLIDER_BOXES,
  EVIDENCE_NOTES,
  GRASS_ZONES,
  INITIAL_GUARDS,
  INITIAL_VEHICLES,
  INTERACT_NODES,
  MISSION_BRIEFINGS,
  OUTPOSTS,
  PLAYABLE_BOUNDS,
  RADIO_TOWERS,
  REINFORCEMENT_ROUTES,
  SCAVENGE_SPOTS,
} from './BuxarWorldConfig';

const SAVE_KEY = 'buxar_frontier_save_v2';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();

interface WeaponSpec {
  label: string;
  magSize: number;
  defaultReserve: number;
  cd: number;
  dmg: number;
  pellets: number;
  spreadHip: number;
  spreadAds: number;
  speed: number;
  drop: number;
  penetration: number;
  suppressed: boolean;
  recoil: number;
  melee?: boolean;
  flame?: boolean;
  rocket?: boolean;
  adsFov?: number;
}

const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  carbine: {
    label: 'M4 Carbine',
    magSize: 30,
    defaultReserve: 120,
    cd: 0.095,
    dmg: 28,
    pellets: 1,
    spreadHip: 0.014,
    spreadAds: 0.004,
    speed: 86,
    drop: 3.2,
    penetration: 1,
    suppressed: false,
    recoil: 0.024,
  },
  ak: {
    label: 'AK-47 Frontier',
    magSize: 30,
    defaultReserve: 90,
    cd: 0.12,
    dmg: 36,
    pellets: 1,
    spreadHip: 0.021,
    spreadAds: 0.006,
    speed: 80,
    drop: 3.8,
    penetration: 2,
    suppressed: false,
    recoil: 0.035,
  },
  shotgun: {
    label: 'BY15 Shotgun',
    magSize: 8,
    defaultReserve: 32,
    cd: 0.68,
    dmg: 22,
    pellets: 6,
    spreadHip: 0.065,
    spreadAds: 0.04,
    speed: 65,
    drop: 4.8,
    penetration: 0,
    suppressed: false,
    recoil: 0.068,
  },
  sniper: {
    label: 'DLQ-33 Sniper',
    magSize: 5,
    defaultReserve: 20,
    cd: 0.92,
    dmg: 145,
    pellets: 1,
    spreadHip: 0.032,
    spreadAds: 0.0004,
    speed: 132,
    drop: 1.5,
    penetration: 2,
    suppressed: false,
    recoil: 0.095,
    adsFov: 16,
  },
  flamethrower: {
    label: 'M2 Flamethrower',
    magSize: 60,
    defaultReserve: 120,
    cd: 0.065,
    dmg: 18,
    pellets: 1,
    spreadHip: 0.08,
    spreadAds: 0.06,
    speed: 24,
    drop: 0.5,
    penetration: 0,
    suppressed: false,
    recoil: 0.008,
    flame: true,
  },
  launcher: {
    label: 'RPG-7 Launcher',
    magSize: 1,
    defaultReserve: 6,
    cd: 1.15,
    dmg: 165,
    pellets: 1,
    spreadHip: 0.01,
    spreadAds: 0.002,
    speed: 40,
    drop: 2.0,
    penetration: 0,
    suppressed: false,
    recoil: 0.11,
    rocket: true,
  },
  sidearm: {
    label: 'Silenced Pistol',
    magSize: 12,
    defaultReserve: 48,
    cd: 0.2,
    dmg: 44,
    pellets: 1,
    spreadHip: 0.008,
    spreadAds: 0.002,
    speed: 64,
    drop: 3.8,
    penetration: 0,
    suppressed: true,
    recoil: 0.014,
  },
  bow: {
    label: 'Hunter Bow',
    magSize: 1,
    defaultReserve: 12,
    cd: 0.54,
    dmg: 88,
    pellets: 1,
    spreadHip: 0.005,
    spreadAds: 0.001,
    speed: 52,
    drop: 10.5,
    penetration: 1,
    suppressed: true,
    recoil: 0.012,
  },
  machete: {
    label: 'Machete',
    magSize: 1,
    defaultReserve: 0,
    cd: 0.42,
    dmg: 95,
    pellets: 1,
    spreadHip: 0,
    spreadAds: 0,
    speed: 0,
    drop: 0,
    penetration: 0,
    suppressed: true,
    recoil: 0.03,
    melee: true,
  },
};

interface GuardEntity {
  id: string;
  tier: GuardTier;
  role: GuardRole;
  outpostId: string;
  mesh: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  torsoGroup: THREE.Group;
  coneMesh: THREE.Mesh;
  coneMat: THREE.MeshBasicMaterial;
  walkCycle: number;
  flinchTimer: number;
  ragdollTimer: number;
  burnTimer: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  chaseSpeed: number;
  sight: number;
  fov: number;
  dmg: number;
  waypoints: [number, number][];
  wpIdx: number;
  ai: GuardAIState;
  suspicion: number;
  targetX: number;
  targetZ: number;
  investigateTimer: number;
  shootCd: number;
  grenadeCd: number;
  reviveCd: number;
  alarmWait: number;
  nonLethal: boolean;
  tagged: boolean;
  barked: boolean;
}

interface WildlifeEntity {
  id: string;
  kind: WildlifeKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  mesh: THREE.Group;
  spooked: boolean;
  homeX: number;
  homeZ: number;
  attackCd: number;
}

interface VehicleEntity {
  id: string;
  kind: VehicleKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  mesh: THREE.Group;
}

interface BreakableProp {
  id: string;
  kind: 'crate' | 'barrel';
  x: number;
  z: number;
  hp: number;
  destroyed: boolean;
  mesh: THREE.Group;
  missionTag?: boolean;
}

interface FirePatch {
  x: number;
  z: number;
  life: number;
  mesh: THREE.Mesh;
  spreadDone: boolean;
}

interface FlyingThrowable {
  kind: ThrowableId;
  mesh: THREE.Mesh;
  sx: number;
  sz: number;
  tx: number;
  tz: number;
  t: number;
  dur: number;
}

interface SoundRipple {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  r: number;
  maxR: number;
}

interface PooledProjectile {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  drop: number;
  penetration: number;
  fromPlayer: boolean;
  isBowArrow: boolean;
  isRocket: boolean;
  dmg: number;
  life: number;
}

interface PooledParticle {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface ScavengeEntity {
  id: string;
  x: number;
  z: number;
  scrap: number;
  herbs: number;
  looted: boolean;
  mesh: THREE.Group;
}

interface LootDrop {
  x: number;
  z: number;
  kind: 'ammo' | 'medkit' | 'armor' | 'arrow' | 'hide';
  mesh: THREE.Group;
  life: number;
}

interface MissionNodeEntity {
  id: string;
  label: string;
  x: number;
  z: number;
  done: boolean;
  mesh: THREE.Mesh;
}

interface DamagePop {
  id: string;
  wx: number;
  wy: number;
  wz: number;
  text: string;
  crit: boolean;
  life: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function segIntersectsBox(x1: number, z1: number, x2: number, z2: number, box: BoxZone): boolean {
  const minX = box.x - box.w * 0.5;
  const maxX = box.x + box.w * 0.5;
  const minZ = box.z - box.d * 0.5;
  const maxZ = box.z + box.d * 0.5;
  const dx = x2 - x1;
  const dz = z2 - z1;
  let t0 = 0;
  let t1 = 1;
  const p = [-dx, dx, -dz, dz];
  const q = [x1 - minX, maxX - x1, z1 - minZ, maxZ - z1];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

function hasLOS(x1: number, z1: number, x2: number, z2: number, allowThinWood = false): boolean {
  for (const box of COLLIDER_BOXES) {
    if (allowThinWood && box.thinWood) continue;
    if (segIntersectsBox(x1, z1, x2, z2, box)) return false;
  }
  return true;
}

function resolveCircleBox(pos: { x: number; z: number }, r: number, box: BoxZone): void {
  const minX = box.x - box.w * 0.5;
  const maxX = box.x + box.w * 0.5;
  const minZ = box.z - box.d * 0.5;
  const maxZ = box.z + box.d * 0.5;
  const cx = clamp(pos.x, minX, maxX);
  const cz = clamp(pos.z, minZ, maxZ);
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const d = Math.hypot(dx, dz);
  if (d < r) {
    if (d > 0.0001) {
      const push = r - d;
      pos.x += (dx / d) * push;
      pos.z += (dz / d) * push;
    } else {
      pos.z -= r;
    }
  }
}

function pointInGrass(x: number, z: number): boolean {
  for (const g of GRASS_ZONES) {
    if (x >= g.x - g.w * 0.5 && x <= g.x + g.w * 0.5 && z >= g.z - g.d * 0.5 && z <= g.z + g.d * 0.5) {
      return true;
    }
  }
  return false;
}

export class BuxarEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private mats: ProceduralMaterialSet;
  private isSoftwareGl: boolean;
  private quality: EffectiveQuality;
  private settings: GameSettings = {
    sensitivity: 1.0,
    volume: 0.8,
    leftHanded: false,
    clawFire: false,
    damageNumbers: true,
    quality: 'auto',
  };

  private phase: GamePhase = 'title';
  private mode: GameMode = 'mission';
  private missionType: MissionType = 'rescue_journalist';
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onPhaseChange: (phase: GamePhase) => void;

  private frameId = 0;
  private lastTime = 0;
  private hudTimer = 0;
  private titleOrbit = 0;
  private hitstop = 0;
  private slowMoTimer = 0;
  private cameraShake = 0;
  private recoilPitch = 0;
  private footstepTimer = 0;
  private toastTimer = 0;
  private toastMessage: string | null = null;
  private feedEvent: string | null = null;
  private feedTimer = 0;
  private hitmarker: 'none' | 'hit' | 'kill' = 'none';
  private hitmarkerTimer = 0;
  private subtitle: { speaker: string; text: string } | null = null;
  private damageDirectionDeg: number | null = null;
  private damageDirTimer = 0;

  // Rolling FPS & Auto Quality Scaler
  private fpsAvg = 60;
  private lowFpsCounter = 0;
  private timeOfDay = 0.72; // 0..1 (0.72 = golden hour)
  private weatherTimer = 0;
  private lightningTimer = 0;
  private weatherState: 'Golden Mist' | 'Monsoon Rain' | 'Thunderstorm' | 'Night Watch' = 'Golden Mist';

  // Dynamic world refs
  private envGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private chunkObjects: { x: number; z: number; obj: THREE.Object3D }[] = [];
  private viewmodel: THREE.Group;
  private weaponPivot: THREE.Group;
  private weaponGroups: Record<WeaponId, THREE.Group>;
  private leftArm: THREE.Group;
  private rightArm: THREE.Group;
  private muzzleFlashGroup: THREE.Group;
  private muzzleLight: THREE.PointLight;
  private muzzleFlashTimer = 0;
  private inspectTimer = 0;
  private meleeTimer = 0;
  private healGestureTimer = 0;
  private rainLines: THREE.LineSegments | null = null;
  private skyMat: THREE.ShaderMaterial | null = null;
  private searchlightPivots: THREE.Group[] = [];
  private grassUniformTime = { value: 0 };
  private waterUniformTime = { value: 0 };
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;

  private outpostAlarms = new Map<string, { wireMesh: THREE.Mesh; beaconMat: THREE.MeshStandardMaterial }>();
  private outpostFlags = new Map<string, { flagMesh: THREE.Mesh; flagMat: THREE.MeshStandardMaterial }>();
  private outpostAlarmsCut = new Set<string>();
  private truckBeaconMat!: THREE.MeshStandardMaterial;
  private convoyTruck: {
    group: THREE.Group;
    x: number;
    z: number;
    dir: 1 | -1;
    hp: number;
    maxHp: number;
    destroyed: boolean;
  } | null = null;
  private escortNpc: {
    name: string;
    x: number;
    z: number;
    hp: number;
    maxHp: number;
    mesh: THREE.Group;
  } | null = null;

  // Player & Simulation state
  private keys: Record<string, boolean> = {};
  private touchMove = { x: 0, y: 0 };
  private pointerLocked = false;
  private firingHeld = false;
  private adsHeld = false;

  private weaponInv: Record<WeaponId, { mag: number; reserve: number }> = {
    carbine: { mag: 30, reserve: 120 },
    ak: { mag: 30, reserve: 90 },
    shotgun: { mag: 8, reserve: 32 },
    sniper: { mag: 5, reserve: 20 },
    flamethrower: { mag: 60, reserve: 120 },
    launcher: { mag: 1, reserve: 6 },
    sidearm: { mag: 12, reserve: 48 },
    bow: { mag: 1, reserve: 12 },
    machete: { mag: 1, reserve: 0 },
  };

  private attachments: Record<AttachmentId, boolean> = {
    suppressor: false,
    scope: false,
    extmag: false,
    grip: false,
  };

  private throwableId: ThrowableId = 'rock';
  private throwableCounts: Record<ThrowableId, number> = {
    rock: 5,
    noisemaker: 2,
    grenade: 2,
    molotov: 2,
  };

  private skills: Record<SkillId, boolean> = {
    ghost_step: false,
    quick_hands: false,
    field_surgeon: false,
    scavenger: false,
    steady_aim: false,
    armor_smith: false,
  };

  private factions: Record<FactionId, number> = {
    villagers: 25,
    spo: -35,
    police: -15,
    paramilitary: -20,
    naxal: 0,
    syndicate: -40,
  };

  private liberatedOutposts = new Set<string>();
  private syncedTowers = new Set<string>();
  private completedMissions = new Set<MissionType>();
  private collectedNotes = new Set<string>();

  private player = {
    x: -23,
    z: 21,
    y: 0,
    vy: 0,
    grounded: true,
    yaw: -0.55,
    pitch: -0.04,
    camY: 1.68,
    hp: 100,
    maxHp: 100,
    armor: 100,
    maxArmor: 100,
    stamina: 100,
    crouched: false,
    prone: false,
    sprinting: false,
    inGrass: false,
    inWater: false,
    reconActive: false,
    adsActive: false,
    weaponId: 'carbine' as WeaponId,
    reloading: false,
    reloadTimer: 0,
    weaponJam: false,
    medkits: 2,
    scrap: 2,
    herbs: 2,
    hides: 0,
    rupees: 350,
    xp: 0,
    level: 1,
    skillPoints: 1,
    pouchLevel: 1,
    shootCd: 0,
    rockCd: 0,
    activeVehicle: null as VehicleEntity | null,
  };

  private mission = {
    escalationTier: 1 as 1 | 2 | 3 | 4,
    alarmCut: false,
    truckSabotaged: false,
    postCaptured: false,
    takedowns: 0,
    kills: 0,
    score: 0,
    highScore: 0,
    nextUavScore: 300,
    uavReady: false,
    uavTimer: 0,
    wave: 1,
    waveTimer: 0,
    comboCount: 0,
    comboTimer: 0,
    rocksUsed: 0,
    shotsFired: 0,
    timeElapsed: 0,
    missionTimer: 0,
    optionalDone: false,
    objectiveText: 'Complete mission objectives',
    stage: 0,
    hidesCollected: 0,
    herbsCollected: 0,
    cratesDestroyed: 0,
  };

  private guards: GuardEntity[] = [];
  private wildlife: WildlifeEntity[] = [];
  private vehicles: VehicleEntity[] = [];
  private breakables: BreakableProp[] = [];
  private fires: FirePatch[] = [];
  private flyingThrowables: FlyingThrowable[] = [];
  private ripples: SoundRipple[] = [];
  private scavengeSpots: ScavengeEntity[] = [];
  private lootDrops: LootDrop[] = [];
  private missionNodes: MissionNodeEntity[] = [];
  private damagePops: DamagePop[] = [];

  // Object pools
  private projectilePool: PooledProjectile[] = [];
  private particlePool: PooledParticle[] = [];

  private disposed = false;

  constructor(
    container: HTMLElement,
    initialQuality: EffectiveQuality,
    onHudUpdate: (hud: HudSnapshot) => void,
    onPhaseChange: (phase: GamePhase) => void
  ) {
    this.container = container;
    this.quality = initialQuality;
    this.onHudUpdate = onHudUpdate;
    this.onPhaseChange = onPhaseChange;

    soundEngine.setSubtitleHandler((sub) => {
      this.subtitle = sub;
      this.emitHud();
    });

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.quality === 'desktop',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.applyRendererQuality();
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x526163);
    this.fog = new THREE.FogExp2(0x8e7255, this.quality === 'mobile' ? 0.0082 : 0.0058);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.72;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      70,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      260
    );
    this.scene.add(this.camera);

    const vm = buildFirstPersonViewmodel();
    this.viewmodel = vm.group;
    this.weaponPivot = vm.weaponPivot;
    this.leftArm = vm.leftArm;
    this.rightArm = vm.rightArm;
    this.muzzleFlashGroup = vm.muzzleFlashGroup;
    this.muzzleLight = vm.muzzleLight;
    this.weaponGroups = {
      carbine: vm.carbineGroup,
      ak: vm.akGroup,
      shotgun: vm.shotgunGroup,
      sniper: vm.sniperGroup,
      flamethrower: vm.flamethrowerGroup,
      launcher: vm.launcherGroup,
      sidearm: vm.sidearmGroup,
      bow: vm.bowGroup,
      machete: vm.macheteGroup,
    };
    this.camera.add(this.viewmodel);

    this.hemiLight = new THREE.HemisphereLight(0x88a9b8, 0x353b27, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffbe73, 2.55);
    this.sunLight.position.set(-42, 22, 30);
    this.sunLight.castShadow = !this.isSoftwareGl && this.quality === 'desktop';
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 54;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 140;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.02;
    this.sunLight.shadow.radius = 2.4;
    this.scene.add(this.sunLight);

    const lanternLight = new THREE.PointLight(0xffa438, 6.5, 24, 1.6);
    lanternLight.position.set(-10.8, 2.8, -9.1);
    this.scene.add(lanternLight);

    const bridgeLight = new THREE.PointLight(0xffb454, 5.5, 26, 1.6);
    bridgeLight.position.set(0, 4.1, 35.5);
    this.scene.add(bridgeLight);

    this.mats = createProceduralMaterials(
      this.renderer.capabilities.getMaxAnisotropy(),
      this.quality === 'mobile'
    );
    this.setupAnimatedShaders();

    this.scene.add(this.envGroup);
    this.scene.add(this.dynamicGroup);

    this.initObjectPools();
    this.buildStaticEnvironment();
    this.loadProgressFromStorage();
    this.resetMission(false, 'mission', 'rescue_journalist');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private initObjectPools(): void {
    const projGeo = new THREE.SphereGeometry(0.065, 5, 5);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
      const mesh = new THREE.Mesh(projGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectilePool.push({
        active: false,
        mesh,
        mat,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        drop: 0,
        penetration: 0,
        fromPlayer: true,
        isBowArrow: false,
        isRocket: false,
        dmg: 25,
        life: 0,
      });
    }

    const partGeo = new THREE.BoxGeometry(0.065, 0.04, 0.085);
    for (let i = 0; i < 120; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffcc66 });
      const mesh = new THREE.Mesh(partGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particlePool.push({
        active: false,
        mesh,
        mat,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
      });
    }
  }

  private applyRendererQuality(): void {
    const pr = this.isSoftwareGl
      ? 1
      : this.quality === 'mobile'
        ? Math.min(window.devicePixelRatio || 1, 1.25)
        : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.quality === 'desktop';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  private setupAnimatedShaders(): void {
    this.mats.grassBlade.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.grassUniformTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float hFactor = clamp(position.y / 1.45, 0.0, 1.0);
        float phase = 0.0;
        #ifdef USE_INSTANCING
          phase = instanceMatrix[3][0] * 0.45 + instanceMatrix[3][2] * 0.35;
        #endif
        float gust = sin(uTime * 1.9 + phase) * 0.16 + cos(uTime * 0.9 + phase * 0.5) * 0.08;
        transformed.x += gust * hFactor * hFactor;
        transformed.z += gust * 0.55 * hFactor * hFactor;
        `
      );
    };

    this.mats.water.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterUniformTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float w1 = sin(position.x * 0.45 + uTime * 1.8) * 0.06;
        float w2 = cos(position.y * 0.65 - uTime * 1.4) * 0.04;
        transformed.z += w1 + w2;
        `
      );
    };
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...partial };
    soundEngine.setVolume(this.settings.volume);
    if (partial.quality) {
      const nextEff: EffectiveQuality =
        partial.quality === 'mobile'
          ? 'mobile'
          : partial.quality === 'desktop'
            ? 'desktop'
            : window.innerWidth < 900
              ? 'mobile'
              : 'desktop';
      this.setQuality(nextEff);
    }
    this.emitHud();
  }

  public setQuality(next: EffectiveQuality): void {
    if (this.quality === next) return;
    this.quality = next;
    this.applyRendererQuality();
    this.sunLight.castShadow = !this.isSoftwareGl && this.quality === 'desktop';
    this.fog.density = this.quality === 'mobile' ? 0.0082 : 0.0058;
    this.clearGroup(this.envGroup);
    this.chunkObjects = [];
    this.searchlightPivots = [];
    this.outpostAlarms.clear();
    this.outpostFlags.clear();
    this.buildStaticEnvironment();
  }

  private clearGroup(grp: THREE.Group): void {
    while (grp.children.length > 0) {
      grp.remove(grp.children[0]);
    }
  }

  private createGrassTuftGeometry(heightScale = 1.0): THREE.BufferGeometry {
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    let vOffset = 0;

    for (const ang of [0, 1.05, 2.15]) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const lean = 0.12;
      const w0 = 0.065;
      const w1 = 0.042;
      const h1 = 0.72 * heightScale;
      const h2 = 1.42 * heightScale;

      const pts: [number, number, number, number, number, number][] = [
        [-w0 * ca, 0, -w0 * sa, 0.16, 0.24, 0.12],
        [w0 * ca, 0, w0 * sa, 0.16, 0.24, 0.12],
        [-w1 * ca + lean * ca * 0.3, h1, -w1 * sa + lean * sa * 0.3, 0.34, 0.48, 0.22],
        [w1 * ca + lean * ca * 0.3, h1, w1 * sa + lean * sa * 0.3, 0.34, 0.48, 0.22],
        [lean * ca, h2, lean * sa, 0.68, 0.64, 0.3],
      ];

      for (const [x, y, z, r, g, b] of pts) {
        positions.push(x, y, z);
        colors.push(r, g, b);
      }
      indices.push(
        vOffset, vOffset + 1, vOffset + 2,
        vOffset + 1, vOffset + 3, vOffset + 2,
        vOffset + 2, vOffset + 3, vOffset + 4
      );
      vOffset += 5;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private buildStaticEnvironment(): void {
    const castShadow = this.quality === 'desktop' && !this.isSoftwareGl;

    // 1. Sky Dome
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(-42, 22, 30).normalize() },
        uNightMix: { value: 0.0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uNightMix;
        varying vec3 vWorldDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.1, 1.0);
          vec3 zenith = mix(vec3(0.11, 0.21, 0.28), vec3(0.03, 0.05, 0.09), uNightMix);
          vec3 midSky = mix(vec3(0.32, 0.44, 0.45), vec3(0.06, 0.09, 0.14), uNightMix);
          vec3 horizon = mix(vec3(0.76, 0.52, 0.33), vec3(0.12, 0.16, 0.20), uNightMix);
          vec3 sky = mix(horizon, midSky, smoothstep(0.0, 0.28, h));
          sky = mix(sky, zenith, smoothstep(0.22, 0.85, h));
          if (h > 0.03) {
            vec2 cloudUv = dir.xz / (h + 0.18) * 1.4 + vec2(uTime * 0.012, uTime * 0.004);
            float c = noise(cloudUv * 2.2) * 0.65 + noise(cloudUv * 4.5) * 0.35;
            float cloudMask = smoothstep(0.48, 0.85, c) * smoothstep(0.03, 0.25, h) * 0.42;
            vec3 cloudCol = mix(vec3(0.20, 0.25, 0.29), vec3(0.85, 0.62, 0.42), pow(max(dot(dir, uSunDir), 0.0), 2.0) * (1.0 - uNightMix));
            sky = mix(sky, cloudCol, cloudMask);
          }
          float sunDot = max(dot(dir, uSunDir), 0.0);
          sky += vec3(0.95, 0.62, 0.30) * pow(sunDot, 5.0) * 0.45 * (1.0 - uNightMix);
          sky += vec3(1.0, 0.88, 0.66) * smoothstep(0.9982, 0.9994, sunDot) * 1.2 * (1.0 - uNightMix);
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), this.skyMat);
    this.envGroup.add(skyDome);

    // 2. Sculpted 260m x 260m Terrain with 3-Layer Vertex Coloring
    const segs = this.quality === 'mobile' ? 76 : 120;
    const groundGeo = new THREE.PlaneGeometry(260, 260, segs, segs);
    groundGeo.rotateX(-Math.PI / 2);
    const posAttr = groundGeo.getAttribute('position') as THREE.BufferAttribute;
    const vColors = new Float32Array(posAttr.count * 3);
    const cTmp = new THREE.Color();
    for (let i = 0; i < posAttr.count; i++) {
      const gx = posAttr.getX(i);
      const gz = posAttr.getZ(i);
      const gy = terrainHeightAt(gx, gz);
      posAttr.setY(i, gy);

      if (gz > 28 && gz < 56) {
        cTmp.setRGB(0.44, 0.38, 0.29); // wet canal mud
      } else if (gy > 0.6) {
        cTmp.setRGB(0.35, 0.43, 0.24); // ridge leaf litter & moss
      } else if (Math.abs(gx) < 28 && gz > -26 && gz < 20) {
        cTmp.setRGB(0.55, 0.5, 0.4); // worn courtyard dirt
      } else {
        cTmp.setRGB(0.42, 0.52, 0.32); // lush monsoon grass
      }
      vColors[i * 3] = cTmp.r;
      vColors[i * 3 + 1] = cTmp.g;
      vColors[i * 3 + 2] = cTmp.b;
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));
    groundGeo.computeVertexNormals();
    const ground = new THREE.Mesh(groundGeo, this.mats.terrain);
    ground.receiveShadow = true;
    this.envGroup.add(ground);

    // 3. Expanded Highway, North Spur, West NGO Road & Rail Line
    const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(240, 10.5), this.mats.asphalt);
    mainRoad.rotation.x = -Math.PI / 2;
    mainRoad.position.set(0, 0.03, 2.5);
    mainRoad.receiveShadow = true;

    const northRoad = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 125), this.mats.asphalt);
    northRoad.rotation.x = -Math.PI / 2;
    northRoad.position.set(0, 0.032, -32);
    northRoad.receiveShadow = true;

    const westRoad = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 108), this.mats.asphalt);
    westRoad.rotation.x = -Math.PI / 2;
    westRoad.position.set(-68, 0.035, 36);
    westRoad.receiveShadow = true;
    this.envGroup.add(mainRoad, northRoad, westRoad);

    // Northern Rail Track (z = -80) + Boxcar
    const railBed = new THREE.Mesh(new THREE.PlaneGeometry(220, 7), this.mats.stone);
    railBed.rotation.x = -Math.PI / 2;
    railBed.position.set(0, 0.04, -80);
    this.envGroup.add(railBed);
    for (const rz of [-80.8, -79.2]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(220, 0.14, 0.12), this.mats.railSteel);
      rail.position.set(0, 0.1, rz);
      this.envGroup.add(rail);
    }
    const railCar = buildRailCar(this.mats, castShadow);
    railCar.position.set(-6, 0, -79);
    this.envGroup.add(railCar);

    // 4. Karmanasha Canal Water + Bridge + Ghat + River Mist Plane
    const canal = new THREE.Mesh(new THREE.PlaneGeometry(260, 26, 42, 14), this.mats.water);
    canal.rotation.x = -Math.PI / 2;
    canal.position.set(0, -0.78, 42.2);
    this.envGroup.add(canal);

    const bridge = buildCanalBridge(this.mats, castShadow);
    this.envGroup.add(bridge);

    const ghat = buildGhatSteps(this.mats);
    ghat.position.set(-16, 0.08, 29.6);
    this.envGroup.add(ghat);

    // River Mist & Volumetric Sun Light Shafts
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0xd9cbb4,
      transparent: true,
      opacity: this.quality === 'mobile' ? 0.14 : 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const mx of [-45, -14, 18, 50]) {
      const mistPlane = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), mistMat);
      mistPlane.rotation.x = -Math.PI / 2;
      mistPlane.position.set(mx, -0.32, 42.2);
      this.envGroup.add(mistPlane);
    }
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xffd088,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const [sx, sz] of [
      [-16, -6],
      [14, -14],
      [-28, -30],
      [42, -36],
    ] as [number, number][]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 5.2, 24, 10, 1, true), shaftMat);
      shaft.position.set(sx, 11, sz);
      shaft.rotation.z = -0.35;
      shaft.rotation.x = 0.22;
      this.envGroup.add(shaft);
    }

    // 5. Central Checkpost + 4 Outer Outpost Structures + Village + NGO Medical Camp
    const guardhouse = buildGuardhouse(this.mats, castShadow);
    guardhouse.position.set(-12, 0, -12);
    this.envGroup.add(guardhouse);

    const truck = buildFreightTruck(this.mats, castShadow);
    truck.group.position.set(11.5, 0, -7.5);
    this.truckBeaconMat = truck.beaconMat;
    this.envGroup.add(truck.group);

    // 2 Climbable Radio/Watch Towers
    for (const tw of RADIO_TOWERS) {
      const wt = buildWatchtower(this.mats, castShadow);
      wt.group.position.set(tw.x, terrainHeightAt(tw.x, tw.z), tw.z);
      this.searchlightPivots.push(wt.searchlightPivot);
      this.envGroup.add(wt.group);
    }

    // Outer Outpost Compounds
    const outerSpecs: [number, number, boolean][] = [
      [-18, -70, false], // Rail Depot
      [66, -58, false],  // Naxal Ridge
      [74, 10, false],   // Quarry Yard
      [66, 74, false],   // Canal Lock
      [-74, 10, false],  // Naya Tola Village Hut 1
      [-62, -4, false],  // Naya Tola Village Hut 2
      [-72, 80, true],   // Sister's NGO Medical Camp!
    ];
    for (const [ox, oz, isMed] of outerSpecs) {
      const hut = buildVillageHut(this.mats, isMed, castShadow);
      hut.position.set(ox, terrainHeightAt(ox, oz), oz);
      this.envGroup.add(hut);
    }

    // Courtyard Lamps & Concrete Barriers
    for (const [lx, lz, ry] of [
      [-6.8, -1.8, 0.3],
      [16.8, -1.6, 2.7],
      [-66, 74, 0.5],
      [-68, 4, 0],
    ] as [number, number, number][]) {
      const lamp = buildLampPost(this.mats);
      lamp.position.set(lx, terrainHeightAt(lx, lz), lz);
      lamp.rotation.y = ry;
      this.envGroup.add(lamp);
    }

    [
      [-16, 8.5, 0],
      [10, 8.5, 0],
      [-3.5, -24, 0.15],
      [64, 16, 0.2],
    ].forEach(([bx, bz, ry]) => {
      const b = buildBarrier(this.mats, castShadow);
      b.position.set(bx, terrainHeightAt(bx, bz), bz);
      b.rotation.y = ry;
      this.envGroup.add(b);
    });

    // Per-Outpost Alarm Boxes & Outpost Flags (all 5 regional outposts)
    this.outpostAlarms.clear();
    this.outpostFlags.clear();
    for (const op of OUTPOSTS) {
      const alarm = buildAlarmBox(this.mats, castShadow);
      alarm.group.position.set(op.alarmX, terrainHeightAt(op.alarmX, op.alarmZ), op.alarmZ);
      this.envGroup.add(alarm.group);
      this.outpostAlarms.set(op.id, { wireMesh: alarm.wireMesh, beaconMat: alarm.beaconMat });

      const flag = buildOutpostFlag(this.mats, castShadow);
      flag.group.position.set(op.flagX, terrainHeightAt(op.flagX, op.flagZ), op.flagZ);
      this.envGroup.add(flag.group);
      this.outpostFlags.set(op.id, { flagMesh: flag.flagMesh, flagMat: flag.flagMat });
    }

    // 6. Multi-Height Instanced Grass (Tall Jhala + Short Meadow)
    const bladeCount = this.quality === 'mobile' ? 1400 : 3200;
    const bladeGeo = this.createGrassTuftGeometry(1.0);
    const grassInst = new THREE.InstancedMesh(bladeGeo, this.mats.grassBlade, bladeCount);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < bladeCount; i++) {
      const zone = GRASS_ZONES[i % GRASS_ZONES.length];
      const gx = zone.x + (Math.random() - 0.5) * zone.w;
      const gz = zone.z + (Math.random() - 0.5) * zone.d;
      const gy = terrainHeightAt(gx, gz);
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      const hScale = zone.variant === 'short' ? 0.42 : zone.variant === 'medium' ? 0.72 : 1.05;
      const s = 0.8 + Math.random() * 0.45;
      dummy.scale.set(s, hScale * (0.85 + Math.random() * 0.35), s);
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.24 + (Math.random() - 0.5) * 0.05, 0.38, 0.65 + Math.random() * 0.25);
      grassInst.setColorAt(i, col);
    }
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    grassInst.computeBoundingSphere();
    this.envGroup.add(grassInst);

    // 7. 4+ Tree Species (Sal, Mahua, Palm, Bamboo) + Ferns + Fallen Logs with Chunk LOD List
    const floraSpots: [number, number, 'sal' | 'mahua' | 'palm' | 'bamboo' | 'fern' | 'log'][] = [
      [-37, -34, 'sal'],
      [-28, -38, 'bamboo'],
      [-16, -39, 'mahua'],
      [14, -39, 'sal'],
      [27, -37, 'bamboo'],
      [38, -31, 'mahua'],
      [41, -18, 'sal'],
      [38, 24, 'palm'],
      [-40, -18, 'mahua'],
      [-37, 25, 'palm'],
      [-24, 28, 'palm'],
      [24, 28, 'palm'],
      [48, 27, 'palm'],
      [-48, 28, 'palm'],
      [-52, -32, 'sal'],
      [-76, -38, 'mahua'],
      [-88, -14, 'sal'],
      [-90, 26, 'bamboo'],
      [-86, 62, 'sal'],
      [-52, 86, 'mahua'],
      [44, -64, 'sal'],
      [54, -76, 'mahua'],
      [88, -66, 'sal'],
      [94, -30, 'bamboo'],
      [96, 16, 'mahua'],
      [88, 62, 'sal'],
      [52, 88, 'bamboo'],
      [-18, -18, 'fern'],
      [19, -15, 'fern'],
      [27, 9, 'fern'],
      [-28, 15, 'log'],
      [32, -12, 'log'],
      [52, -40, 'log'],
    ];
    for (const [tx, tz, kind] of floraSpots) {
      const flora =
        kind === 'mahua'
          ? buildMahuaTree(this.mats, castShadow)
          : kind === 'palm'
            ? buildPalmTree(this.mats, castShadow)
            : kind === 'bamboo'
              ? buildBambooCluster(this.mats, castShadow)
              : kind === 'fern'
                ? buildFernBush(this.mats)
                : kind === 'log'
                  ? buildFallenLog(this.mats, castShadow)
                  : buildSalTree(this.mats, castShadow);
      flora.position.set(tx, terrainHeightAt(tx, tz) - 0.08, tz);
      flora.rotation.y = Math.random() * Math.PI * 2;
      this.envGroup.add(flora);
      this.chunkObjects.push({ x: tx, z: tz, obj: flora });
    }

    // 8. Rain Streaks
    const rainCount = this.quality === 'mobile' ? 220 : 520;
    const rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 18;
      const rz = (Math.random() - 0.5) * 90;
      rainPositions[i * 6] = rx;
      rainPositions[i * 6 + 1] = ry;
      rainPositions[i * 6 + 2] = rz;
      rainPositions[i * 6 + 3] = rx - 0.11;
      rainPositions[i * 6 + 4] = ry - 0.65;
      rainPositions[i * 6 + 5] = rz - 0.06;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: 0xd8dfd5, transparent: true, opacity: 0.25 });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.envGroup.add(this.rainLines);
  }

  public resetMission(startImmediately: boolean, nextMode?: GameMode, nextMission?: MissionType): void {
    if (nextMode) this.mode = nextMode;
    if (nextMission) this.missionType = nextMission;

    this.clearGroup(this.dynamicGroup);
    this.guards = [];
    this.wildlife = [];
    this.vehicles = [];
    this.breakables = [];
    this.fires = [];
    this.flyingThrowables = [];
    this.ripples = [];
    this.scavengeSpots = [];
    this.lootDrops = [];
    this.missionNodes = [];
    this.damagePops = [];
    for (const p of this.projectilePool) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const pt of this.particlePool) {
      pt.active = false;
      pt.mesh.visible = false;
    }

    this.firingHeld = false;
    this.adsHeld = false;
    this.hitmarker = 'none';
    this.hitmarkerTimer = 0;
    this.feedEvent = null;
    this.feedTimer = 0;
    this.slowMoTimer = 0;

    const extMagMult = this.attachments.extmag ? 1.4 : 1.0;
    const pouchMult = 1 + (this.player.pouchLevel - 1) * 0.35;
    this.weaponInv = {
      carbine: { mag: Math.round(30 * extMagMult), reserve: Math.round(120 * pouchMult) },
      ak: { mag: Math.round(30 * extMagMult), reserve: Math.round(90 * pouchMult) },
      shotgun: { mag: Math.round(8 * extMagMult), reserve: Math.round(32 * pouchMult) },
      sniper: { mag: Math.round(5 * extMagMult), reserve: Math.round(20 * pouchMult) },
      flamethrower: { mag: Math.round(60 * extMagMult), reserve: Math.round(120 * pouchMult) },
      launcher: { mag: 1, reserve: Math.round(6 * pouchMult) },
      sidearm: { mag: 12, reserve: Math.round(48 * pouchMult) },
      bow: { mag: 1, reserve: Math.round(12 * pouchMult) },
      machete: { mag: 1, reserve: 0 },
    };

    const isSurvival = this.mode === 'survival' || (this.mode === 'mission' && this.missionType === 'holdout_defense');
    const spawnPos = this.getMissionSpawn();

    this.player.x = spawnPos.x;
    this.player.z = spawnPos.z;
    this.player.y = terrainHeightAt(spawnPos.x, spawnPos.z);
    this.player.vy = 0;
    this.player.grounded = true;
    this.player.yaw = spawnPos.yaw;
    this.player.pitch = -0.02;
    this.player.camY = this.player.y + 1.68;
    this.player.hp = 100;
    this.player.maxHp = this.skills.armor_smith ? 120 : 100;
    this.player.armor = this.skills.armor_smith ? 120 : 100;
    this.player.maxArmor = this.skills.armor_smith ? 120 : 100;
    this.player.stamina = 100;
    this.player.crouched = false;
    this.player.prone = false;
    this.player.sprinting = false;
    this.player.inGrass = pointInGrass(spawnPos.x, spawnPos.z);
    this.player.inWater = false;
    this.player.reconActive = false;
    this.player.adsActive = false;
    this.player.weaponId = 'carbine';
    this.player.reloading = false;
    this.player.reloadTimer = 0;
    this.player.weaponJam = false;
    this.player.activeVehicle = null;
    this.player.medkits = 2;

    const briefing = MISSION_BRIEFINGS.find((b) => b.id === this.missionType) ?? MISSION_BRIEFINGS[0];

    this.mission = {
      escalationTier: 1,
      alarmCut: isSurvival,
      truckSabotaged: isSurvival,
      postCaptured: false,
      takedowns: 0,
      kills: 0,
      score: 0,
      highScore: this.mission.highScore,
      nextUavScore: 300,
      uavReady: false,
      uavTimer: 0,
      wave: 1,
      waveTimer: 0,
      comboCount: 0,
      comboTimer: 0,
      rocksUsed: 0,
      shotsFired: 0,
      timeElapsed: 0,
      missionTimer: this.mode === 'mission' ? briefing.timeLimitSec : 0,
      optionalDone: false,
      objectiveText: isSurvival ? 'Survive Escalating Waves' : briefing.subtitle,
      stage: 0,
      hidesCollected: 0,
      herbsCollected: 0,
      cratesDestroyed: 0,
    };

    this.outpostAlarmsCut.clear();
    for (const op of OUTPOSTS) {
      const cut = isSurvival || this.liberatedOutposts.has(op.id);
      if (cut) this.outpostAlarmsCut.add(op.id);
      const al = this.outpostAlarms.get(op.id);
      if (al) {
        al.wireMesh.visible = !cut;
        al.beaconMat.color.setHex(cut ? 0x2d332f : 0xe5a93c);
        al.beaconMat.emissive.setHex(cut ? 0x000000 : 0xe5a93c);
      }
      const fl = this.outpostFlags.get(op.id);
      if (fl) {
        const lib = this.liberatedOutposts.has(op.id);
        fl.flagMat.color.setHex(lib ? 0x4fb36d : 0xb84336);
        fl.flagMesh.position.y = lib ? 5.05 : 4.75;
      }
    }
    this.truckBeaconMat.color.setHex(isSurvival ? 0x4fb36d : 0xe58a3c);
    this.truckBeaconMat.emissive.setHex(isSurvival ? 0x2a693e : 0xd96b27);
    this.applyWeaponVisuals('carbine');
    this.muzzleFlashGroup.visible = false;
    this.muzzleLight.intensity = 0;
    this.convoyTruck = null;
    this.escortNpc = null;

    const castShadow = this.quality === 'desktop' && !this.isSoftwareGl;

    if (isSurvival) {
      this.spawnSurvivalWave(1);
    } else {
      for (const spec of INITIAL_GUARDS) {
        if (!this.liberatedOutposts.has(spec.outpostId)) {
          this.spawnGuard(spec.id, spec.tier, spec.role, spec.outpostId, spec.waypoints);
        }
      }
    }

    // Moving Highway Convoy Truck for Convoy Ambush mission
    if (this.mode === 'mission' && this.missionType === 'convoy_ambush') {
      const convoyModel = buildFreightTruck(this.mats, castShadow);
      convoyModel.group.position.set(42, terrainHeightAt(42, 2.5), 2.5);
      convoyModel.group.rotation.y = Math.PI / 2;
      convoyModel.beaconMat.color.setHex(0xe04838);
      convoyModel.beaconMat.emissive.setHex(0xe04838);
      this.dynamicGroup.add(convoyModel.group);
      this.convoyTruck = {
        group: convoyModel.group,
        x: 42,
        z: 2.5,
        dir: -1,
        hp: 180,
        maxHp: 180,
        destroyed: false,
      };
    }

    // Spawn Vehicles
    for (const v of INITIAL_VEHICLES) {
      const mesh = buildVehicle(v.kind, this.mats, castShadow);
      const vy = v.kind === 'boat' ? -0.78 : terrainHeightAt(v.x, v.z);
      mesh.position.set(v.x, vy, v.z);
      mesh.rotation.y = v.yaw;
      this.dynamicGroup.add(mesh);
      this.vehicles.push({ id: v.id, kind: v.kind, x: v.x, y: vy, z: v.z, yaw: v.yaw, speed: 0, mesh });
    }

    // Spawn Wildlife
    const wildlifeSpecs: [string, WildlifeKind, number, number][] = [
      ['wl-boar-1', 'boar', -38, -22],
      ['wl-boar-2', 'boar', 46, -24],
      ['wl-wolf-1', 'wolf', 52, -48],
      ['wl-snake-1', 'snake', -18, 22],
      ['wl-bird-1', 'bird', -14, 10],
      ['wl-bird-2', 'bird', 18, 12],
      ['wl-bird-3', 'bird', 58, -32],
    ];
    for (const [id, kind, wx, wz] of wildlifeSpecs) {
      const mesh = buildWildlife(kind, this.mats);
      const wy = kind === 'bird' ? terrainHeightAt(wx, wz) + 0.35 : terrainHeightAt(wx, wz);
      mesh.position.set(wx, wy, wz);
      this.dynamicGroup.add(mesh);
      this.wildlife.push({
        id,
        kind,
        x: wx,
        y: wy,
        z: wz,
        yaw: Math.random() * Math.PI * 2,
        hp: kind === 'boar' ? 50 : kind === 'wolf' ? 40 : 15,
        mesh,
        spooked: false,
        homeX: wx,
        homeZ: wz,
        attackCd: 0,
      });
    }

    // Spawn Destructible Crates & Explosive Fuel Barrels
    const breakableSpecs: [string, 'crate' | 'barrel', number, number, boolean?][] = [
      ['brk-bar-1', 'barrel', 14.5, -5.5],
      ['brk-bar-2', 'barrel', -15.5, -9.5],
      ['brk-bar-3', 'barrel', 4, -8],
      ['brk-bar-4', 'barrel', 72, 12],
      ['brk-bar-5', 'barrel', -16, -66],
      ['brk-crt-1', 'crate', -8, -11],
      ['brk-crt-2', 'crate', 70, 8, this.missionType === 'depot_sabotage'],
      ['brk-crt-3', 'crate', 75, 11, this.missionType === 'depot_sabotage'],
      ['brk-crt-4', 'crate', 78, 6, this.missionType === 'depot_sabotage'],
    ];
    for (const [id, kind, bx, bz, missionTag] of breakableSpecs) {
      const mesh = kind === 'barrel' ? buildFuelDrum(this.mats, castShadow) : buildBreakableCrate(this.mats, castShadow);
      mesh.position.set(bx, terrainHeightAt(bx, bz), bz);
      this.dynamicGroup.add(mesh);
      this.breakables.push({ id, kind, x: bx, z: bz, hp: kind === 'barrel' ? 30 : 40, destroyed: false, mesh, missionTag });
    }

    // Scavenge Crates
    for (const spot of SCAVENGE_SPOTS) {
      const mesh = buildSupplyCrate(this.mats, castShadow);
      mesh.position.set(spot.x, terrainHeightAt(spot.x, spot.z), spot.z);
      this.dynamicGroup.add(mesh);
      this.scavengeSpots.push({ ...spot, looted: false, mesh });
    }

    // Mission Objective Nodes
    this.setupMissionNodes();

    if (startImmediately) {
      this.setPhase('playing');
      soundEngine.startAmbientRain();
      if (this.mode === 'mission') {
        soundEngine.speakLine(briefing.speaker, briefing.briefingLine, 1.05, 1.02);
      } else if (isSurvival) {
        this.showToast('Hold-Out Wave 1 Incoming!');
      }
    }
    this.emitHud();
  }

  private getMissionSpawn(): { x: number; z: number; yaw: number } {
    if (this.mode === 'survival') return { x: -66, z: 74, yaw: 0 };
    if (this.mode === 'checkpoint') return { x: -23, z: 21, yaw: -0.55 };
    switch (this.missionType) {
      case 'med_smuggle':
        return { x: -28, z: -48, yaw: 3.0 };
      case 'depot_sabotage':
        return { x: 48, z: 18, yaw: 1.4 };
      case 'escort_villagers':
        return { x: 18, z: 22, yaw: 0.4 };
      case 'hunt_forage':
        return { x: -32, z: -18, yaw: -0.8 };
      case 'holdout_defense':
        return { x: -66, z: 74, yaw: -0.4 };
      default:
        return { x: -23, z: 21, yaw: -0.55 };
    }
  }

  private setupMissionNodes(): void {
    if (this.mode !== 'mission') return;
    const addNode = (id: string, label: string, x: number, z: number, color: number) => {
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.48, 0),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5 })
      );
      mesh.position.set(x, terrainHeightAt(x, z) + 1.4, z);
      this.dynamicGroup.add(mesh);
      this.missionNodes.push({ id, label, x, z, done: false, mesh });
    };

    if (this.missionType === 'supply_run') {
      addNode('m-deliver', 'Deliver Vehicle to NGO Camp', -66, 76, 0x4fb36d);
    } else if (this.missionType === 'med_smuggle') {
      addNode('m-pickup-med', 'Collect Cold-Chain Crate [E]', -18, -64, 0x58b8c9);
    } else if (this.missionType === 'escort_villagers') {
      addNode('m-meet-vil', 'Rally Stranded Villagers [E]', 24, 24, 0xe5a93c);
    } else if (this.missionType === 'rescue_journalist') {
      addNode('m-free-kabir', 'Rescue Journalist Kabir [E]', -14, -14, 0x58b8c9);
    }
  }

  private applyWeaponVisuals(id: WeaponId): void {
    (Object.keys(this.weaponGroups) as WeaponId[]).forEach((k) => {
      this.weaponGroups[k].visible = k === id;
    });
  }

  private spawnSurvivalWave(wave: number): void {
    const count = Math.min(12, 4 + wave * 2);
    const spawnRing: [number, number][] = [
      [-92, 64],
      [-40, 62],
      [-68, 42],
      [-88, 92],
      [-46, 94],
      [-55, 52],
    ];
    for (let i = 0; i < count; i++) {
      const tier: GuardTier =
        wave >= 4 && i % 3 === 0 ? 'PARAMILITARY' : wave >= 2 && i % 2 === 1 ? 'POLICE' : 'SPO';
      const role: GuardRole = i === 0 && wave >= 3 ? 'warlord' : i % 4 === 2 ? 'medic' : 'patrol';
      const [sx, sz] = spawnRing[i % spawnRing.length];
      const ox = sx + (Math.random() - 0.5) * 4;
      const oz = sz + (Math.random() - 0.5) * 4;
      const g = this.spawnGuard(`wave-${wave}-${i}`, tier, role, 'holdout', [
        [ox, oz],
        [this.player.x, this.player.z],
      ]);
      g.ai = 'COMBAT';
      g.suspicion = 100;
      g.targetX = this.player.x;
      g.targetZ = this.player.z;
    }
    this.mission.escalationTier = wave >= 4 ? 3 : wave >= 2 ? 2 : 1;
  }

  private spawnGuard(
    id: string,
    tier: GuardTier,
    role: GuardRole,
    outpostId: string,
    waypoints: [number, number][]
  ): GuardEntity {
    const stats = {
      SPO: { hp: 55, speed: 2.5, chaseSpeed: 4.1, sight: 20, fov: 1.15, dmg: 11 },
      POLICE: { hp: 75, speed: 3.0, chaseSpeed: 4.7, sight: 23, fov: 1.25, dmg: 14 },
      PARAMILITARY: { hp: 100, speed: 3.4, chaseSpeed: 5.2, sight: 26, fov: 1.35, dmg: 18 },
      NAXAL: { hp: 82, speed: 3.2, chaseSpeed: 4.9, sight: 24, fov: 1.25, dmg: 15 },
      SYNDICATE: { hp: 78, speed: 2.9, chaseSpeed: 4.6, sight: 22, fov: 1.2, dmg: 14 },
      ARMY: { hp: 140, speed: 3.8, chaseSpeed: 5.8, sight: 30, fov: 1.4, dmg: 22 },
    }[tier];

    const hpMult = role === 'warlord' ? 2.1 : role === 'heavy' ? 1.65 : role === 'sniper' ? 0.85 : 1.0;
    const sightMult = role === 'sniper' ? 1.55 : role === 'off_duty' ? 0.65 : 1.0;

    const castShadow = this.quality === 'desktop' && !this.isSoftwareGl;
    const model = buildGuardModel(tier, role, this.mats, castShadow);
    const [sx, sz] = waypoints[0];
    model.group.position.set(sx, terrainHeightAt(sx, sz), sz);
    model.coneMesh.scale.set(stats.sight * sightMult, 1, stats.sight * sightMult);
    this.dynamicGroup.add(model.group);

    const g: GuardEntity = {
      id,
      tier,
      role,
      outpostId,
      mesh: model.group,
      leftLeg: model.leftLeg,
      rightLeg: model.rightLeg,
      torsoGroup: model.torsoGroup,
      coneMesh: model.coneMesh,
      coneMat: model.coneMat,
      walkCycle: Math.random() * Math.PI * 2,
      flinchTimer: 0,
      ragdollTimer: 0,
      burnTimer: 0,
      x: sx,
      z: sz,
      yaw: 0,
      hp: Math.round(stats.hp * hpMult),
      maxHp: Math.round(stats.hp * hpMult),
      speed: stats.speed,
      chaseSpeed: stats.chaseSpeed,
      sight: stats.sight * sightMult,
      fov: stats.fov,
      dmg: stats.dmg,
      waypoints,
      wpIdx: 1 % waypoints.length,
      ai: 'PATROL',
      suspicion: 0,
      targetX: sx,
      targetZ: sz,
      investigateTimer: 0,
      shootCd: 0.6,
      grenadeCd: 7 + Math.random() * 6,
      reviveCd: 4,
      alarmWait: 0,
      nonLethal: false,
      tagged: false,
      barked: false,
    };
    this.guards.push(g);
    return g;
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    if (next !== 'playing') {
      this.keys = {};
      this.touchMove = { x: 0, y: 0 };
      this.firingHeld = false;
      this.adsHeld = false;
      this.player.adsActive = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
    this.viewmodel.visible = next === 'playing' && !this.player.reconActive && !this.player.activeVehicle;
    this.onPhaseChange(next);
    this.emitHud();
  }

  public requestPointerLock(): void {
    if (this.phase !== 'playing') return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Touch fallback
    }
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMove.x = clamp(x, -1, 1);
    this.touchMove.y = clamp(y, -1, 1);
  }

  public addLookDelta(dx: number, dy: number): void {
    if (this.phase !== 'playing') return;
    const baseSens = this.player.reconActive ? 0.0018 : this.player.adsActive ? 0.0021 : 0.0032;
    const sens = baseSens * this.settings.sensitivity;
    this.player.yaw -= dx * sens;
    this.player.pitch = clamp(this.player.pitch - dy * sens, -1.25, 1.25);
  }

  public jump(): void {
    if (this.phase !== 'playing' || this.player.activeVehicle) return;
    if (this.player.grounded) {
      this.player.vy = 7.4;
      this.player.grounded = false;
      this.player.crouched = false;
      this.player.prone = false;
    }
  }

  public setFiring(active: boolean): void {
    if (this.phase !== 'playing') {
      this.firingHeld = false;
      return;
    }
    this.firingHeld = active;
    if (active) this.fireWeapon(true);
  }

  public setAds(active: boolean): void {
    if (this.phase !== 'playing' || this.player.activeVehicle) return;
    this.adsHeld = active;
    this.player.adsActive = active && !this.player.reconActive;
    if (this.player.adsActive) this.player.sprinting = false;
    this.emitHud();
  }

  public toggleAds(): void {
    this.setAds(!this.player.adsActive);
  }

  public selectWeapon(id: WeaponId): void {
    if (this.phase !== 'playing') return;
    if (this.player.weaponId === id) return;
    this.player.weaponId = id;
    this.player.reloading = false;
    this.player.reloadTimer = 0;
    this.player.weaponJam = false;
    this.applyWeaponVisuals(id);
    soundEngine.playTone(id === 'sidearm' || id === 'bow' ? 520 : 320, 0.06, 'sine', 0.055);
    this.showToast(`Equipped: ${WEAPON_SPECS[id].label}`);
    this.emitHud();
  }

  public cycleThrowable(): void {
    const order: ThrowableId[] = ['rock', 'noisemaker', 'grenade', 'molotov'];
    this.throwableId = order[(order.indexOf(this.throwableId) + 1) % order.length];
    this.showToast(`Throwable: ${this.throwableId.toUpperCase()} (${this.throwableCounts[this.throwableId]})`);
    this.emitHud();
  }

  public reloadWeapon(): void {
    if (this.phase !== 'playing' || this.player.reloading) return;
    if (this.player.weaponJam) {
      this.player.weaponJam = false;
      this.player.reloading = true;
      this.player.reloadTimer = 0.85;
      soundEngine.playReload();
      this.showToast('Cleared Weapon Jam');
      this.emitHud();
      return;
    }
    const spec = WEAPON_SPECS[this.player.weaponId];
    if (spec.melee) return;
    const inv = this.weaponInv[this.player.weaponId];
    const maxMag = Math.round(spec.magSize * (this.attachments.extmag ? 1.4 : 1.0));
    if (inv.mag >= maxMag || inv.reserve <= 0) return;

    this.player.reloading = true;
    this.player.reloadTimer = this.skills.quick_hands ? 0.65 : 1.05;
    this.player.adsActive = false;
    this.adsHeld = false;
    soundEngine.playReload();
    this.emitHud();
  }

  public inspectWeapon(): void {
    if (this.phase !== 'playing') return;
    this.inspectTimer = 1.2;
  }

  public triggerUav(): void {
    if (this.phase !== 'playing') return;
    if (!this.mission.uavReady) {
      this.showToast(`Need ${this.mission.nextUavScore} Score for Recon UAV`);
      return;
    }
    this.mission.uavReady = false;
    this.mission.uavTimer = 18;
    this.mission.nextUavScore = this.mission.score + 400;
    for (const g of this.guards) {
      if (g.ai !== 'NEUTRALIZED') g.tagged = true;
    }
    soundEngine.playUavPing();
    this.showToast('UAV Online — Hostiles Tracked (18s)');
    this.emitHud();
  }

  public toggleCrouch(): void {
    if (this.phase !== 'playing' || this.player.activeVehicle) return;
    this.player.crouched = !this.player.crouched;
    this.player.prone = false;
    if (this.player.crouched) this.player.sprinting = false;
    this.emitHud();
  }

  public toggleProne(): void {
    if (this.phase !== 'playing' || this.player.activeVehicle) return;
    this.player.prone = !this.player.prone;
    this.player.crouched = false;
    if (this.player.prone) this.player.sprinting = false;
    this.emitHud();
  }

  public toggleRecon(): void {
    if (this.phase !== 'playing') return;
    this.player.reconActive = !this.player.reconActive;
    if (this.player.reconActive) {
      this.player.adsActive = false;
      this.adsHeld = false;
    }
    this.viewmodel.visible = !this.player.reconActive && !this.player.activeVehicle;
    soundEngine.playTone(this.player.reconActive ? 640 : 420, 0.07, 'triangle', 0.06);
    if (this.player.reconActive) {
      for (const g of this.guards) {
        if (g.ai !== 'NEUTRALIZED' && Math.hypot(g.x - this.player.x, g.z - this.player.z) < 60) {
          g.tagged = true;
        }
      }
      this.showToast('Recon Optics Active — Guards Tagged');
    }
    this.emitHud();
  }

  public toggleWeaponMode(): void {
    const order: WeaponId[] = [
      'carbine',
      'ak',
      'shotgun',
      'sniper',
      'flamethrower',
      'launcher',
      'sidearm',
      'bow',
      'machete',
    ];
    this.selectWeapon(order[(order.indexOf(this.player.weaponId) + 1) % order.length]);
  }

  public useMedkit(): void {
    if (this.phase !== 'playing') return;
    if (this.player.medkits <= 0) {
      this.showToast('No Trauma Kits — craft from 2 Herbs!');
      return;
    }
    this.player.medkits--;
    const healAmt = this.skills.field_surgeon ? 65 : 45;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
    this.player.armor = Math.min(this.player.maxArmor, this.player.armor + 35);
    this.healGestureTimer = 0.55;
    soundEngine.playTone(580, 0.14, 'sine', 0.08);
    this.showToast(`Applied Trauma Kit (+${healAmt} HP, +35 Armor)`);
    this.emitHud();
  }

  public craftItem(recipe: 'medkit' | 'darts' | 'rocks' | 'molotov' | 'arrows' | 'pouch'): void {
    if (recipe === 'medkit') {
      if (this.player.herbs < 2) return this.showToast('Need 2 Herbs.');
      this.player.herbs -= 2;
      this.player.medkits += 1;
      this.showToast('Crafted Trauma Kit (+1)');
    } else if (recipe === 'darts') {
      if (this.player.scrap < 1 || this.player.herbs < 1) return this.showToast('Need 1 Scrap + 1 Herb.');
      this.player.scrap -= 1;
      this.player.herbs -= 1;
      this.weaponInv.carbine.reserve += 30;
      this.weaponInv.ak.reserve += 30;
      this.weaponInv.shotgun.reserve += 8;
      this.weaponInv.sniper.reserve += 5;
      this.weaponInv.flamethrower.reserve += 60;
      this.weaponInv.launcher.reserve += 2;
      this.weaponInv.sidearm.reserve += 12;
      this.showToast('Crafted Tactical Ammo & Heavy Supply Pack');
    } else if (recipe === 'rocks') {
      if (this.player.scrap < 1) return this.showToast('Need 1 Scrap.');
      this.player.scrap -= 1;
      this.throwableCounts.noisemaker += 2;
      this.throwableCounts.rock += 4;
      this.showToast('Crafted +2 Noise-Makers & +4 Stones');
    } else if (recipe === 'molotov') {
      if (this.player.scrap < 1 || this.player.herbs < 1) return this.showToast('Need 1 Scrap + 1 Herb.');
      this.player.scrap -= 1;
      this.player.herbs -= 1;
      this.throwableCounts.molotov += 1;
      this.showToast('Crafted Molotov (+1)');
    } else if (recipe === 'arrows') {
      if (this.player.scrap < 1) return this.showToast('Need 1 Scrap.');
      this.player.scrap -= 1;
      this.weaponInv.bow.reserve += 6;
      this.showToast('Crafted +6 Hunter Arrows');
    } else if (recipe === 'pouch') {
      if (this.player.hides < 2) return this.showToast('Need 2 Animal Hides.');
      this.player.hides -= 2;
      this.player.pouchLevel++;
      this.weaponInv.carbine.reserve += 40;
      this.showToast(`Upgraded Ammo Pouch Lv.${this.player.pouchLevel}!`);
    }
    soundEngine.playSabotage();
    this.saveProgressToStorage();
    this.emitHud();
  }

  public buyAttachment(att: AttachmentId): void {
    const costs: Record<AttachmentId, number> = {
      suppressor: 220,
      scope: 260,
      extmag: 240,
      grip: 200,
    };
    if (this.attachments[att]) return this.showToast('Attachment already owned!');
    if (this.player.rupees < costs[att]) return this.showToast(`Need ₹${costs[att]} Rupees!`);
    this.player.rupees -= costs[att];
    this.attachments[att] = true;
    soundEngine.playPickup();
    this.showToast(`Installed ${att.toUpperCase()} Upgrade!`);
    this.saveProgressToStorage();
    this.emitHud();
  }

  public unlockSkill(skill: SkillId): void {
    if (this.skills[skill]) return;
    if (this.player.skillPoints <= 0) return this.showToast('Need 1 Skill Point (Earn XP!).');
    this.player.skillPoints--;
    this.skills[skill] = true;
    if (skill === 'armor_smith') {
      this.player.maxHp = 120;
      this.player.maxArmor = 120;
      this.player.armor = 120;
    }
    soundEngine.playVictory();
    this.showToast(`Unlocked Skill: ${skill.replace('_', ' ')}`);
    this.saveProgressToStorage();
    this.emitHud();
  }

  public fastTravelTo(target: 'ngo' | string): void {
    if (this.phase !== 'playing') return;
    if (target === 'ngo') {
      this.player.x = -66;
      this.player.z = 74;
    } else {
      const op = OUTPOSTS.find((o) => o.id === target);
      if (!op || !this.liberatedOutposts.has(op.id)) {
        return this.showToast('Liberate Outpost first to Fast Travel!');
      }
      this.player.x = op.x;
      this.player.z = op.z + 8;
    }
    this.player.y = terrainHeightAt(this.player.x, this.player.z);
    this.player.activeVehicle = null;
    this.showToast('Fast Traveled');
    this.emitHud();
  }

  public throwRock(): void {
    if (this.phase !== 'playing' || this.player.rockCd > 0) return;
    const kind = this.throwableId;
    if (this.throwableCounts[kind] <= 0) {
      this.showToast(`Out of ${kind}! Press T to cycle throwables.`);
      return;
    }
    this.throwableCounts[kind]--;
    this.player.rockCd = 0.65;
    if (kind === 'rock') this.mission.rocksUsed++;

    const dirX = -Math.sin(this.player.yaw);
    const dirZ = -Math.cos(this.player.yaw);
    const tx = clamp(this.player.x + dirX * 15, PLAYABLE_BOUNDS.minX + 1, PLAYABLE_BOUNDS.maxX - 1);
    const tz = clamp(this.player.z + dirZ * 15, PLAYABLE_BOUNDS.minZ + 1, PLAYABLE_BOUNDS.maxZ - 1);

    const col = kind === 'grenade' ? 0x3b4a33 : kind === 'molotov' ? 0xff7b29 : kind === 'noisemaker' ? 0x58b8c9 : 0x777368;
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })
    );
    mesh.position.set(this.player.x, this.player.camY - 0.2, this.player.z);
    this.dynamicGroup.add(mesh);

    this.flyingThrowables.push({ kind, mesh, sx: this.player.x, sz: this.player.z, tx, tz, t: 0, dur: 0.45 });
    soundEngine.playTone(260, 0.06, 'sine', 0.05);
    this.emitHud();
  }

  public fireWeapon(allowAimAssist = false): void {
    if (this.phase !== 'playing' || this.player.reloading || this.player.shootCd > 0) return;
    if (this.player.activeVehicle) return;

    if (this.player.weaponJam) {
      this.showToast('Weapon Jammed — Press [R] to Clear!');
      return;
    }

    const wId = this.player.weaponId;
    const spec = WEAPON_SPECS[wId];

    // Melee Machete Slash
    if (spec.melee) {
      this.player.shootCd = spec.cd;
      this.meleeTimer = 0.25;
      soundEngine.playWeaponFire('machete', true);
      for (const g of this.guards) {
        if (g.ai === 'NEUTRALIZED') continue;
        if (Math.hypot(g.x - this.player.x, g.z - this.player.z) < 2.8) {
          this.damageGuard(g, spec.dmg, true, true);
        }
      }
      for (const w of this.wildlife) {
        if (w.hp > 0 && Math.hypot(w.x - this.player.x, w.z - this.player.z) < 2.6) {
          this.damageWildlife(w, spec.dmg);
        }
      }
      for (const br of this.breakables) {
        if (!br.destroyed && Math.hypot(br.x - this.player.x, br.z - this.player.z) < 2.8) {
          this.damageBreakable(br, spec.dmg, false);
        }
      }
      return;
    }

    const inv = this.weaponInv[wId];
    if (inv.mag <= 0) {
      if (inv.reserve > 0) {
        this.reloadWeapon();
      } else {
        this.showToast('Out of ammo!');
      }
      return;
    }

    inv.mag--;
    this.player.shootCd = spec.cd;
    this.player.sprinting = false;
    this.mission.shotsFired++;

    const isSuppressed = spec.suppressed || (this.attachments.suppressor && wId === 'carbine');
    soundEngine.playWeaponFire(wId, isSuppressed);

    _forward.set(0, 0, -1).applyEuler(new THREE.Euler(this.player.pitch, this.player.yaw, 0, 'YXZ'));

    // Flamethrower Continuous Jet + Ignition DoT
    if (spec.flame) {
      for (let i = 0; i < 6; i++) {
        const sp = 0.24;
        const vx = (_forward.x + (Math.random() - 0.5) * sp) * (15 + Math.random() * 8);
        const vy = (_forward.y + (Math.random() - 0.5) * sp * 0.7) * (12 + Math.random() * 6);
        const vz = (_forward.z + (Math.random() - 0.5) * sp) * (15 + Math.random() * 8);
        this.spawnParticle(
          this.player.x + _forward.x * 1.15,
          this.player.camY - 0.14 + _forward.y * 1.15,
          this.player.z + _forward.z * 1.15,
          vx,
          vy,
          vz,
          i % 2 === 0 ? 0xff7e24 : 0xffd152,
          0.34
        );
      }
      for (const g of this.guards) {
        if (g.ai === 'NEUTRALIZED') continue;
        const dx = g.x - this.player.x;
        const dz = g.z - this.player.z;
        const d = Math.hypot(dx, dz);
        if (d < 13.5) {
          const dot = (dx / Math.max(0.1, d)) * _forward.x + (dz / Math.max(0.1, d)) * _forward.z;
          if (dot > 0.72) {
            g.burnTimer = 4.5;
            this.damageGuard(g, spec.dmg, false, false);
          }
        }
      }
      for (const br of this.breakables) {
        if (!br.destroyed && Math.hypot(br.x - this.player.x, br.z - this.player.z) < 12) {
          const d = Math.hypot(br.x - this.player.x, br.z - this.player.z);
          const dot = ((br.x - this.player.x) / Math.max(0.1, d)) * _forward.x + ((br.z - this.player.z) / Math.max(0.1, d)) * _forward.z;
          if (dot > 0.74) this.damageBreakable(br, spec.dmg, true);
        }
      }
      if (this.convoyTruck && !this.convoyTruck.destroyed) {
        const d = Math.hypot(this.convoyTruck.x - this.player.x, this.convoyTruck.z - this.player.z);
        if (d < 12) this.damageConvoyTruck(spec.dmg, true);
      }
      this.muzzleLight.position.set(0, 0.04, -0.78);
      this.muzzleLight.intensity = 4.5;
      this.muzzleFlashTimer = 0.06;
      this.emitSound(this.player.x, this.player.z, 22, 0xff7b29, 'COMBAT');
      if (inv.mag === 0 && inv.reserve > 0) this.reloadWeapon();
      else this.emitHud();
      return;
    }

    // Eject brass shell casing (if conventional firearm)
    if (wId !== 'bow' && wId !== 'launcher') {
      _right.set(Math.cos(this.player.yaw), 0, -Math.sin(this.player.yaw));
      this.spawnParticle(
        this.player.x + _right.x * 0.28,
        this.player.camY - 0.14,
        this.player.z + _right.z * 0.28,
        _right.x * 2.2 + (Math.random() - 0.5) * 0.6,
        2.2,
        _right.z * 2.2 + (Math.random() - 0.5) * 0.6,
        0xd4a93c,
        0.45
      );
    }

    if (allowAimAssist && !spec.rocket) {
      let bestScore = this.player.adsActive ? 0.965 : 0.945;
      for (const g of this.guards) {
        if (g.ai === 'NEUTRALIZED') continue;
        _v1.set(g.x - this.player.x, terrainHeightAt(g.x, g.z) + 1.25 - this.player.camY, g.z - this.player.z);
        const dist = _v1.length();
        if (dist > 65) continue;
        _v1.normalize();
        const dot = _forward.dot(_v1);
        if (dot > bestScore && hasLOS(this.player.x, this.player.z, g.x, g.z)) {
          bestScore = dot;
          _forward.copy(_v1);
        }
      }
    }

    const spreadMult = this.attachments.grip || this.skills.steady_aim ? 0.72 : 1.0;
    const spread = (this.player.adsActive ? spec.spreadAds : spec.spreadHip) * spreadMult;

    for (let p = 0; p < spec.pellets; p++) {
      const sx = _forward.x + (Math.random() - 0.5) * spread * 2;
      const sy = _forward.y + (Math.random() - 0.5) * spread * 1.4;
      const sz = _forward.z + (Math.random() - 0.5) * spread * 2;
      _v2.set(sx, sy, sz).normalize();

      this.spawnPooledProjectile({
        x: this.player.x + _v2.x * 0.95,
        y: this.player.camY - 0.06 + _v2.y * 0.95,
        z: this.player.z + _v2.z * 0.95,
        vx: _v2.x * spec.speed,
        vy: _v2.y * spec.speed,
        vz: _v2.z * spec.speed,
        drop: spec.drop,
        penetration: spec.penetration,
        fromPlayer: true,
        isBowArrow: wId === 'bow',
        isRocket: Boolean(spec.rocket),
        dmg: spec.dmg,
        life: wId === 'shotgun' ? 0.55 : spec.rocket ? 3.0 : wId === 'sniper' ? 2.4 : 1.6,
        color: wId === 'bow' ? 0x8a5b32 : spec.rocket ? 0xff7b29 : isSuppressed ? 0x58b8c9 : 0xffd166,
      });
    }

    const recoilMult = (this.player.adsActive ? 0.65 : 1.0) * (this.attachments.grip ? 0.75 : 1.0);
    this.recoilPitch = spec.recoil * recoilMult;
    this.cameraShake = isSuppressed ? 0.014 : spec.rocket ? 0.14 : wId === 'sniper' ? 0.1 : wId === 'shotgun' ? 0.09 : 0.04;

    if (!isSuppressed && wId !== 'bow') {
      const tipZ = wId === 'sniper' ? -0.9 : wId === 'ak' ? -0.68 : wId === 'shotgun' ? -0.66 : wId === 'launcher' ? -0.78 : -0.62;
      this.muzzleFlashGroup.position.set(0, 0.02, tipZ);
      this.muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
      this.muzzleFlashGroup.scale.setScalar((wId === 'sniper' || wId === 'shotgun' || wId === 'launcher' ? 1.35 : 0.95) * (0.85 + Math.random() * 0.35));
      this.muzzleFlashGroup.visible = true;
      this.muzzleLight.position.set(0, 0.06, tipZ - 0.06);
      this.muzzleLight.intensity = 6.5;
      this.muzzleFlashTimer = 0.055;
      this.emitSound(this.player.x, this.player.z, wId === 'sniper' || wId === 'launcher' ? 46 : 34, 0xd94a3d, 'COMBAT');
      this.spookNearbyBirds(this.player.x, this.player.z, 26);
    } else {
      this.emitSound(this.player.x, this.player.z, 4.5, 0x58b8c9, 'SUSPICIOUS');
    }

    if (inv.mag === 0 && inv.reserve > 0) {
      this.reloadWeapon();
    } else {
      this.emitHud();
    }
  }

  private spawnPooledProjectile(cfg: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    drop: number;
    penetration: number;
    fromPlayer: boolean;
    isBowArrow: boolean;
    isRocket?: boolean;
    dmg: number;
    life: number;
    color: number;
  }): void {
    const slot = this.projectilePool.find((p) => !p.active) ?? this.projectilePool[0];
    slot.active = true;
    slot.x = cfg.x;
    slot.y = cfg.y;
    slot.z = cfg.z;
    slot.vx = cfg.vx;
    slot.vy = cfg.vy;
    slot.vz = cfg.vz;
    slot.drop = cfg.drop;
    slot.penetration = cfg.penetration;
    slot.fromPlayer = cfg.fromPlayer;
    slot.isBowArrow = cfg.isBowArrow;
    slot.isRocket = Boolean(cfg.isRocket);
    slot.dmg = cfg.dmg;
    slot.life = cfg.life;
    slot.mat.color.setHex(cfg.color);
    slot.mesh.position.set(cfg.x, cfg.y, cfg.z);
    slot.mesh.scale.setScalar(cfg.isRocket ? 2.2 : cfg.isBowArrow ? 1.15 : 0.9);
    slot.mesh.visible = true;
  }

  private spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, life = 0.3): void {
    const slot = this.particlePool.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = life;
    slot.mat.color.setHex(color);
    slot.mesh.position.set(x, y, z);
    slot.mesh.visible = true;
  }

  private spawnSurfaceImpact(x: number, y: number, z: number, surf: SurfaceType): void {
    const col =
      surf === 'flesh'
        ? 0xd9382e
        : surf === 'water'
          ? 0x8be2f0
          : surf === 'wood'
            ? 0xb58852
            : surf === 'metal'
              ? 0xffd269
              : 0x6b563b;
    for (let i = 0; i < 6; i++) {
      this.spawnParticle(
        x,
        y,
        z,
        (Math.random() - 0.5) * 6.5,
        1.4 + Math.random() * 4.2,
        (Math.random() - 0.5) * 6.5,
        col,
        0.25 + Math.random() * 0.14
      );
    }
  }

  private findNearbyAction(): {
    type: HudSnapshot['activeActionType'];
    label: string;
    target?: GuardEntity | ScavengeEntity | VehicleEntity | MissionNodeEntity | { id: string; name?: string; title?: string; speaker?: string; text?: string; x: number; z: number };
  } | null {
    if (this.player.activeVehicle) {
      return { type: 'VEHICLE', label: 'Exit Vehicle [E]' };
    }

    // 1. Silent Takedown behind or unaware guard
    for (const g of this.guards) {
      if (g.ai === 'NEUTRALIZED') continue;
      const d = Math.hypot(g.x - this.player.x, g.z - this.player.z);
      const angFromGuard = Math.atan2(this.player.x - g.x, this.player.z - g.z);
      const behind = Math.abs(angleDiff(g.yaw, angFromGuard)) > 1.05;
      if (d < 3.4 && (g.ai === 'PATROL' || g.ai === 'SUSPICIOUS' || behind)) {
        return { type: 'TAKEDOWN', label: 'Silent Takedown [E]', target: g };
      }
    }

    // 2. Mission Nodes
    for (const mn of this.missionNodes) {
      if (!mn.done && Math.hypot(mn.x - this.player.x, mn.z - this.player.z) < 4.0) {
        return { type: 'MISSION_NODE', label: mn.label, target: mn };
      }
    }

    // 3. Vehicles
    for (const v of this.vehicles) {
      if (Math.hypot(v.x - this.player.x, v.z - this.player.z) < 4.2) {
        return { type: 'VEHICLE', label: `Drive ${v.kind.toUpperCase()} [E]`, target: v };
      }
    }

    // 4. Per-Outpost Alarm Box / Flag
    for (const op of OUTPOSTS) {
      if (!this.outpostAlarmsCut.has(op.id) && Math.hypot(op.alarmX - this.player.x, op.alarmZ - this.player.z) < 3.8) {
        return { type: 'ALARM', label: `Cut ${op.name} Alarm [E]`, target: { id: op.id, name: op.name, x: op.alarmX, z: op.alarmZ } };
      }
      if (!this.liberatedOutposts.has(op.id) && Math.hypot(op.flagX - this.player.x, op.flagZ - this.player.z) < 4.4) {
        const nearbyGuards = this.guards.filter((g) => g.ai !== 'NEUTRALIZED' && g.outpostId === op.id).length;
        const canLiberate = nearbyGuards === 0 || (this.outpostAlarmsCut.has(op.id) && this.mission.truckSabotaged);
        return {
          type: canLiberate ? 'CAPTURE' : 'CAPTURE_LOCKED',
          label: canLiberate ? `Liberate ${op.name} [E]` : 'Clear Outpost Defenders First',
          target: { id: op.id, x: op.flagX, z: op.flagZ },
        };
      }
    }

    // 5. Freight Truck
    if (!this.mission.truckSabotaged && Math.hypot(INTERACT_NODES.freightTruck.x - this.player.x, INTERACT_NODES.freightTruck.z - this.player.z) < 4.2) {
      return { type: 'TRUCK', label: 'Sabotage Freight Truck [E]' };
    }

    // 6. Radio Viewpoint Towers
    for (const tw of RADIO_TOWERS) {
      if (!this.syncedTowers.has(tw.id) && Math.hypot(tw.x - this.player.x, tw.z - this.player.z) < 3.6) {
        return { type: 'TOWER', label: `Climb & Sync ${tw.name} [E]`, target: tw };
      }
    }

    // 7. Evidence Notes
    for (const nt of EVIDENCE_NOTES) {
      if (!this.collectedNotes.has(nt.id) && Math.hypot(nt.x - this.player.x, nt.z - this.player.z) < 3.4) {
        return { type: 'EVIDENCE', label: `Inspect Evidence: ${nt.title} [E]`, target: nt };
      }
    }

    // 8. Scavenge Supply Crates
    for (const sc of this.scavengeSpots) {
      if (!sc.looted && Math.hypot(sc.x - this.player.x, sc.z - this.player.z) < 3.4) {
        return { type: 'SCAVENGE', label: 'Scavenge Supply Crate [E]', target: sc };
      }
    }

    return null;
  }

  public performContextAction(): void {
    if (this.phase !== 'playing') return;
    const act = this.findNearbyAction();
    if (!act) {
      this.showToast('Nothing nearby to interact with.');
      return;
    }

    if (act.type === 'VEHICLE') {
      if (this.player.activeVehicle) {
        this.player.activeVehicle.speed = 0;
        this.player.x += 2.2;
        this.player.activeVehicle = null;
        this.viewmodel.visible = !this.player.reconActive;
        this.showToast('Exited Vehicle');
      } else if (act.target && 'kind' in act.target && (act.target.kind === 'jeep' || act.target.kind === 'boat' || act.target.kind === 'motorbike')) {
        this.player.activeVehicle = act.target as VehicleEntity;
        this.player.crouched = false;
        this.player.prone = false;
        this.player.adsActive = false;
        this.viewmodel.visible = false;
        soundEngine.playTone(140, 0.25, 'sawtooth', 0.08);
        this.showToast(`Driving ${act.target.kind.toUpperCase()} — WASD Steer, E Exit`);
      }
      this.emitHud();
      return;
    }

    if (act.type === 'TAKEDOWN' && act.target && 'ai' in act.target) {
      this.damageGuard(act.target as GuardEntity, 999, true, false);
      this.hitstop = 0.05;
      this.slowMoTimer = 0.55;
      soundEngine.playTakedown();
    } else if (act.type === 'ALARM' && act.target) {
      const opId = (act.target as { id: string; name?: string }).id;
      this.outpostAlarmsCut.add(opId);
      if (opId === 'outpost-checkpost' || (this.missionType === 'depot_sabotage' && opId === 'outpost-quarry')) {
        this.mission.alarmCut = true;
      }
      const al = this.outpostAlarms.get(opId);
      if (al) {
        al.wireMesh.visible = false;
        al.beaconMat.color.setHex(0x2d332f);
        al.beaconMat.emissive.setHex(0x000000);
      }
      if (this.missionType === 'supply_run' && opId === 'outpost-checkpost') this.mission.optionalDone = true;
      this.awardScore(100, 'ALARM SABOTAGED');
      soundEngine.playSabotage();
      this.showToast(`${(act.target as { name?: string }).name ?? 'Outpost'} Alarm Cut!`);
      this.checkMissionCompletion();
    } else if (act.type === 'TRUCK') {
      this.mission.truckSabotaged = true;
      this.truckBeaconMat.color.setHex(0x4fb36d);
      this.truckBeaconMat.emissive.setHex(0x2a693e);
      this.awardScore(125, 'FREIGHT SABOTAGED');
      soundEngine.playSabotage();
      this.showToast('Contraband Freight Disabled');
    } else if (act.type === 'TOWER' && act.target && 'name' in act.target) {
      this.syncedTowers.add(act.target.id);
      for (const g of this.guards) {
        if (Math.hypot(g.x - this.player.x, g.z - this.player.z) < 75) g.tagged = true;
      }
      this.grantRewards(150, 120);
      soundEngine.playUavPing();
      this.showToast(`${act.target.name} Synced! Nearby Guards Tagged (+₹150)`);
    } else if (act.type === 'EVIDENCE' && act.target && 'text' in act.target) {
      const nt = act.target as { id: string; speaker?: string; text?: string; title?: string };
      this.collectedNotes.add(nt.id);
      this.grantRewards(100, 80);
      soundEngine.speakLine(nt.speaker ?? 'Intel Log', nt.text ?? '', 1.0, 1.0);
      this.showToast(`Evidence Secured: ${nt.title}`);
    } else if (act.type === 'SCAVENGE' && act.target && 'looted' in act.target) {
      const sc = act.target as ScavengeEntity;
      sc.looted = true;
      sc.mesh.visible = false;
      this.player.scrap += sc.scrap;
      this.player.herbs += sc.herbs;
      if (this.missionType === 'hunt_forage') {
        this.mission.herbsCollected += sc.herbs;
        this.checkMissionCompletion();
      }
      this.weaponInv.carbine.reserve += 15;
      soundEngine.playPickup();
      this.showToast(`Scavenged +${sc.scrap} Scrap, +${sc.herbs} Herbs`);
    } else if (act.type === 'MISSION_NODE' && act.target && 'done' in act.target) {
      this.handleMissionNodeInteract(act.target as MissionNodeEntity);
    } else if (act.type === 'CAPTURE' && act.target) {
      const opId = (act.target as { id: string }).id;
      this.liberatedOutposts.add(opId);
      this.outpostAlarmsCut.add(opId);
      this.mission.postCaptured = true;
      const fl = this.outpostFlags.get(opId);
      if (fl) {
        fl.flagMat.color.setHex(0x4fb36d);
        fl.flagMesh.position.y = 5.05;
      }
      this.grantRewards(350, 220);
      this.factions.villagers = Math.min(100, this.factions.villagers + 15);
      soundEngine.playVictory();
      this.saveProgressToStorage();
      if (this.mode === 'checkpoint') {
        this.setPhase('victory');
        return;
      }
      this.showToast('Outpost Liberated! Fast Travel Unlocked (+₹350)');
    } else if (act.type === 'CAPTURE_LOCKED') {
      this.showToast('Clear remaining outpost guards first.');
    }
    this.emitHud();
  }

  private handleMissionNodeInteract(mn: MissionNodeEntity): void {
    mn.done = true;
    mn.mesh.visible = false;
    const castShadow = this.quality === 'desktop' && !this.isSoftwareGl;
    if (mn.id === 'm-pickup-med') {
      this.mission.stage = 1;
      this.mission.objectiveText = 'Deliver Cold-Chain Crate to SW NGO Camp';
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.48, 0),
        new THREE.MeshStandardMaterial({ color: 0x4fb36d, emissive: 0x4fb36d, emissiveIntensity: 1.5 })
      );
      mesh.position.set(-66, terrainHeightAt(-66, 76) + 1.4, 76);
      this.dynamicGroup.add(mesh);
      this.missionNodes.push({ id: 'm-deliver-med', label: 'Deliver Meds to Dr. Ananya [E]', x: -66, z: 76, done: false, mesh });
      soundEngine.speakLine('Dr. Ananya', 'Got the antibiotics! Bring them south across the river bridge fast.', 1.15, 1.05);
    } else if (mn.id === 'm-deliver-med' || mn.id === 'm-deliver' || mn.id === 'm-escort-finish' || mn.id === 'm-extract-kabir') {
      if ((mn.id === 'm-escort-finish' || mn.id === 'm-extract-kabir') && this.escortNpc && this.escortNpc.hp > 0) {
        this.mission.optionalDone = true;
      }
      this.completeMission();
    } else if (mn.id === 'm-meet-vil') {
      this.mission.stage = 1;
      this.mission.objectiveText = 'Escort Villagers West to Naya Tola (-66, 8)';
      const npcMesh = buildEscortNpc(false, this.mats, castShadow);
      npcMesh.position.set(mn.x - 1.5, terrainHeightAt(mn.x - 1.5, mn.z), mn.z);
      this.dynamicGroup.add(npcMesh);
      this.escortNpc = { name: 'Naya Tola Elder', x: mn.x - 1.5, z: mn.z, hp: 160, maxHp: 160, mesh: npcMesh };
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.48, 0),
        new THREE.MeshStandardMaterial({ color: 0x4fb36d, emissive: 0x4fb36d, emissiveIntensity: 1.5 })
      );
      mesh.position.set(-66, terrainHeightAt(-66, 8) + 1.4, 8);
      this.dynamicGroup.add(mesh);
      this.missionNodes.push({ id: 'm-escort-finish', label: 'Reach Naya Tola Safe Zone [E]', x: -66, z: 8, done: false, mesh });
      soundEngine.speakLine('Village Elder', 'Follow us across the bridge road to Naya Tola!', 0.9, 1.0);
    } else if (mn.id === 'm-free-kabir') {
      this.mission.stage = 1;
      this.mission.objectiveText = 'Extract Kabir to SW NGO Medical Camp';
      const npcMesh = buildEscortNpc(true, this.mats, castShadow);
      npcMesh.position.set(mn.x + 1.5, terrainHeightAt(mn.x + 1.5, mn.z), mn.z);
      this.dynamicGroup.add(npcMesh);
      this.escortNpc = { name: 'Journalist Kabir', x: mn.x + 1.5, z: mn.z, hp: 160, maxHp: 160, mesh: npcMesh };
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.48, 0),
        new THREE.MeshStandardMaterial({ color: 0x4fb36d, emissive: 0x4fb36d, emissiveIntensity: 1.5 })
      );
      mesh.position.set(-66, terrainHeightAt(-66, 76) + 1.4, 76);
      this.dynamicGroup.add(mesh);
      this.missionNodes.push({ id: 'm-extract-kabir', label: 'Extract Kabir at NGO Camp [E]', x: -66, z: 76, done: false, mesh });
      soundEngine.speakLine('Journalist Kabir', 'Thank God! I have the forged pass ledger. Get me south to Dr. Ananya!', 1.0, 1.06);
    }
  }

  private completeMission(): void {
    const b = MISSION_BRIEFINGS.find((m) => m.id === this.missionType) ?? MISSION_BRIEFINGS[0];
    this.completedMissions.add(this.missionType);
    const bonusRupees = this.mission.optionalDone ? 150 : 0;
    this.grantRewards(b.rupeeReward + bonusRupees, b.xpReward);
    this.factions.villagers = Math.min(100, this.factions.villagers + 18);
    if (this.mission.kills === 0) {
      this.factions.naxal = Math.min(100, this.factions.naxal + 8);
    } else {
      this.factions.spo = Math.max(-100, this.factions.spo - 15);
    }
    this.mission.postCaptured = true;
    soundEngine.playVictory();
    this.saveProgressToStorage();
    this.setPhase('victory');
  }

  private checkMissionCompletion(): void {
    if (this.mode !== 'mission') return;
    if (this.missionType === 'depot_sabotage' && this.mission.cratesDestroyed >= 3 && this.mission.alarmCut) {
      this.completeMission();
    } else if (this.missionType === 'hunt_forage' && this.mission.hidesCollected >= 2 && this.mission.herbsCollected >= 2) {
      this.completeMission();
    }
  }

  private grantRewards(rupees: number, xp: number): void {
    this.player.rupees += rupees;
    this.player.xp += xp;
    while (this.player.xp >= this.player.level * 300) {
      this.player.xp -= this.player.level * 300;
      this.player.level++;
      this.player.skillPoints++;
      this.showToast(`Level Up! Lv.${this.player.level} (+1 Skill Point)`);
    }
  }

  private awardScore(basePts: number, label: string): void {
    this.mission.comboCount++;
    this.mission.comboTimer = 4.5;
    const bonus = this.mission.comboCount > 1 ? ` x${this.mission.comboCount}` : '';
    const pts = basePts + Math.min(100, (this.mission.comboCount - 1) * 25);
    this.mission.score += pts;
    if (this.mission.score > this.mission.highScore) this.mission.highScore = this.mission.score;
    this.feedEvent = `+${pts} ${label}${bonus}`;
    this.feedTimer = 1.8;
    if (!this.mission.uavReady && this.mission.score >= this.mission.nextUavScore) {
      this.mission.uavReady = true;
      soundEngine.playUavPing();
      this.showToast('UAV Scorestreak Ready [V]');
    }
  }

  private spawnLootDrop(x: number, z: number, forcedKind?: LootDrop['kind']): void {
    const r = Math.random();
    const kind: LootDrop['kind'] = forcedKind ?? (r < 0.4 ? 'ammo' : r < 0.65 ? 'armor' : r < 0.85 ? 'medkit' : 'arrow');
    const mesh = buildLootDrop(kind);
    mesh.position.set(x, terrainHeightAt(x, z), z);
    this.dynamicGroup.add(mesh);
    this.lootDrops.push({ x, z, kind, mesh, life: 36 });
  }

  private triggerExplosion(x: number, z: number, radius: number, maxDmg: number, isMolotov = false): void {
    soundEngine.playExplosion();
    this.cameraShake = 0.24;
    this.emitSound(x, z, 48, 0xff5a2c, 'COMBAT');
    this.spookNearbyBirds(x, z, 35);

    const gy = terrainHeightAt(x, z);
    for (let i = 0; i < 16; i++) {
      this.spawnParticle(
        x,
        gy + 0.4,
        z,
        (Math.random() - 0.5) * 12,
        3 + Math.random() * 7,
        (Math.random() - 0.5) * 12,
        isMolotov ? 0xff7b29 : 0xffb347,
        0.55
      );
    }

    if (isMolotov || pointInGrass(x, z)) {
      this.spawnFirePatch(x, z, 8.5);
    }

    for (const g of this.guards) {
      if (g.ai === 'NEUTRALIZED') continue;
      const d = Math.hypot(g.x - x, g.z - z);
      if (d < radius) {
        const dmg = Math.round(maxDmg * (1 - d / radius));
        this.damageGuard(g, dmg, false, false);
      }
    }

    for (const br of this.breakables) {
      if (!br.destroyed && Math.hypot(br.x - x, br.z - z) < radius * 0.85) {
        this.damageBreakable(br, 100, true);
      }
    }

    if (this.convoyTruck && !this.convoyTruck.destroyed && Math.hypot(this.convoyTruck.x - x, this.convoyTruck.z - z) < radius + 3.5) {
      this.damageConvoyTruck(maxDmg, true);
    }
  }

  private damageConvoyTruck(dmg: number, isHeavyOrBarrel: boolean): void {
    if (!this.convoyTruck || this.convoyTruck.destroyed) return;
    this.convoyTruck.hp -= dmg;
    this.hitmarker = this.convoyTruck.hp <= 0 ? 'kill' : 'hit';
    this.hitmarkerTimer = 0.24;
    soundEngine.playHitmarker(this.convoyTruck.hp <= 0, false);
    this.damagePops.push({
      id: `dp-conv-${Date.now()}-${Math.random()}`,
      wx: this.convoyTruck.x,
      wy: terrainHeightAt(this.convoyTruck.x, this.convoyTruck.z) + 2.4,
      wz: this.convoyTruck.z,
      text: `${dmg}`,
      crit: isHeavyOrBarrel,
      life: 0.7,
    });
    if (this.convoyTruck.hp <= 0) {
      this.convoyTruck.destroyed = true;
      this.convoyTruck.group.visible = false;
      if (isHeavyOrBarrel) this.mission.optionalDone = true;
      this.triggerExplosion(this.convoyTruck.x, this.convoyTruck.z, 11, 140, true);
      this.awardScore(300, 'CONVOY DESTROYED');
      if (this.mode === 'mission' && this.missionType === 'convoy_ambush') {
        this.completeMission();
      }
    }
  }

  private spawnFirePatch(x: number, z: number, life: number): void {
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 12),
      new THREE.MeshBasicMaterial({ color: 0xff6b24, transparent: true, opacity: 0.62, side: THREE.DoubleSide })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, terrainHeightAt(x, z) + 0.08, z);
    this.dynamicGroup.add(mesh);
    this.fires.push({ x, z, life, mesh, spreadDone: false });
  }

  private damageGuard(g: GuardEntity, dmg: number, stealth: boolean, headshot: boolean): void {
    g.hp -= dmg;
    g.flinchTimer = 0.22;
    this.damagePops.push({
      id: `dp-${Date.now()}-${Math.random()}`,
      wx: g.x,
      wy: terrainHeightAt(g.x, g.z) + 1.85,
      wz: g.z,
      text: `${dmg}${headshot ? '!' : ''}`,
      crit: headshot,
      life: 0.65,
    });

    if (g.hp <= 0) {
      g.ai = 'NEUTRALIZED';
      g.nonLethal = stealth || WEAPON_SPECS[this.player.weaponId].suppressed;
      g.ragdollTimer = 0.45;
      g.coneMesh.visible = false;
      this.hitmarker = 'kill';
      this.hitmarkerTimer = 0.28;
      this.hitstop = 0.035;
      if (g.nonLethal) {
        this.slowMoTimer = 0.45;
        this.mission.takedowns++;
        this.awardScore(140, headshot ? 'SILENT HEADSHOT' : 'STEALTH ELIM');
      } else {
        this.mission.kills++;
        this.awardScore(100, headshot ? 'HEADSHOT KILL' : 'ELIMINATION');
      }
      soundEngine.playHitmarker(true, headshot);
      this.spawnLootDrop(g.x, g.z);
      this.grantRewards(25, 35);

      if (this.missionType === 'rescue_journalist' && this.mission.takedowns >= 2) {
        this.mission.optionalDone = true;
      }

      // Check morale surrender if remaining outpost guards are low
      const allies = this.guards.filter((o) => o.ai !== 'NEUTRALIZED' && o.outpostId === g.outpostId);
      if (allies.length === 1 && allies[0].tier === 'SPO' && Math.random() < 0.5) {
        allies[0].ai = 'SURRENDER';
        soundEngine.speakLine('SPO Guard', 'Don’t shoot! I’m dropping my weapon!', 1.15, 1.08);
      }
    } else {
      this.hitmarker = 'hit';
      this.hitmarkerTimer = 0.18;
      soundEngine.playHitmarker(false, headshot);
      g.ai = 'COMBAT';
      g.suspicion = 100;
      g.targetX = this.player.x;
      g.targetZ = this.player.z;
    }
  }

  private damageWildlife(w: WildlifeEntity, dmg: number): void {
    w.hp -= dmg;
    if (w.hp <= 0) {
      w.mesh.visible = false;
      if (w.kind === 'boar' || w.kind === 'wolf') {
        this.spawnLootDrop(w.x, w.z, 'hide');
        if (this.missionType === 'hunt_forage' && this.player.weaponId === 'bow') {
          this.mission.optionalDone = true;
        }
        this.showToast(`Hunted ${w.kind.toUpperCase()} — Collect Hide Drop!`);
      }
    } else {
      w.spooked = true;
    }
  }

  private damageBreakable(br: BreakableProp, dmg: number, byFire: boolean): void {
    br.hp -= dmg;
    if (br.hp <= 0 && !br.destroyed) {
      br.destroyed = true;
      br.mesh.visible = false;
      if (br.kind === 'barrel') {
        this.triggerExplosion(br.x, br.z, 9.5, 115, false);
        if (this.mode === 'mission' && this.missionType === 'convoy_ambush' && br.id === 'brk-bar-1') {
          this.mission.optionalDone = true;
          this.completeMission();
        }
      } else {
        this.spawnLootDrop(br.x, br.z, 'ammo');
        if (br.missionTag) {
          this.mission.cratesDestroyed++;
          if (byFire) this.mission.optionalDone = true;
          this.checkMissionCompletion();
        }
      }
    }
  }

  private spookNearbyBirds(x: number, z: number, radius: number): void {
    for (const w of this.wildlife) {
      if (w.kind === 'bird' && !w.spooked && Math.hypot(w.x - x, w.z - z) < radius) {
        w.spooked = true;
        soundEngine.playTone(2100, 0.08, 'triangle', 0.04);
        // Spooked flock alerts guards within 20m
        this.emitSound(w.x, w.z, 20, 0xe5a93c, 'SUSPICIOUS');
      }
    }
  }

  private emitSound(x: number, z: number, maxR: number, colorHex: number, alertLevel: 'SUSPICIOUS' | 'COMBAT'): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 24), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, terrainHeightAt(x, z) + 0.07, z);
    this.dynamicGroup.add(mesh);
    this.ripples.push({ mesh, mat, r: 0.4, maxR });

    for (const g of this.guards) {
      if (g.ai === 'NEUTRALIZED' || g.ai === 'SURRENDER') continue;
      if (Math.hypot(x - g.x, z - g.z) <= maxR) {
        if (alertLevel === 'COMBAT') {
          g.suspicion = 100;
          g.ai = 'COMBAT';
          g.targetX = x;
          g.targetZ = z;
        } else if (g.ai !== 'COMBAT' && g.ai !== 'RUN_TO_ALARM') {
          g.ai = 'INVESTIGATE';
          g.suspicion = Math.max(g.suspicion, 55);
          g.targetX = x;
          g.targetZ = z;
          g.investigateTimer = 5.5;
          if (!g.barked) {
            g.barked = true;
            soundEngine.speakLine('Guard', 'Did you hear that? Checking it out.', 0.92, 1.04);
          }
        }
      }
    }
  }

  private triggerEscalation(): void {
    if (this.mission.escalationTier >= 4) return;
    this.mission.escalationTier = (this.mission.escalationTier + 1) as 2 | 3 | 4;
    soundEngine.playAlarmSiren();

    if (this.mission.escalationTier === 4) {
      soundEngine.speakLine('Command Radio', 'Extreme alert! Indian Army armored column sweeping highway corridor. Evade immediately!', 0.85, 1.02);
      this.showToast('TIER 4: ARMY WEATHER FRONT SWEEP — EVADE!');
      for (let i = 0; i < 3; i++) {
        this.spawnGuard(`army-${i}`, 'ARMY', 'heavy', 'outpost-checkpost', [
          [42 + i * 3, 2],
          [0, 2],
          [-42, 2],
        ]).ai = 'COMBAT';
      }
      return;
    }

    this.showToast(
      this.mission.escalationTier === 2 ? 'ALARM — Tier 2: Police QRT!' : 'ALARM — Tier 3: Paramilitary Sweep!'
    );
    const routes = REINFORCEMENT_ROUTES[this.mission.escalationTier as 2 | 3];
    for (const r of routes) {
      const g = this.spawnGuard(r.id, r.tier, r.role, r.outpostId, r.waypoints);
      g.ai = 'INVESTIGATE';
      g.suspicion = 75;
      g.targetX = this.player.x;
      g.targetZ = this.player.z;
      g.investigateTimer = 6.5;
    }
  }

  public showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastTimer = 2.6;
    this.emitHud();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    this.lastTime = now;

    // Auto FPS Quality Scaler
    const instFps = Math.min(120, 1 / rawDt);
    this.fpsAvg = this.fpsAvg * 0.92 + instFps * 0.08;
    if (!this.isSoftwareGl && this.quality === 'desktop' && this.settings.quality === 'auto') {
      if (this.fpsAvg < 36) {
        this.lowFpsCounter++;
        if (this.lowFpsCounter > 90) {
          this.lowFpsCounter = 0;
          this.setQuality('mobile');
          this.showToast('Auto-Scaler: Switched to Mobile Performance Mode');
        }
      } else {
        this.lowFpsCounter = Math.max(0, this.lowFpsCounter - 1);
      }
    }

    const baseDt = Math.min(rawDt, 0.05);
    const dt = this.slowMoTimer > 0 ? baseDt * 0.35 : baseDt;
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - baseDt);

    this.grassUniformTime.value += dt;
    this.waterUniformTime.value += dt;
    if (this.skyMat) this.skyMat.uniforms.uTime.value += dt;
    for (const sl of this.searchlightPivots) {
      sl.rotation.y = Math.sin(this.grassUniformTime.value * 0.55) * 0.72;
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= baseDt;
      this.muzzleLight.intensity = Math.max(0, 6.5 * (this.muzzleFlashTimer / 0.055));
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleFlashGroup.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    this.updateAtmosphere(dt);
    this.updateRain(dt);
    this.updateChunkCulling();

    if (this.phase === 'title') {
      this.titleOrbit += dt * 0.11;
      this.camera.position.set(
        Math.sin(this.titleOrbit) * 28 + 4,
        5.0 + Math.sin(this.titleOrbit * 0.8) * 1.1,
        24 + Math.cos(this.titleOrbit * 0.65) * 10
      );
      this.camera.lookAt(-2, 2.2, -7);
      this.viewmodel.visible = false;
    } else if (this.phase === 'playing') {
      if (this.hitstop > 0) {
        this.hitstop -= baseDt;
      } else {
        this.updatePlaying(dt);
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateAtmosphere(dt: number): void {
    // Slow Day/Night + Monsoon Weather cycle
    this.timeOfDay = (this.timeOfDay + dt * 0.0022) % 1.0;
    this.weatherTimer += dt;
    const cycle = Math.floor(this.weatherTimer / 45) % 4;
    this.weatherState = cycle === 0 ? 'Golden Mist' : cycle === 1 ? 'Monsoon Rain' : cycle === 2 ? 'Thunderstorm' : 'Night Watch';

    const nightMix = this.weatherState === 'Night Watch' ? 0.85 : clamp(Math.sin(this.timeOfDay * Math.PI * 2) * -0.5 + 0.15, 0, 0.75);
    if (this.skyMat) {
      this.skyMat.uniforms.uNightMix.value = nightMix;
    }

    // Lightning flash during Thunderstorm
    if (this.weatherState === 'Thunderstorm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 9 + Math.random() * 10;
        this.sunLight.intensity = 5.5;
        soundEngine.playThunder();
      } else {
        this.sunLight.intensity = THREE.MathUtils.damp(this.sunLight.intensity, 1.4, 8, dt);
      }
    } else {
      this.sunLight.intensity = THREE.MathUtils.damp(this.sunLight.intensity, 2.55 - nightMix * 1.6, 4, dt);
    }

    this.hemiLight.intensity = 1.05 - nightMix * 0.55;
    this.fog.density = this.weatherState === 'Thunderstorm' ? 0.0095 : this.quality === 'mobile' ? 0.008 : 0.0056;
  }

  private updateChunkCulling(): void {
    const px = this.camera.position.x;
    const pz = this.camera.position.z;
    const maxDistSq = this.quality === 'mobile' ? 115 * 115 : 165 * 165;
    for (const c of this.chunkObjects) {
      const dx = c.x - px;
      const dz = c.z - pz;
      c.obj.visible = dx * dx + dz * dz < maxDistSq;
    }
  }

  private updateRain(dt: number): void {
    if (!this.rainLines) return;
    const attr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const px = this.player.x;
    const pz = this.player.z;
    for (let i = 0; i < attr.count; i += 2) {
      let x = attr.getX(i) - dt * 2.6;
      let y = attr.getY(i) - dt * 16.5;
      let z = attr.getZ(i) - dt * 1.2;
      if (y < 0) {
        y = 18;
        x = px + (Math.random() - 0.5) * 84;
        z = pz + (Math.random() - 0.5) * 84;
      }
      attr.setXYZ(i, x, y, z);
      attr.setXYZ(i + 1, x - 0.11, y - 0.65, z - 0.06);
    }
    attr.needsUpdate = true;
  }

  private getCurrentSurface(): SurfaceType {
    if (this.player.inWater) return 'water';
    if (this.player.inGrass) return 'grass';
    if (Math.abs(this.player.z - 2.5) < 5.5 || Math.abs(this.player.x) < 5) return 'asphalt';
    return 'mud';
  }

  private updatePlaying(dt: number): void {
    this.mission.timeElapsed += dt;
    this.player.shootCd = Math.max(0, this.player.shootCd - dt);
    this.player.rockCd = Math.max(0, this.player.rockCd - dt);

    if (this.mode === 'mission' && this.mission.missionTimer > 0) {
      this.mission.missionTimer -= dt;
      if (this.mission.missionTimer <= 0) {
        this.showToast('Mission Time Expired!');
        this.setPhase('gameover');
        return;
      }
    }

    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) this.hitmarker = 'none';
    }
    if (this.feedTimer > 0) {
      this.feedTimer -= dt;
      if (this.feedTimer <= 0) this.feedEvent = null;
    }
    if (this.damageDirTimer > 0) {
      this.damageDirTimer -= dt;
      if (this.damageDirTimer <= 0) this.damageDirectionDeg = null;
    }
    if (this.mission.comboTimer > 0) {
      this.mission.comboTimer -= dt;
      if (this.mission.comboTimer <= 0) this.mission.comboCount = 0;
    }
    if (this.mission.uavTimer > 0) this.mission.uavTimer = Math.max(0, this.mission.uavTimer - dt);
    if (this.inspectTimer > 0) this.inspectTimer = Math.max(0, this.inspectTimer - dt);
    if (this.meleeTimer > 0) this.meleeTimer = Math.max(0, this.meleeTimer - dt);
    if (this.healGestureTimer > 0) this.healGestureTimer = Math.max(0, this.healGestureTimer - dt);

    // Update Floating Damage Pops
    for (let i = this.damagePops.length - 1; i >= 0; i--) {
      this.damagePops[i].life -= dt;
      this.damagePops[i].wy += dt * 1.1;
      if (this.damagePops[i].life <= 0) this.damagePops.splice(i, 1);
    }

    // Reload timer
    if (this.player.reloading) {
      this.player.reloadTimer -= dt;
      if (this.player.reloadTimer <= 0) {
        this.player.reloading = false;
        const spec = WEAPON_SPECS[this.player.weaponId];
        const inv = this.weaponInv[this.player.weaponId];
        const maxMag = Math.round(spec.magSize * (this.attachments.extmag ? 1.4 : 1.0));
        const load = Math.min(maxMag - inv.mag, inv.reserve);
        inv.mag += load;
        inv.reserve -= load;
      }
    }

    if (this.firingHeld && !this.player.reloading && this.player.shootCd <= 0) {
      this.fireWeapon(true);
    }

    // Movement Input
    let moveFwd = 0;
    let moveStrafe = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveFwd += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveFwd -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveStrafe += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveStrafe -= 1;
    moveStrafe += this.touchMove.x;
    moveFwd -= this.touchMove.y;

    const len = Math.hypot(moveFwd, moveStrafe);
    if (len > 1) {
      moveFwd /= len;
      moveStrafe /= len;
    }

    if (this.player.activeVehicle) {
      // Vehicle Driving Physics
      const v = this.player.activeVehicle;
      const maxSpd = v.kind === 'motorbike' ? 19.5 : v.kind === 'jeep' ? 16.5 : 13.5;
      const targetSpd = moveFwd * maxSpd;
      v.speed = THREE.MathUtils.damp(v.speed, targetSpd, 4.5, dt);
      if (Math.abs(v.speed) > 0.4) {
        v.yaw -= moveStrafe * 1.9 * dt * (v.speed >= 0 ? 1 : -1);
      }
      const nx = clamp(v.x - Math.sin(v.yaw) * v.speed * dt, PLAYABLE_BOUNDS.minX, PLAYABLE_BOUNDS.maxX);
      const nz = clamp(v.z - Math.cos(v.yaw) * v.speed * dt, PLAYABLE_BOUNDS.minZ, PLAYABLE_BOUNDS.maxZ);
      const groundH = terrainHeightAt(nx, nz);

      if (v.kind === 'boat') {
        if (groundH < -0.3) {
          v.x = nx;
          v.z = nz;
        }
        v.y = -0.76;
      } else {
        if (groundH >= -0.6) {
          v.x = nx;
          v.z = nz;
        }
        v.y = groundH;
      }
      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.y = v.yaw;
      this.player.x = v.x;
      this.player.z = v.z;
      this.player.y = v.y;

      // Supply Run Mission Delivery check
      if (this.mode === 'mission' && this.missionType === 'supply_run' && Math.hypot(v.x - -66, v.z - 76) < 8) {
        this.completeMission();
        return;
      }
    } else {
      // On-Foot Physics + Gravity + Swimming + Stamina
      const sprintKey = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
      const touchSprint = this.touchMove.y < -0.82 && len > 0.85;
      this.player.sprinting =
        (sprintKey || touchSprint) &&
        moveFwd > 0.25 &&
        this.player.stamina > 5 &&
        !this.player.crouched &&
        !this.player.prone &&
        !this.player.adsActive &&
        !this.firingHeld;

      if (this.player.sprinting) {
        this.player.stamina = Math.max(0, this.player.stamina - 18 * dt);
      } else {
        this.player.stamina = Math.min(100, this.player.stamina + 14 * dt);
      }

      const ghostBonus = this.skills.ghost_step && (this.player.crouched || this.player.prone) ? 1.25 : 1.0;
      const speed =
        (this.player.inWater
          ? 3.1
          : this.player.prone
            ? 2.1
            : this.player.crouched
              ? 3.6
              : this.player.sprinting
                ? 9.2
                : this.player.adsActive
                  ? 4.3
                  : 6.4) * ghostBonus;

      if (len > 0.06) {
        _forward.set(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));
        _right.set(Math.cos(this.player.yaw), 0, -Math.sin(this.player.yaw));
        const vx = (_forward.x * moveFwd + _right.x * moveStrafe) * speed;
        const vz = (_forward.z * moveFwd + _right.z * moveStrafe) * speed;

        this.player.x = clamp(this.player.x + vx * dt, PLAYABLE_BOUNDS.minX, PLAYABLE_BOUNDS.maxX);
        this.player.z = clamp(this.player.z + vz * dt, PLAYABLE_BOUNDS.minZ, PLAYABLE_BOUNDS.maxZ);
        for (const box of COLLIDER_BOXES) resolveCircleBox(this.player, 0.55, box);

        if (this.player.sprinting) {
          this.spookNearbyBirds(this.player.x, this.player.z, 12);
        }

        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.footstepTimer = this.player.prone ? 0.65 : this.player.crouched ? 0.5 : this.player.sprinting ? 0.24 : 0.34;
          soundEngine.playFootstep(this.getCurrentSurface());
        }
      }

      // Gravity & Terrain Floor
      let floorY = terrainHeightAt(this.player.x, this.player.z);
      // Canal bridge deck height override
      if (Math.abs(this.player.x) < 4.7 && this.player.z >= 28.5 && this.player.z <= 56) {
        floorY = 0.5;
      }

      this.player.vy -= 21.0 * dt;
      this.player.y += this.player.vy * dt;
      if (this.player.y <= floorY) {
        if (this.player.vy < -11.5 && floorY > -0.5) {
          const fallDmg = Math.round((-this.player.vy - 10) * 5);
          this.player.hp = Math.max(1, this.player.hp - fallDmg);
          this.showToast(`Fall Impact (-${fallDmg} HP)`);
        }
        this.player.y = floorY;
        this.player.vy = 0;
        this.player.grounded = true;
      } else {
        this.player.grounded = false;
      }

      this.player.inWater = this.player.y < -0.65 && Math.abs(this.player.x) >= 4.7;
      if (this.player.inWater && this.player.y < -1.1) {
        this.player.y = -1.1; // float swim height
      }
      this.player.inGrass = !this.player.inWater && pointInGrass(this.player.x, this.player.z);
    }

    // Smooth Camera Height, ADS/Scope FOV, First-Person Arms & Animations
    const stanceOffset = this.player.activeVehicle
      ? 1.85
      : this.player.inWater
        ? 0.9
        : this.player.prone
          ? 0.56
          : this.player.crouched
            ? 1.02
            : 1.68;
    this.player.camY = THREE.MathUtils.damp(this.player.camY, this.player.y + stanceOffset, 12, dt);

    const spec = WEAPON_SPECS[this.player.weaponId];
    const adsFov = spec.adsFov ?? (this.attachments.scope ? 40 : 52);
    const targetFov = this.player.reconActive ? 34 : this.player.adsActive ? adsFov : this.player.sprinting ? 75 : 70;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }
    this.viewmodel.visible =
      this.phase === 'playing' &&
      !this.player.reconActive &&
      !this.player.activeVehicle &&
      !(this.player.weaponId === 'sniper' && this.player.adsActive);

    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 14, dt);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 0.34);

    const shakeX = (Math.random() - 0.5) * this.cameraShake;
    const shakeY = (Math.random() - 0.5) * this.cameraShake;
    this.camera.position.set(this.player.x + shakeX, this.player.camY + shakeY, this.player.z);
    this.camera.rotation.set(this.player.pitch + this.recoilPitch, this.player.yaw, 0, 'YXZ');

    // Viewmodel + Arms breathing, bob, inspect, melee lunge, heal dip
    const adsTargetX = this.player.adsActive ? 0.0 : 0.23;
    const adsTargetY = this.player.adsActive ? -0.14 : -0.2;
    const adsTargetZ = this.player.adsActive ? -0.35 : -0.44;
    const bobAmp = this.player.adsActive ? 0.0022 : this.player.sprinting ? 0.022 : 0.011;
    const bobFreq = this.player.sprinting ? 13 : 9;
    const bobY = len > 0.06 ? Math.sin(this.mission.timeElapsed * bobFreq) * bobAmp : Math.sin(this.mission.timeElapsed * 2.2) * 0.0035;
    const reloadDip = this.player.reloading || this.healGestureTimer > 0 ? -0.14 : 0;
    const meleeFwd = this.meleeTimer > 0 ? -0.18 * Math.sin((this.meleeTimer / 0.25) * Math.PI) : 0;

    this.weaponPivot.position.x = THREE.MathUtils.damp(this.weaponPivot.position.x, adsTargetX, 16, dt);
    this.weaponPivot.position.y = THREE.MathUtils.damp(this.weaponPivot.position.y, adsTargetY + bobY + reloadDip, 16, dt);
    this.weaponPivot.position.z = THREE.MathUtils.damp(this.weaponPivot.position.z, adsTargetZ + this.recoilPitch * 0.7 + meleeFwd, 16, dt);

    const targetRotY = this.inspectTimer > 0 ? 0.65 : this.player.sprinting ? 0.38 : 0;
    const targetRotX = this.player.reloading ? -0.52 : this.meleeTimer > 0 ? -0.55 : this.player.sprinting ? -0.18 : 0;
    this.weaponPivot.rotation.y = THREE.MathUtils.damp(this.weaponPivot.rotation.y, targetRotY, 12, dt);
    this.weaponPivot.rotation.x = THREE.MathUtils.damp(this.weaponPivot.rotation.x, targetRotX, 12, dt);
    this.leftArm.position.y = this.healGestureTimer > 0 ? 0.09 : 0;
    this.rightArm.position.z = this.meleeTimer > 0 ? -0.06 : 0;

    // Throwables Flight
    for (let i = this.flyingThrowables.length - 1; i >= 0; i--) {
      const th = this.flyingThrowables[i];
      th.t += dt;
      const k = Math.min(1, th.t / th.dur);
      th.mesh.position.x = THREE.MathUtils.lerp(th.sx, th.tx, k);
      th.mesh.position.z = THREE.MathUtils.lerp(th.sz, th.tz, k);
      th.mesh.position.y = terrainHeightAt(th.tx, th.tz) + 1.2 * (1 - k) + Math.sin(k * Math.PI) * 3.0 + 0.12;
      if (k >= 1) {
        this.dynamicGroup.remove(th.mesh);
        th.mesh.geometry.dispose();
        (th.mesh.material as THREE.Material).dispose();
        this.flyingThrowables.splice(i, 1);

        if (th.kind === 'grenade') {
          this.triggerExplosion(th.tx, th.tz, 10.5, 130, false);
        } else if (th.kind === 'molotov') {
          this.triggerExplosion(th.tx, th.tz, 6.5, 55, true);
        } else if (th.kind === 'noisemaker') {
          soundEngine.playTone(920, 0.25, 'square', 0.08);
          this.emitSound(th.tx, th.tz, 28, 0x58b8c9, 'SUSPICIOUS');
        } else {
          soundEngine.playRockClatter();
          this.emitSound(th.tx, th.tz, 18, 0xe5a93c, 'SUSPICIOUS');
        }
      }
    }

    // Fire Patches & Spread
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const fp = this.fires[i];
      fp.life -= dt;
      fp.mesh.scale.setScalar(0.92 + Math.sin(this.mission.timeElapsed * 14 + i) * 0.12);
      if (!fp.spreadDone && fp.life < 6.5 && this.fires.length < 10) {
        fp.spreadDone = true;
        const sx = fp.x + (Math.random() - 0.5) * 4.5;
        const sz = fp.z + (Math.random() - 0.5) * 4.5;
        if (pointInGrass(sx, sz)) this.spawnFirePatch(sx, sz, 5.5);
      }
      for (const g of this.guards) {
        if (g.ai !== 'NEUTRALIZED' && Math.hypot(g.x - fp.x, g.z - fp.z) < 2.2) {
          this.damageGuard(g, Math.round(18 * dt), false, false);
        }
      }
      if (fp.life <= 0) {
        this.dynamicGroup.remove(fp.mesh);
        fp.mesh.geometry.dispose();
        (fp.mesh.material as THREE.Material).dispose();
        this.fires.splice(i, 1);
      }
    }

    // Sound Ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += 26 * dt;
      rp.mesh.scale.setScalar(rp.r);
      rp.mat.opacity = Math.max(0, 0.72 * (1 - rp.r / rp.maxR));
      if (rp.r >= rp.maxR) {
        this.dynamicGroup.remove(rp.mesh);
        rp.mesh.geometry.dispose();
        rp.mat.dispose();
        this.ripples.splice(i, 1);
      }
    }

    // Pooled Particles
    for (const pt of this.particlePool) {
      if (!pt.active) continue;
      pt.life -= dt;
      pt.vy -= 14 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.mesh.position.set(pt.x, pt.y, pt.z);
      if (pt.life <= 0) {
        pt.active = false;
        pt.mesh.visible = false;
      }
    }

    // Loot Drops auto-pickup
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i];
      drop.life -= dt;
      drop.mesh.rotation.y += dt * 2.2;
      if (Math.hypot(drop.x - this.player.x, drop.z - this.player.z) < 2.3) {
        soundEngine.playPickup();
        if (drop.kind === 'ammo') {
          const mult = this.skills.scavenger ? 1.5 : 1.0;
          this.weaponInv.carbine.reserve += Math.round(24 * mult);
          this.weaponInv.ak.reserve += Math.round(18 * mult);
          this.weaponInv.shotgun.reserve += Math.round(6 * mult);
          this.weaponInv.sniper.reserve += Math.round(4 * mult);
          this.weaponInv.flamethrower.reserve += Math.round(35 * mult);
          this.weaponInv.launcher.reserve += 1;
          this.showToast('Picked Up Tactical Ammo');
        } else if (drop.kind === 'medkit') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
          this.showToast('Picked Up Trauma Pack (+30 HP)');
        } else if (drop.kind === 'arrow') {
          this.weaponInv.bow.reserve += 1;
          this.showToast('Recovered Hunter Arrow (+1)');
        } else if (drop.kind === 'hide') {
          this.player.hides++;
          this.mission.hidesCollected++;
          this.checkMissionCompletion();
          this.showToast('Collected Animal Hide (+1)');
        } else {
          this.player.armor = Math.min(this.player.maxArmor, this.player.armor + 40);
          this.showToast('Picked Up Armor Plate (+40 Armor)');
        }
        this.dynamicGroup.remove(drop.mesh);
        this.lootDrops.splice(i, 1);
      } else if (drop.life <= 0) {
        this.dynamicGroup.remove(drop.mesh);
        this.lootDrops.splice(i, 1);
      }
    }

    // Pooled Projectiles (with gravity drop, penetration, surface impacts, recoverable arrows)
    for (const pr of this.projectilePool) {
      if (!pr.active) continue;
      pr.life -= dt;
      pr.vy -= pr.drop * dt;
      const nx = pr.x + pr.vx * dt;
      const ny = pr.y + pr.vy * dt;
      const nz = pr.z + pr.vz * dt;
      const groundH = terrainHeightAt(nx, nz);
      let hit = pr.life <= 0 || ny < groundH + 0.04 || ny > 32;

      if (pr.isRocket && !hit) {
        this.spawnParticle(pr.x, pr.y, pr.z, (Math.random() - 0.5) * 0.8, 0.4, (Math.random() - 0.5) * 0.8, 0xd8d2c7, 0.25);
      }

      if (ny < groundH + 0.04) {
        this.spawnSurfaceImpact(nx, groundH + 0.08, nz, groundH < -0.5 ? 'water' : 'mud');
        if (pr.fromPlayer && pr.isBowArrow) this.spawnLootDrop(nx, nz, 'arrow');
      }

      if (!hit && !hasLOS(pr.x, pr.z, nx, nz, pr.penetration > 0)) {
        hit = true;
        this.spawnSurfaceImpact(nx, ny, nz, 'metal');
      }

      if (!hit && pr.fromPlayer) {
        if (this.convoyTruck && !this.convoyTruck.destroyed) {
          if (Math.hypot(nx - this.convoyTruck.x, nz - this.convoyTruck.z) < 3.6 && ny < terrainHeightAt(this.convoyTruck.x, this.convoyTruck.z) + 2.8) {
            this.spawnSurfaceImpact(nx, ny, nz, 'metal');
            this.damageConvoyTruck(pr.dmg, pr.isRocket);
            hit = true;
          }
        }
        if (!hit) {
          for (const br of this.breakables) {
            if (!br.destroyed && Math.hypot(nx - br.x, nz - br.z) < 0.72 && ny < terrainHeightAt(br.x, br.z) + 1.2) {
              this.spawnSurfaceImpact(nx, ny, nz, br.kind === 'barrel' ? 'metal' : 'wood');
              this.damageBreakable(br, pr.dmg, false);
              if (pr.penetration <= 0) hit = true;
              else pr.penetration--;
              break;
            }
          }
        }
        if (!hit) {
          for (const g of this.guards) {
            if (g.ai === 'NEUTRALIZED') continue;
            const gy = terrainHeightAt(g.x, g.z);
            if (Math.hypot(nx - g.x, nz - g.z) < 0.78 && ny >= gy + 0.08 && ny <= gy + 2.15) {
              const headshot = ny >= gy + 1.52;
              const distFalloff = Math.max(0.65, 1 - Math.hypot(g.x - this.player.x, g.z - this.player.z) / 160);
              const totalDmg = Math.round(pr.dmg * distFalloff * (headshot ? 1.55 : 1.0));
              this.spawnSurfaceImpact(nx, ny, nz, 'flesh');
              this.damageGuard(g, totalDmg, false, headshot);
              if (pr.isBowArrow && g.hp <= 0) this.spawnLootDrop(g.x, g.z, 'arrow');
              hit = true;
              break;
            }
          }
        }
        if (!hit) {
          for (const w of this.wildlife) {
            if (w.hp > 0 && Math.hypot(nx - w.x, nz - w.z) < 0.85) {
              this.spawnSurfaceImpact(nx, ny, nz, 'flesh');
              this.damageWildlife(w, pr.dmg);
              hit = true;
              break;
            }
          }
        }
      } else if (!hit && !pr.fromPlayer) {
        if (Math.hypot(nx - this.player.x, nz - this.player.z) < 0.72 && Math.abs(ny - this.player.camY) < 1.2) {
          this.applyPlayerDamage(pr.dmg, pr.x, pr.z);
          hit = true;
          if (this.phase === 'gameover') return;
        }
      }

      pr.x = nx;
      pr.y = ny;
      pr.z = nz;
      pr.mesh.position.set(nx, ny, nz);

      if (hit) {
        if (pr.isRocket) {
          this.triggerExplosion(nx, nz, 11.5, pr.dmg, false);
        }
        pr.active = false;
        pr.mesh.visible = false;
      }
    }

    // Wildlife AI
    for (const w of this.wildlife) {
      if (w.hp <= 0) continue;
      const d = Math.hypot(w.x - this.player.x, w.z - this.player.z);
      w.attackCd = Math.max(0, w.attackCd - dt);
      if (w.kind === 'bird') {
        if (w.spooked) {
          w.y += 6.5 * dt;
          w.x += Math.sin(w.yaw) * 7.5 * dt;
          w.z += Math.cos(w.yaw) * 7.5 * dt;
          if (w.y > 26) w.mesh.visible = false;
        }
      } else if ((w.kind === 'wolf' || w.kind === 'boar') && d < 12) {
        const ang = Math.atan2(this.player.x - w.x, this.player.z - w.z);
        w.yaw = ang;
        w.x += Math.sin(ang) * 4.4 * dt;
        w.z += Math.cos(ang) * 4.4 * dt;
        w.y = terrainHeightAt(w.x, w.z);
        if (d < 1.6 && w.attackCd <= 0) {
          w.attackCd = 1.4;
          this.applyPlayerDamage(w.kind === 'wolf' ? 12 : 9, w.x, w.z);
        }
      } else if (w.kind === 'snake' && d < 1.8 && w.attackCd <= 0) {
        w.attackCd = 2.0;
        this.applyPlayerDamage(14, w.x, w.z);
        this.showToast('Venomous Snakebite!');
      }
      w.mesh.position.set(w.x, w.y, w.z);
      w.mesh.rotation.y = w.yaw;
    }

    // Guard AI (10 states, flinch, ragdoll collapse, medic revives, enemy grenades)
    let someoneRunningAlarm = this.guards.some((g) => g.ai === 'RUN_TO_ALARM');
    let anyCombat = false;
    let anySuspicious = false;

    for (const g of this.guards) {
      if (g.ai === 'NEUTRALIZED') {
        if (g.ragdollTimer > 0) {
          g.ragdollTimer -= dt;
          const k = 1 - Math.max(0, g.ragdollTimer / 0.45);
          g.mesh.rotation.x = (-Math.PI / 2) * k;
          g.mesh.rotation.z = 0.25 * k;
          g.mesh.position.y = terrainHeightAt(g.x, g.z) + 0.14;
        }
        continue;
      }

      if (g.flinchTimer > 0) {
        g.flinchTimer -= dt;
        g.torsoGroup.rotation.x = -0.38 * (g.flinchTimer / 0.22);
      } else {
        g.torsoGroup.rotation.x = THREE.MathUtils.damp(g.torsoGroup.rotation.x, 0, 12, dt);
      }

      if (g.ai === 'SURRENDER') {
        g.coneMesh.visible = false;
        g.torsoGroup.rotation.x = 0.2;
        continue;
      }

      g.shootCd = Math.max(0, g.shootCd - dt);
      g.grenadeCd = Math.max(0, g.grenadeCd - dt);
      g.reviveCd = Math.max(0, g.reviveCd - dt);

      const dx = this.player.x - g.x;
      const dz = this.player.z - g.z;
      const distToP = Math.hypot(dx, dz);
      const angToP = Math.atan2(dx, dz);

      const nightHide = this.weatherState === 'Night Watch' ? 0.65 : 1.0;
      const concealment =
        (this.player.inGrass && this.player.prone
          ? 0.22
          : this.player.inGrass && this.player.crouched
            ? 0.34
            : this.player.inGrass
              ? 0.56
              : this.player.prone
                ? 0.58
                : this.player.crouched
                  ? 0.78
                  : 1.0) * nightHide;

      const effSight = g.sight * concealment;
      const inCone = distToP <= effSight && Math.abs(angleDiff(g.yaw, angToP)) <= g.fov * 0.5;
      const canSee = (inCone || (distToP < 3.4 && !this.player.inGrass)) && hasLOS(g.x, g.z, this.player.x, this.player.z);

      if (g.burnTimer > 0) {
        g.burnTimer -= dt;
        if (Math.random() < 0.4) {
          this.spawnParticle(g.x, terrainHeightAt(g.x, g.z) + 1.0, g.z, (Math.random() - 0.5) * 1.4, 2.2, (Math.random() - 0.5) * 1.4, 0xff7b29, 0.28);
        }
        if (Math.random() < dt * 3.0) {
          this.damageGuard(g, 7, false, false);
          if (g.hp <= 0) continue;
        }
      }

      if (canSee) {
        const gain = (distToP < 8 ? 135 : 72) * (this.player.inGrass && this.player.crouched ? 0.45 : 1);
        g.suspicion = Math.min(100, g.suspicion + gain * dt);
        g.targetX = this.player.x;
        g.targetZ = this.player.z;

        if (g.suspicion >= 100) {
          if (g.ai !== 'COMBAT' && g.ai !== 'RUN_TO_ALARM') {
            soundEngine.speakLine(`${g.tier} ${g.role}`, 'Contact! Hostile spotted!', 0.9, 1.08);
          }
          const myOp = OUTPOSTS.find((o) => o.id === g.outpostId) ?? OUTPOSTS[0];
          const dAlarm = Math.hypot(myOp.alarmX - g.x, myOp.alarmZ - g.z);
          if (!this.outpostAlarmsCut.has(myOp.id) && !someoneRunningAlarm && this.mission.escalationTier < 4 && (g.role === 'officer' || dAlarm < 30)) {
            g.ai = 'RUN_TO_ALARM';
            someoneRunningAlarm = true;
          } else if (g.ai !== 'RUN_TO_ALARM') {
            g.ai = 'COMBAT';
          }
        } else if (g.suspicion >= 30 && g.ai === 'PATROL') {
          g.ai = 'SUSPICIOUS';
          g.investigateTimer = 4.5;
        }
      } else {
        g.suspicion = Math.max(0, g.suspicion - 18 * dt);
      }

      if (g.ai === 'COMBAT' || g.ai === 'RUN_TO_ALARM') anyCombat = true;
      else if (g.ai === 'SUSPICIOUS' || g.ai === 'INVESTIGATE' || g.ai === 'SEARCH') anySuspicious = true;

      // Medic revives nearby downed allies when in combat
      if (g.role === 'medic' && g.reviveCd <= 0 && (g.ai === 'COMBAT' || g.ai === 'ALERT')) {
        const downed = this.guards.find((o) => o.ai === 'NEUTRALIZED' && !o.nonLethal && Math.hypot(o.x - g.x, o.z - g.z) < 6.5);
        if (downed) {
          g.reviveCd = 14;
          downed.ai = 'COMBAT';
          downed.hp = Math.round(downed.maxHp * 0.5);
          downed.mesh.rotation.set(0, downed.yaw, 0);
          downed.coneMesh.visible = true;
          soundEngine.speakLine('Medic', 'Patching you up, stay in the fight!', 1.05, 1.06);
        }
      }

      if (g.ai === 'PATROL') {
        const [wx, wz] = g.waypoints[g.wpIdx];
        if (Math.hypot(wx - g.x, wz - g.z) < 0.8) {
          g.wpIdx = (g.wpIdx + 1) % g.waypoints.length;
        } else {
          const ang = Math.atan2(wx - g.x, wz - g.z);
          g.yaw = ang;
          g.x += Math.sin(ang) * g.speed * dt;
          g.z += Math.cos(ang) * g.speed * dt;
        }
        g.coneMat.color.setHex(0xe5c86b);
        g.coneMat.opacity = 0.14;
      } else if (g.ai === 'SUSPICIOUS' || g.ai === 'INVESTIGATE' || g.ai === 'SEARCH') {
        const dT = Math.hypot(g.targetX - g.x, g.targetZ - g.z);
        if (dT > 1.2) {
          const ang = Math.atan2(g.targetX - g.x, g.targetZ - g.z);
          g.yaw = ang;
          g.x += Math.sin(ang) * (g.speed * 1.1) * dt;
          g.z += Math.cos(ang) * (g.speed * 1.1) * dt;
        } else {
          g.yaw += 1.4 * dt;
          g.investigateTimer -= dt;
          if (g.investigateTimer <= 0 && g.suspicion < 24) g.ai = 'PATROL';
        }
        g.coneMat.color.setHex(0xe5a93c);
        g.coneMat.opacity = 0.24;
      } else if (g.ai === 'RUN_TO_ALARM') {
        const myOp = OUTPOSTS.find((o) => o.id === g.outpostId) ?? OUTPOSTS[0];
        if (this.outpostAlarmsCut.has(myOp.id)) {
          g.ai = 'COMBAT';
        } else {
          const ax = myOp.alarmX;
          const az = myOp.alarmZ;
          if (Math.hypot(ax - g.x, az - g.z) > 1.4) {
            const ang = Math.atan2(ax - g.x, az - g.z);
            g.yaw = ang;
            g.x += Math.sin(ang) * g.chaseSpeed * dt;
            g.z += Math.cos(ang) * g.chaseSpeed * dt;
          } else {
            g.alarmWait += dt;
            if (g.alarmWait >= 1.1) {
              g.alarmWait = 0;
              g.ai = 'COMBAT';
              this.triggerEscalation();
            }
          }
        }
        g.coneMat.color.setHex(0xd94a3d);
        g.coneMat.opacity = 0.28;
      } else if (g.ai === 'COMBAT' || g.ai === 'REGROUP') {
        if (canSee) {
          g.yaw = angToP;
          if (distToP > 11 && g.role !== 'sniper' && g.role !== 'mg_nest') {
            g.x += Math.sin(angToP) * g.chaseSpeed * dt;
            g.z += Math.cos(angToP) * g.chaseSpeed * dt;
          } else if (distToP < 7 && g.role === 'sniper') {
            g.x -= Math.sin(angToP) * g.speed * dt;
            g.z -= Math.cos(angToP) * g.speed * dt;
          }

          // Enemy Grenade Throw when player takes cover
          if (g.grenadeCd <= 0 && distToP > 8 && distToP < 24 && Math.random() < 0.25) {
            g.grenadeCd = 16;
            soundEngine.speakLine(`${g.tier}`, 'Frag out!', 0.88, 1.1);
            const gMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), new THREE.MeshBasicMaterial({ color: 0x45583a }));
            gMesh.position.set(g.x, terrainHeightAt(g.x, g.z) + 1.4, g.z);
            this.dynamicGroup.add(gMesh);
            this.flyingThrowables.push({ kind: 'grenade', mesh: gMesh, sx: g.x, sz: g.z, tx: this.player.x, tz: this.player.z, t: 0, dur: 1.05 });
          }

          if (g.shootCd <= 0) {
            g.shootCd = g.role === 'mg_nest' ? 0.32 : g.tier === 'PARAMILITARY' || g.tier === 'ARMY' ? 0.62 : 0.92;
            const spread = (Math.random() - 0.5) * 0.09;
            const gy = terrainHeightAt(g.x, g.z) + 1.25;
            _v1.set(this.player.x - g.x, this.player.camY - 0.2 - gy, this.player.z - g.z).normalize();
            this.spawnPooledProjectile({
              x: g.x + _v1.x * 0.6,
              y: gy,
              z: g.z + _v1.z * 0.6,
              vx: (_v1.x + spread) * 44,
              vy: _v1.y * 44,
              vz: (_v1.z - spread) * 44,
              drop: 1.5,
              penetration: 0,
              fromPlayer: false,
              isBowArrow: false,
              dmg: g.dmg,
              life: 1.5,
              color: 0xff6b57,
            });
            // Enemy muzzle flash spark + real gunshot audio
            this.spawnParticle(g.x + _v1.x * 0.75, gy + 0.06, g.z + _v1.z * 0.75, _v1.x * 3, 0.5, _v1.z * 3, 0xffc65c, 0.08);
            soundEngine.playWeaponFire('ak', false);
          }
        } else {
          const dT = Math.hypot(g.targetX - g.x, g.targetZ - g.z);
          if (dT > 1.4) {
            const ang = Math.atan2(g.targetX - g.x, g.targetZ - g.z);
            g.yaw = ang;
            g.x += Math.sin(ang) * g.chaseSpeed * dt;
            g.z += Math.cos(ang) * g.chaseSpeed * dt;
          } else if (g.suspicion <= 5) {
            g.ai = 'SEARCH';
            g.investigateTimer = 4.0;
          }
        }
        g.coneMat.color.setHex(0xd94a3d);
        g.coneMat.opacity = 0.26;
      }

      const prevX = g.x;
      const prevZ = g.z;
      for (const box of COLLIDER_BOXES) resolveCircleBox(g, 0.5, box);
      const movedDist = Math.hypot(g.x - prevX, g.z - prevZ);
      g.mesh.position.set(g.x, terrainHeightAt(g.x, g.z), g.z);
      g.mesh.rotation.y = g.yaw;

      const moving = g.ai === 'PATROL' || g.ai === 'RUN_TO_ALARM' || movedDist > 0.001;
      if (moving) {
        g.walkCycle += dt * (g.ai === 'PATROL' ? 6.5 : 10.2);
        const swing = Math.sin(g.walkCycle) * 0.42;
        g.leftLeg.rotation.x = swing;
        g.rightLeg.rotation.x = -swing;
      } else {
        g.leftLeg.rotation.x = THREE.MathUtils.damp(g.leftLeg.rotation.x, 0, 10, dt);
        g.rightLeg.rotation.x = THREE.MathUtils.damp(g.rightLeg.rotation.x, 0, 10, dt);
      }

      const visScale = g.sight * (this.player.inGrass && this.player.crouched ? 0.52 : 1.0);
      g.coneMesh.scale.set(visScale, 1, visScale);
    }

    // Dynamic Adaptive Music Switch
    soundEngine.setMusicMood(anyCombat ? 'combat' : anySuspicious ? 'tension' : 'calm');

    // Hold-Out / Survival Waves loop
    if (this.mode === 'survival' || (this.mode === 'mission' && this.missionType === 'holdout_defense')) {
      const aliveCount = this.guards.filter((g) => g.ai !== 'NEUTRALIZED').length;
      if (aliveCount === 0) {
        if (this.mission.waveTimer <= 0) {
          this.mission.waveTimer = 4.5;
          this.awardScore(140, `WAVE ${this.mission.wave} CLEARED`);
          this.player.armor = Math.min(this.player.maxArmor, this.player.armor + 35);
          this.weaponInv.carbine.reserve += 30;
          this.weaponInv.shotgun.reserve += 8;
          if (this.mode === 'mission' && this.mission.wave >= 3) {
            if (this.player.hp >= 40) this.mission.optionalDone = true;
            this.completeMission();
            return;
          }
          this.showToast(`Wave ${this.mission.wave} Cleared! Next wave in 4.5s`);
        } else {
          this.mission.waveTimer -= dt;
          if (this.mission.waveTimer <= 0) {
            this.mission.wave++;
            this.spawnSurvivalWave(this.mission.wave);
            soundEngine.playAlarmSiren();
          }
        }
      }
    }

    // Moving Highway Convoy Truck Simulation
    if (this.convoyTruck && !this.convoyTruck.destroyed) {
      this.convoyTruck.x += this.convoyTruck.dir * 6.8 * dt;
      if (this.convoyTruck.x < -44) {
        this.convoyTruck.dir = 1;
        this.convoyTruck.group.rotation.y = -Math.PI / 2;
      } else if (this.convoyTruck.x > 44) {
        this.convoyTruck.dir = -1;
        this.convoyTruck.group.rotation.y = Math.PI / 2;
      }
      this.convoyTruck.group.position.set(this.convoyTruck.x, terrainHeightAt(this.convoyTruck.x, this.convoyTruck.z), this.convoyTruck.z);
    }

    // Physical Escort Companion AI
    if (this.escortNpc) {
      const targetX = this.player.x - Math.sin(this.player.yaw) * -2.6;
      const targetZ = this.player.z - Math.cos(this.player.yaw) * -2.6;
      const dx = targetX - this.escortNpc.x;
      const dz = targetZ - this.escortNpc.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.1) {
        const ang = Math.atan2(dx, dz);
        const step = Math.min(dist, 5.6 * dt);
        this.escortNpc.x += Math.sin(ang) * step;
        this.escortNpc.z += Math.cos(ang) * step;
        this.escortNpc.mesh.rotation.y = ang;
      }
      this.escortNpc.mesh.position.set(this.escortNpc.x, terrainHeightAt(this.escortNpc.x, this.escortNpc.z), this.escortNpc.z);

      for (const g of this.guards) {
        if (g.ai === 'COMBAT' && Math.hypot(g.x - this.escortNpc.x, g.z - this.escortNpc.z) < 12 && Math.random() < dt * 0.45) {
          this.escortNpc.hp = Math.max(0, this.escortNpc.hp - 5);
          if (this.escortNpc.hp <= 0) {
            this.showToast(`${this.escortNpc.name} was lost in crossfire!`);
            this.setPhase('gameover');
            return;
          }
        }
      }
    }

    for (const fl of this.outpostFlags.values()) {
      fl.flagMesh.rotation.y = Math.sin(this.mission.timeElapsed * 4.2) * 0.14;
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private applyPlayerDamage(dmg: number, srcX: number, srcZ: number): void {
    let dmgLeft = dmg;
    if (this.player.armor > 0) {
      const absorbed = Math.min(this.player.armor, Math.ceil(dmg * 0.65));
      this.player.armor = Math.max(0, this.player.armor - absorbed);
      dmgLeft -= absorbed;
    }
    this.player.hp = Math.max(0, this.player.hp - dmgLeft);
    this.cameraShake = 0.095;
    const angToSrc = Math.atan2(srcX - this.player.x, srcZ - this.player.z);
    const rel = angleDiff(this.player.yaw + Math.PI, angToSrc);
    this.damageDirectionDeg = (rel * 180) / Math.PI;
    this.damageDirTimer = 0.85;
    soundEngine.playTone(110, 0.12, 'square', 0.1);
    if (this.player.hp <= 0) {
      this.setPhase('gameover');
    }
  }

  private projectMarker(
    id: string,
    wx: number,
    wy: number,
    wz: number,
    label: string,
    sublabel: string,
    kind: TaggedMarker['kind'],
    aiState?: GuardAIState
  ): TaggedMarker {
    _proj.set(wx, wy, wz);
    const distance = Math.round(Math.hypot(wx - this.player.x, wz - this.player.z));
    _proj.project(this.camera);
    const visible = _proj.z < 1 && _proj.x >= -0.95 && _proj.x <= 0.95 && _proj.y >= -0.95 && _proj.y <= 0.95;
    return {
      id,
      label,
      sublabel,
      kind,
      aiState,
      x: ((_proj.x + 1) * 0.5) * 100,
      y: ((1 - _proj.y) * 0.5) * 100,
      distance,
      visible,
    };
  }

  public getHudSnapshot(): HudSnapshot {
    let stealthStatus: StealthStatus = this.player.prone
      ? 'PRONE'
      : this.player.crouched
        ? 'CROUCHED'
        : 'EXPOSED';
    if (this.player.inGrass && (this.player.crouched || this.player.prone)) stealthStatus = 'HIDDEN';

    for (const g of this.guards) {
      if (g.ai === 'COMBAT' || g.ai === 'RUN_TO_ALARM') {
        stealthStatus = 'COMBAT';
        break;
      }
      if (g.ai === 'SUSPICIOUS' || g.ai === 'INVESTIGATE') {
        stealthStatus = 'SUSPICIOUS';
      }
    }

    const nearby = this.findNearbyAction();
    const taggedMarkers: TaggedMarker[] = [];
    const radarBlips: RadarBlip[] = [];
    const uavActive = this.mission.uavTimer > 0;

    if (this.phase === 'playing') {
      for (const g of this.guards) {
        if (g.ai === 'NEUTRALIZED') continue;
        const dist = Math.hypot(g.x - this.player.x, g.z - this.player.z);
        const alert = g.ai === 'COMBAT' || g.ai === 'RUN_TO_ALARM';
        const susp = g.ai === 'SUSPICIOUS' || g.ai === 'INVESTIGATE' || g.ai === 'SEARCH';
        if ((g.tagged || uavActive || this.player.reconActive || susp || alert) && dist < 85) {
          taggedMarkers.push(
            this.projectMarker(
              g.id,
              g.x,
              terrainHeightAt(g.x, g.z) + 2.35,
              g.z,
              alert ? '!' : susp ? '?' : `${g.tier}`,
              g.role,
              'guard',
              g.ai
            )
          );
        }
        if (uavActive || this.mode === 'survival' || alert || susp || g.tagged || dist < 24) {
          radarBlips.push({ x: g.x, z: g.z, kind: 'guard', alert, suspicious: susp });
        }
      }

      for (const drop of this.lootDrops) radarBlips.push({ x: drop.x, z: drop.z, kind: 'drop' });
      for (const v of this.vehicles) radarBlips.push({ x: v.x, z: v.z, kind: 'vehicle' });
      for (const w of this.wildlife) {
        if (w.hp > 0 && (w.kind === 'boar' || w.kind === 'wolf')) {
          radarBlips.push({ x: w.x, z: w.z, kind: 'wildlife' });
        }
      }
      radarBlips.push({ x: INTERACT_NODES.ngoSafeHouse.x, z: INTERACT_NODES.ngoSafeHouse.z, kind: 'safehouse' });
      for (const op of OUTPOSTS) {
        if (!this.liberatedOutposts.has(op.id)) radarBlips.push({ x: op.x, z: op.z, kind: 'outpost' });
      }
      for (const mn of this.missionNodes) {
        if (!mn.done) {
          taggedMarkers.push(this.projectMarker(mn.id, mn.x, terrainHeightAt(mn.x, mn.z) + 2.2, mn.z, 'OBJECTIVE', mn.label, 'mission'));
          radarBlips.push({ x: mn.x, z: mn.z, kind: 'mission' });
        }
      }
      if (this.convoyTruck && !this.convoyTruck.destroyed) {
        taggedMarkers.push(
          this.projectMarker(
            'convoy-truck',
            this.convoyTruck.x,
            terrainHeightAt(this.convoyTruck.x, this.convoyTruck.z) + 3.0,
            this.convoyTruck.z,
            `CONVOY (${this.convoyTruck.hp} HP)`,
            'Destroy Tanker Truck',
            'freight'
          )
        );
        radarBlips.push({ x: this.convoyTruck.x, z: this.convoyTruck.z, kind: 'freight' });
      }
    }

    const floatingDamages: FloatingDamage[] = this.settings.damageNumbers
      ? this.damagePops
          .map((dp) => {
            _proj.set(dp.wx, dp.wy, dp.wz).project(this.camera);
            return {
              id: dp.id,
              x: ((_proj.x + 1) * 0.5) * 100,
              y: ((1 - _proj.y) * 0.5) * 100,
              text: dp.text,
              crit: dp.crit,
              z: _proj.z,
            };
          })
          .filter((d) => d.z < 1)
          .map(({ id, x, y, text, crit }) => ({ id, x, y, text, crit }))
      : [];

    const activeSpec = WEAPON_SPECS[this.player.weaponId];
    const activeInv = this.weaponInv[this.player.weaponId];
    const briefing = MISSION_BRIEFINGS.find((b) => b.id === this.missionType) ?? MISSION_BRIEFINGS[0];

    const posture: PostureType = this.player.activeVehicle
      ? 'vehicle'
      : this.player.inWater
        ? 'swim'
        : this.player.prone
          ? 'prone'
          : this.player.crouched
            ? 'crouch'
            : 'stand';

    let activeParticles = 0;
    for (const p of this.particlePool) if (p.active) activeParticles++;
    let activeProjs = 0;
    for (const p of this.projectilePool) if (p.active) activeProjs++;

    return {
      mode: this.mode,
      missionType: this.missionType,
      missionTitle: this.mode === 'survival' ? 'Survival Waves' : this.mode === 'checkpoint' ? 'Checkpoint Ops' : briefing.title,
      missionObjectiveText: this.mission.objectiveText,
      optionalObjectiveText: briefing.optionalObjective,
      optionalObjectiveDone: this.mission.optionalDone,
      missionTimer: Math.max(0, Math.ceil(this.mission.missionTimer)),
      hp: Math.round(this.player.hp),
      maxHp: this.player.maxHp,
      armor: Math.round(this.player.armor),
      maxArmor: this.player.maxArmor,
      stamina: Math.round(this.player.stamina),
      posture,
      vehicleKind: this.player.activeVehicle?.kind ?? null,
      vehicleSpeed: Math.round(Math.abs(this.player.activeVehicle?.speed ?? 0) * 3.6),
      stealthStatus,
      crouched: this.player.crouched,
      prone: this.player.prone,
      sprinting: this.player.sprinting,
      inGrass: this.player.inGrass,
      inWater: this.player.inWater,
      reconActive: this.player.reconActive,
      adsActive: this.player.adsActive,
      slowMoActive: this.slowMoTimer > 0,
      weaponId: this.player.weaponId,
      weaponMode: this.player.weaponId === 'sidearm' ? 'dart' : 'rifle',
      magAmmo: activeInv.mag,
      magSize: Math.round(activeSpec.magSize * (this.attachments.extmag ? 1.4 : 1)),
      reserveAmmo: activeInv.reserve,
      reloading: this.player.reloading,
      weaponJam: this.player.weaponJam,
      throwableId: this.throwableId,
      throwableCounts: { ...this.throwableCounts },
      attachments: { ...this.attachments },
      ammo: this.weaponInv.carbine.mag + this.weaponInv.carbine.reserve,
      suppressedDarts: this.weaponInv.sidearm.mag + this.weaponInv.sidearm.reserve,
      rocks: this.throwableCounts.rock,
      medkits: this.player.medkits,
      scrap: this.player.scrap,
      herbs: this.player.herbs,
      hides: this.player.hides,
      rupees: this.player.rupees,
      xp: this.player.xp,
      level: this.player.level,
      skillPoints: this.player.skillPoints,
      skills: { ...this.skills },
      pouchLevel: this.player.pouchLevel,
      factions: { ...this.factions },
      escalationTier: this.mission.escalationTier,
      alarmCut: this.mission.alarmCut,
      truckSabotaged: this.mission.truckSabotaged,
      postCaptured: this.mission.postCaptured,
      outpostsLiberated: this.liberatedOutposts.size,
      totalOutposts: OUTPOSTS.length,
      outpostStatuses: OUTPOSTS.map((op) => ({
        id: op.id,
        name: op.name,
        x: op.x,
        z: op.z,
        liberated: this.liberatedOutposts.has(op.id),
        alarmCut: this.outpostAlarmsCut.has(op.id),
      })),
      towersSynced: this.syncedTowers.size,
      totalTowers: RADIO_TOWERS.length,
      aliveGuards: this.guards.filter((g) => g.ai !== 'NEUTRALIZED').length,
      totalGuards: this.guards.length,
      escortNpc: this.escortNpc
        ? {
            name: this.escortNpc.name,
            hp: Math.round(this.escortNpc.hp),
            maxHp: this.escortNpc.maxHp,
            dist: Math.round(Math.hypot(this.escortNpc.x - this.player.x, this.escortNpc.z - this.player.z)),
          }
        : null,
      activePrompt: nearby?.label ?? null,
      activeActionType: nearby?.type ?? null,
      toastMessage: this.toastMessage,
      feedEvent: this.feedEvent,
      subtitle: this.subtitle,
      hitmarker: this.hitmarker,
      damageDirectionDeg: this.damageDirectionDeg,
      taggedMarkers,
      floatingDamages,
      radarBlips,
      takedowns: this.mission.takedowns,
      kills: this.mission.kills,
      score: this.mission.score,
      wave: this.mission.wave,
      waveTimer: Math.max(0, Math.ceil(this.mission.waveTimer)),
      comboCount: this.mission.comboCount,
      uavReady: this.mission.uavReady,
      uavActive,
      rocksUsed: this.mission.rocksUsed,
      shotsFired: this.mission.shotsFired,
      timeElapsed: Math.floor(this.mission.timeElapsed),
      timeOfDayLabel: this.timeOfDay > 0.6 && this.timeOfDay < 0.8 ? 'Golden Hour' : this.weatherState === 'Night Watch' ? 'Night' : 'Daylight',
      weatherLabel: this.weatherState,
      villagerTrust: this.factions.villagers,
      pointerLocked: this.pointerLocked,
      playerYaw: this.player.yaw,
      playerX: this.player.x,
      playerZ: this.player.z,
      debugStats: {
        fps: Math.round(this.fpsAvg),
        entities: this.guards.length + this.wildlife.length + this.vehicles.length,
        projectiles: activeProjs,
        particles: activeParticles,
        activeOutposts: OUTPOSTS.length - this.liberatedOutposts.size,
        effectiveQuality: this.quality,
      },
    };
  }

  public saveProgressToStorage(): void {
    try {
      const payload: SaveSlotData = {
        version: 2,
        savedAt: new Date().toLocaleTimeString(),
        rupees: this.player.rupees,
        xp: this.player.xp,
        level: this.player.level,
        skillPoints: this.player.skillPoints,
        pouchLevel: this.player.pouchLevel,
        skills: { ...this.skills },
        attachments: { ...this.attachments },
        factions: { ...this.factions },
        liberatedOutposts: Array.from(this.liberatedOutposts),
        syncedTowers: Array.from(this.syncedTowers),
        completedMissions: Array.from(this.completedMissions),
        collectedNotes: Array.from(this.collectedNotes),
        highScore: this.mission.highScore,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }

  public loadProgressFromStorage(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw) as SaveSlotData;
      this.player.rupees = data.rupees ?? 350;
      this.player.xp = data.xp ?? 0;
      this.player.level = data.level ?? 1;
      this.player.skillPoints = data.skillPoints ?? 1;
      this.player.pouchLevel = data.pouchLevel ?? 1;
      if (data.skills) this.skills = { ...this.skills, ...data.skills };
      if (data.attachments) this.attachments = { ...this.attachments, ...data.attachments };
      if (data.factions) this.factions = { ...this.factions, ...data.factions };
      this.liberatedOutposts = new Set(data.liberatedOutposts ?? []);
      this.syncedTowers = new Set(data.syncedTowers ?? []);
      this.completedMissions = new Set(data.completedMissions ?? []);
      this.collectedNotes = new Set(data.collectedNotes ?? []);
      this.mission.highScore = data.highScore ?? 0;
      return true;
    } catch {
      return false;
    }
  }

  private emitHud(): void {
    this.onHudUpdate(this.getHudSnapshot());
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    this.keys[e.code] = true;
    if (this.phase !== 'playing') return;

    if (e.code === 'Digit1') this.selectWeapon('carbine');
    if (e.code === 'Digit2') this.selectWeapon('ak');
    if (e.code === 'Digit3') this.selectWeapon('shotgun');
    if (e.code === 'Digit4') this.selectWeapon('sniper');
    if (e.code === 'Digit5') this.selectWeapon('flamethrower');
    if (e.code === 'Digit6') this.selectWeapon('launcher');
    if (e.code === 'Digit7') this.selectWeapon('sidearm');
    if (e.code === 'Digit8') this.selectWeapon('bow');
    if (e.code === 'Digit9') this.selectWeapon('machete');
    if (e.code === 'KeyC') this.toggleCrouch();
    if (e.code === 'KeyZ') this.toggleProne();
    if (e.code === 'KeyB') this.toggleRecon();
    if (e.code === 'KeyR') this.reloadWeapon();
    if (e.code === 'KeyI') this.inspectWeapon();
    if (e.code === 'KeyV') this.triggerUav();
    if (e.code === 'KeyT') this.cycleThrowable();
    if (e.code === 'KeyF') this.toggleWeaponMode();
    if (e.code === 'KeyH') this.useMedkit();
    if (e.code === 'KeyQ') this.throwRock();
    if (e.code === 'KeyE') this.performContextAction();
    if (e.code === 'Space') {
      e.preventDefault();
      this.jump();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onBlur = () => {
    this.keys = {};
    this.touchMove = { x: 0, y: 0 };
    this.firingHeld = false;
    this.adsHeld = false;
    this.player.adsActive = false;
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      this.firingHeld = false;
      this.adsHeld = false;
      this.player.adsActive = false;
    }
    this.emitHud();
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (this.pointerLocked) this.addLookDelta(e.movementX, e.movementY);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing' || e.target !== this.renderer.domElement) return;
    if (!this.pointerLocked) this.requestPointerLock();
    else if (e.button === 0) this.setFiring(true);
    else if (e.button === 2) this.setAds(true);
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.setFiring(false);
    else if (e.button === 2) this.setAds(false);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private onContextRestored = () => {
    this.scheduleNextFrame();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopAmbientRain();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.mats.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
