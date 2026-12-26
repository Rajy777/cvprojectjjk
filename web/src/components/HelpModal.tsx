import { ShieldCheck, X } from 'lucide-react';

interface HelpModalProps {
  open: boolean;
  voiceSupported: boolean;
  onClose: () => void;
}

export function HelpModal({ open, voiceSupported, onClose }: HelpModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="help-title">Controls, Gestures &amp; Voice</h2>
          <button type="button" className="dock-icon-btn" onClick={onClose} aria-label="Close help">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <section className="help-section">
            <h3>Canonical JJK Hand Signs (Auto-Detected)</h3>
            <div className="help-table">
              <div className="help-row">
                <span className="help-key">Left Index Finger</span>
                <span>Cursed Technique Reversal: <strong>RED (赫)</strong></span>
              </div>
              <div className="help-row">
                <span className="help-key">Right Index Finger</span>
                <span>Cursed Technique Lapse: <strong>BLUE (蒼)</strong></span>
              </div>
              <div className="help-row">
                <span className="help-key">Combine Both Index Tips</span>
                <span>Fuses Red + Blue into <strong>HOLLOW PURPLE (虚式「茈」)</strong></span>
              </div>
              <div className="help-row">
                <span className="help-key">Closed Fist</span>
                <span><strong>BLACK FLASH (黒閃)</strong> Black-Blue Neon Fist of Fire</span>
              </div>
              <div className="help-row">
                <span className="help-key">Fast Fist Punch / Flick</span>
                <span>Explosive full-screen <strong>Black Flash</strong> impact + SFX</span>
              </div>
              <div className="help-row">
                <span className="help-key">Index + Middle Cross (Hold 0.4s)</span>
                <span><em>Taishakuten-in</em> → Auto <strong>Infinite Void</strong></span>
              </div>
              <div className="help-row">
                <span className="help-key">Middle + Ring Up / Double Fist</span>
                <span><em>Enmaten</em> → Auto <strong>Malevolent Shrine</strong></span>
              </div>
              <div className="help-row">
                <span className="help-key">Full Open Palm (All 5 Fingers)</span>
                <span>Summon <strong>Mahoraga Wheel (魔虚羅)</strong> above your head — stepped 45° golden rotation + chime</span>
              </div>
              <div className="help-row">
                <span className="help-key">Curved Claw</span>
                <span>Sukuna Mode + Cleave/Dismantle slash sparks</span>
              </div>
            </div>
          </section>

          <section className="help-section">
            <h3>Keyboard Shortcuts (Laptop / Desktop)</h3>
            <div className="help-table">
              <div className="help-row"><span className="help-key"><kbd>G</kbd></span><span>Gojo Mode</span></div>
              <div className="help-row"><span className="help-key"><kbd>S</kbd></span><span>Sukuna Mode</span></div>
              <div className="help-row"><span className="help-key"><kbd>D</kbd></span><span>Domain Expansion (4.0s)</span></div>
              <div className="help-row"><span className="help-key"><kbd>B</kbd></span><span>Black Flash (0.35s)</span></div>
              <div className="help-row"><span className="help-key"><kbd>P</kbd></span><span>Hollow Purple (2.5s)</span></div>
              <div className="help-row"><span className="help-key"><kbd>W</kbd></span><span>Toggle Mahoraga Wheel</span></div>
              <div className="help-row"><span className="help-key"><kbd>L</kbd></span><span>Toggle Hand Landmarks Debug</span></div>
              <div className="help-row"><span className="help-key"><kbd>M</kbd></span><span>Mute / Unmute Procedural Audio</span></div>
              <div className="help-row"><span className="help-key"><kbd>ESC</kbd></span><span>Stop active effect or close modal</span></div>
            </div>
          </section>

          <section className="help-section">
            <h3>
              Voice Commands{' '}
              <span className={`inline-badge ${voiceSupported ? 'ok' : 'warn'}`}>
                {voiceSupported ? 'Supported' : 'Unsupported in browser'}
              </span>
            </h3>
            <p className="help-note">
              Microphone never auto-starts. Tap the mic icon in the bottom dock to listen.
            </p>
            <div className="help-table">
              <div className="help-row"><span className="help-key">“Domain Expansion”</span><span>Active character domain</span></div>
              <div className="help-row"><span className="help-key">“Infinite Void”</span><span>Gojo Domain Expansion</span></div>
              <div className="help-row"><span className="help-key">“Malevolent Shrine”</span><span>Sukuna Domain Expansion</span></div>
              <div className="help-row"><span className="help-key">“Black Flash”</span><span>Trigger Black Flash VFX + SFX</span></div>
              <div className="help-row"><span className="help-key">“Hollow” / “Convergence”</span><span>Hollow Purple sequence</span></div>
              <div className="help-row"><span className="help-key">“Gojo” / “Satoru”</span><span>Switch to Gojo Mode</span></div>
              <div className="help-row"><span className="help-key">“Sukuna” / “Ryomen”</span><span>Switch to Sukuna Mode</span></div>
            </div>
          </section>

          <div className="privacy-pill">
            <ShieldCheck size={16} className="privacy-icon" />
            <span>
              All video frames, hand landmarks, and audio synthesis run 100% client-side on your
              device. Nothing is recorded or sent to any server.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
