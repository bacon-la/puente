import { useCallback, useEffect, useRef, useState } from 'react';

export type TiltAction = 'correct' | 'pass';

export type TiltPermissionStatus = 'unknown' | 'granted' | 'denied' | 'unsupported';

interface DeviceOrientationEventiOS extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function isOrientationSupported(): boolean {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
}

/**
 * Must be called directly inside a user tap handler (e.g., "¡Empezar!" button)
 * so iOS Safari allows DeviceOrientationEvent.requestPermission().
 */
export async function requestTiltPermissionFromGesture(): Promise<TiltPermissionStatus> {
  if (!isOrientationSupported()) return 'unsupported';

  const DOE = window.DeviceOrientationEvent as unknown as DeviceOrientationEventiOS;
  if (typeof DOE.requestPermission === 'function') {
    try {
      const result = await DOE.requestPermission();
      return result === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  return 'granted';
}

/**
 * Computes screen tilt angle in degrees relative to vertical (0° = upright on forehead,
 * negative = tilted face-down toward floor, positive = tilted face-up toward ceiling).
 *
 * Uses nz = cos(beta) * cos(gamma), which is the exact physical world-Z component of the
 * screen normal vector — continuous across all screen orientations (portrait, landscape-left,
 * landscape-right) without ±90° Euler sign flips.
 */
function computeScreenPitchDeg(beta: number | null, gamma: number | null): number | null {
  if (beta === null || gamma === null) return null;
  const bRad = (beta * Math.PI) / 180;
  const gRad = (gamma * Math.PI) / 180;
  const nz = Math.max(-1, Math.min(1, Math.cos(bRad) * Math.cos(gRad)));
  return (Math.asin(nz) * 180) / Math.PI;
}

interface UseTiltSensorOptions {
  active: boolean;
  calibrating: boolean;
  invertTilt: boolean;
  onTrigger?: (action: TiltAction) => void;
  thresholdDeg?: number;
  neutralBandDeg?: number;
  cooldownMs?: number;
}

export function useTiltSensor({
  active,
  calibrating,
  invertTilt,
  onTrigger,
  thresholdDeg = 26,
  neutralBandDeg = 12,
  cooldownMs = 1100,
}: UseTiltSensorOptions) {
  const [liveAngle, setLiveAngle] = useState<number | null>(null);
  const [baselineAngle, setBaselineAngle] = useState<number>(0);
  const [hasSignal, setHasSignal] = useState<boolean>(false);
  const [screenOrientationLabel, setScreenOrientationLabel] = useState<string>('horizontal');

  const samplesRef = useRef<number[]>([]);
  const baselineRef = useRef<number>(0);
  const lastTriggerAtRef = useRef<number>(0);
  const needsNeutralRef = useRef<boolean>(false);
  const onTriggerRef = useRef(onTrigger);

  useEffect(() => {
    onTriggerRef.current = onTrigger;
  }, [onTrigger]);

  // Reset calibration samples whenever entering calibrating state
  useEffect(() => {
    if (calibrating) {
      samplesRef.current = [];
      needsNeutralRef.current = false;
    }
  }, [calibrating]);

  const recalibrateNow = useCallback(() => {
    if (liveAngle !== null) {
      baselineRef.current = liveAngle;
      setBaselineAngle(liveAngle);
      needsNeutralRef.current = false;
    } else {
      samplesRef.current = [];
    }
  }, [liveAngle]);

  useEffect(() => {
    const updateOrient = () => {
      const landscape = window.innerWidth >= window.innerHeight;
      setScreenOrientationLabel(landscape ? 'horizontal' : 'vertical');
    };
    updateOrient();
    window.addEventListener('resize', updateOrient);
    window.addEventListener('orientationchange', updateOrient);
    return () => {
      window.removeEventListener('resize', updateOrient);
      window.removeEventListener('orientationchange', updateOrient);
    };
  }, []);

  useEffect(() => {
    if (!active && !calibrating) return;
    if (!isOrientationSupported()) return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const pitch = computeScreenPitchDeg(event.beta, event.gamma);
      if (pitch === null) return;

      setHasSignal(true);
      setLiveAngle(pitch);

      if (calibrating) {
        samplesRef.current.push(pitch);
        // Rolling average for smooth resting-posture calibration
        const recent = samplesRef.current.slice(-24);
        const avg = recent.reduce((acc, v) => acc + v, 0) / recent.length;
        baselineRef.current = avg;
        setBaselineAngle(avg);
        return;
      }

      if (!active) return;

      const rawDelta = pitch - baselineRef.current;
      const delta = invertTilt ? -rawDelta : rawDelta;

      // Require returning near neutral before triggering again
      if (needsNeutralRef.current) {
        if (Math.abs(delta) <= neutralBandDeg) {
          needsNeutralRef.current = false;
        }
        return;
      }

      const now = Date.now();
      if (now - lastTriggerAtRef.current < cooldownMs) {
        return;
      }

      // Tilt down (face toward floor -> negative delta) = ¡Listo!
      if (delta <= -thresholdDeg) {
        lastTriggerAtRef.current = now;
        needsNeutralRef.current = true;
        onTriggerRef.current?.('correct');
      } else if (delta >= thresholdDeg) {
        // Tilt up (face toward ceiling -> positive delta) = ¡Paso!
        lastTriggerAtRef.current = now;
        needsNeutralRef.current = true;
        onTriggerRef.current?.('pass');
      }
    };

    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, [active, calibrating, invertTilt, thresholdDeg, neutralBandDeg, cooldownMs]);

  const relativeDelta =
    liveAngle !== null
      ? (invertTilt ? -(liveAngle - baselineAngle) : liveAngle - baselineAngle)
      : 0;

  return {
    hasSignal,
    liveAngle,
    baselineAngle,
    relativeDelta,
    screenOrientationLabel,
    recalibrateNow,
  };
}
