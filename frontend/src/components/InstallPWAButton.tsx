import { useEffect, useState } from 'react';
import { Download, X, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export default function InstallPWAButton() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [show, setShow] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
    if (standalone) { setInstalled(true); return; }

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    setIsIos(ios);
    if (ios) setShow(true);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setShow(true);
    };
    const onInstalled = () => { setInstalled(true); setShow(false); setDeferred(null); };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!show || installed) return null;

  const install = async () => {
    if (!deferred) {
      // iOS fallback: show quick hint then keep button (Safari has no prompt API)
      alert('To install: tap Share, then "Add to Home Screen".');
      return;
    }
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === 'accepted') { setShow(false); setInstalled(true); }
    setDeferred(null);
  };

  return (
    <div className="fixed bottom-4 right-4 z-[70] max-w-[calc(100vw-2rem)]">
      <div className="flex items-center gap-2 rounded-2xl border border-primary-200 bg-white/95 p-2 pr-2 shadow-lg backdrop-blur dark:border-primary-800 dark:bg-surface-800/95">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-600 text-white shadow-sm">
          <img src="/logo.png" alt="K-CONNECT" className="h-8 w-8 rounded-md bg-white object-contain p-0.5" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        </div>
        <div className="min-w-0 pr-1">
          <p className="text-xs font-semibold text-surface-900 dark:text-surface-50">Install K-CONNECT</p>
          <p className="text-[11px] text-surface-500 dark:text-surface-400">{isIos && !deferred ? 'Add to Home Screen' : 'Mobile & Windows app'}</p>
        </div>
        <button onClick={install} className="btn-primary !min-h-10 !px-3 !py-2 text-xs">
          {isIos && !deferred ? <Smartphone size={14} className="mr-1" /> : <Download size={14} className="mr-1" />}
          Install
        </button>
        <button onClick={() => setShow(false)} className="icon-btn !h-9 !w-9" aria-label="Dismiss install">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
