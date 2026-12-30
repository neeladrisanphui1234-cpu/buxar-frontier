import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  Crosshair,
  Eye,
  Flame,
  HeartPulse,
  Layers,
  Radar,
  RefreshCw,
  RotateCw,
  Shield,
  Sword,
  Zap,
} from 'lucide-react';
import { HudSnapshot, WeaponId } from '../types/game';

interface MobileTouchOverlayProps {
  hud: HudSnapshot;
  leftHanded?: boolean;
  clawFire?: boolean;
  onMoveVec: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onFireStart: () => void;
  onFireEnd: () => void;
  onToggleAds: () => void;
  onReload: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onJump: () => void;
  onCrouch: () => void;
  onProne: () => void;
  onRock: () => void;
  onCycleThrowable: () => void;
  onRecon: () => void;
  onAction: () => void;
  onHeal: () => void;
  onUav: () => void;
}

const ARSENAL_WEAPONS: { id: WeaponId; short: string; role: string }[] = [
  { id: 'carbine', short: 'M4', role: 'Assault' },
  { id: 'ak', short: 'AK-47', role: 'Heavy AR' },
  { id: 'shotgun', short: 'BY15', role: 'Shotgun' },
  { id: 'sniper', short: 'DLQ-33', role: 'Sniper' },
  { id: 'flamethrower', short: 'FLAME', role: 'Pyro' },
  { id: 'launcher', short: 'RPG-7', role: 'Rocket' },
  { id: 'sidearm', short: 'SIL-9', role: 'Stealth' },
  { id: 'bow', short: 'BOW', role: 'Hunter' },
  { id: 'machete', short: 'BLADE', role: 'Melee' },
];

function haptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // ignore unsupported browsers
    }
  }
}

