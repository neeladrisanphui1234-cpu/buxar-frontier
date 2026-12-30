import React from 'react';
import { OUTPOSTS } from '../game/BuxarWorldConfig';
import { RadarBlip } from '../types/game';

interface TacticalRadarProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  blips: RadarBlip[];
  uavActive: boolean;
  onClick?: () => void;
}

export const TacticalRadar: React.FC<TacticalRadarProps> = ({
  playerX,
  playerZ,
  playerYaw,
  blips,
  uavActive,
  onClick,
}) => {
  const scale = 0.72; // ~138m tactical radar diameter around player
  const deg = (playerYaw * 180) / Math.PI;

  const projectWorld = (wx: number, wz: number) => {
    const dx = wx - playerX;
    const dz = wz - playerZ;
    const cos = Math.cos(-playerYaw);
    const sin = Math.sin(-playerYaw);
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    return {
      sx: 50 + rx * scale,
      sy: 50 + rz * scale,
    };
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`pointer-events-auto relative h-26 w-26 overflow-hidden rounded-lg border text-left sm:h-32 sm:w-32 ${
        uavActive ? 'border-[#58b8c9]' : 'border-[#334539]'
      } bg-[#0b110d]/92 shadow-lg hover:border-[#e5a93c]`}
      aria-label="Open Tactical Map"
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <defs>
          <clipPath id="radar-clip">
            <rect x="0" y="0" width="100" height="100" rx="6" />
          </clipPath>
        </defs>

        <g clipPath="url(#radar-clip)">
          {/* Rotated World Terrain Layout around Player */}
          <g transform={`translate(50 50) rotate(${deg}) translate(${-playerX * scale} ${-playerZ * scale})`}>
            {/* Main East-West Highway */}
            <rect x={-120 * scale} y={-2.5 * scale} width={240 * scale} height={10 * scale} fill="#262e29" />
            {/* North Spur Road */}
            <rect x={-4.5 * scale} y={-100 * scale} width={9 * scale} height={102 * scale} fill="#262e29" />
            {/* Northern Rail Corridor */}
            <rect x={-120 * scale} y={-81 * scale} width={240 * scale} height={5 * scale} fill="#36322d" />
            {/* Karmanasha Canal */}
            <rect x={-120 * scale} y={29 * scale} width={240 * scale} height={24 * scale} fill="#12313b" />
            {/* Canal Bridge */}
            <rect x={-4.8 * scale} y={28.5 * scale} width={9.6 * scale} height={27 * scale} fill="#39413c" />
            {/* Naya Tola Village */}
            <rect x={-77 * scale} y={-8 * scale} width={20 * scale} height={22 * scale} fill="#243127" />
            {/* NGO Medical Camp */}
            <rect x={-77 * scale} y={71 * scale} width={22 * scale} height={20 * scale} fill="#1b3a29" />
            {/* Outpost Compounds */}
            {OUTPOSTS.map((op) => (
              <rect
                key={op.id}
                x={(op.x - 10) * scale}
                y={(op.z - 8) * scale}
                width={20 * scale}
                height={16 * scale}
                fill="#392b27"
                opacity="0.7"
              />
            ))}
          </g>

          {/* Range Rings */}
          <circle cx="50" cy="50" r="22" fill="none" stroke="#304236" strokeWidth="0.7" />
          <circle cx="50" cy="50" r="42" fill="none" stroke="#304236" strokeWidth="0.7" />

          {/* Player FOV Cone */}
          <path d="M50,50 L28,10 L72,10 Z" fill="#e5a93c" fillOpacity="0.1" />

          {/* Radar Blips */}
          {blips.map((b, idx) => {
            const { sx, sy } = projectWorld(b.x, b.z);
            const cx = Math.max(5, Math.min(95, sx));
            const cy = Math.max(5, Math.min(95, sy));

            if (b.kind === 'guard') {
              const fill = b.alert ? '#ff4a3d' : b.suspicious ? '#f2b84b' : '#d8a348';
              return (
                <circle
                  key={`g-${idx}`}
                  cx={cx}
                  cy={cy}
                  r={b.alert ? 3.1 : 2.4}
                  fill={fill}
                  stroke="#0b110d"
                  strokeWidth="0.8"
                />
              );
            }
            if (b.kind === 'wildlife') {
              return <circle key={`w-${idx}`} cx={cx} cy={cy} r={1.6} fill="#b58c63" opacity="0.85" />;
            }
            if (b.kind === 'vehicle') {
              return (
                <rect
                  key={`v-${idx}`}
                  x={cx - 2.2}
                  y={cy - 1.6}
                  width="4.4"
                  height="3.2"
                  rx="0.8"
                  fill="#9ed3e6"
                  stroke="#0b110d"
                  strokeWidth="0.6"
                />
              );
            }
            if (b.kind === 'safehouse') {
              return (
                <g key={`sh-${idx}`}>
                  <rect x={cx - 3} y={cy - 1} width="6" height="2" fill="#4fb36d" />
                  <rect x={cx - 1} y={cy - 3} width="2" height="6" fill="#4fb36d" />
                </g>
              );
            }
            if (b.kind === 'outpost') {
              return (
                <rect
                  key={`op-${idx}`}
                  x={cx - 2.6}
                  y={cy - 2.6}
                  width="5.2"
                  height="5.2"
                  fill="#d94a3d"
                  stroke="#ffe2a3"
                  strokeWidth="0.7"
                />
              );
            }
            if (b.kind === 'drop') {
              return <rect key={`d-${idx}`} x={cx - 1.6} y={cy - 1.6} width="3.2" height="3.2" fill="#4fb36d" />;
            }
            const objColor =
              b.kind === 'mission'
                ? '#ffe27a'
                : b.kind === 'alarm'
                  ? '#f2b84b'
                  : b.kind === 'freight'
                    ? '#58b8c9'
                    : '#7be39b';
            return (
              <polygon
                key={`o-${idx}`}
                points={`${cx},${cy - 3.3} ${cx + 2.9},${cy} ${cx},${cy + 3.3} ${cx - 2.9},${cy}`}
                fill={objColor}
              />
            );
          })}

          {/* Center Player Chevron */}
          <polygon points="50,45.2 53.6,53.5 50,51.6 46.4,53.5" fill="#ffffff" />
        </g>
      </svg>

      {/* Bottom Compass & Radar Status */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0.5 flex items-center justify-between px-1.5 text-[9px] font-bold tracking-wider">
        <span className={uavActive ? 'text-[#58b8c9]' : 'text-[#8ea193]'}>
          {uavActive ? 'UAV LIVE' : 'RADAR'}
        </span>
        <span className="font-mono-tabular text-[#d5dfd7]">
          {(() => {
            const d = Math.round((((-playerYaw * 180) / Math.PI) % 360 + 360) % 360);
            const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
            return dirs[Math.round(d / 45) % 8];
          })()}
        </span>
      </div>
    </button>
  );
};
