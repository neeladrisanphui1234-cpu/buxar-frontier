import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Car,
  Compass,
  FolderKanban,
  Map as MapIcon,
  MapPin,
  Pause,
  Play,
  Radar,
  RotateCcw,
  Save,
  Settings,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Swords,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { BuxarEngine } from './game/BuxarEngine';
import { MISSION_BRIEFINGS, OUTPOSTS } from './game/BuxarWorldConfig';
import { MobileTouchOverlay } from './components/MobileTouchOverlay';
import { StudioDrawer } from './components/StudioDrawer';
import { TacticalRadar } from './components/TacticalRadar';
import { soundEngine } from './services/audioSynth';
import {
  AttachmentId,
  EffectiveQuality,
  FactionId,
  FieldDossierNote,
  GameMode,
  GamePhase,
  GameSettings,
  HudSnapshot,
  MissionType,
  QualityMode,
  SkillId,
  WeaponId,
} from './types/game';

const DOSSIER_STORAGE_KEY = 'buxar_frontier_dossiers_v1';

const DEFAULT_DOSSIERS: FieldDossierNote[] = [
  {
    id: 'seed-1',
    title: 'Sister & Journalist Nexus Brief',
    category: 'Lore',
    body: 'Dr. Ananya runs the southwest NGO clinic under supply blockade while journalist Kabir uncovered forged highway passes linking SPO guards to adulterated drug trials.',
    updatedAt: 'Sector 01 Briefing',
  },
  {
    id: 'seed-2',
    title: 'Frontier Operations Guide',
    category: 'Dev Note',
    body: '8 story missions, 5 liberatable outposts, 9 weapons (including DLQ-33 Sniper, M2 Flamethrower & RPG-7), stealth takedowns, throwables, vehicles, wildlife, and localStorage saves.',
    updatedAt: 'Production Build',
  },
];

const INITIAL_HUD: HudSnapshot = {
  mode: 'mission',
  missionType: 'supply_run',
  missionTitle: 'Supply Run',
  missionObjectiveText: 'Hijack Freight Vehicle → NGO Medical Camp',
  optionalObjectiveText: 'Cut the Checkpost Alarm before taking the wheel',
  optionalObjectiveDone: false,
  missionTimer: 210,
  hp: 100,
  maxHp: 100,
  armor: 100,
  maxArmor: 100,
  stamina: 100,
  posture: 'stand',
  vehicleKind: null,
  vehicleSpeed: 0,
  stealthStatus: 'HIDDEN',
  crouched: false,
  prone: false,
  sprinting: false,
  inGrass: true,
  inWater: false,
  reconActive: false,
  adsActive: false,
  slowMoActive: false,
  weaponId: 'carbine',
  weaponMode: 'rifle',
  magAmmo: 30,
  magSize: 30,
  reserveAmmo: 120,
  reloading: false,
  weaponJam: false,
  throwableId: 'rock',
  throwableCounts: { rock: 6, noisemaker: 2, grenade: 2, molotov: 2 },
  attachments: { suppressor: false, scope: false, extmag: false, grip: false },
  ammo: 150,
  suppressedDarts: 60,
  rocks: 6,
  medkits: 2,
  scrap: 3,
  herbs: 2,
  hides: 0,
  rupees: 350,
  xp: 0,
  level: 1,
  skillPoints: 1,
  skills: {
    ghost_step: false,
    quick_hands: false,
    field_surgeon: false,
    scavenger: false,
    steady_aim: false,
    armor_smith: false,
  },
  pouchLevel: 1,
  factions: {
    villagers: 25,
    spo: -30,
    police: -10,
    paramilitary: -20,
    naxal: 0,
    syndicate: -40,
  },
  escalationTier: 1,
  alarmCut: false,
  truckSabotaged: false,
  postCaptured: false,
  outpostsLiberated: 0,
  totalOutposts: 5,
  outpostStatuses: [],
  towersSynced: 0,
  totalTowers: 2,
  aliveGuards: 29,
  totalGuards: 29,
  escortNpc: null,
  activePrompt: null,
  activeActionType: null,
  toastMessage: null,
  feedEvent: null,
  subtitle: null,
  hitmarker: 'none',
  damageDirectionDeg: null,
  taggedMarkers: [],
  floatingDamages: [],
  radarBlips: [],
  takedowns: 0,
  kills: 0,
  score: 0,
  wave: 1,
  waveTimer: 0,
  comboCount: 0,
  uavReady: false,
  uavActive: false,
  rocksUsed: 0,
  shotsFired: 0,
  timeElapsed: 0,
  timeOfDayLabel: 'Golden Hour',
  weatherLabel: 'Golden Mist',
  villagerTrust: 25,
  pointerLocked: false,
  playerYaw: -0.55,
  playerX: -23,
  playerZ: 21,
  debugStats: {
    fps: 60,
    entities: 0,
    projectiles: 0,
    particles: 0,
    activeOutposts: 5,
    effectiveQuality: 'desktop',
  },
};

const SKILL_META: { id: SkillId; name: string; desc: string }[] = [
  { id: 'ghost_step', name: 'Ghost Step', desc: 'Silent crouch movement & lower detection speed' },
  { id: 'quick_hands', name: 'Quick Hands', desc: '38% faster reloads & smoother jam clearing' },
  { id: 'field_surgeon', name: 'Field Surgeon', desc: 'Trauma Kits restore +65 HP instead of +45' },
  { id: 'scavenger', name: 'Scavenger', desc: 'Extra Rupees & scrap from crates and takedowns' },
  { id: 'steady_aim', name: 'Steady Aim', desc: '28% tighter hip/ADS spread across all guns' },
  { id: 'armor_smith', name: 'Armor Smith', desc: 'Max HP & Armor raised permanently to 120' },
];

const ATTACHMENT_META: { id: AttachmentId; name: string; cost: number; desc: string }[] = [
  { id: 'suppressor', name: 'Tactical Suppressor', cost: 220, desc: 'Silences M4 Carbine & reduces muzzle flash' },
  { id: 'scope', name: '2x Reflex Optic', cost: 260, desc: 'Sharper ADS magnification & range clarity' },
  { id: 'extmag', name: 'Extended Magazine', cost: 240, desc: '+40% magazine capacity on all firearms' },
  { id: 'grip', name: 'Angled Foregrip', cost: 200, desc: '-25% weapon recoil & tighter burst control' },
];

const FACTION_LABELS: { id: FactionId; name: string }[] = [
  { id: 'villagers', name: 'Buxar Villagers & NGO' },
  { id: 'spo', name: 'Rogue SPO Militia' },
  { id: 'police', name: 'Border Police QRT' },
  { id: 'paramilitary', name: 'Paramilitary Forces' },
  { id: 'naxal', name: 'Forest Ridge Cells' },
  { id: 'syndicate', name: 'Quarry Smugglers' },
];

const DESKTOP_WEAPONS: { id: WeaponId; key: string; name: string }[] = [
  { id: 'carbine', key: '1', name: 'M4' },
  { id: 'ak', key: '2', name: 'AK-47' },
  { id: 'shotgun', key: '3', name: 'BY15' },
  { id: 'sniper', key: '4', name: 'DLQ-33' },
  { id: 'flamethrower', key: '5', name: 'Flame' },
  { id: 'launcher', key: '6', name: 'RPG-7' },
  { id: 'sidearm', key: '7', name: 'Silenced' },
  { id: 'bow', key: '8', name: 'Bow' },
  { id: 'machete', key: '9', name: 'Machete' },
];

function detectIsMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarse || window.innerWidth < 900;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BuxarEngine | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [gameMode, setGameMode] = useState<GameMode>('mission');
  const [selectedMission, setSelectedMission] = useState<MissionType>('supply_run');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [isMobileDevice, setIsMobileDevice] = useState<boolean>(() => detectIsMobileViewport());
  const [touchOverride, setTouchOverride] = useState<'auto' | 'on' | 'off'>('auto');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [opsOpen, setOpsOpen] = useState(false);
  const [opsTab, setOpsTab] = useState<'craft' | 'armory' | 'skills' | 'map'>('craft');
  const [mapOpen, setMapOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [muted, setMuted] = useState(false);
  const [missionMusicUrl, setMissionMusicUrl] = useState<string | null>(null);

  const [settings, setSettings] = useState<GameSettings>({
    sensitivity: 1.0,
    volume: 1.0,
    leftHanded: false,
    clawFire: false,
    damageNumbers: true,
    quality: 'auto',
  });

  const [dossiers, setDossiers] = useState<FieldDossierNote[]>(() => {
    try {
      const saved = localStorage.getItem(DOSSIER_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as FieldDossierNote[];
    } catch {
      // ignore
    }
    return DEFAULT_DOSSIERS;
  });

  const effectiveQuality: EffectiveQuality = useMemo(() => {
    if (settings.quality === 'mobile') return 'mobile';
    if (settings.quality === 'desktop') return 'desktop';
    return isMobileDevice ? 'mobile' : 'desktop';
  }, [settings.quality, isMobileDevice]);

  const showTouchControls = useMemo(() => {
    if (touchOverride === 'on') return true;
    if (touchOverride === 'off') return false;
    return isMobileDevice;
  }, [touchOverride, isMobileDevice]);

  useEffect(() => {
    const onResize = () => setIsMobileDevice(detectIsMobileViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(DOSSIER_STORAGE_KEY, JSON.stringify(dossiers));
    } catch {
      // ignore
    }
  }, [dossiers]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = new BuxarEngine(
      mount,
      effectiveQuality,
      (snapshot) => setHud(snapshot),
      (nextPhase) => setPhase(nextPhase)
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateGameSettings = (partial: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      engineRef.current?.updateSettings(next);
      return next;
    });
  };

  useEffect(() => {
    const el = musicAudioRef.current;
    if (!el) return;
    if (missionMusicUrl && !muted) {
      el.src = missionMusicUrl;
      el.volume = 0.35 * settings.volume;
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [missionMusicUrl, muted, settings.volume]);

  const handleDeploy = (modeOverride?: GameMode, missionOverride?: MissionType) => {
    const targetMode = modeOverride ?? gameMode;
    const targetMission = missionOverride ?? selectedMission;
    setGameMode(targetMode);
    setSelectedMission(targetMission);
    setOpsOpen(false);
    setSettingsOpen(false);
    setDrawerOpen(false);
    engineRef.current?.resetMission(true, targetMode, targetMission);
    if (!showTouchControls) {
      engineRef.current?.requestPointerLock();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'F3') {
        e.preventDefault();
        setShowDebug((d) => !d);
        return;
      }

      if (e.code === 'Tab') {
        e.preventDefault();
        setDrawerOpen((prev) => {
          const next = !prev;
          if (next && phase === 'playing') {
            engineRef.current?.setPhase('paused');
          }
          return next;
        });
        return;
      }

      if (e.code === 'KeyG' && phase === 'playing' && !drawerOpen && !settingsOpen) {
        setMapOpen(false);
        setOpsOpen((prev) => !prev);
      }

      if (e.code === 'KeyM' && phase === 'playing' && !drawerOpen && !settingsOpen) {
        setOpsOpen(false);
        setMapOpen((prev) => !prev);
      }

      if (e.code === 'Escape') {
        if (creditsOpen) {
          setCreditsOpen(false);
        } else if (drawerOpen) {
          setDrawerOpen(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (mapOpen) {
          setMapOpen(false);
        } else if (opsOpen) {
          setOpsOpen(false);
        } else if (phase === 'playing') {
          engineRef.current?.setPhase('paused');
        } else if (phase === 'paused') {
          engineRef.current?.setPhase('playing');
          if (!showTouchControls) engineRef.current?.requestPointerLock();
        }
      }

      if (phase === 'title' && e.code === 'Enter' && !drawerOpen && !settingsOpen && !creditsOpen) {
        e.preventDefault();
        handleDeploy();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, drawerOpen, opsOpen, mapOpen, settingsOpen, creditsOpen, showTouchControls, gameMode, selectedMission]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleSaveDebriefToDossier = () => {
    setDossiers((prev) => [
      {
        id: `debrief-${Date.now()}`,
        title: `Ops Log · ${hud.missionTitle}`,
        category: 'Mission Log',
        body: `Mode: ${hud.mode} (${hud.missionTitle})\nScore: ${hud.score} PTS | Level: ${hud.level} | Rupees: ₹${hud.rupees}\nTakedowns: ${hud.takedowns} | Eliminations: ${hud.kills}\nOutposts Liberated: ${hud.outpostsLiberated}/${hud.totalOutposts}`,
        updatedAt: new Date().toLocaleString(),
      },
      ...prev,
    ]);
    setDrawerOpen(true);
  };

  const escalationLabel =
    hud.mode === 'survival'
      ? `Wave ${hud.wave} · ${hud.aliveGuards} Hostiles`
      : hud.escalationTier === 4
        ? 'TIER 4 · ARMY WEATHER FRONT'
        : hud.escalationTier === 3
          ? 'Tier 3 · Paramilitary'
          : hud.escalationTier === 2
            ? 'Tier 2 · Police QRT'
            : 'Tier 1 · SPO Militia';

  const stealthColorClass =
    hud.stealthStatus === 'COMBAT'
      ? 'text-[#ff7b6b]'
      : hud.stealthStatus === 'SUSPICIOUS'
        ? 'text-[#f2c464]'
        : hud.stealthStatus === 'HIDDEN' || hud.stealthStatus === 'PRONE'
          ? 'text-[#7be39b]'
          : 'text-[#d4ddd6]';

  const spreadGap = hud.adsActive ? 5 : hud.sprinting ? 14 : hud.crouched || hud.prone ? 6 : 9;
  const activeBriefing = useMemo(
    () => MISSION_BRIEFINGS.find((b) => b.id === selectedMission) ?? MISSION_BRIEFINGS[0],
    [selectedMission]
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0e1310] select-none">
      {/* Isolated WebGL Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Hidden mission audio element */}
      <audio ref={musicAudioRef} loop className="hidden" />

      {/* Recon Binocular Vignette */}
      {phase === 'playing' && hud.reconActive && (
        <div className="pointer-events-none fixed inset-0 z-10 border-[14px] border-[#0a1214]/75">
          <div className="absolute inset-4 rounded-xl border border-[#58b8c9]/45" />
          <div className="absolute right-6 top-20 font-mono-tabular text-xs font-semibold tracking-wider text-[#58b8c9]">
            RECON OPTICS · 2.0X
          </div>
        </div>
      )}

      {/* DLQ-33 Sniper Optical Scope Overlay (6x Mil-Dot Reticle) */}
      {phase === 'playing' && hud.weaponId === 'sniper' && hud.adsActive && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <svg viewBox="0 0 400 400" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
            <defs>
              <mask id="sniper-aperture">
                <rect x="0" y="0" width="400" height="400" fill="white" />
                <circle cx="200" cy="200" r="142" fill="black" />
              </mask>
            </defs>
            <rect x="0" y="0" width="400" height="400" fill="#060908" fillOpacity="0.96" mask="url(#sniper-aperture)" />
            <circle cx="200" cy="200" r="142" fill="none" stroke="#1e2923" strokeWidth="4" />
            <line x1="58" y1="200" x2="342" y2="200" stroke="#0d110f" strokeWidth="1.2" />
            <line x1="200" y1="58" x2="200" y2="342" stroke="#0d110f" strokeWidth="1.2" />
            <line x1="190" y1="200" x2="210" y2="200" stroke="#ff5e52" strokeWidth="1.5" />
            <line x1="200" y1="190" x2="200" y2="210" stroke="#ff5e52" strokeWidth="1.5" />
            {[-48, -32, -16, 16, 32, 48].map((off) => (
              <g key={off}>
                <circle cx={200 + off} cy="200" r="1.4" fill="#18201c" />
                <circle cx="200" cy={200 + off} r="1.4" fill="#18201c" />
              </g>
            ))}
          </svg>
          <div className="font-mono-tabular absolute bottom-20 rounded bg-[#0c120e]/85 px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-[#e5a93c]">
            DLQ-33 · 6.0X OPTIC
          </div>
        </div>
      )}

      {/* Slow-Motion Stealth Indicator Border */}
      {phase === 'playing' && hud.slowMoActive && (
        <div className="pointer-events-none fixed inset-0 z-10 border-4 border-[#58b8c9]/50" />
      )}

      {/* Damage Direction Indicator Ring */}
      {phase === 'playing' && hud.damageDirectionDeg !== null && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div
            className="h-44 w-44 rounded-full border-t-4 border-[#ff4a3d]/90"
            style={{ transform: `rotate(${hud.damageDirectionDeg}deg)` }}
          />
        </div>
      )}

      {/* World-to-Screen Recon Markers & Floating Damage Numbers */}
      {phase === 'playing' && !hudHidden && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {hud.taggedMarkers
            .filter((m) => m.visible)
            .map((m) => {
              const isAlert = m.aiState === 'COMBAT' || m.aiState === 'RUN_TO_ALARM';
              const isSusp = m.aiState === 'SUSPICIOUS' || m.aiState === 'INVESTIGATE' || m.aiState === 'SEARCH';
              const color =
                m.kind === 'guard'
                  ? isAlert
                    ? 'text-[#ff786b] border-[#d94a3d]/80 bg-[#2a1311]/90'
                    : isSusp
                      ? 'text-[#ffe08a] border-[#e5a93c]/80 bg-[#2b2210]/90'
                      : 'text-[#9ee8f5] border-[#58b8c9]/75 bg-[#0f2429]/90'
                  : m.kind === 'mission'
                    ? 'text-[#ffe899] border-[#e5a93c] bg-[#2a210c]/92'
                    : 'text-[#d4f5dc] border-[#4fb36d]/75 bg-[#102418]/88';

              return (
                <div
                  key={m.id}
                  style={{ left: `${m.x}%`, top: `${m.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-full text-center"
                >
                  <div className={`rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${color}`}>
                    {m.label}
                  </div>
                  <div className="font-mono-tabular mt-0.5 text-[10px] font-medium text-[#e6ece7]/85 drop-shadow">
                    {m.distance}m
                  </div>
                </div>
              );
            })}

          {settings.damageNumbers &&
            hud.floatingDamages.map((fd) => (
              <div
                key={fd.id}
                style={{ left: `${fd.x}%`, top: `${fd.y}%` }}
                className={`font-mono-tabular absolute -translate-x-1/2 -translate-y-1/2 font-extrabold drop-shadow ${
                  fd.crit ? 'text-sm text-[#ff5447]' : 'text-xs text-[#ffe39c]'
                }`}
              >
                {fd.text}
              </div>
            ))}
        </div>
      )}

      {/* TITLE SCREEN */}
      {phase === 'title' && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto bg-gradient-to-r from-[#090e0b]/92 via-[#0d1310]/70 to-[#0a0f0c]/40 p-4 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tabular text-xs tracking-wider text-[#b6c4b9]">
              BUXAR FRONTIER · KARMANASHA AXIS · {effectiveQuality.toUpperCase()}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2f3d33] bg-[#121914]/92 px-3 text-xs font-semibold text-[#d3ddd5] hover:border-[#e5a93c]"
              >
                <Settings className="h-4 w-4" />
                Settings
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2f3d33] bg-[#121914]/92 px-3 text-xs font-semibold text-[#d3ddd5] hover:border-[#e5a93c]"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                {muted ? 'Muted' : 'Audio'}
              </button>
              <button
                type="button"
                onClick={() => setCreditsOpen(true)}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2f3d33] bg-[#121914]/92 px-3 text-xs font-semibold text-[#d3ddd5] hover:border-[#e5a93c]"
              >
                <BookOpen className="h-4 w-4" />
                Credits
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2f3d33] bg-[#121914]/92 px-3 text-xs font-semibold text-[#e5a93c] hover:border-[#e5a93c]"
              >
                <FolderKanban className="h-4 w-4" />
                Studio
              </button>
            </div>
          </div>

          <div className="my-auto grid max-w-5xl gap-5 py-4 lg:grid-cols-[1.1fr_1fr]">
            <div className="space-y-4">
              <svg viewBox="0 0 460 88" className="w-full max-w-[420px]" role="img" aria-label="Buxar Frontier">
                <path d="M4 16 L28 16 M4 16 L4 40" stroke="#e5a93c" strokeWidth="2.5" fill="none" />
                <path d="M4 72 L28 72 M4 72 L4 48" stroke="#4fb36d" strokeWidth="2" fill="none" opacity="0.7" />
                <text
                  x="18"
                  y="52"
                  fill="#f2f6f2"
                  fontFamily="'Barlow Condensed', sans-serif"
                  fontWeight="700"
                  fontSize="50"
                  letterSpacing="3"
                >
                  BUXAR FRONTIER
                </text>
                <text
                  x="20"
                  y="74"
                  fill="#e5a93c"
                  fontFamily="'JetBrains Mono', monospace"
                  fontSize="11.5"
                  letterSpacing="2"
                >
                  260M OPEN CORRIDOR · 8 MISSIONS · 9 WEAPONS
                </text>
              </svg>

              <p className="max-w-lg text-sm leading-relaxed text-[#cfd9d1]">
                Track forged passes, liberate 5 regional outposts, rescue Dr. Ananya&apos;s clinic supplies and journalist Kabir across riverine floodplains, rail spurs, and Sal forests.
              </p>

              {/* Mode Selector */}
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'mission', label: '8 Story Missions', icon: Award },
                    { id: 'checkpoint', label: 'Checkpoint Free', icon: Compass },
                    { id: 'survival', label: 'Survival Waves', icon: Swords },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setGameMode(m.id)}
                      className={`min-h-[48px] rounded-lg border p-2.5 text-left transition-colors ${
                        gameMode === m.id
                          ? 'border-[#e5a93c] bg-[#2a2212]/92 text-white'
                          : 'border-[#2f3d33] bg-[#121914]/88 text-[#9eb0a2] hover:border-[#4b6051]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#e5a93c]">
                        <Icon className="h-3.5 w-3.5" />
                        {m.label}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDeploy(gameMode, selectedMission)}
                  className="flex min-h-[48px] items-center gap-2 rounded-lg bg-[#e5a93c] px-6 text-sm font-bold text-[#141108] hover:bg-[#f1ba52]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {gameMode === 'mission'
                    ? `Deploy: ${activeBriefing.title}`
                    : gameMode === 'survival'
                      ? 'Start Survival Waves'
                      : 'Deploy Checkpoint Free-Roam'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ok = engineRef.current?.loadProgressFromStorage();
                    engineRef.current?.showToast(ok ? 'Loaded Saved Campaign!' : 'No Save Found Yet');
                  }}
                  className="flex min-h-[48px] items-center gap-1.5 rounded-lg border border-[#324337] bg-[#131c16] px-4 text-xs font-semibold text-[#dce5de] hover:border-[#4fb36d]"
                >
                  <Save className="h-4 w-4 text-[#4fb36d]" />
                  Load Save
                </button>
                {hud.toastMessage && (
                  <span className="rounded border border-[#4fb36d]/60 bg-[#122017] px-2.5 py-1 text-xs font-semibold text-[#b8f5ca]">
                    {hud.toastMessage}
                  </span>
                )}
              </div>
            </div>

            {/* 8-Mission Briefing Panel */}
            {gameMode === 'mission' && (
              <div className="rounded-xl border border-[#2f3d33] bg-[#101612]/92 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-[#e5a93c] uppercase">
                    Select Frontier Mission (8)
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#9cb0a1]">
                    Level {hud.level} · ₹{hud.rupees}
                  </span>
                </div>
                <div className="grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                  {MISSION_BRIEFINGS.map((b) => {
                    const active = selectedMission === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedMission(b.id)}
                        className={`rounded-lg border p-2 text-left transition-colors ${
                          active
                            ? 'border-[#e5a93c] bg-[#2a2212] text-white'
                            : 'border-[#253128] bg-[#141c17] text-[#a8b8ac] hover:border-[#415747]'
                        }`}
                      >
                        <div className="text-xs font-bold text-[#ffe2a3]">{b.title}</div>
                        <div className="mt-0.5 text-[10px] text-[#9cb0a1]">{b.subtitle}</div>
                        <div className="font-mono-tabular mt-1 text-[10px] text-[#4fb36d]">
                          +₹{b.rupeeReward} · +{b.xpReward} XP
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2.5 rounded-lg border border-[#243229] bg-[#0c110e] p-2.5 text-xs text-[#cfd9d1]">
                  <div className="font-semibold text-white">{activeBriefing.summary}</div>
                  <div className="mt-1 text-[11px] text-[#e5a93c]">
                    Bonus Objective: {activeBriefing.optionalObjective}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#899c8e]">
            <span>
              {isMobileDevice
                ? 'Floating Left Stick · Drag Right Aim & Fire · Curved Jump/ADS/Crouch · Swap/Armory Dock'
                : 'WASD Move · Shift Sprint · C Crouch · Z Prone · Space Jump · 1-9 Weapons · M Map · Q Throw · E Action · G Ops'}
            </span>
            <span>Outposts Liberated: {hud.outpostsLiberated}/{hud.totalOutposts}</span>
          </div>
        </div>
      )}

      {/* ACTIVE GAMEPLAY HUD */}
      {phase === 'playing' && !hudHidden && (
        <div
          className="pointer-events-none fixed inset-0 z-15 flex flex-col justify-between p-2.5 sm:p-4"
          style={{
            paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
            paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
          }}
        >
          {/* Top Perimeter Bar */}
          <div className="flex items-start justify-between gap-2">
            {/* Top-Left Radar + Status Bars */}
            <div className="flex items-start gap-2">
              <TacticalRadar
                playerX={hud.playerX}
                playerZ={hud.playerZ}
                playerYaw={hud.playerYaw}
                blips={hud.radarBlips}
                uavActive={hud.uavActive}
                onClick={() => setMapOpen(true)}
              />

              <div className="flex flex-col gap-1 rounded-lg border border-[#2b382f] bg-[#101612]/90 px-2.5 py-1.5">
                <div className="flex items-center gap-1.5">
                  <Shield className="h-3 w-3 text-[#58b8c9]" />
                  <div className="h-1.5 w-20 overflow-hidden rounded-sm bg-[#14252b]">
                    <div
                      className="h-full bg-[#58b8c9] transition-all duration-150"
                      style={{ width: `${Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100))}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[10px] font-bold text-[#bfeff7]">{hud.armor}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-tabular w-3 text-[9px] font-bold text-[#9cb0a1]">HP</span>
                  <div className="h-1.5 w-20 overflow-hidden rounded-sm bg-[#291716]">
                    <div
                      className="h-full transition-all duration-150"
                      style={{
                        width: `${Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))}%`,
                        backgroundColor: hud.hp > 40 ? '#4fb36d' : '#d94a3d',
                      }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[10px] font-bold text-white">{hud.hp}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-tabular w-3 text-[9px] font-bold text-[#9cb0a1]">ST</span>
                  <div className="h-1 w-20 overflow-hidden rounded-sm bg-[#1c231e]">
                    <div
                      className="h-full bg-[#e5a93c] transition-all duration-100"
                      style={{ width: `${Math.max(0, Math.min(100, hud.stamina))}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-bold">
                  <span className={stealthColorClass}>{hud.stealthStatus}</span>
                  <span className="text-[#415246]">·</span>
                  <span className="font-mono-tabular text-[#e5a93c]">₹{hud.rupees}</span>
                  <span className="text-[#415246]">·</span>
                  <span className="font-mono-tabular text-[#9cb0a1]">Lv{hud.level}</span>
                </div>
              </div>
            </div>

            {/* Top-Center Mission / Escalation / Weather Banner */}
            <div className="hidden flex-col items-center gap-1 md:flex">
              <div className="flex items-center gap-2.5 rounded-lg border border-[#2b382f] bg-[#101612]/90 px-3 py-1.5 text-xs">
                <span className={`font-mono-tabular font-bold ${hud.escalationTier === 4 ? 'text-[#ff5d4d]' : 'text-[#e5a93c]'}`}>
                  {escalationLabel}
                </span>
                <span className="text-[#415246]">|</span>
                <span className="font-semibold text-white">{hud.missionObjectiveText}</span>
                {hud.missionTimer > 0 && (
                  <>
                    <span className="text-[#415246]">|</span>
                    <span className="font-mono-tabular text-[#ffe27a]">{hud.missionTimer}s</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2 text-[10px] text-[#b4c4b7]">
                <span className="rounded border border-[#26332a] bg-[#0e1410]/88 px-2 py-0.5">
                  {hud.weatherLabel} · {hud.timeOfDayLabel}
                </span>
                {hud.mode === 'mission' && (
                  <span
                    className={`rounded border px-2 py-0.5 ${
                      hud.optionalObjectiveDone
                        ? 'border-[#4fb36d] bg-[#13291b]/90 text-[#8ff0ac]'
                        : 'border-[#26332a] bg-[#0e1410]/88 text-[#d4ddd6]'
                    }`}
                  >
                    Bonus: {hud.optionalObjectiveDone ? '✓ ' : '○ '}
                    {hud.optionalObjectiveText}
                  </span>
                )}
                {hud.escortNpc && (
                  <span className="font-mono-tabular rounded border border-[#58b8c9]/70 bg-[#10262b]/92 px-2 py-0.5 font-bold text-[#bdf4fc]">
                    VIP {hud.escortNpc.name}: {hud.escortNpc.hp}/{hud.escortNpc.maxHp} HP ({hud.escortNpc.dist}m)
                  </span>
                )}
              </div>
            </div>

            {/* Top-Right Utility Buttons */}
            <div className="pointer-events-auto flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMapOpen((m) => !m)}
                className="flex min-h-[40px] items-center gap-1 rounded-lg border border-[#2b382f] bg-[#101612]/92 px-2.5 text-xs font-semibold text-[#58b8c9] hover:border-[#58b8c9]"
                aria-label="Tactical Map"
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Map</span>
              </button>
              <button
                type="button"
                onClick={() => setOpsOpen((p) => !p)}
                className="flex min-h-[40px] items-center gap-1 rounded-lg border border-[#2b382f] bg-[#101612]/92 px-2.5 text-xs font-semibold text-[#e5a93c] hover:border-[#e5a93c]"
              >
                <Wrench className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Ops</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.setPhase('paused');
                  setDrawerOpen(true);
                }}
                className="flex min-h-[40px] items-center gap-1 rounded-lg border border-[#2b382f] bg-[#101612]/92 px-2.5 text-xs font-semibold text-[#e6ece7] hover:border-[#e5a93c]"
              >
                <FolderKanban className="h-3.5 w-3.5 text-[#e5a93c]" />
                <span className="hidden sm:inline">Studio</span>
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#2b382f] bg-[#101612]/92 text-[#d3ddd5] hover:border-[#e5a93c]"
                aria-label="Settings"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#2b382f] bg-[#101612]/92 text-[#d3ddd5] hover:border-[#e5a93c]"
                aria-label="Toggle Mute"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setPhase('paused')}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#2b382f] bg-[#101612]/92 text-[#d3ddd5] hover:border-[#e5a93c]"
                aria-label="Pause"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Debug Stats Overlay */}
          {showDebug && (
            <div className="font-mono-tabular pointer-events-none fixed left-3 top-36 z-20 rounded-lg border border-[#35463b] bg-[#0b100d]/92 px-2.5 py-1.5 text-[10px] text-[#a7ccb2]">
              <div>FPS: {hud.debugStats.fps} ({hud.debugStats.effectiveQuality})</div>
              <div>Entities: {hud.debugStats.entities} · Outposts Left: {hud.debugStats.activeOutposts}</div>
              <div>Pool Proj: {hud.debugStats.projectiles}/64 · Part: {hud.debugStats.particles}/120</div>
              <div>Pos: ({hud.playerX.toFixed(1)}, {hud.playerZ.toFixed(1)}) · Posture: {hud.posture}</div>
            </div>
          )}

          {/* Center Crosshair (Clean Open Center — ZERO pale blob) */}
          <div className="pointer-events-none fixed inset-0 flex flex-col items-center justify-center">
            {hud.toastMessage && (
              <div className="mb-14 rounded-md border border-[#e5a93c]/70 bg-[#141a15]/95 px-3 py-1.5 text-xs font-semibold text-[#ffe3a6]">
                {hud.toastMessage}
              </div>
            )}

            {hud.feedEvent && (
              <div className="font-mono-tabular mb-7 text-xs font-extrabold tracking-wider text-[#ffe27a] drop-shadow">
                {hud.feedEvent}
              </div>
            )}

            {!hud.vehicleKind && !(hud.weaponId === 'sniper' && hud.adsActive) && (
              <div className="relative flex h-8 w-8 items-center justify-center">
                {!hud.sprinting && (
                  <>
                    <div
                      className="absolute h-2 w-[1.5px] bg-white/90 transition-all duration-75"
                      style={{ transform: `translateY(-${spreadGap}px)` }}
                    />
                    <div
                      className="absolute h-2 w-[1.5px] bg-white/90 transition-all duration-75"
                      style={{ transform: `translateY(${spreadGap}px)` }}
                    />
                    <div
                      className="absolute h-[1.5px] w-2 bg-white/90 transition-all duration-75"
                      style={{ transform: `translateX(-${spreadGap}px)` }}
                    />
                    <div
                      className="absolute h-[1.5px] w-2 bg-white/90 transition-all duration-75"
                      style={{ transform: `translateX(${spreadGap}px)` }}
                    />
                  </>
                )}

                {hud.hitmarker !== 'none' && (
                  <svg viewBox="0 0 24 24" className="absolute h-6 w-6">
                    <path
                      d="M4 4 L9 9 M20 4 L15 9 M4 20 L9 15 M20 20 L15 15"
                      stroke={hud.hitmarker === 'kill' ? '#ff4a3d' : '#ffffff'}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </div>
            )}

            {hud.vehicleKind && (
              <div className="mt-10 flex items-center gap-2 rounded-lg border border-[#58b8c9] bg-[#102429]/92 px-3 py-1.5 text-xs font-bold text-[#cef6fc]">
                <Car className="h-4 w-4" />
                <span className="uppercase">{hud.vehicleKind}</span>
                <span className="font-mono-tabular text-[#ffe27a]">{hud.vehicleSpeed} km/h</span>
                <span className="text-[#9cb0a1]">· [E] Exit</span>
              </div>
            )}

            {hud.weaponJam && (
              <div className="font-mono-tabular mt-4 rounded border border-[#ff5447] bg-[#36110e]/95 px-2.5 py-1 text-[11px] font-bold text-[#ffb8b0]">
                WEAPON JAMMED — PRESS [R] TO CLEAR
              </div>
            )}

            {hud.reloading && !hud.weaponJam && (
              <div className="font-mono-tabular mt-4 rounded bg-[#101612]/90 px-2 py-0.5 text-[11px] font-bold text-[#e5a93c]">
                RELOADING...
              </div>
            )}

            {hud.activePrompt && !hud.reloading && !hud.weaponJam && (
              <div className="mt-5 rounded border border-[#e5a93c]/80 bg-[#121814]/92 px-3 py-1 text-xs font-bold text-[#ffe2a3]">
                {hud.activePrompt}
              </div>
            )}

            {!showTouchControls && !hud.pointerLocked && !opsOpen && !settingsOpen && !drawerOpen && (
              <div className="mt-3 text-[11px] font-medium text-[#d5dfd7]/85 drop-shadow">
                Click 3D view to lock mouse aim · Esc to release
              </div>
            )}
          </div>

          {/* Voiced Subtitle Bar */}
          {hud.subtitle && (
            <div className="pointer-events-none mx-auto mb-16 max-w-xl rounded-lg border border-[#35463b] bg-[#0b100d]/92 px-3.5 py-2 text-center text-xs shadow-lg sm:mb-3">
              <span className="font-bold text-[#e5a93c]">{hud.subtitle.speaker}: </span>
              <span className="text-[#eef4ef]">{hud.subtitle.text}</span>
            </div>
          )}

          {/* Desktop Bottom Weapon & Gadget Strip */}
          {!showTouchControls && (
            <div className="flex items-end justify-between gap-3">
              <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
                {DESKTOP_WEAPONS.map((w) => {
                  const active = hud.weaponId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => engineRef.current?.selectWeapon(w.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                        active
                          ? 'border-[#e5a93c] bg-[#261f11]/95 text-white'
                          : 'border-[#2b382f] bg-[#101612]/90 text-[#9db0a2] hover:border-[#4b6051]'
                      }`}
                    >
                      <div className="text-[10px] font-bold">
                        [{w.key}] {w.name}
                      </div>
                      {active && (
                        <div className="font-mono-tabular text-xs font-extrabold text-[#ffe2a3]">
                          {w.id === 'machete' ? 'MELEE' : `${hud.magAmmo} / ${hud.reserveAmmo}`}
                        </div>
                      )}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerUav()}
                  className={`flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-bold ${
                    hud.uavActive
                      ? 'border-[#58b8c9] bg-[#15363d]/95 text-[#bdf4fc]'
                      : hud.uavReady
                        ? 'border-[#58b8c9] bg-[#1a4954] text-white'
                        : 'border-[#2b382f] bg-[#101612]/85 text-[#758a7c]'
                  }`}
                >
                  <Radar className="h-3.5 w-3.5" />
                  <span>{hud.uavActive ? 'UAV Live' : hud.uavReady ? '[V] UAV' : 'UAV'}</span>
                </button>
              </div>

              <div className="font-mono-tabular pointer-events-auto flex items-center gap-2 rounded-lg border border-[#2b382f] bg-[#101612]/90 px-3 py-1.5 text-[11px] text-[#cfe0d3]">
                <button type="button" onClick={() => engineRef.current?.cycleThrowable()} className="text-[#e5a93c] hover:underline">
                  [T] {hud.throwableId.toUpperCase()} ({hud.throwableCounts[hud.throwableId]})
                </button>
                <span>· [Q] Throw · [H] Kit {hud.medkits} · [G] Ops</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MOBILE MULTI-TOUCH OVERLAY */}
      {phase === 'playing' && showTouchControls && !drawerOpen && !opsOpen && !mapOpen && !settingsOpen && (
        <MobileTouchOverlay
          hud={hud}
          leftHanded={settings.leftHanded}
          clawFire={settings.clawFire}
          onMoveVec={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
          onFireStart={() => engineRef.current?.setFiring(true)}
          onFireEnd={() => engineRef.current?.setFiring(false)}
          onToggleAds={() => engineRef.current?.toggleAds()}
          onReload={() => engineRef.current?.reloadWeapon()}
          onSelectWeapon={(id) => engineRef.current?.selectWeapon(id)}
          onJump={() => engineRef.current?.jump()}
          onCrouch={() => engineRef.current?.toggleCrouch()}
          onProne={() => engineRef.current?.toggleProne()}
          onRock={() => engineRef.current?.throwRock()}
          onCycleThrowable={() => engineRef.current?.cycleThrowable()}
          onRecon={() => engineRef.current?.toggleRecon()}
          onAction={() => engineRef.current?.performContextAction()}
          onHeal={() => engineRef.current?.useMedkit()}
          onUav={() => engineRef.current?.triggerUav()}
        />
      )}

      {/* FULLSCREEN TACTICAL FRONTIER MAP MODAL [M] */}
      {mapOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#080c09]/90 p-3">
          <div className="w-full max-w-2xl rounded-xl border border-[#35463b] bg-[#101713] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-[#e5a93c]">Karmanasha Corridor Tactical Map</h3>
                <p className="font-mono-tabular text-[11px] text-[#9cb0a1]">
                  260m Frontier · Outposts {hud.outpostsLiberated}/{hud.totalOutposts} · Tap Liberated Outpost or NGO Camp to Fast Travel
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMapOpen(false)}
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#2c3b31] bg-[#17201a] text-[#dce5de]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-[1.2fr_1fr]">
              <svg viewBox="-125 -125 250 250" className="aspect-square w-full rounded-lg border border-[#29382e] bg-[#0b110d]">
                <rect x="-125" y="-125" width="250" height="250" fill="#131c16" />
                <rect x="-125" y="-3" width="250" height="11" fill="#2c332e" />
                <rect x="-4.5" y="-100" width="9" height="102" fill="#2c332e" />
                <rect x="-72" y="-12" width="8.5" height="105" fill="#28302a" />
                <rect x="-125" y="-82" width="250" height="5" fill="#3a332b" />
                <rect x="-125" y="29" width="250" height="26" fill="#12323d" />
                <rect x="-4.8" y="28.5" width="9.6" height="27" fill="#464d47" />
                <rect x="-82" y="68" width="22" height="20" rx="3" fill="#1b3e2b" stroke="#4fb36d" strokeWidth="1.2" />
                <text x="-71" y="80" textAnchor="middle" fill="#a7f0be" fontSize="6" fontWeight="bold">NGO</text>
                {hud.outpostStatuses.map((op) => (
                  <g key={op.id}>
                    <circle
                      cx={op.x}
                      cy={op.z}
                      r="8"
                      fill={op.liberated ? '#1d472c' : '#4a1f1c'}
                      stroke={op.liberated ? '#4fb36d' : '#e04838'}
                      strokeWidth="1.4"
                    />
                    <text x={op.x} y={op.z - 10} textAnchor="middle" fill="#e6ece7" fontSize="5.5">
                      {op.name.split(' ')[0]}
                    </text>
                  </g>
                ))}
                {hud.radarBlips
                  .filter((b) => b.kind === 'mission' || b.kind === 'freight')
                  .map((b, i) => (
                    <circle key={`mb-${i}`} cx={b.x} cy={b.z} r="4.5" fill="#ffe27a" stroke="#141108" strokeWidth="1" />
                  ))}
                <circle cx={hud.playerX} cy={hud.playerZ} r="4.2" fill="#ffffff" stroke="#e5a93c" strokeWidth="1.6" />
              </svg>

              <div className="flex flex-col gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.fastTravelTo('ngo');
                    setMapOpen(false);
                  }}
                  className="min-h-[42px] rounded-lg border border-[#4fb36d] bg-[#162a1d] px-3 text-left font-bold text-[#a7f0be]"
                >
                  Fast Travel: Dr. Ananya&apos;s NGO Camp
                </button>
                {hud.outpostStatuses.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => {
                      engineRef.current?.fastTravelTo(op.id);
                      setMapOpen(false);
                    }}
                    className={`flex min-h-[42px] items-center justify-between rounded-lg border px-3 text-left ${
                      op.liberated
                        ? 'border-[#4fb36d]/70 bg-[#132419] text-[#c7f5d5]'
                        : 'border-[#2c3b31] bg-[#151d18] text-[#cbd6ce]'
                    }`}
                  >
                    <div>
                      <div className="font-bold">{op.name}</div>
                      <div className="text-[10px] text-[#9cb0a1]">
                        {op.liberated ? 'Liberated (Tap to Travel)' : op.alarmCut ? 'Alarm Cut' : 'Alarm Active'}
                      </div>
                    </div>
                    <span className={`text-[10px] font-bold ${op.liberated ? 'text-[#4fb36d]' : 'text-[#e06458]'}`}>
                      {op.liberated ? 'SAFE' : 'HOSTILE'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IN-GAME OPS WORKBENCH MODAL (Craft / Armory / Skills / Map & Factions) */}
      {opsOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d0a]/85 p-3">
          <div className="w-full max-w-lg rounded-xl border border-[#35463b] bg-[#111814] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#e5a93c]">Frontier Field Ops</h3>
                <p className="font-mono-tabular text-[11px] text-[#9cb0a1]">
                  ₹{hud.rupees} · Lv {hud.level} ({hud.skillPoints} SP) · Scrap {hud.scrap} · Herbs {hud.herbs} · Hides {hud.hides}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpsOpen(false)}
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#2c3b31] bg-[#17201a] text-[#dce5de]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 grid grid-cols-4 gap-1.5 text-xs font-semibold">
              {(
                [
                  { id: 'craft', label: 'Craft', icon: Wrench },
                  { id: 'armory', label: 'Armory', icon: ShoppingBag },
                  { id: 'skills', label: 'Skills', icon: Activity },
                  { id: 'map', label: 'Map/Save', icon: MapPin },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setOpsTab(t.id)}
                    className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg border ${
                      opsTab === t.id
                        ? 'border-[#e5a93c] bg-[#2a2212] text-[#ffe2a3]'
                        : 'border-[#253128] bg-[#151e18] text-[#9cb0a1]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {opsTab === 'craft' && (
              <div className="grid gap-1.5 text-xs">
                {[
                  { id: 'medkit' as const, name: '+1 Trauma Kit', cost: '2 Herbs' },
                  { id: 'darts' as const, name: '+Ammo Resupply Pack', cost: '1 Scrap + 1 Herb' },
                  { id: 'rocks' as const, name: '+2 Decoys & +4 Stones', cost: '1 Scrap' },
                  { id: 'molotov' as const, name: '+1 Fire Molotov', cost: '1 Scrap + 1 Herb' },
                  { id: 'arrows' as const, name: '+6 Hunter Bow Arrows', cost: '1 Scrap' },
                  { id: 'pouch' as const, name: `Upgrade Ammo Pouch (Lv.${hud.pouchLevel + 1})`, cost: '2 Hides' },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => engineRef.current?.craftItem(r.id)}
                    className="flex min-h-[42px] items-center justify-between rounded-lg border border-[#2c3b31] bg-[#16201a] px-3 hover:border-[#4fb36d]"
                  >
                    <span className="font-semibold text-white">{r.name}</span>
                    <span className="font-mono-tabular text-[#e5a93c]">{r.cost}</span>
                  </button>
                ))}
              </div>
            )}

            {opsTab === 'armory' && (
              <div className="grid gap-1.5 text-xs">
                {ATTACHMENT_META.map((a) => {
                  const owned = hud.attachments[a.id];
                  return (
                    <button
                      key={a.id}
                      type="button"
                      disabled={owned}
                      onClick={() => engineRef.current?.buyAttachment(a.id)}
                      className={`flex min-h-[46px] items-center justify-between rounded-lg border px-3 text-left ${
                        owned
                          ? 'border-[#4fb36d] bg-[#162a1d] text-[#a7f0be]'
                          : 'border-[#2c3b31] bg-[#16201a] text-white hover:border-[#e5a93c]'
                      }`}
                    >
                      <div>
                        <div className="font-bold">{a.name}</div>
                        <div className="text-[10px] text-[#9cb0a1]">{a.desc}</div>
                      </div>
                      <span className="font-mono-tabular font-bold">
                        {owned ? 'OWNED' : `₹${a.cost}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {opsTab === 'skills' && (
              <div className="grid max-h-72 gap-1.5 overflow-y-auto text-xs">
                {SKILL_META.map((s) => {
                  const unlocked = hud.skills[s.id];
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={unlocked}
                      onClick={() => engineRef.current?.unlockSkill(s.id)}
                      className={`flex min-h-[46px] items-center justify-between rounded-lg border px-3 text-left ${
                        unlocked
                          ? 'border-[#4fb36d] bg-[#162a1d] text-[#a7f0be]'
                          : 'border-[#2c3b31] bg-[#16201a] text-white hover:border-[#58b8c9]'
                      }`}
                    >
                      <div>
                        <div className="font-bold">{s.name}</div>
                        <div className="text-[10px] text-[#9cb0a1]">{s.desc}</div>
                      </div>
                      <span className="font-mono-tabular font-bold">{unlocked ? 'ACTIVE' : '1 SP'}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {opsTab === 'map' && (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="mb-1.5 font-bold text-[#e5a93c]">Fast Travel</div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        engineRef.current?.fastTravelTo('ngo');
                        setOpsOpen(false);
                      }}
                      className="min-h-[36px] rounded border border-[#4fb36d] bg-[#162a1d] px-2.5 font-semibold text-[#a7f0be]"
                    >
                      NGO Medical Camp
                    </button>
                    {OUTPOSTS.map((op) => (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => {
                          engineRef.current?.fastTravelTo(op.id);
                          setOpsOpen(false);
                        }}
                        className="min-h-[36px] rounded border border-[#2c3b31] bg-[#16201a] px-2.5 font-semibold text-[#dce5de] hover:border-[#e5a93c]"
                      >
                        {op.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 font-bold text-[#e5a93c]">Faction Reputation</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FACTION_LABELS.map((f) => {
                      const val = hud.factions[f.id];
                      return (
                        <div key={f.id} className="rounded border border-[#243229] bg-[#0e1410] px-2 py-1.5">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-[#cbd6ce]">{f.name}</span>
                            <span className="font-mono-tabular font-bold text-[#e5a93c]">
                              {val >= 0 ? `+${val}` : val}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      engineRef.current?.saveProgressToStorage();
                      engineRef.current?.showToast('Progress Saved Locally!');
                    }}
                    className="min-h-[40px] rounded-lg border border-[#4fb36d] bg-[#162a1d] font-bold text-[#a7f0be]"
                  >
                    Save Progress
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ok = engineRef.current?.loadProgressFromStorage();
                      engineRef.current?.showToast(ok ? 'Loaded Save!' : 'No Save Found');
                    }}
                    className="min-h-[40px] rounded-lg border border-[#35463b] bg-[#16201a] font-bold text-[#dce5de]"
                  >
                    Load Progress
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {settingsOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d0a]/85 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#324337] bg-[#121915] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#e5a93c]">Tactical Settings</h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#2c3b31] bg-[#17201a] text-[#dce5de]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="text-[#9cb0a1]">Look Sensitivity</span>
                  <span className="font-mono-tabular text-white">{settings.sensitivity.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={settings.sensitivity}
                  onChange={(e) => updateGameSettings({ sensitivity: parseFloat(e.target.value) })}
                  className="w-full accent-[#e5a93c]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span className="text-[#9cb0a1]">Master Volume</span>
                  <span className="font-mono-tabular text-white">{Math.round(settings.volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.volume}
                  onChange={(e) => updateGameSettings({ volume: parseFloat(e.target.value) })}
                  className="w-full accent-[#e5a93c]"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#9cb0a1]">Graphics Quality</span>
                <div className="flex gap-1">
                  {(['auto', 'mobile', 'desktop'] as QualityMode[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => updateGameSettings({ quality: q })}
                      className={`min-h-[34px] rounded px-2.5 font-semibold capitalize ${
                        settings.quality === q ? 'bg-[#e5a93c] text-[#141108]' : 'bg-[#17201a] text-[#b4c2b7]'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#9cb0a1]">Touch Controls</span>
                <div className="flex gap-1">
                  {(['auto', 'on', 'off'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTouchOverride(t)}
                      className={`min-h-[34px] rounded px-2.5 font-semibold capitalize ${
                        touchOverride === t ? 'bg-[#4fb36d] text-[#0c1a10]' : 'bg-[#17201a] text-[#b4c2b7]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#9cb0a1]">Left-Handed Mobile Layout</span>
                <button
                  type="button"
                  onClick={() => updateGameSettings({ leftHanded: !settings.leftHanded })}
                  className="min-h-[34px] rounded bg-[#17201a] px-3 font-semibold text-[#dce5de]"
                >
                  {settings.leftHanded ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#9cb0a1]">3-Finger Claw Fire (Top-Left)</span>
                <button
                  type="button"
                  onClick={() => updateGameSettings({ clawFire: !settings.clawFire })}
                  className="min-h-[34px] rounded bg-[#17201a] px-3 font-semibold text-[#dce5de]"
                >
                  {settings.clawFire ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#9cb0a1]">Floating Damage Numbers</span>
                <button
                  type="button"
                  onClick={() => updateGameSettings({ damageNumbers: !settings.damageNumbers })}
                  className="min-h-[34px] rounded bg-[#17201a] px-3 font-semibold text-[#dce5de]"
                >
                  {settings.damageNumbers ? 'On' : 'Off'}
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#9cb0a1]">Debug Telemetry Overlay [F3]</span>
                <button
                  type="button"
                  onClick={() => setShowDebug((d) => !d)}
                  className="min-h-[34px] rounded bg-[#17201a] px-3 font-semibold text-[#dce5de]"
                >
                  {showDebug ? 'Visible' : 'Hidden'}
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#9cb0a1]">Hide HUD</span>
                <button
                  type="button"
                  onClick={() => setHudHidden((h) => !h)}
                  className="min-h-[34px] rounded bg-[#17201a] px-3 font-semibold text-[#dce5de]"
                >
                  {hudHidden ? 'Hidden' : 'Visible'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE / VICTORY / GAME OVER MODAL */}
      {(phase === 'paused' || phase === 'victory' || phase === 'gameover') && !drawerOpen && !settingsOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d0a]/85 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#324337] bg-[#121915] p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#9cb0a1]">
              {phase === 'victory' ? (
                <Compass className="h-4 w-4 text-[#4fb36d]" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-[#e5a93c]" />
              )}
              <span>{hud.missionTitle}</span>
            </div>

            <h2
              className={`font-display mt-1 text-3xl font-bold ${
                phase === 'victory'
                  ? 'text-[#4fb36d]'
                  : phase === 'gameover'
                    ? 'text-[#d94a3d]'
                    : 'text-[#e5a93c]'
              }`}
            >
              {phase === 'victory'
                ? 'Mission Accomplished'
                : phase === 'gameover'
                  ? 'Operative Down'
                  : 'Combat Paused'}
            </h2>

            <div className="mt-4 divide-y divide-[#222e26] text-sm">
              <div className="flex justify-between py-2">
                <span className="text-[#9cb0a1]">Score / Rupees</span>
                <span className="font-mono-tabular font-bold text-[#e5a93c]">
                  {hud.score} PTS · ₹{hud.rupees}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[#9cb0a1]">Outposts / Towers</span>
                <span className="font-mono-tabular font-semibold text-white">
                  {hud.outpostsLiberated}/{hud.totalOutposts} · {hud.towersSynced}/{hud.totalTowers}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[#9cb0a1]">Eliminations / Takedowns</span>
                <span className="font-mono-tabular font-semibold text-[#7be39b]">
                  {hud.kills} / {hud.takedowns}
                </span>
              </div>
            </div>

            <div className="mt-5 grid gap-2">
              {phase === 'paused' && (
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.setPhase('playing');
                    if (!showTouchControls) engineRef.current?.requestPointerLock();
                  }}
                  className="min-h-[46px] w-full rounded-lg bg-[#e5a93c] text-sm font-bold text-[#141108] hover:bg-[#f0b94f]"
                >
                  Resume Match
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDeploy(hud.mode, hud.missionType)}
                className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg text-sm font-bold ${
                  phase === 'paused'
                    ? 'border border-[#334539] bg-[#17201a] text-white hover:border-[#e5a93c]'
                    : 'bg-[#e5a93c] text-[#141108] hover:bg-[#f0b94f]'
                }`}
              >
                <RotateCcw className="h-4 w-4" />
                Redeploy {hud.missionTitle}
              </button>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPhase('title')}
                  className="min-h-[42px] rounded-lg border border-[#334539] bg-[#17201a] text-xs font-semibold text-[#dce5de] hover:border-[#e5a93c]"
                >
                  Missions
                </button>
                <button
                  type="button"
                  onClick={handleSaveDebriefToDossier}
                  className="min-h-[42px] rounded-lg border border-[#334539] bg-[#17201a] text-xs font-semibold text-[#dce5de] hover:border-[#4fb36d]"
                >
                  Save Log
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="min-h-[42px] rounded-lg border border-[#334539] bg-[#17201a] text-xs font-semibold text-[#e5a93c] hover:border-[#e5a93c]"
                >
                  Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREDITS MODAL */}
      {creditsOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d0a]/85 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#324337] bg-[#121915] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#e5a93c]">Credits & Open-Source Attributions</h3>
              <button
                type="button"
                onClick={() => setCreditsOpen(false)}
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#2c3b31] bg-[#17201a] text-[#dce5de]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-[#cbd6ce]">
              <p>
                <strong className="text-white">Three.js & RoomEnvironment (MIT)</strong> — Real-time WebGL PBR rendering, shadows, instanced grass, and sky dome shaders.
              </p>
              <p>
                <strong className="text-white">Footprintarts/ThreeJS_FPS_2.0 & rushindrasinha/operation-blackout (MIT)</strong> — Inspiration for multi-plane additive muzzle flashes, dynamic muzzle lighting, and sniper optical scope framing.
              </p>
              <p>
                <strong className="text-white">controlwear/virtual-joystick-android & redphx/better-xcloud (Apache-2.0 / MIT)</strong> — Floating thumbstick ergonomics, drag-to-aim fire button, and 3-finger claw mobile touch UX patterns.
              </p>
              <p>
                <strong className="text-white">Web Audio Procedural Synth</strong> — Zero external sound files; layered soft-clipped white-noise gunfire transients, bolt racks, flame roar, and ambient rain.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* COLLAPSIBLE STUDIO & WORKSPACE DRAWER */}
      <StudioDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        hud={hud}
        dossiers={dossiers}
        onSaveDossier={(note) => setDossiers((prev) => [note, ...prev])}
        onDeleteDossier={(id) => setDossiers((prev) => prev.filter((n) => n.id !== id))}
        onPlayMissionMusic={setMissionMusicUrl}
        activeMissionMusicUrl={missionMusicUrl}
      />
    </div>
  );
}
