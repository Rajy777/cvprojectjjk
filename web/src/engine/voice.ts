import type { VoiceEvent } from '../types/jjk';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike | undefined;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function mapTranscriptToVoiceEvent(rawText: string): VoiceEvent | null {
  const text = rawText.toLowerCase().trim();
  if (!text) return null;

  if (text.includes('infinite void') || text.includes('unlimited void')) {
    return 'GOJO_DOMAIN';
  }
  if (text.includes('malevolent shrine')) {
    return 'SUKUNA_DOMAIN';
  }
  if (text.includes('domain expansion')) {
    return 'DOMAIN_EXPANSION';
  }
  if (text.includes('black flash')) {
    return 'BLACK_FLASH';
  }
  if (text.includes('hollow') || text.includes('convergence') || text.includes('purple')) {
    return 'HOLLOW_PURPLE';
  }
  if (text.includes('gojo') || text.includes('satoru')) {
    return 'SWITCH_GOJO';
  }
  if (text.includes('sukuna') || text.includes('ryomen')) {
    return 'SWITCH_SUKUNA';
  }

  return null;
}

export interface VoiceCallbacks {
  onCommand: (event: VoiceEvent, transcript: string) => void;
  onStateChange: (active: boolean, status: string | null) => void;
}

/**
 * Optional Web Speech API voice controller.
 * NEVER auto-starts the microphone — requires explicit user toggle.
 */
export class VoiceController {
  public readonly supported: boolean;
  private recognition: SpeechRecognitionLike | null = null;
  private active = false;
  private wantListening = false;
  private lastEventAt = 0;
  private callbacks: VoiceCallbacks;

  constructor(callbacks: VoiceCallbacks) {
    this.callbacks = callbacks;
    this.supported = getSpeechRecognitionCtor() !== null;
  }

  public isActive(): boolean {
    return this.active;
  }

  public toggle(): boolean {
    if (this.wantListening) {
      this.stop();
      return false;
    }
    this.start();
    return this.wantListening;
  }

  public start(): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.callbacks.onStateChange(false, 'Voice unsupported in this browser');
      return;
    }

    if (this.wantListening) return;
    this.wantListening = true;

    try {
      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (ev) => {
        const resultIdx = ev.resultIndex ?? ev.results.length - 1;
        const result = ev.results[resultIdx];
        const transcript = result?.[0]?.transcript ?? '';
        const mapped = mapTranscriptToVoiceEvent(transcript);
        const now = performance.now();
        if (mapped && now - this.lastEventAt > 600) {
          this.lastEventAt = now;
          this.callbacks.onCommand(mapped, transcript.trim());
        }
      };

      recognition.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          this.wantListening = false;
          this.active = false;
          this.callbacks.onStateChange(false, 'Microphone permission denied');
        } else if (ev.error === 'no-speech') {
          // Benign timeout while waiting for user command
        } else {
          this.callbacks.onStateChange(this.active, `Voice: ${ev.error}`);
        }
      };

      recognition.onend = () => {
        if (this.wantListening) {
          try {
            recognition.start();
          } catch {
            this.wantListening = false;
            this.active = false;
            this.callbacks.onStateChange(false, 'Voice stopped');
          }
        } else {
          this.active = false;
          this.callbacks.onStateChange(false, null);
        }
      };

      recognition.start();
      this.recognition = recognition;
      this.active = true;
      this.callbacks.onStateChange(true, 'Listening...');
    } catch {
      this.wantListening = false;
      this.active = false;
      this.callbacks.onStateChange(false, 'Unable to start microphone');
    }
  }

  public stop(): void {
    this.wantListening = false;
    this.active = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore stop errors
      }
      this.recognition = null;
    }
    this.callbacks.onStateChange(false, null);
  }
}
