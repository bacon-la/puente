import React, { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#4F7068] text-[#F4F7F5] font-semibold transition-colors hover:bg-[#3F5C55] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F7068] whitespace-nowrap shrink-0 ${
          compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm w-full'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Instalar app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D4D0] dark:border-[#344843] bg-[#FFFFFF] dark:bg-[#243430] text-[#1E2C29] dark:text-[#F4F7F5] font-semibold transition-colors hover:bg-[#F4F7F5] dark:hover:bg-[#2C403B] whitespace-nowrap shrink-0 ${
            compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm w-full'
          }`}
        >
          <Share className="w-4 h-4 shrink-0" />
          <span>Instalar en iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2C29]/70 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] dark:bg-[#1E2C29] border border-[#C9D4D0] dark:border-[#344843] p-6 text-[#1E2C29] dark:text-[#F4F7F5]">
              <div className="flex items-start justify-between gap-4">
                <h3 id="ios-install-title" className="text-lg font-bold">
                  Instalar en iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar"
                  className="min-h-[40px] min-w-[40px] -mt-2 -mr-2 flex items-center justify-center rounded-xl text-[#5C7680] hover:bg-[#E8EEEC] dark:hover:bg-[#2A3C38]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-[#354844] dark:text-[#C9D4D0]">
                <li>
                  <span className="font-mono-tabular font-bold text-[#4F7068] dark:text-[#96B8AF] mr-2">
                    1.
                  </span>
                  Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.
                </li>
                <li>
                  <span className="font-mono-tabular font-bold text-[#4F7068] dark:text-[#96B8AF] mr-2">
                    2.
                  </span>
                  Baja y elige <strong>Agregar a inicio</strong>.
                </li>
                <li>
                  <span className="font-mono-tabular font-bold text-[#4F7068] dark:text-[#96B8AF] mr-2">
                    3.
                  </span>
                  Abre Puente desde tu pantalla de inicio para jugar sin conexión.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full min-h-[44px] rounded-xl bg-[#1E2C29] dark:bg-[#4F7068] text-[#F4F7F5] text-sm font-semibold hover:opacity-95 transition-opacity"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-[#1E2C29] text-[#F4F7F5] border border-[#4F7068] px-3.5 py-2 text-xs font-medium shadow-md whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#9BBFB6] shrink-0" />
      <span>Sin conexión — mazo listo offline</span>
    </div>
  );
};
