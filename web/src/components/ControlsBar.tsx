import {
  CameraOff,
  Eye,
  EyeOff,
  HelpCircle,
  Mic,
  MicOff,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { EngineSnapshot } from '../types/jjk';

interface ControlsBarProps {
  snapshot: EngineSnapshot;
  onFlipCamera: () => void;
  onToggleLandmarks: () => void;
  onToggleVoice: () => void;
  onToggleMute: () => void;
  onOpenHelp: () => void;
}

export function ControlsBar({
  snapshot,
  onFlipCamera,
  onToggleLandmarks,
  onToggleVoice,
  onToggleMute,
  onOpenHelp,
}: ControlsBarProps) {
  return (
    <nav className="controls-dock" aria-label="Utility controls">
      <div className="controls-scroll">
        <div className="controls-group controls-utils">
          <button
            type="button"
            className={`dock-icon-btn ${snapshot.mode === 'camera' ? '' : 'is-dim'}`}
            onClick={onFlipCamera}
            title={snapshot.mode === 'camera' ? 'Flip Camera' : 'Enable Camera'}
            aria-label={snapshot.mode === 'camera' ? 'Flip Camera' : 'Enable Camera'}
          >
            {snapshot.mode === 'camera' ? <RefreshCw size={17} /> : <CameraOff size={17} />}
          </button>

          <button
            type="button"
            className={`dock-icon-btn ${snapshot.showLandmarks ? 'is-active' : ''}`}
            onClick={onToggleLandmarks}
            title="Toggle Hand Landmarks Debug (L)"
            aria-label="Toggle Hand Landmarks Debug"
          >
            {snapshot.showLandmarks ? <Eye size={17} /> : <EyeOff size={17} />}
          </button>

          <button
            type="button"
            className={`dock-icon-btn ${snapshot.voiceActive ? 'is-voice-active' : ''} ${
              !snapshot.voiceSupported ? 'is-disabled' : ''
            }`}
            onClick={onToggleVoice}
            disabled={!snapshot.voiceSupported}
            title={
              snapshot.voiceSupported
                ? snapshot.voiceActive
                  ? 'Stop Voice Commands'
                  : 'Start Voice Commands'
                : 'Voice commands unsupported in this browser (Safari/Firefox)'
            }
            aria-label="Toggle Voice Commands"
          >
            {snapshot.voiceActive ? <Mic size={17} /> : <MicOff size={17} />}
          </button>

          <button
            type="button"
            className={`dock-icon-btn ${snapshot.muted ? 'is-muted' : ''}`}
            onClick={onToggleMute}
            title={snapshot.muted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
            aria-label={snapshot.muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {snapshot.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>

          <button
            type="button"
            className="dock-icon-btn"
            onClick={onOpenHelp}
            title="Controls & Gestures Help"
            aria-label="Open Controls Help"
          >
            <HelpCircle size={17} />
          </button>
        </div>
      </div>
    </nav>
  );
}