export const MobileTouchOverlay: React.FC<MobileTouchOverlayProps> = ({
  hud,
  leftHanded = false,
  clawFire = false,
  onMoveVec,
  onLookDelta,
  onFireStart,
  onFireEnd,
  onToggleAds,
  onReload,
  onSelectWeapon,
  onJump,
  onCrouch,
  onProne,
  onRock,
  onCycleThrowable,
  onRecon,
  onAction,
  onHeal,
  onUav,
}) => {
  // Floating joystick state
  const joyTouchId = useRef<number | null>(null);
  const [joyOrigin, setJoyOrigin] = useState<{ x: number; y: number } | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  // Swipe-to-look state + fire-drag-to-aim state
  const lookTouchId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number } | null>(null);
  const fireTouchId = useRef<number | null>(null);
  const lastFirePos = useRef<{ x: number; y: number } | null>(null);

  // Quick-swap memory & 9-weapon drawer
  const [quickSwapId, setQuickSwapId] = useState<WeaponId>('sniper');
  const [arsenalOpen, setArsenalOpen] = useState(false);

  const secondaryWeaponId: WeaponId = quickSwapId === hud.weaponId ? 'carbine' : quickSwapId;
  const activeMeta = ARSENAL_WEAPONS.find((w) => w.id === hud.weaponId) ?? ARSENAL_WEAPONS[0];
  const secondaryMeta = ARSENAL_WEAPONS.find((w) => w.id === secondaryWeaponId) ?? ARSENAL_WEAPONS[3];

  const handleChooseWeapon = (nextId: WeaponId) => {
    haptic(12);
    if (nextId !== hud.weaponId) {
      setQuickSwapId(hud.weaponId);
      onSelectWeapon(nextId);
    }
    setArsenalOpen(false);
  };

  const MAX_JOY_R = 46;

  const updateFloatingJoy = (origin: { x: number; y: number }, clientX: number, clientY: number) => {
    let dx = clientX - origin.x;
    let dy = clientY - origin.y;
    const d = Math.hypot(dx, dy);
    if (d > MAX_JOY_R) {
      dx = (dx / d) * MAX_JOY_R;
      dy = (dy / d) * MAX_JOY_R;
    }
    setKnobOffset({ x: dx, y: dy });
    onMoveVec(dx / MAX_JOY_R, dy / MAX_JOY_R);
  };

  const resetJoy = () => {
    joyTouchId.current = null;
    setJoyOrigin(null);
    setKnobOffset({ x: 0, y: 0 });
    onMoveVec(0, 0);
  };

  const throwShort =
    hud.throwableId === 'rock'
      ? 'STN'
      : hud.throwableId === 'noisemaker'
        ? 'DCY'
        : hud.throwableId === 'grenade'
          ? 'FRG'
          : 'MLV';

  // Helper positions mirrored cleanly when leftHanded is enabled
  const actSide = leftHanded ? 'left' : 'right';
  const joySide = leftHanded ? 'right' : 'left';

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 select-none"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      {/* 1. FLOATING MOVEMENT ZONE (42% screen width on Move side) */}
      <div
        className={`pointer-events-auto absolute top-28 bottom-16 touch-none ${
          leftHanded ? 'right-0 left-[58%]' : 'left-0 right-[58%]'
        }`}
        onTouchStart={(e) => {
          if (joyTouchId.current !== null) return;
          const t = e.changedTouches[0];
          const origin = { x: t.clientX, y: t.clientY };
          joyTouchId.current = t.identifier;
          setJoyOrigin(origin);
          updateFloatingJoy(origin, t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          if (!joyOrigin) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === joyTouchId.current) {
              updateFloatingJoy(joyOrigin, t.clientX, t.clientY);
            }
          }
        }}
        onTouchEnd={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === joyTouchId.current) {
              resetJoy();
            }
          }
        }}
        onTouchCancel={resetJoy}
      >
        {/* Subtle idle hint ring when thumb is lifted */}
        {!joyOrigin && (
          <div
            className={`pointer-events-none absolute bottom-12 flex h-24 w-24 items-center justify-center rounded-full border border-[#8fb39b]/30 bg-[#0d1410]/28 ${
              joySide === 'left' ? 'left-6' : 'right-6'
            }`}
          >
            <div className="h-9 w-9 rounded-full border border-[#a9cfb6]/50 bg-[#2d4637]/45" />
          </div>
        )}
      </div>

      {/* Active Floating Joystick Ring (rendered at exact finger touch point) */}
      {joyOrigin && (
        <div
          className={`pointer-events-none fixed z-30 -ml-14 -mt-14 flex h-28 w-28 items-center justify-center rounded-full border-2 ${
            hud.sprinting ? 'border-[#e5a93c]' : 'border-[#82a890]/75'
          } bg-[#0e1511]/45`}
          style={{ left: joyOrigin.x, top: joyOrigin.y }}
        >
          {hud.sprinting && (
            <span className="absolute -top-5 rounded bg-[#2e2410]/90 px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-[#ffe29e]">
              SPRINT
            </span>
          )}
          <div
            className="h-11 w-11 rounded-full border-2 border-[#c7e6d1] bg-[#456b54]/80"
            style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
          />
        </div>
      )}

      {/* 2. FULL AIM / SWIPE-TO-LOOK ZONE (58% screen width on Action side) */}
      <div
        className={`pointer-events-auto absolute top-14 bottom-16 touch-none ${
          leftHanded ? 'left-0 right-[42%]' : 'right-0 left-[42%]'
        }`}
        onTouchStart={(e) => {
          if (lookTouchId.current !== null) return;
          const t = e.changedTouches[0];
          lookTouchId.current = t.identifier;
          lastLookPos.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchMove={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === lookTouchId.current && lastLookPos.current) {
              const dx = t.clientX - lastLookPos.current.x;
              const dy = t.clientY - lastLookPos.current.y;
              lastLookPos.current = { x: t.clientX, y: t.clientY };
              onLookDelta(dx * 1.45, dy * 1.45);
            }
          }
        }}
        onTouchEnd={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === lookTouchId.current) {
              lookTouchId.current = null;
              lastLookPos.current = null;
            }
          }
        }}
        onTouchCancel={() => {
          lookTouchId.current = null;
          lastLookPos.current = null;
        }}
      />

      {/* 3. OPTIONAL 3-FINGER CLAW FIRE TRIGGER (Top-Left below Radar) */}
      {clawFire && (
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            haptic(14);
            onFireStart();
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onFireEnd();
          }}
          onTouchCancel={onFireEnd}
          className={`pointer-events-auto absolute top-34 flex h-14 w-14 touch-none items-center justify-center rounded-full border-2 border-[#ff7a6e]/85 bg-[#7a2019]/75 text-white shadow-lg active:scale-95 ${
            leftHanded ? 'right-4' : 'left-4'
          }`}
          aria-label="Claw Fire"
        >
          <Crosshair className="h-6 w-6" />
        </button>
      )}

      {/* 4. CONTEXT ACTION BUTTON (Only shown when interactable nearby) */}
      {hud.activePrompt && hud.activeActionType !== 'CAPTURE_LOCKED' && (
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            haptic(16);
            onAction();
          }}
          onClick={onAction}
          className="pointer-events-auto absolute bottom-32 left-1/2 flex min-h-[44px] -translate-x-1/2 items-center gap-1.5 rounded-full border-2 border-[#e5a93c] bg-[#2a1f0b]/92 px-4 text-xs font-extrabold tracking-wide text-[#ffe8b5] shadow-lg active:scale-95"
        >
          <Zap className="h-3.5 w-3.5 text-[#e5a93c]" />
          {hud.activePrompt.replace(/\s*\[E\]/, '')}
        </button>
      )}

      {/* 5. COMPACT TOP-RIGHT / MID-SIDE GADGET MINI-COLUMN (Medkit, Throwable, Recon, UAV) */}
      <div
        className={`pointer-events-auto absolute top-18 flex flex-col gap-2 ${
          actSide === 'right' ? 'right-3 items-end' : 'left-3 items-start'
        }`}
      >
        <div className="flex items-center gap-1.5">
          {(hud.uavReady || hud.uavActive) && (
            <button
              type="button"
              onTouchStart={(e) => {
                e.preventDefault();
                e.stopPropagation();
                haptic(12);
                onUav();
              }}
              onClick={onUav}
              className={`flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-full border px-2.5 text-[10px] font-bold ${
                hud.uavActive
                  ? 'border-[#58b8c9] bg-[#163840]/85 text-[#cef6fc]'
                  : 'border-[#58b8c9] bg-[#1a4954]/90 text-white'
              }`}
            >
              <Radar className="h-3.5 w-3.5" />
              UAV
            </button>
          )}
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              haptic(8);
              onRecon();
            }}
            onClick={onRecon}
            className={`flex h-11 w-11 items-center justify-center rounded-full border ${
              hud.reconActive
                ? 'border-[#58b8c9] bg-[#16363d]/85 text-[#d3f6fc]'
                : 'border-[#546e5d]/55 bg-[#0f1712]/60 text-[#d9e5dc]'
            }`}
            aria-label="Recon Binoculars"
          >
            <Eye className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              haptic(8);
              onCycleThrowable();
            }}
            onClick={onCycleThrowable}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#546e5d]/55 bg-[#0f1712]/60 text-[9px] font-bold text-[#e5a93c]"
            aria-label="Cycle Throwable"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              haptic(12);
              onRock();
            }}
            onClick={onRock}
            className="flex h-11 min-w-[52px] items-center justify-center gap-1 rounded-full border border-[#546e5d]/65 bg-[#0f1712]/68 px-2.5 text-[10px] font-extrabold text-[#f2e2bd]"
          >
            <span>{throwShort}</span>
            <span className="font-mono-tabular text-[#e5a93c]">{hud.throwableCounts[hud.throwableId]}</span>
          </button>
        </div>

        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            haptic(12);
            onHeal();
          }}
          onClick={onHeal}
          className="flex h-11 min-w-[52px] items-center justify-center gap-1 rounded-full border border-[#4fb36d]/65 bg-[#0f1c14]/70 px-2.5 text-[10px] font-extrabold text-[#9ef2b7]"
        >
          <HeartPulse className="h-3.5 w-3.5" />
          <span className="font-mono-tabular">{hud.medkits}</span>
        </button>
      </div>

      {/* 6. COD-MOBILE ERGONOMIC CURVED RIGHT ACTION ARC */}
      <div
        className={`pointer-events-none absolute bottom-4 h-52 w-52 ${
          actSide === 'right' ? 'right-2' : 'left-2'
        }`}
      >
        {/* PRIMARY FIRE + DRAG-TO-AIM TRIGGER */}
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const t = e.changedTouches[0];
            fireTouchId.current = t.identifier;
            lastFirePos.current = { x: t.clientX, y: t.clientY };
            haptic(14);
            onFireStart();
          }}
          onTouchMove={(e) => {
            e.stopPropagation();
            for (let i = 0; i < e.changedTouches.length; i++) {
              const t = e.changedTouches[i];
              if (t.identifier === fireTouchId.current && lastFirePos.current) {
                const dx = t.clientX - lastFirePos.current.x;
                const dy = t.clientY - lastFirePos.current.y;
                lastFirePos.current = { x: t.clientX, y: t.clientY };
                onLookDelta(dx * 1.15, dy * 1.15);
              }
            }
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            e.stopPropagation();
            fireTouchId.current = null;
            lastFirePos.current = null;
            onFireEnd();
          }}
          onTouchCancel={() => {
            fireTouchId.current = null;
            lastFirePos.current = null;
            onFireEnd();
          }}
          className={`pointer-events-auto absolute bottom-5 flex h-[72px] w-[72px] touch-none items-center justify-center rounded-full border-2 border-[#ff7366]/90 bg-[#87221b]/82 text-white shadow-xl active:scale-95 ${
            actSide === 'right' ? 'right-4' : 'left-4'
          }`}
          aria-label="Fire Weapon"
        >
          {hud.weaponId === 'machete' ? (
            <Sword className="h-7 w-7" />
          ) : hud.weaponId === 'flamethrower' ? (
            <Flame className="h-7 w-7 text-[#ffd166]" />
          ) : (
            <Crosshair className="h-7 w-7" />
          )}
        </button>

        {/* ADS / SCOPE BUTTON (Arc Left-Up of Fire) */}
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            haptic(10);
            onToggleAds();
          }}
          onClick={onToggleAds}
          className={`pointer-events-auto absolute bottom-[92px] flex h-[50px] w-[50px] items-center justify-center rounded-full border-2 transition-colors ${
            actSide === 'right' ? 'right-[86px]' : 'left-[86px]'
          } ${
            hud.adsActive
              ? 'border-[#e5a93c] bg-[#4a3411]/90 text-[#ffe6ad]'
              : 'border-[#73917e]/65 bg-[#0e1511]/65 text-[#e6ece7]'
          }`}
          aria-label="Aim Down Sights"
        >
          <Crosshair className="h-5 w-5" />
        </button>

        {/* RELOAD BUTTON (Arc Left of Fire) */}
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            haptic(10);
            onReload();
          }}
          onClick={onReload}
          className={`pointer-events-auto absolute bottom-6 flex h-12 w-12 items-center justify-center rounded-full border border-[#73917e]/65 bg-[#0e1511]/65 text-[#e6ece7] active:scale-95 ${
            actSide === 'right' ? 'right-[104px]' : 'left-[104px]'
          }`}
          aria-label="Reload Weapon"
        >
          <RotateCw className="h-5 w-5" />
        </button>

        {/* JUMP BUTTON (Arc Above Fire) */}
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            haptic(8);
            onJump();
          }}
          onClick={onJump}
          className={`pointer-events-auto absolute bottom-[108px] flex h-12 w-12 items-center justify-center rounded-full border border-[#73917e]/65 bg-[#0e1511]/65 text-[#e6ece7] active:scale-95 ${
            actSide === 'right' ? 'right-4' : 'left-4'
          }`}
          aria-label="Jump"
        >
          <ArrowUp className="h-5 w-5" />
        </button>

        {/* CROUCH BUTTON */}
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            haptic(8);
            onCrouch();
          }}
          onClick={onCrouch}
          className={`pointer-events-auto absolute bottom-[154px] flex h-11 w-11 items-center justify-center rounded-full border text-[10px] font-extrabold ${
            actSide === 'right' ? 'right-[64px]' : 'left-[64px]'
          } ${
            hud.crouched
              ? 'border-[#4fb36d] bg-[#1a3d27]/85 text-[#c5f7d4]'
              : 'border-[#73917e]/60 bg-[#0e1511]/60 text-[#dce5de]'
          }`}
          aria-label="Crouch"
        >
          <Shield className="h-4 w-4" />
        </button>

        {/* PRONE BUTTON */}
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            haptic(8);
            onProne();
          }}
          onClick={onProne}
          className={`pointer-events-auto absolute bottom-[144px] flex h-11 w-11 items-center justify-center rounded-full border text-[9px] font-extrabold ${
            actSide === 'right' ? 'right-[116px]' : 'left-[116px]'
          } ${
            hud.prone
              ? 'border-[#4fb36d] bg-[#1a3d27]/85 text-[#c5f7d4]'
              : 'border-[#73917e]/60 bg-[#0e1511]/60 text-[#dce5de]'
          }`}
          aria-label="Prone"
        >
          PRN
        </button>
      </div>

      {/* 7. EXPANDABLE 9-WEAPON ARSENAL DRAWER (Pop-Up above bottom weapon dock) */}
      {arsenalOpen && (
        <div className="pointer-events-auto absolute bottom-16 left-1/2 z-30 grid w-[min(90vw,330px)] -translate-x-1/2 grid-cols-3 gap-1.5 rounded-xl border border-[#3e5244] bg-[#0c120e]/95 p-2 shadow-2xl">
          {ARSENAL_WEAPONS.map((w, idx) => {
            const active = hud.weaponId === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleChooseWeapon(w.id);
                }}
                onClick={() => handleChooseWeapon(w.id)}
                className={`min-h-[46px] rounded-lg border px-2 py-1 text-left ${
                  active
                    ? 'border-[#e5a93c] bg-[#2e2412] text-[#ffe8b3]'
                    : 'border-[#29382e] bg-[#131b16] text-[#c3d1c6]'
                }`}
              >
                <div className="text-[11px] font-extrabold">
                  {idx + 1}. {w.short}
                </div>
                <div className="text-[9px] text-[#8ea193]">{w.role}</div>
              </button>
            );
          })}
        </div>
      )}

      {/* 8. SLEEK COD-MOBILE 2-SLOT BOTTOM WEAPON DOCK + ARSENAL TOGGLE */}
      <div className="pointer-events-auto absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
        {/* Active Equipped Weapon Card */}
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            haptic(8);
            onReload();
          }}
          onClick={onReload}
          className="flex min-h-[46px] min-w-[110px] items-center justify-between gap-2 rounded-lg border border-[#e5a93c]/90 bg-[#141a15]/88 px-2.5 text-left"
        >
          <div>
            <div className="text-[10px] font-extrabold text-[#ffe29e]">{activeMeta.short}</div>
            <div className="text-[8px] tracking-wider text-[#9db0a2] uppercase">
              {hud.reloading ? 'Reload' : activeMeta.role}
            </div>
          </div>
          <div className="font-mono-tabular text-xs font-extrabold text-white">
            {hud.weaponId === 'machete' ? '∞' : `${hud.magAmmo}/${hud.reserveAmmo}`}
          </div>
        </button>

        {/* One-Tap Quick-Swap Secondary Weapon Card */}
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleChooseWeapon(secondaryWeaponId);
          }}
          onClick={() => handleChooseWeapon(secondaryWeaponId)}
          className="flex min-h-[46px] min-w-[82px] items-center justify-between gap-1.5 rounded-lg border border-[#3a4d40] bg-[#0e1410]/85 px-2.5 text-left text-[#c8d6cc]"
        >
          <div>
            <div className="text-[10px] font-bold text-white">{secondaryMeta.short}</div>
            <div className="text-[8px] text-[#85998a]">SWAP</div>
          </div>
          <RefreshCw className="h-3 w-3 text-[#e5a93c]" />
        </button>

        {/* 9-Weapon Arsenal Drawer Button */}
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            haptic(8);
            setArsenalOpen((o) => !o);
          }}
          onClick={() => setArsenalOpen((o) => !o)}
          className={`flex min-h-[46px] min-w-[46px] items-center justify-center rounded-lg border ${
            arsenalOpen
              ? 'border-[#e5a93c] bg-[#2e2412] text-[#ffe29e]'
              : 'border-[#3a4d40] bg-[#0e1410]/85 text-[#cfe0d3]'
          }`}
          aria-label="Open 9-Weapon Arsenal"
        >
          <Layers className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
