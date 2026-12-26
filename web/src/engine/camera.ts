import type { CameraFacing, CoverTransform, NormalizedLandmark, Point2D } from '../types/jjk';

export interface CameraResult {
  stream: MediaStream | null;
  error: string | null;
}

export async function startCamera(
  videoEl: HTMLVideoElement,
  facingMode: CameraFacing = 'user',
): Promise<CameraResult> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return {
      stream: null,
      error: 'Camera API unavailable in this browser or non-HTTPS origin. Use Touch-Only Mode.',
    };
  }

  stopCamera(videoEl);

  const constraints: MediaStreamConstraints = {
    audio: false,
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  };

  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    videoEl.srcObject = stream;
    videoEl.setAttribute('playsinline', 'true');
    videoEl.muted = true;
    await videoEl.play();
    return { stream, error: null };
  } catch (err) {
    const message = classifyCameraError(err);
    return { stream: null, error: message };
  }
}

export function stopCamera(videoEl: HTMLVideoElement | null, stream?: MediaStream | null): void {
  const activeStream = stream ?? (videoEl?.srcObject as MediaStream | null | undefined);
  if (activeStream) {
    for (const track of activeStream.getTracks()) {
      track.stop();
    }
  }
  if (videoEl) {
    videoEl.srcObject = null;
  }
}

function classifyCameraError(err: unknown): string {
  if (err instanceof DOMException) {
    switch (err.name) {
      case 'NotAllowedError':
      case 'PermissionDeniedError':
        return 'Camera permission denied. Allow access in browser settings or continue in Touch-Only Mode.';
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return 'No camera detected on this device. Switching cleanly to Touch-Only Mode.';
      case 'NotReadableError':
      case 'TrackStartError':
        return 'Camera is currently in use by another application.';
      case 'OverconstrainedError':
        return 'Requested camera facing mode is unavailable on this device.';
      default:
        return err.message || 'Unable to start camera stream.';
    }
  }
  return err instanceof Error ? err.message : 'Unable to start camera stream.';
}

/**
 * Computes object-cover destination geometry so the webcam frame fills
 * any viewport aspect ratio (portrait phone, landscape phone, tablet, desktop)
 * without stretching or leaving black bars.
 */
export function computeCoverTransform(
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number,
  mirror: boolean,
): CoverTransform {
  if (srcWidth <= 0 || srcHeight <= 0 || dstWidth <= 0 || dstHeight <= 0) {
    return { drawWidth: dstWidth, drawHeight: dstHeight, offsetX: 0, offsetY: 0, mirror };
  }

  const srcAspect = srcWidth / srcHeight;
  const dstAspect = dstWidth / dstHeight;

  let drawWidth: number;
  let drawHeight: number;
  let offsetX: number;
  let offsetY: number;

  if (dstAspect > srcAspect) {
    drawWidth = dstWidth;
    drawHeight = dstWidth / srcAspect;
    offsetX = 0;
    offsetY = (dstHeight - drawHeight) * 0.5;
  } else {
    drawHeight = dstHeight;
    drawWidth = dstHeight * srcAspect;
    offsetX = (dstWidth - drawWidth) * 0.5;
    offsetY = 0;
  }

  return { drawWidth, drawHeight, offsetX, offsetY, mirror };
}

/**
 * Maps a normalized MediaPipe landmark [0..1] into exact canvas pixel
 * coordinates matching the object-cover mirrored/unmirrored video draw.
 */
export function mapLandmarkToCanvas(
  lm: NormalizedLandmark,
  transform: CoverTransform,
): Point2D {
  const nx = transform.mirror ? 1 - lm.x : lm.x;
  return {
    x: transform.offsetX + nx * transform.drawWidth,
    y: transform.offsetY + lm.y * transform.drawHeight,
  };
}
