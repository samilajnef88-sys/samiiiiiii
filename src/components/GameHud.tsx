import { Volume2, VolumeX, Pause, RotateCcw, KeyRound, DoorOpen, Zap, Film, Cpu, Crosshair, Skull } from 'lucide-react';
import type { GameMode, HudSnapshot, MapId, WeaponId } from '../types/game';
import { MAP_THEMES } from '../game/maps';
import { formatSurvivalTime } from '../game/rules';
import { WEAPON_ORDER, WEAPONS } from '../game/weapons';

interface GameHudProps {
  hud: HudSnapshot;
  mapId: MapId;
  mode: GameMode;
  muted: boolean;
  showFps: boolean;
  glitchIntensity: number;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onLockPointer: () => void;
  onOpenPuzzle: () => void;
  onSelectWeapon?: (id: WeaponId) => void;
}

export function GameHud({
  hud,
  mapId,
  mode,
  muted,
  showFps,
  glitchIntensity,
  onToggleMute,
  onPause,
  onRestart,
  onLockPointer,
  onOpenPuzzle,
  onSelectWeapon,
}: GameHudProps) {
  const mapMeta = MAP_THEMES[mapId];
  const danger = Math.max(0, Math.min(1, hud.dangerLevel));
  const vignetteAlpha = Math.min(0.88, 0.22 + danger * 0.65 * glitchIntensity);
  const modeLabel =
    mode === 'escape'
      ? `Escape · L${mapMeta.levelNumber}`
      : mode === 'survival'
        ? 'Survival'
        : mode === 'endless'
          ? 'Endless Chase'
          : mode === 'custom'
            ? 'Custom Hunt'
            : 'Multiplayer';
  const showEscapeObjective = mode === 'escape' || mode === 'multiplayer';
  const activeWeapon = WEAPONS[hud.activeWeaponId];
  const spreadPx = Math.max(5, Math.min(44, hud.crosshairSpread));
  const hitColor =
    hud.hitMarkerKind === 'kill'
      ? '#ff3b47'
      : hud.hitMarkerKind === 'crit'
        ? '#ffd147'
        : '#f4f4f2';
  const puzzleLabel = hud.puzzlesRequired === 1 ? 'Puzzle' : 'Puzzles';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Dynamic horror proximity vignette & CRT scanlines */}
      <div
        className="fixed inset-0 transition-opacity duration-150"
        style={{
          background: `radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 42%, rgba(${Math.round(danger * 135)}, 8, 12, ${vignetteAlpha}) 100%)`,
        }}
      />
      {/* Subtle tactical ADS tunnel focus vignette */}
      {hud.shooterEnabled && hud.isAiming && (
        <div
          className="fixed inset-0 transition-opacity duration-100"
          style={{
            background: 'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 36%, rgba(4,6,10,0.58) 100%)',
          }}
        />
      )}
      {danger > 0.35 && glitchIntensity > 0.05 && (
        <div
          className="fixed inset-0 vhs-scanlines transition-opacity duration-100"
          style={{ opacity: Math.min(0.7, (danger - 0.3) * glitchIntensity) }}
        />
      )}

      {/* Subtle chromatic distortion strips during imminent chase */}
      {danger > 0.58 && glitchIntensity > 0.1 && (
        <>
          <div
            className="fixed left-0 right-0 h-1 bg-[#d92632]/40"
            style={{ top: `${(Math.round(hud.survivedSeconds * 47) % 88) + 6}%` }}
          />
          <div
            className="fixed left-0 right-0 h-0.5 bg-[#63a3c7]/35"
            style={{ top: `${(Math.round(hud.survivedSeconds * 83) % 82) + 8}%` }}
          />
        </>
      )}

      {/* Reticle: Tactical Dynamic Crosshair in Shooter Mode, Minimalist Dot otherwise */}
      {hud.shooterEnabled ? (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          data-testid="shooter-crosshair"
        >
          {/* Center precision dot */}
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              width: hud.isAiming ? '3px' : '3px',
              height: hud.isAiming ? '3px' : '3px',
              backgroundColor: hud.isAiming ? activeWeapon.accentHex : '#f5f4ef',
              boxShadow: '0 0 6px rgba(0,0,0,0.9)',
            }}
          />
          {/* 4 dynamic spread ticks */}
          <div
            className="absolute left-1/2 -translate-x-1/2 bg-[#f5f4ef]"
            style={{
              width: '2px',
              height: hud.isAiming ? '6px' : '8px',
              bottom: `${spreadPx}px`,
              opacity: hud.isAiming ? 0.65 : 0.9,
              boxShadow: '0 0 3px rgba(0,0,0,0.85)',
            }}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2 bg-[#f5f4ef]"
            style={{
              width: '2px',
              height: hud.isAiming ? '6px' : '8px',
              top: `${spreadPx}px`,
              opacity: hud.isAiming ? 0.65 : 0.9,
              boxShadow: '0 0 3px rgba(0,0,0,0.85)',
            }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 bg-[#f5f4ef]"
            style={{
              height: '2px',
              width: hud.isAiming ? '6px' : '8px',
              right: `${spreadPx}px`,
              opacity: hud.isAiming ? 0.65 : 0.9,
              boxShadow: '0 0 3px rgba(0,0,0,0.85)',
            }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 bg-[#f5f4ef]"
            style={{
              height: '2px',
              width: hud.isAiming ? '6px' : '8px',
              left: `${spreadPx}px`,
              opacity: hud.isAiming ? 0.65 : 0.9,
              boxShadow: '0 0 3px rgba(0,0,0,0.85)',
            }}
          />
          {/* X Hitmarker confirmation */}
          {hud.hitMarkerKind !== 'none' && (
            <svg
              width={hud.hitMarkerKind === 'kill' ? 40 : 32}
              height={hud.hitMarkerKind === 'kill' ? 40 : 32}
              viewBox="-20 -20 40 40"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            >
              <line x1="-11" y1="-11" x2="-4" y2="-4" stroke={hitColor} strokeWidth={hud.hitMarkerKind === 'kill' ? 2.6 : 2} />
              <line x1="11" y1="-11" x2="4" y2="-4" stroke={hitColor} strokeWidth={hud.hitMarkerKind === 'kill' ? 2.6 : 2} />
              <line x1="-11" y1="11" x2="-4" y2="4" stroke={hitColor} strokeWidth={hud.hitMarkerKind === 'kill' ? 2.6 : 2} />
              <line x1="11" y1="11" x2="4" y2="4" stroke={hitColor} strokeWidth={hud.hitMarkerKind === 'kill' ? 2.6 : 2} />
            </svg>
          )}
          {/* Subtle reload ring when reloading */}
          {hud.isReloading && (
            <div className="absolute left-1/2 top-8 -translate-x-1/2 px-1.5 py-0.5 bg-[#0b0d11]/88 border border-[#e8e6e1]/20 text-[9px] font-mono tracking-wider text-[#ffe184] whitespace-nowrap">
              RELOADING {Math.round(hud.reloadProgress * 100)}%
            </div>
          )}
        </div>
      ) : (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full border border-[#e8e6e1]/55"
          style={{
            boxShadow: danger > 0.5 ? '0 0 8px rgba(217,38,50,0.85)' : '0 0 4px rgba(0,0,0,0.8)',
            borderColor: danger > 0.6 ? 'rgba(217,38,50,0.95)' : 'rgba(232,230,225,0.55)',
          }}
        />
      )}

      {/* Top-Left: Timer, Location, Escape Objectives & Shooter Kills */}
      <div className="fixed top-5 left-6 flex flex-col gap-1.5">
        <div className="bg-[#0b0d11]/72 border border-[#e8e6e1]/12 px-3 py-2 flex flex-col gap-0.5">
          <div className="flex items-baseline gap-2.5">
            <div
              className="font-mono text-4xl font-semibold tracking-tight tabular-nums leading-none text-[#e8e6e1]"
              data-testid="survival-timer"
            >
              {formatSurvivalTime(hud.survivedSeconds)}
            </div>
            {hud.shooterEnabled && (
              <span
                data-testid="shooter-kills-badge"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#261114]/90 border border-[#d92632]/55 text-[11px] font-mono font-semibold text-[#ff9aa0] tabular-nums"
              >
                <Skull className="w-3 h-3" />
                {hud.kills}
                {hud.headshots > 0 && (
                  <span className="text-[#ffd147] ml-0.5" title="Headshots">
                    ({hud.headshots} HS)
                  </span>
                )}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-[#d6d9df] tracking-wide">
            <span>{mapMeta.name}</span>
            <span aria-hidden="true">·</span>
            <span>{modeLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{hud.activeEnemyCount} Active</span>
            {mode === 'multiplayer' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{hud.multiplayerCount} Online</span>
              </>
            )}
          </div>
        </div>

        {showEscapeObjective && (
          <div data-testid="escape-objective" className="flex flex-wrap items-center gap-1.5">
            {hud.doorUnlocked ? (
              <div className="flex items-center gap-2 px-2.5 py-1 border text-xs font-semibold tracking-wide bg-[#0e291b]/92 border-[#26d975]/70 text-[#7dffb3]">
                <DoorOpen className="w-3.5 h-3.5" />
                <span>Escape Door Open — Reach the Exit!</span>
              </div>
            ) : (
              <>
                <div
                  className={`flex items-center gap-1.5 px-2.5 py-1 border text-xs font-medium tracking-wide ${
                    hud.keysCollected >= hud.keysRequired
                      ? 'bg-[#0e291b]/88 border-[#26d975]/55 text-[#7dffb3]'
                      : 'bg-[#0d1014]/88 border-[#f5c542]/50 text-[#ffe184]'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span className="tabular-nums">
                    {hud.keysCollected}/{hud.keysRequired} {mapMeta.keyItemName}
                  </span>
                </div>
                <div
                  className={`flex items-center gap-1.5 px-2.5 py-1 border text-xs font-medium tracking-wide ${
                    hud.breakersFlipped >= hud.breakersRequired
                      ? 'bg-[#0e291b]/88 border-[#26d975]/55 text-[#7dffb3]'
                      : 'bg-[#0d1014]/88 border-[#00e5ff]/50 text-[#86f2ff]'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span className="tabular-nums">
                    {hud.breakersFlipped}/{hud.breakersRequired} Breakers
                  </span>
                </div>
                {hud.puzzlesRequired > 0 && (
                  <div
                    data-testid="puzzle-objective"
                    className={`flex items-center gap-1.5 px-2.5 py-1 border text-xs font-medium tracking-wide ${
                      hud.puzzlesSolved >= hud.puzzlesRequired
                        ? 'bg-[#0e291b]/88 border-[#26d975]/55 text-[#7dffb3]'
                        : 'bg-[#0d1014]/88 border-[#fb923c]/55 text-[#fdba74]'
                    }`}
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      {hud.puzzlesSolved}/{hud.puzzlesRequired} {puzzleLabel}
                    </span>
                  </div>
                )}
              </>
            )}
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 border text-xs font-medium tracking-wide ${
                hud.tapeCollected
                  ? 'bg-[#2a1230]/90 border-[#e879f9]/70 text-[#f5b6ff]'
                  : 'bg-[#0d1014]/82 border-[#e879f9]/35 text-[#e8b4f2]'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span className="tabular-nums">Tape {hud.tapeCollected ? '1/1' : '0/1'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Pickup / Unlock Toast */}
      {hud.pickupToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 px-4 py-2 bg-[#0d1014]/92 border border-[#f5c542]/60 text-xs font-semibold text-[#ffe899] tracking-wide">
          {hud.pickupToast}
        </div>
      )}

      {/* Top-Right: FPS readout & compact clickable utility icon controls */}
      <div className="fixed top-5 right-6 flex items-center gap-2 pointer-events-auto">
        {showFps && (
          <div
            data-testid="fps-counter"
            className={`h-10 px-3 flex items-center gap-1.5 bg-[#0d1014]/84 border border-[#e8e6e1]/18 font-mono text-xs font-semibold tabular-nums tracking-wide ${
              hud.fps >= 50
                ? 'text-[#7dffb3]'
                : hud.fps >= 30
                  ? 'text-[#ffe184]'
                  : 'text-[#ff6b72]'
            }`}
          >
            <span>{Math.max(1, Math.round(hud.fps || 0))}</span>
            <span className="text-[10px] text-[#9096a0]">FPS</span>
          </div>
        )}
        <button
          type="button"
          tabIndex={-1}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="w-10 h-10 flex items-center justify-center bg-[#0d1014]/82 border border-[#e8e6e1]/18 text-[#e8e6e1] hover:border-[#e8e6e1]/45 hover:bg-[#1a1f27] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Restart run"
          onClick={(e) => {
            e.currentTarget.blur();
            onRestart();
          }}
          className="w-10 h-10 flex items-center justify-center bg-[#0d1014]/82 border border-[#e8e6e1]/18 text-[#e8e6e1] hover:border-[#e8e6e1]/45 hover:bg-[#1a1f27] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Pause game"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="w-10 h-10 flex items-center justify-center bg-[#0d1014]/82 border border-[#e8e6e1]/18 text-[#e8e6e1] hover:border-[#d92632] hover:bg-[#1f1215] transition-colors cursor-pointer"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Subtle click-to-look prompt when mouse isn't locked */}
      {!hud.pointerLocked && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onLockPointer();
            }}
            className="px-4 py-1.5 bg-[#0d1014]/86 border border-[#e8e6e1]/24 text-xs text-[#e8e6e1] tracking-wide hover:border-[#e8e6e1]/55 cursor-pointer whitespace-nowrap"
          >
            {hud.shooterEnabled ? 'Click screen to lock aim & fire' : 'Click screen to look around (or drag)'}
          </button>
        </div>
      )}

      {/* Interactive Puzzle Terminal Prompt */}
      {hud.nearbyPuzzle && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            data-testid="puzzle-prompt"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPuzzle();
            }}
            className="flex items-center gap-2.5 px-4 py-2.5 bg-[#120e08]/94 border border-[#fb923c]/80 hover:bg-[#23190c] text-[#ffe2ba] text-xs font-semibold tracking-wide shadow-[0_0_24px_rgba(251,146,60,0.28)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Cpu className="w-4 h-4 text-[#fb923c]" />
            <span className="px-1.5 py-0.5 bg-[#fb923c]/20 border border-[#fb923c]/60 font-mono text-[11px] text-[#fff1db]">
              E
            </span>
            <span>Open {hud.nearbyPuzzle.label}</span>
          </button>
        </div>
      )}

      {/* Bottom-Left: Optional Tactical Weapon Rack + Stamina Meter */}
      <div className="fixed bottom-6 left-6 flex flex-col gap-2 w-60">
        {hud.shooterEnabled && (
          <div
            data-testid="weapon-hud"
            className="bg-[#0b0d11]/88 border border-[#e8e6e1]/18 px-3 py-2 flex flex-col gap-1.5 pointer-events-auto"
          >
            {/* Active Weapon & Mag / Reserve */}
            <div className="flex items-end justify-between gap-2">
              <div className="flex flex-col leading-tight min-w-0">
                <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-[#9096a0]">
                  <Crosshair className="w-2.5 h-2.5 shrink-0" style={{ color: activeWeapon.accentHex }} />
                  {hud.isAiming ? 'ADS' : activeWeapon.fireMode.toUpperCase()}
                </span>
                <span
                  className="font-display text-base font-semibold tracking-wide truncate"
                  style={{ color: activeWeapon.accentHex }}
                >
                  {hud.activeWeaponName}
                </span>
              </div>
              <div className="font-mono tabular-nums leading-none text-right shrink-0" data-testid="ammo-counter">
                <span
                  className={`text-xl font-bold ${
                    hud.magAmmo === 0
                      ? 'text-[#ff525c]'
                      : hud.magAmmo <= Math.ceil(hud.magSize * 0.25)
                        ? 'text-[#ffd147]'
                        : 'text-[#e8e6e1]'
                  }`}
                >
                  {hud.magAmmo}
                </span>
                <span className="text-xs text-[#7f8693] ml-1">/ {hud.reserveAmmo}</span>
              </div>
            </div>

            {/* Reload Progress Bar */}
            {hud.isReloading && (
              <div className="w-full h-1.5 bg-[#050608] border border-[#e8e6e1]/16 overflow-hidden">
                <div
                  className="h-full transition-[width] duration-75"
                  style={{
                    width: `${Math.round(hud.reloadProgress * 100)}%`,
                    backgroundColor: activeWeapon.accentHex,
                  }}
                />
              </div>
            )}

            {/* Weapon Slots 1 / 2 / 3 */}
            <div className="grid grid-cols-3 gap-1">
              {WEAPON_ORDER.map((wid) => {
                const w = WEAPONS[wid];
                const active = hud.activeWeaponId === wid;
                return (
                  <button
                    key={wid}
                    type="button"
                    tabIndex={-1}
                    data-testid={`weapon-slot-${wid}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectWeapon?.(wid);
                    }}
                    className={`px-1 py-0.5 border text-[10px] font-mono font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#171c24] text-white'
                        : 'bg-[#090b0f]/80 border-[#e8e6e1]/12 text-[#8e95a3] hover:text-[#e8e6e1] hover:border-[#e8e6e1]/35'
                    }`}
                    style={active ? { borderColor: w.accentHex, color: w.accentHex } : undefined}
                  >
                    {w.slot} {w.shortName}
                  </button>
                );
              })}
            </div>

            <div className="text-[9px] font-mono text-[#8b92a0] tracking-tight text-center">
              LMB Fire · RMB/F Aim · R Reload · 1-3 Swap
            </div>
          </div>
        )}

        <div className="w-full bg-[#0b0d11]/78 border border-[#e8e6e1]/14 px-3 py-2 flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between text-xs text-[#d6d9df]">
            <span className="tracking-wider font-medium">
              {hud.isSprinting && hud.stamina > 0.02 ? 'Sprinting' : hud.stamina < 0.25 ? 'Exhausted' : 'Stamina'}
            </span>
            <span className="font-mono tabular-nums text-[#e8e6e1]">{Math.round(hud.stamina * 100)}%</span>
          </div>
          <div className="w-full h-2 bg-[#050608] border border-[#e8e6e1]/22 overflow-hidden">
            <div
              className="h-full transition-[width] duration-75"
              style={{
                width: `${Math.round(hud.stamina * 100)}%`,
                backgroundColor: hud.stamina < 0.25 ? '#d92632' : hud.isSprinting ? '#d4a348' : '#e8e6e1',
              }}
            />
          </div>
          {danger > 0.4 && hud.nearestEnemyName && (
            <div className="text-xs font-mono text-[#ff6b72] tabular-nums tracking-wide pt-0.5 truncate">
              {hud.nearestEnemyName} · {Math.round(hud.nearestEnemyDistance)}m
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Right: Directional Radar (clear view above for 3D gun viewmodel!) */}
      <div className="fixed bottom-6 right-6 flex flex-col items-end gap-1.5">
          <svg
            width="104"
            height="104"
            viewBox="-52 -52 104 104"
            aria-label="Threat and objective proximity radar"
            className="bg-[#0b0d11]/88 border border-[#e8e6e1]/20"
          >
            {/* Range rings */}
            <circle cx="0" cy="0" r="18" fill="none" stroke="rgba(232,230,225,0.12)" strokeWidth="1" />
            <circle cx="0" cy="0" r="34" fill="none" stroke="rgba(232,230,225,0.14)" strokeWidth="1" />
            <circle cx="0" cy="0" r="47" fill="none" stroke="rgba(232,230,225,0.16)" strokeWidth="1" />
            {/* Forward sight wedge */}
            <path d="M 0 0 L -24 -42 L 24 -42 Z" fill="rgba(232,230,225,0.06)" />
            {/* Player chevron */}
            <polygon points="0,-6 4,4 0,2 -4,4" fill="#e8e6e1" />

            {/* Ammo crate emerald + blips (Shooter Mode) */}
            {hud.shooterEnabled &&
              hud.ammoBlips.map((blip, idx) => {
                const r = blip.distNorm * 42;
                const bx = Math.sin(blip.angleRad) * r;
                const by = -Math.cos(blip.angleRad) * r;
                return (
                  <g key={`a-${idx}`}>
                    <line x1={bx - 3} y1={by} x2={bx + 3} y2={by} stroke="#69ff9c" strokeWidth="1.8" />
                    <line x1={bx} y1={by - 3} x2={bx} y2={by + 3} stroke="#69ff9c" strokeWidth="1.8" />
                  </g>
                );
              })}

            {/* Gold key diamond blips */}
            {hud.keyBlips.map((blip, idx) => {
              const r = blip.distNorm * 42;
              const bx = Math.sin(blip.angleRad) * r;
              const by = -Math.cos(blip.angleRad) * r;
              return (
                <polygon
                  key={`k-${idx}`}
                  points={`${bx},${by - 4.5} ${bx + 4},${by} ${bx},${by + 4.5} ${bx - 4},${by}`}
                  fill="#f5c542"
                  stroke="#0b0d11"
                  strokeWidth="0.7"
                />
              );
            })}

            {/* Cyan breaker switch triangle blips */}
            {hud.breakerBlips.map((blip, idx) => {
              const r = blip.distNorm * 42;
              const bx = Math.sin(blip.angleRad) * r;
              const by = -Math.cos(blip.angleRad) * r;
              return (
                <polygon
                  key={`b-${idx}`}
                  points={`${bx},${by - 5} ${bx + 4.5},${by + 3.5} ${bx - 4.5},${by + 3.5}`}
                  fill="#00e5ff"
                  stroke="#0b0d11"
                  strokeWidth="0.7"
                />
              );
            })}

            {/* Orange puzzle terminal rounded square blips */}
            {hud.puzzleBlips.map((blip, idx) => {
              const r = blip.distNorm * 42;
              const bx = Math.sin(blip.angleRad) * r;
              const by = -Math.cos(blip.angleRad) * r;
              return (
                <rect
                  key={`p-${idx}`}
                  x={bx - 3.6}
                  y={by - 3.6}
                  width="7.2"
                  height="7.2"
                  rx="1.5"
                  fill="#fb923c"
                  stroke="#0b0d11"
                  strokeWidth="0.8"
                />
              );
            })}

            {/* Bonus Signal Tape violet dot */}
            {hud.tapeBlip && (() => {
              const r = hud.tapeBlip.distNorm * 42;
              const bx = Math.sin(hud.tapeBlip.angleRad) * r;
              const by = -Math.cos(hud.tapeBlip.angleRad) * r;
              return (
                <circle
                  cx={bx}
                  cy={by}
                  r="3.8"
                  fill="#e879f9"
                  stroke="#0b0d11"
                  strokeWidth="0.8"
                />
              );
            })()}

            {/* Escape Door square marker */}
            {hud.doorBlip && (() => {
              const r = hud.doorBlip.distNorm * 43;
              const bx = Math.sin(hud.doorBlip.angleRad) * r;
              const by = -Math.cos(hud.doorBlip.angleRad) * r;
              return (
                <g>
                  <rect
                    x={bx - 4.5}
                    y={by - 4.5}
                    width="9"
                    height="9"
                    fill={hud.doorBlip.color}
                    stroke="#0b0d11"
                    strokeWidth="1"
                  />
                  {hud.doorUnlocked && (
                    <rect
                      x={bx - 7.5}
                      y={by - 7.5}
                      width="15"
                      height="15"
                      fill="none"
                      stroke="#26d975"
                      strokeOpacity="0.65"
                      strokeWidth="1"
                    />
                  )}
                </g>
              );
            })()}

            {/* Enemy threat blips */}
            {hud.threatBlipAngles.map((blip, idx) => {
              const r = blip.distNorm * 42;
              const bx = Math.sin(blip.angleRad) * r;
              const by = -Math.cos(blip.angleRad) * r;
              return (
                <g key={idx}>
                  <circle cx={bx} cy={by} r={blip.distNorm < 0.3 ? 4.5 : 3.5} fill={blip.color} />
                  <circle
                    cx={bx}
                    cy={by}
                    r={blip.distNorm < 0.3 ? 7 : 5.5}
                    fill="none"
                    stroke={blip.color}
                    strokeOpacity="0.45"
                    strokeWidth="1"
                  />
                </g>
              );
            })}
          </svg>
          <div className="flex items-center gap-2 px-2 py-1 bg-[#0b0d11]/82 border border-[#e8e6e1]/14 text-[10px] font-mono tabular-nums text-[#d6d9df]">
            {showEscapeObjective && (
              <>
                <span className="text-[#f5c542]">◆ Key</span>
                <span className="text-[#00e5ff]">▲ Power</span>
                <span className="text-[#fb923c]">■ Lock</span>
                <span className="text-[#e879f9]">● Tape</span>
                <span className={hud.doorUnlocked ? 'text-[#26d975]' : 'text-[#ff6b6b]'}>■ Exit</span>
              </>
            )}
            {hud.shooterEnabled && <span className="text-[#69ff9c]">+ Ammo</span>}
            <span aria-hidden="true">·</span>
            <span>{hud.nextWaveIn}s</span>
          </div>
      </div>
    </div>
  );
}
