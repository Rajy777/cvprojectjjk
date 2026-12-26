import { Camera, Hand, ShieldCheck, Sparkles } from 'lucide-react';

interface StartOverlayProps {
  onStartCamera: () => void;
  onStartTouch: () => void;
}

export function StartOverlay({ onStartCamera, onStartTouch }: StartOverlayProps) {
  return (
    <div className="start-overlay" role="dialog" aria-modal="true" aria-labelledby="start-title">
      <div className="start-backdrop-glow start-glow-blue" aria-hidden="true" />
      <div className="start-backdrop-glow start-glow-red" aria-hidden="true" />

      <div className="start-card">
        <div className="start-eyebrow">
          <Sparkles size={13} />
          <span>JUJUTSU KAISEN · AR VFX ENGINE</span>
        </div>

        <h1 id="start-title" className="start-title">
          ENTER <span className="start-title-accent">DOMAIN</span>
        </h1>

        <p className="start-subtitle">
          Trigger <strong>Infinite Void</strong>, <strong>Malevolent Shrine</strong>,{' '}
          <strong>Black Flash</strong>, and <strong>Hollow Purple</strong> with real-time hand
          tracking, touch controls, or optional voice commands.
        </p>

        <div className="privacy-pill">
          <ShieldCheck size={16} className="privacy-icon" />
          <span>
            100% local &amp; private — camera processing runs strictly in your browser with zero
            uploads or backend servers.
          </span>
        </div>

        <div className="start-actions">
          <button type="button" className="btn-start btn-start-primary" onClick={onStartCamera}>
            <Camera size={18} />
            <span>Start with Camera</span>
          </button>

          <button type="button" className="btn-start btn-start-secondary" onClick={onStartTouch}>
            <Hand size={18} />
            <span>Touch-Only Mode</span>
          </button>
        </div>

        <div className="start-hints">
          <span>Dark cosmic canvas available with no camera required</span>
          <span className="dot-sep" aria-hidden="true">·</span>
          <span>Audio unlocks on tap</span>
        </div>
      </div>
    </div>
  );
}
