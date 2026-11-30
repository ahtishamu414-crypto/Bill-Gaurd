import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Cpu,
  ScanLine,
  Sun,
  Sliders,
  Sparkles,
  Menu,
  X,
  Eye,
  ArrowRight,
  Languages,
  UserCircle2,
  LogOut,
  Volume2,
  VolumeX,
  HelpCircle,
  TrendingUp,
} from 'lucide-react';
import { GridwiseLogo } from '../ui/GridwiseLogo';
import { useEnergy, type PageId } from '../../context/EnergyContext';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS: Array<{ id: PageId; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', icon: LayoutDashboard },
  { id: 'appliances', icon: Cpu },
  { id: 'meter', icon: ScanLine },
  { id: 'solar', icon: Sun },
  { id: 'optimization', icon: Sliders },
  { id: 'impact', icon: TrendingUp },
  { id: 'assistant', icon: Sparkles },
];

export const TopNav: React.FC<{ onGetStarted: () => void }> = ({ onGetStarted }) => {
  const {
    activePage,
    setActivePage,
    reducedMotion,
    setReducedMotion,
    easyMode,
    setEasyMode,
    lang,
    setLang,
    soundEnabled,
    setSoundEnabled,
    setShowTour,
    t,
  } = useEnergy();
  const { currentUser, setLoginModalOpen, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/8 bg-[#07080B]/85 backdrop-blur-2xl print:hidden">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <button
          onClick={() => setActivePage('overview')}
          className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E2B96F] rounded-lg cursor-pointer"
        >
          <GridwiseLogo size="sm" />
        </button>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-0.5 p-1 rounded-full bg-[#11131A] border border-white/8 min-w-0 overflow-x-auto no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id)}
                className={`relative px-2.5 xl:px-3 py-1.5 rounded-full text-[11px] xl:text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#F5F5F7]' : 'text-[#9CA3AF] hover:text-[#D4D4D8]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-[#E2B96F]/14 border border-[#E2B96F]/40"
                  />
                )}
                <Icon className={`w-3.5 h-3.5 relative z-10 ${active ? 'text-[#E2B96F]' : ''}`} />
                <span className="relative z-10">{t.nav[item.id]}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setLoginModalOpen(true)}
            className="px-2.5 py-1.5 rounded-full text-xs font-medium border bg-[#11131A] border-white/10 text-[#F5F5F7] hover:border-[#E2B96F]/40 inline-flex items-center gap-1.5 cursor-pointer"
            title="Switch User / View Bill History"
          >
            <UserCircle2 className="w-3.5 h-3.5 text-[#E2B96F]" />
            <span className="max-w-[85px] truncate">{currentUser.name.split(' ')[0]}</span>
          </button>

          <button
            onClick={logout}
            title="Sign Out"
            className="p-2 rounded-lg border bg-[#11131A] border-white/10 text-[#9CA3AF] hover:text-[#F5F5F7] cursor-pointer"
            aria-label="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}
            className="px-2.5 py-1.5 rounded-full text-xs font-medium border bg-[#11131A] border-white/10 text-[#D4D4D8] hover:border-[#E2B96F]/40 hover:text-[#F5F5F7] inline-flex items-center gap-1.5 cursor-pointer"
            title="Switch English / اردو"
          >
            <Languages className="w-3.5 h-3.5 text-[#E2B96F]" />
            <span>{lang === 'en' ? 'اردو' : 'EN'}</span>
          </button>

          <button
            onClick={() => setEasyMode(!easyMode)}
            className={`hidden 2xl:inline-flex px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
              easyMode
                ? 'bg-[#E2B96F]/15 border-[#E2B96F]/40 text-[#E2B96F]'
                : 'bg-[#11131A] border-white/10 text-[#9CA3AF] hover:text-[#F5F5F7]'
            }`}
          >
            {easyMode ? t.easyOn : t.easyOff}
          </button>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            title={soundEnabled ? 'Mute Alert Chime' : 'Enable Alert Chime'}
            className={`p-2 rounded-lg border text-xs transition-colors cursor-pointer ${
              soundEnabled
                ? 'bg-[#E2B96F]/15 border-[#E2B96F]/40 text-[#E2B96F]'
                : 'bg-[#11131A] border-white/10 text-[#9CA3AF] hover:text-[#F5F5F7]'
            }`}
            aria-label="Toggle sound alerts"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setShowTour(true)}
            title="Show Quick Guide"
            className="hidden sm:inline-flex p-2 rounded-lg border bg-[#11131A] border-white/10 text-[#9CA3AF] hover:text-[#F5F5F7] cursor-pointer"
            aria-label="Show quick guide"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            onClick={() => setReducedMotion(!reducedMotion)}
            title={reducedMotion ? 'Enable Full Animations' : 'Enable Reduced Motion'}
            className={`p-2 rounded-lg border text-xs transition-colors cursor-pointer ${
              reducedMotion
                ? 'bg-[#E2B96F]/20 border-[#E2B96F]/40 text-[#E2B96F]'
                : 'bg-[#11131A] border-white/10 text-[#9CA3AF] hover:text-[#F5F5F7]'
            }`}
            aria-label="Toggle reduced motion"
          >
            <Eye className="w-4 h-4" />
          </button>

          <button
            onClick={onGetStarted}
            className="hidden 2xl:inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs btn-primary whitespace-nowrap cursor-pointer"
          >
            {t.getStarted}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-lg bg-[#11131A] border border-white/10 text-[#D4D4D8]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10/80 bg-[#07080B]/95 backdrop-blur-xl px-4 py-3 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActivePage(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#E2B96F]/15 text-[#E2B96F] border border-[#E2B96F]/35'
                    : 'text-[#9CA3AF] hover:text-[#F5F5F7] hover:bg-slate-800/50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.nav[item.id]}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};

export const MobileBottomNav: React.FC = () => {
  const { activePage, setActivePage, t } = useEnergy();
  const quickTabs: Array<{ id: PageId; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', icon: LayoutDashboard },
    { id: 'meter', icon: ScanLine },
    { id: 'appliances', icon: Cpu },
    { id: 'solar', icon: Sun },
    { id: 'assistant', icon: Sparkles },
  ];

  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-[#07080B]/95 backdrop-blur-xl border-t border-white/10 px-2 py-1.5 flex items-center justify-around print:hidden">
      {quickTabs.map((item) => {
        const Icon = item.icon;
        const active = activePage === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setActivePage(item.id)}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-medium transition-colors ${
              active ? 'text-[#E2B96F]' : 'text-[#9CA3AF]'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span className="truncate max-w-[60px]">{t.nav[item.id]}</span>
          </button>
        );
      })}
    </nav>
  );
};
