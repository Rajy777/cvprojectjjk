import { useEffect, useRef, useState } from 'react';
import { ControlsBar } from './components/ControlsBar';
import { HelpModal } from './components/HelpModal';
import { HudOverlay } from './components/HudOverlay';
import { StartOverlay } from './components/StartOverlay';
import { JjkEngine } from './engine/renderer';
import type { EngineSnapshot } from './types/jjk';

const INITIAL_SNAPSHOT: EngineSnapshot = {
  mode: 'idle',
  character: 'gojo',
  gesture: 'NEUTRAL',
  leftGesture: 'NEUTRAL',
  rightGesture: 'NEUTRAL',
  activeTechnique: null,
  confidence: 0,
  techniqueReady: false,
  domainActive: false,
  domainElapsed: 0,
  domainCharge: 0,
  blackFlashActive: false,
  blackFlashFistActive: false,
  blackFlashCount: 0,
  hollowPurpleActive: false,
  hollowPurpleElapsed: 0,
  mahoragaActive: false,
  mahoragaAdaptCount: 0,
  handSpeed: 0,
  handCount: 0,
  fps: 60,
  particleCount: 0,
  particleCap: 500,
  muted: false,
  showLandmarks: false,
  facingMode: 'user',
  trackerState: 'idle',
  trackerMessage: null,
  cameraError: null,
  voiceSupported: false,
  voiceActive: false,
  voiceStatus: null,
  lastVoiceCommand: null,
  lastEventBanner: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const engineRef = useRef<JjkEngine | null>(null);

  const [snapshot, setSnapshot] = useState<EngineSnapshot>(INITIAL_SNAPSHOT);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const engine = new JjkEngine(canvas, video, setSnapshot);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Laptop / Desktop keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const engine = engineRef.current;
      if (!engine) return;

      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (helpOpen) {
          setHelpOpen(false);
        } else {
          engine.stopActiveEffect();
        }
        return;
      }

      if (snapshot.mode === 'idle') return;

      switch (key) {
        case 'g':
          engine.setCharacter('gojo');
          break;
        case 's':
          engine.setCharacter('sukuna');
          break;
        case 'd':
          engine.triggerDomainExpansion();
          break;
        case 'b':
          engine.triggerBlackFlash();
          break;
        case 'p':
          engine.triggerHollowPurple();
          break;
        case 'w':
          engine.toggleMahoragaWheel();
          break;
        case 'l':
          engine.toggleLandmarks();
          break;
        case 'm':
          engine.toggleMute();
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [helpOpen, snapshot.mode]);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.type === 'pointerdown' || e.buttons > 0) {
      engineRef.current?.emitPointerBurst(e.clientX, e.clientY);
    }
  };

  return (
    <main className="app-shell">
      <video ref={videoRef} className="stage-video" playsInline muted autoPlay />
      <canvas
        ref={canvasRef}
        className="stage-canvas"
        onPointerDown={handlePointer}
        onPointerMove={handlePointer}
      />

      {snapshot.mode === 'idle' ? (
        <StartOverlay
          onStartCamera={() => {
            void engineRef.current?.startWithCamera();
          }}
          onStartTouch={() => {
            engineRef.current?.startTouchOnly();
          }}
        />
      ) : (
        <>
          <HudOverlay snapshot={snapshot} />
          <ControlsBar
            snapshot={snapshot}
            onFlipCamera={() => {
              void engineRef.current?.flipCamera();
            }}
            onToggleLandmarks={() => engineRef.current?.toggleLandmarks()}
            onToggleVoice={() => engineRef.current?.toggleVoice()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onOpenHelp={() => setHelpOpen(true)}
          />
        </>
      )}

      <HelpModal
        open={helpOpen}
        voiceSupported={snapshot.voiceSupported}
        onClose={() => setHelpOpen(false)}
      />
    </main>
  );
}
