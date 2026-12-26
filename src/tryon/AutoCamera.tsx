// Real-time face tracking (Google ML Kit through Vision Camera). Needs a native build (EAS / expo run), not Expo Go.
import React, { memo, useCallback, useEffect, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { CameraRef, useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera';
import { Camera } from 'react-native-vision-camera-face-detector';
import type { Face } from 'react-native-vision-camera-face-detector';
import type { FaceSample } from './fit';
import { luxFromExposure } from './light';

export function useAutoPermission() {
  const p = useCameraPermission();
  return { granted: p.hasPermission, loading: false, request: () => { p.requestPermission(); } };
}

export function toSample(f: Face): FaceSample {
  const xs = f.contours?.FACE?.map((p) => p.x);
  return {
    outlinePx: xs && xs.length > 20 ? Math.max(...xs) - Math.min(...xs) : undefined,
    frame: f.frameWidth > 0 && f.frameHeight > 0 ? { w: f.frameWidth, h: f.frameHeight } : undefined,
    leftEye: f.landmarks?.LEFT_EYE, rightEye: f.landmarks?.RIGHT_EYE,
    bounds: f.bounds, yawDeg: f.yawAngle, pitchDeg: f.pitchAngle, nose: f.landmarks?.NOSE_BASE,
  };
}

/** A still from the camera. `mirror` = the image must be flipped horizontally to look like the (mirrored) front preview. */
export type Shot = { uri: string; mirror: boolean };
export type ShootFn = (o?: { silent?: boolean }) => Promise<Shot | null>;

type Snapshot = Awaited<ReturnType<CameraRef['takeSnapshot']>>;
/** What the rest of the try-on may ask of the running camera. Calls, not props: a changed prop makes the camera session start again. */
export type CameraTools = {
  /** Scene light estimated from the camera's own exposure. Null on Android, where the camera does not report it. */
  lux: () => number | null;
  /** Dark room: low-light mode where the phone has it, else a slightly longer exposure. Safe to call often. */
  boost: (on: boolean) => Promise<void>;
  /** The preview as shown (view size, already mirrored), without a shutter. Android only; null elsewhere. */
  snapshot: () => Promise<Snapshot | null>;
};

export const AutoCamera = memo(function AutoCamera({ facing, active, outline, onFace, onError, shootRef, toolsRef }: {
  facing: 'front' | 'back'; active: boolean;
  onFace: (s: FaceSample | null) => void;
  onError?: (e: unknown) => void;
  /** Also find the outline of the face (for the head width, on phones without the face mesh). */
  outline?: boolean;
  shootRef?: React.MutableRefObject<ShootFn | null>;
  toolsRef?: React.MutableRefObject<CameraTools | null>;
}) {
  const cam = useRef<CameraRef | null>(null);
  const device = useCameraDevice(facing);
  const photoOutput = usePhotoOutput({ qualityPrioritization: 'speed' });
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const handle = useCallback((faces: Face[]) => {
    if (!alive.current) return;
    if (faces.length === 0) { onFace(null); return; }
    // The largest face is the person trying the glasses on.
    const best = faces.reduce((a, b) => (b.bounds.width * b.bounds.height > a.bounds.width * a.bounds.height ? b : a));
    onFace(toSample(best));
  }, [onFace]);

  const fail = useCallback((e: unknown) => { if (alive.current) { onFace(null); onError?.(e); } }, [onFace, onError]);

  useEffect(() => {
    if (!shootRef) return;
    shootRef.current = async (o) => {
      let photo: Awaited<ReturnType<typeof photoOutput.capturePhoto>> | null = null;
      try {
        photo = await photoOutput.capturePhoto({ flashMode: 'off', enableShutterSound: !o?.silent }, {});
        const uri = await photo.saveToTemporaryFileAsync();
        // Raw photos are un-mirrored for the front camera while the preview is mirrored: flip to match what the user saw.
        return { uri: uri.startsWith('file://') ? uri : `file://${uri}`, mirror: facing === 'front' && !photo.isMirrored };
      } catch {
        return null; // caller falls back to a screen capture
      } finally {
        try { photo?.dispose(); } catch { /* already disposed */ }
      }
    };
    return () => { shootRef.current = null; };
  }, [shootRef, photoOutput, facing]);

  useEffect(() => {
    if (!toolsRef) return;
    let applied: { c: unknown; on: boolean } | null = null;
    toolsRef.current = {
      lux: () => { try { const c = cam.current?.controller; return c ? luxFromExposure(c.iso, c.exposureDuration, c.exposureBias) : null; } catch { return null; } },
      boost: async (on) => {
        const c = cam.current?.controller;
        if (!c || (applied ? applied.c === c && applied.on === on : !on)) return; // a new session starts without the boost
        applied = { c, on };
        try {
          const d = c.device;
          if (d.supportsLowLightBoost) await c.configure({ enableLowLightBoost: on });
          // iPhone counts in EV; Android in steps of its own (a third or a sixth of an EV), so take a part of its range
          else if (d.supportsExposureBias) await c.setExposureBias(on ? (Platform.OS === 'android' ? Math.round(d.maxExposureBias * 0.4) : Math.min(0.7, d.maxExposureBias)) : 0);
        } catch { /* not on this phone: the screen light alone */ }
      },
      snapshot: async () => { if (Platform.OS !== 'android') return null; try { return (await cam.current?.takeSnapshot()) ?? null; } catch { return null; } },
    };
    return () => { toolsRef.current = null; };
  }, [toolsRef]);

  if (!device) return null;
  return (
    <Camera
      ref={cam}
      style={StyleSheet.absoluteFill}
      device={device}
      isActive={active}
      cameraFacing={facing}
      outputs={[photoOutput]}
      autoMode
      runLandmarks
      runContours={!!outline}
      performanceMode="fast"
      minFaceSize={0.2}
      onFacesDetected={handle}
      onError={fail}
    />
  );
});
