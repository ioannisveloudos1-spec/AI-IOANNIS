import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && !(window as any).Capacitor?.isNativePlatform?.()) {
  try {
    registerSW({
      immediate: true,
      onOfflineReady() {
        console.info('Λεξάριθμος: Έτοιμο για χρήση Offline.');
      },
    });
  } catch (err) {
    console.warn('Service Worker registration skipped:', err);
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error?.message || 'Άγνωστο σφάλμα φόρτωσης' };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0d0c0a] text-[#e8dfd1] flex items-center justify-center p-6 font-serif">
          <div className="max-w-md w-full rounded-2xl border border-[#c89b3c]/50 bg-[#17130e] p-6 text-center space-y-4 shadow-2xl">
            <h1 className="text-xl font-bold text-[#ffd700]">Παρουσιάστηκε σφάλμα φόρτωσης</h1>
            <p className="text-sm text-[#d4c3aa] break-words">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm cursor-pointer"
            >
              Επαναφόρτωση Εφαρμογής
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
