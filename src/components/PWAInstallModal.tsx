import React, { useState } from "react";
import { Download, Smartphone, WifiOff, X, Check, Share2, Package } from "lucide-react";
import { usePWAInstall, useOnlineStatus } from "../hooks/usePWAInstall";

export const PWAInstallButton: React.FC<{ onOpenGuide?: () => void }> = ({ onOpenGuide }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        id="pwa-install-direct-btn"
        className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg sm:rounded-xl border border-emerald-500/70 bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-200 text-[11px] sm:text-xs font-sans font-semibold shadow-sm cursor-pointer h-8 sm:h-9 transition-all"
        title="Εγκατάσταση εφαρμογής για χρήση Offline στο κινητό και στον υπολογιστή"
      >
        <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span className="whitespace-nowrap">Εγκατάσταση Offline</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          id="pwa-install-ios-btn"
          className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg sm:rounded-xl border border-amber-500/60 bg-[#1c1610] hover:bg-[#281f15] text-[#ffd700] text-[11px] sm:text-xs font-sans font-semibold shadow-sm cursor-pointer h-8 sm:h-9 transition-all"
        >
          <Share2 className="w-3.5 h-3.5 shrink-0" />
          <span className="whitespace-nowrap">Εγκατάσταση iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-[#c89b3c]/60 bg-[#16120e] p-5 text-[#f5ecd8] shadow-2xl space-y-3 text-left font-serif">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#ffd700]">Εγκατάσταση σε iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-lg hover:bg-white/10 text-[#a69680] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[#d4c3aa]">
                1. Πατήστε το κουμπί <strong>Κοινοποίηση (Share)</strong> στη γραμμή του Safari.<br />
                2. Επιλέξτε <strong>«Προσθήκη στην οθόνη Αφετηρίας»</strong> (Add to Home Screen).<br />
                3. Η εφαρμογή αποθηκεύεται τοπικά και λειτουργεί και χωρίς ίντερνετ.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs cursor-pointer"
              >
                Κατάλαβα
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (onOpenGuide) {
    return null;
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#1e1710] border border-amber-500/70 px-3.5 py-2 text-xs font-serif text-[#ffd700] shadow-2xl"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Λειτουργία Offline — Χρήση αποθηκευμένων δεδομένων</span>
    </div>
  );
};

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copiedCmd, setCopiedCmd] = useState(false);

  if (!isOpen) return null;

  const apkCommands = `npm install
npm run build:apk
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android`;

  const handleCopy = () => {
    navigator.clipboard.writeText(apkCommands);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border border-[#c89b3c]/60 bg-[#15110d] text-[#f5ecd8] shadow-2xl overflow-hidden my-auto font-serif">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#3a2d1d] bg-[#1b1610]">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-[#ffd700]" />
            <h2 className="text-base sm:text-lg font-bold text-[#ffd700]">
              Εγκατάσταση Offline &amp; Δημιουργία Android APK
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#a69680] hover:text-white cursor-pointer"
            aria-label="Κλείσιμο"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[78vh] overflow-y-auto gold-scrollbar text-xs sm:text-sm">
          {/* Section 1: Instant PWA Offline Install */}
          <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-950/20 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-bold text-emerald-300 flex items-center gap-2">
                <Download className="w-4 h-4" />
                1. Άμεση Εγκατάσταση Offline (PWA)
              </h3>
              {isInstalled && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[11px] font-bold">
                  Ήδη Εγκατεστημένο
                </span>
              )}
            </div>
            <p className="text-[#d4c3aa] text-xs leading-relaxed">
              Ο υπολογιστής ισοψηφίας, όλες οι 21 καρτέλες, τα γραφήματα, η εξαγωγή εικόνας/PDF και ο Θησαυρός αποθηκεύονται στη συσκευή μέσω Service Worker και λειτουργούν χωρίς σύνδεση ίντερνετ.
            </p>
            {isInstallable ? (
              <button
                type="button"
                onClick={async () => {
                  await install();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Download className="w-4 h-4" />
                Εγκατάσταση στη Συσκευή Τώρα
              </button>
            ) : isIOS ? (
              <p className="text-xs text-amber-200 bg-black/30 p-2.5 rounded-lg border border-amber-500/30">
                Σε Safari (iPhone/iPad): Πατήστε <strong>Κοινοποίηση (Share)</strong> ➔ <strong>Προσθήκη στην οθόνη Αφετηρίας</strong>.
              </p>
            ) : (
              <p className="text-xs text-amber-200 bg-black/30 p-2.5 rounded-lg border border-amber-500/30">
                Σε Chrome (Android/Desktop): Πατήστε το μενού (⋮) του browser ➔ <strong>Εγκατάσταση εφαρμογής</strong> / <strong>Προσθήκη στην αρχική οθόνη</strong>.
              </p>
            )}
          </div>

          {/* Section 2: Standalone Android APK via Capacitor */}
          <div className="p-4 rounded-xl border border-[#c89b3c]/40 bg-[#1c1610] space-y-2.5">
            <h3 className="font-bold text-[#ffd700] flex items-center gap-2">
              <Package className="w-4 h-4" />
              2. Δημιουργία Αυτόνομου Αρχείου APK (Android)
            </h3>
            <p className="text-[#d4c3aa] text-xs leading-relaxed">
              Το έργο περιλαμβάνει έτοιμη ρύθμιση Capacitor. Αφού κατεβάσετε τα αρχεία (Download ZIP) στον υπολογιστή σας και έχετε Node.js &amp; Android Studio:
            </p>
            <pre className="p-3 rounded-xl bg-[#0d0a07] border border-[#3a2d1d] text-[11px] font-mono text-amber-200 overflow-x-auto select-all">
              {apkCommands}
            </pre>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-[11px] text-[#a69680]">
                Στο Android Studio επιλέγετε: <strong>Build ➔ Build App Bundle(s) / APK(s) ➔ Build APK(s)</strong>.
              </p>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg bg-[#2a2015] hover:bg-[#3a2c1d] border border-[#c89b3c]/50 text-[#ffd700] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Download className="w-3.5 h-3.5" />}
                {copiedCmd ? "Αντιγράφηκε!" : "Αντιγραφή εντολών"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
