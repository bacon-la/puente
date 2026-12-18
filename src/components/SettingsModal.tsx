import React, { useState } from 'react';
import {
  Check,
  Compass,
  Moon,
  RotateCcw,
  SkipForward,
  Sun,
  Vibrate,
  Volume2,
  X,
} from 'lucide-react';
import { GameSettings } from '../types';
import {
  requestTiltPermissionFromGesture,
  TiltAction,
  TiltPermissionStatus,
  useTiltSensor,
} from '../hooks/useTiltSensor';
import { PWAInstallButton } from './PWAControls';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const [testingTilt, setTestingTilt] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<TiltPermissionStatus>('unknown');
  const [lastTestAction, setLastTestAction] = useState<TiltAction | null>(null);

  const { hasSignal, relativeDelta, screenOrientationLabel, recalibrateNow } = useTiltSensor({
    active: testingTilt,
    calibrating: false,
    invertTilt: settings.invertTilt,
    onTrigger: (action) => {
      setLastTestAction(action);
      window.setTimeout(() => setLastTestAction(null), 950);
    },
  });

  const handleToggleTiltTest = async () => {
    if (testingTilt) {
      setTestingTilt(false);
      return;
    }
    const status = await requestTiltPermissionFromGesture();
    setPermissionStatus(status);
    setTestingTilt(true);
    window.setTimeout(() => recalibrateNow(), 180);
  };

  // Clamp visual tilt bar (-45° to +45°)
  const clampedDelta = Math.max(-45, Math.min(45, relativeDelta));
  const meterPercent = ((clampedDelta + 45) / 90) * 100;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E2C29]/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#324641] p-5 sm:p-6 text-[#1E2C29] dark:text-[#F4F7F5]">
        <div className="flex items-center justify-between gap-3 mb-5">
          <h2 id="settings-title" className="text-lg font-extrabold">
            Ajustes
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ajustes"
            className="min-h-[40px] min-w-[40px] rounded-xl text-[#5C7680] hover:bg-[#E8EEEC] dark:hover:bg-[#273935] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Setup Theme */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {settings.setupTheme === 'dark' ? (
                <Moon className="w-4 h-4 text-[#5C7680] dark:text-[#9BB2BA]" />
              ) : (
                <Sun className="w-4 h-4 text-[#5C7680]" />
              )}
              <div>
                <div className="text-sm font-bold">Tema de inicio y repaso</div>
                <div className="text-xs text-[#5C7680] dark:text-[#9BB2BA]">
                  {settings.setupTheme === 'dark' ? 'Oscuro' : 'Claro (Desert Mist)'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  setupTheme: settings.setupTheme === 'dark' ? 'light' : 'dark',
                })
              }
              className="min-h-[40px] px-3.5 rounded-xl border border-[#C9D4D0] dark:border-[#324641] bg-[#F4F7F5] dark:bg-[#172320] text-xs font-bold whitespace-nowrap"
            >
              Cambiar a {settings.setupTheme === 'dark' ? 'claro' : 'oscuro'}
            </button>
          </div>

          {/* Active Play High-Contrast Surface */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E8EEEC] dark:border-[#2C3F3A]">
            <div>
              <div className="text-sm font-bold">Juego en pantalla oscura</div>
              <div className="text-xs text-[#5C7680] dark:text-[#9BB2BA]">
                Alto contraste Deep Slate Sage en la frente (recomendado)
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.activePlayDark}
              onClick={() =>
                onUpdateSettings({ activePlayDark: !settings.activePlayDark })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                settings.activePlayDark
                  ? 'bg-[#4F7068]'
                  : 'bg-[#C9D4D0] dark:bg-[#354B45]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  settings.activePlayDark ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Sound Toggle */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E8EEEC] dark:border-[#2C3F3A]">
            <div className="flex items-center gap-2.5">
              <Volume2 className="w-4 h-4 text-[#5C7680] dark:text-[#9BB2BA]" />
              <div>
                <div className="text-sm font-bold">Sonidos de ronda</div>
                <div className="text-xs text-[#5C7680] dark:text-[#9BB2BA]">
                  Tonos suaves para ¡Listo!, ¡Paso! y cuenta regresiva
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              onClick={() =>
                onUpdateSettings({ soundEnabled: !settings.soundEnabled })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                settings.soundEnabled
                  ? 'bg-[#3E7A5F]'
                  : 'bg-[#C9D4D0] dark:bg-[#354B45]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Haptics Toggle */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E8EEEC] dark:border-[#2C3F3A]">
            <div className="flex items-center gap-2.5">
              <Vibrate className="w-4 h-4 text-[#5C7680] dark:text-[#9BB2BA]" />
              <div>
                <div className="text-sm font-bold">Vibración táctil</div>
                <div className="text-xs text-[#5C7680] dark:text-[#9BB2BA]">
                  Aviso háptico al inclinar (donde sea compatible)
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.hapticsEnabled}
              onClick={() =>
                onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                settings.hapticsEnabled
                  ? 'bg-[#3E7A5F]'
                  : 'bg-[#C9D4D0] dark:bg-[#354B45]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  settings.hapticsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Equal-level Helpers Toggle */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E8EEEC] dark:border-[#2C3F3A]">
            <div>
              <div className="text-sm font-bold">Ayudas en mismo nivel</div>
              <div className="text-xs text-[#5C7680] dark:text-[#9BB2BA]">
                Mostrar 3 palabras de apoyo cuando ambos tienen el mismo nivel
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.sameLevelHelpers}
              onClick={() =>
                onUpdateSettings({ sameLevelHelpers: !settings.sameLevelHelpers })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                settings.sameLevelHelpers
                  ? 'bg-[#4F7068]'
                  : 'bg-[#C9D4D0] dark:bg-[#354B45]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  settings.sameLevelHelpers ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Forehead Tilt Calibration & Test Section */}
          <div className="pt-4 border-t border-[#C9D4D0] dark:border-[#324641] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#4F7068] dark:text-[#97BEB4]" />
                <h3 className="text-sm font-extrabold">Sensor de inclinación</h3>
              </div>
              <button
                type="button"
                onClick={handleToggleTiltTest}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold transition-colors ${
                  testingTilt
                    ? 'bg-[#1E2C29] dark:bg-[#4F7068] text-[#F4F7F5]'
                    : 'bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] text-[#1E2C29] dark:text-[#F4F7F5]'
                }`}
              >
                {testingTilt ? 'Detener prueba' : 'Probar inclinación'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">Invertir dirección</div>
                <div className="text-xs text-[#5C7680] dark:text-[#9BB2BA]">
                  Normal: abajo = ¡Listo!, arriba = ¡Paso!
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.invertTilt}
                onClick={() => onUpdateSettings({ invertTilt: !settings.invertTilt })}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                  settings.invertTilt
                    ? 'bg-[#5C7680]'
                    : 'bg-[#C9D4D0] dark:bg-[#354B45]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    settings.invertTilt ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {testingTilt && (
              <div className="rounded-2xl bg-[#F4F7F5] dark:bg-[#172320] border border-[#C9D4D0] dark:border-[#324641] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span className="text-[#5C7680] dark:text-[#9BB2BA]">
                    Vista: {screenOrientationLabel}
                  </span>
                  <span className="font-bold">
                    {hasSignal ? `${Math.round(relativeDelta)}°` : 'Sin sensor activo'}
                  </span>
                </div>

                {/* Live Visual Meter */}
                <div className="relative h-3 rounded-full bg-[#DCE5E2] dark:bg-[#273935] overflow-hidden">
                  <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-[#5C7680]/60" />
                  <div
                    className="absolute top-0 bottom-0 w-3 -ml-1.5 rounded-full bg-[#4F7068] transition-all duration-75"
                    style={{ left: `${meterPercent}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                  <span className="text-[#3E7A5F] dark:text-[#7BC4A3] font-bold">
                    ← ¡Listo!
                  </span>
                  <span className="text-[#5C7680]">Neutral</span>
                  <span className="text-[#8A6D5D] dark:text-[#D9B19B] font-bold">
                    ¡Paso! →
                  </span>
                </div>

                {lastTestAction && (
                  <div
                    className={`rounded-xl px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5 text-white ${
                      lastTestAction === 'correct' ? 'bg-[#3E7A5F]' : 'bg-[#8A6D5D]'
                    }`}
                  >
                    {lastTestAction === 'correct' ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Detectó ¡Listo!</span>
                      </>
                    ) : (
                      <>
                        <SkipForward className="w-4 h-4" />
                        <span>Detectó ¡Paso!</span>
                      </>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[#5C7680] dark:text-[#9BB2BA]">
                    {permissionStatus === 'denied'
                      ? 'Permiso denegado: usa los botones táctiles.'
                      : !hasSignal
                        ? 'En escritorio usa zonas táctiles o flechas.'
                        : 'Inclina tu teléfono para probar.'}
                  </span>
                  <button
                    type="button"
                    onClick={recalibrateNow}
                    className="min-h-[34px] px-2.5 rounded-lg border border-[#C9D4D0] dark:border-[#324641] text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Cero</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* PWA Install CTA inside Settings */}
          <div className="pt-3 border-t border-[#E8EEEC] dark:border-[#2C3F3A]">
            <PWAInstallButton />
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full min-h-[46px] rounded-xl bg-[#1E2C29] dark:bg-[#4F7068] text-[#F4F7F5] text-sm font-bold"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};
