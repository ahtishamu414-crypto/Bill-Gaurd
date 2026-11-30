import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { EnergyProvider, useEnergy } from './context/EnergyContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TopNav, MobileBottomNav } from './components/layout/TopNav';
import { LoginModal } from './components/auth/LoginModal';
import { WelcomeTour } from './components/ui/WelcomeTour';
import { PageTransition } from './components/ui/Motion';
import { OverviewPage } from './pages/OverviewPage';
import { LoginPage } from './pages/LoginPage';
import { playAlertChime } from './utils/sound';

const AppliancesPage = lazy(() =>
  import('./pages/AppliancesPage').then((m) => ({ default: m.AppliancesPage }))
);
const MeterBillsPage = lazy(() =>
  import('./pages/MeterBillsPage').then((m) => ({ default: m.MeterBillsPage }))
);
const SolarPage = lazy(() =>
  import('./pages/SolarPage').then((m) => ({ default: m.SolarPage }))
);
const OptimizationPage = lazy(() =>
  import('./pages/OptimizationPage').then((m) => ({ default: m.OptimizationPage }))
);
const ImpactPage = lazy(() =>
  import('./pages/ImpactPage').then((m) => ({ default: m.ImpactPage }))
);
const AssistantPage = lazy(() =>
  import('./pages/AssistantPage').then((m) => ({ default: m.AssistantPage }))
);

const PageFallback = () => (
  <div className="space-y-4 py-8">
    <div className="h-8 w-56 rounded-xl bg-slate-800/60 animate-pulse" />
    <div className="h-64 w-full rounded-2xl bg-slate-900/60 border border-white/5 animate-pulse" />
  </div>
);

const MainShell: React.FC = () => {
  const {
    activePage,
    setActivePage,
    t,
    projectedUnits,
    billBreakdown,
    monthlyBudgetPKR,
    consumerMode,
    soundEnabled,
    lang,
  } = useEnergy();
  const { isAuthenticated } = useAuth();
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const prevAlertRef = useRef<boolean>(false);

  useEffect(() => {
    const crossed200 = consumerMode === 'residential' && projectedUnits > 200;
    const overBudget = billBreakdown.totalBillPKR > monthlyBudgetPKR;
    const isAlert = crossed200 || overBudget;

    if (isAlert && !prevAlertRef.current && isAuthenticated) {
      if (crossed200) {
        setToastMsg(
          lang === 'ur'
            ? `تنبیہ: متوقع یونٹس (${projectedUnits}) 200 کی حد سے تجاوز کر گئے ہیں!`
            : `Alert: Projected usage (${projectedUnits} units) crossed the 200-unit Protected Limit.`
        );
      } else {
        setToastMsg(
          lang === 'ur'
            ? `بجٹ الرٹ: اندازاً بل آپ کے مقرر کردہ بجٹ سے بڑھ گیا ہے!`
            : `Budget Alert: Estimated bill exceeded your monthly PKR target.`
        );
      }
      if (soundEnabled) playAlertChime();
    }
    prevAlertRef.current = isAlert;
  }, [projectedUnits, billBreakdown.totalBillPKR, monthlyBudgetPKR, consumerMode, soundEnabled, isAuthenticated, lang]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 6000);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return <OverviewPage />;
      case 'appliances':
        return <AppliancesPage />;
      case 'meter':
        return <MeterBillsPage />;
      case 'solar':
        return <SolarPage />;
      case 'optimization':
        return <OptimizationPage />;
      case 'impact':
        return <ImpactPage />;
      case 'assistant':
        return <AssistantPage />;
    }
  };

  return (
    <div className="min-h-screen bg-[#07080B] bg-mission-grid text-[#F5F5F7] flex flex-col pb-16 lg:pb-0 overflow-x-clip">
      <TopNav onGetStarted={() => setActivePage('solar')} />

      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-20 right-4 sm:right-6 z-50 max-w-sm glass-panel rounded-xl px-4 py-3 border border-amber-400/45 flex items-center gap-3 shadow-2xl print:hidden"
          >
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="text-xs text-[#F5F5F7]">{toastMsg}</span>
            <button
              onClick={() => setToastMsg(null)}
              className="text-[#9CA3AF] hover:text-[#F5F5F7] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-6">
        <AnimatePresence mode="wait">
          <PageTransition pageKey={activePage}>
            <Suspense fallback={<PageFallback />}>{renderPage()}</Suspense>
          </PageTransition>
        </AnimatePresence>
      </main>

      <footer className="border-t border-slate-800/80 py-5 px-4 sm:px-6 text-center text-xs text-[#94A3B8] print:hidden">
        {t.footerText}
      </footer>

      <MobileBottomNav />
      <LoginModal />
      <WelcomeTour />
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <EnergyProvider>
        <MainShell />
      </EnergyProvider>
    </AuthProvider>
  );
}

export default App;
