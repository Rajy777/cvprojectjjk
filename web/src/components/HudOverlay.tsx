import { Loader2, Mic, MicOff, ShieldAlert, Zap } from 'lucide-react';
import type { EngineSnapshot } from '../types/jjk';

interface HudOverlayProps {
  snapshot: EngineSnapshot;
}

const MAX_DISPLAY_SPEED = 2500;

function speedBarColor(ratio: number): string {
  const r = Math.round(255 * ratio);
  const g = Math.round(255 * (1 - ratio));
  return `rgb(${r}, ${g}, 42)`;
}

export function HudOverlay({ snapshot }: HudOverlayProps) {
  const isGojo = snapshot.character === 'gojo';
  const charName = snapshot.blackFlashFistActive
    ? 'BLACK FLASH'
    : isGojo
      ? 'GOJO SATORU'
      : 'RYOMEN SUKUNA';
  const charSub = snapshot.domainActive
    ? isGojo
      ? 'INFINITE VOID · 無量空処'
      : 'MALEVOLENT SHRINE · 伏魔御廚子'
    : snapshot.hollowPurpleActive
      ? 'HOLLOW PURPLE · 虚式「茈」'
      : snapshot.activeTechnique
        ? snapshot.activeTechnique
        : snapshot.mode === 'touch'
          ? 'TOUCH MODE · COSMIC CANVAS'
          : snapshot.handCount > 0
            ? `${snapshot.gesture.replace('_', ' ')} (${snapshot.handCount} HAND${snapshot.handCount > 1 ? 'S' : ''})`
            : 'SHOW A HAND SIGN';

  const badgeTone = snapshot.blackFlashFistActive
    ? 'is-blackflash'
    : isGojo
      ? 'is-gojo'
      : 'is-sukuna';

  const formatSideLabel = (side: 'left' | 'right', g: string) => {
    if (g === 'INDEX_ONLY') return side === 'left' ? 'RED 赫' : 'BLUE 蒼';
    if (g === 'SUKUNA_FIST') return 'BLACK FLASH FIST';
    if (g === 'MAHORAGA_SIGN') return 'MAHORAGA 魔虚羅';
    if (g === 'GOJO_CROSS') return 'INFINITE VOID SEAL';
    if (g === 'SUKUNA_SIGN') return 'SHRINE SEAL';
    if (g === 'GOJO_OPEN') return 'FULL PALM · 魔虚羅';
    if (g === 'SUKUNA_CLAW') return 'CLAW';
    return '—';
  };

  const speedRatio = Math.min(1, Math.max(0, snapshot.handSpeed / MAX_DISPLAY_SPEED));
  const confPct = Math.round(snapshot.confidence * 100);

  return (
    <div className="hud-layer" aria-live="polite">
      {/* Top Row */}
      <div className="hud-top">
        {/* Character Badge (ui.py top-left) */}
        <div className={`hud-card hud-character ${badgeTone}`}>
          <div className="hud-char-accent" />
          <div className="hud-char-meta">
            <span className="hud-char-name">{charName}</span>
            <span className="hud-char-sub">{charSub}</span>
          </div>
        </div>

        {/* Right Top: Black Flash Counter (ui.py top-right) + Status Pills */}
        <div className="hud-top-right">
          <div className={`hud-card hud-bf-counter ${snapshot.blackFlashActive ? 'is-flashing' : ''}`}>
            <Zap size={15} className="bf-icon" />
            <span className="hud-bf-label">BLACK FLASH</span>
            <span className="hud-bf-value">×{snapshot.blackFlashCount}</span>
          </div>

          <div className="hud-status-row">
            {snapshot.trackerState === 'loading' && (
              <span className="hud-pill hud-pill-loading">
                <Loader2 size={11} className="spin" />
                Loading Hand AI...
              </span>
            )}
            {snapshot.trackerState === 'error' && (
              <span className="hud-pill hud-pill-warn">
                <ShieldAlert size={11} />
                Hand AI offline
              </span>
            )}
            {!snapshot.voiceSupported && (
              <span className="hud-pill hud-pill-muted" title="Web Speech API unavailable in this browser">
                <MicOff size={11} />
                Voice N/A
              </span>
            )}
            {snapshot.voiceActive && (
              <span className="hud-pill hud-pill-voice">
                <Mic size={11} />
                Listening
              </span>
            )}
            <span className="hud-pill hud-pill-fps">{snapshot.fps} FPS</span>
          </div>
        </div>
      </div>

      {/* Transient Event Banner / Camera Fallback Notice */}
      {(snapshot.lastEventBanner || snapshot.cameraError) && (
        <div className="hud-center-notices">
          {snapshot.cameraError && (
            <div className="hud-notice hud-notice-warn">{snapshot.cameraError}</div>
          )}
          {snapshot.lastEventBanner && (
            <div className={`hud-notice hud-notice-event ${isGojo ? 'is-gojo' : 'is-sukuna'}`}>
              {snapshot.lastEventBanner}
            </div>
          )}
        </div>
      )}

      {/* Lower Diagnostic Row (above bottom ControlsBar) */}
      <div className="hud-lower">
        {/* Bottom-Left: Cursed Technique Confidence Bar + Live Hand Sign Readout */}
        <div className="hud-lower-left">
          {snapshot.mode === 'camera' && snapshot.handCount > 0 && (
            <div className="hud-hand-pills">
              <span className={`hud-hand-pill ${snapshot.leftGesture === 'INDEX_ONLY' ? 'is-red' : snapshot.leftGesture === 'SUKUNA_FIST' ? 'is-bf' : ''}`}>
                L: {formatSideLabel('left', snapshot.leftGesture)}
              </span>
              <span className={`hud-hand-pill ${snapshot.rightGesture === 'INDEX_ONLY' ? 'is-blue' : snapshot.rightGesture === 'SUKUNA_FIST' ? 'is-bf' : ''}`}>
                R: {formatSideLabel('right', snapshot.rightGesture)}
              </span>
            </div>
          )}
          {snapshot.techniqueReady && (
            <div className={`hud-ready-box ${badgeTone}`}>
              <div className="hud-ready-label">
                <span>{snapshot.activeTechnique ?? 'CURSED TECHNIQUE READY'}</span>
                <span>{confPct}%</span>
              </div>
              <div className="hud-ready-track">
                <div className="hud-ready-fill" style={{ width: `${Math.min(100, confPct)}%` }} />
              </div>
            </div>
          )}
          {snapshot.mode === 'touch' && !snapshot.techniqueReady && (
            <div className="hud-touch-hint">Tap or drag anywhere to channel cursed energy</div>
          )}
        </div>

        {/* Bottom-Right: Cursed Energy Speed Meter (ui.py max 2500 px/s) */}
        <div className="hud-speed-meter" aria-label="Cursed energy output speed meter">
          <span className="hud-speed-title">OUTPUT</span>
          <div className="hud-speed-bar-track">
            <div
              className="hud-speed-bar-fill"
              style={{
                height: `${Math.max(4, Math.round(speedRatio * 100))}%`,
                backgroundColor: speedBarColor(speedRatio),
              }}
            />
          </div>
          <span className="hud-speed-value">{snapshot.handSpeed}</span>
        </div>
      </div>
    </div>
  );
}
