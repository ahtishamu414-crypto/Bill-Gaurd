import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Zap,
  Sun,
  BatteryCharging,
  Activity,
  ShieldCheck,
  AlertTriangle,
  ScanLine,
  Receipt,
  ArrowUpRight,
  Sparkles,
  Store,
  Home,
  MessageCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useEnergy } from '../context/EnergyContext';
import { SmartHome3D } from '../components/three/SmartHome3D';
import { GlassCard } from '../components/ui/GlassCard';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { StaggerGroup, StaggerItem } from '../components/ui/Motion';
import { ProgressRing } from '../components/ui/ProgressRing';
import { getApplianceMonthlyKwh, formatPKR } from '../engine/energyEngine';
import { detectConsumptionAnomalies } from '../engine/anomaly';
import { dispatchSlabGuardAlert, type SlabGuardDispatchResult } from '../utils/whatsappGuard';

type ChartTab = 'daily' | 'weekly' | 'monthly' | 'forecast' | 'appliances';

export const OverviewPage: React.FC = () => {
  const {
    telemetry,
    monthlyUnits,
    projectedUnits,
    billBreakdown,
    appliances,
    provider,
    city,
    hasSolar,
    setHasSolar,
    hasBattery,
    setHasBattery,
    gridOutage,
    setGridOutage,
    backupSurvivalHours,
    consumerMode,
    setConsumerMode,
    monthlyBudgetPKR,
    setMonthlyBudgetPKR,
    voltageV,
    reducedMotion,
    easyMode,
    lang,
    t,
    setActivePage,
  } = useEnergy();
  const isUr = lang === 'ur';

  const [chartTab, setChartTab] = useState<ChartTab>('daily');
  const [activeWhyId, setActiveWhyId] = useState<string | null>(null);

  // 200-Unit WhatsApp Slab Guard State
  const [guardEnabled, setGuardEnabled] = useState<boolean>(true);
  const [guardThreshold, setGuardThreshold] = useState<number>(185);
  const [guardPhone, setGuardPhone] = useState<string>('+923001234567');
  const [guardDispatch, setGuardDispatch] = useState<SlabGuardDispatchResult | null>(null);
  const [guardSending, setGuardSending] = useState<boolean>(false);
  const lastDispatchedKeyRef = useRef<string>('');

  const triggerWhatsAppGuard = async (manual = false) => {
    if (!guardPhone.trim()) return;
    setGuardSending(true);
    try {
      const res = await dispatchSlabGuardAlert({
        phone: guardPhone,
        units: monthlyUnits,
        projectedUnits,
        threshold: guardThreshold,
        provider,
        lang,
      });
      setGuardDispatch(res);
      if (!manual) {
        lastDispatchedKeyRef.current = `${monthlyUnits}-${projectedUnits}-${guardThreshold}`;
      }
    } finally {
      setGuardSending(false);
    }
  };

  useEffect(() => {
    if (!guardEnabled || consumerMode !== 'residential') return;
    const nearLimit = monthlyUnits >= guardThreshold || projectedUnits >= guardThreshold;
    const key = `${monthlyUnits}-${projectedUnits}-${guardThreshold}`;
    if (nearLimit && lastDispatchedKeyRef.current !== key) {
      lastDispatchedKeyRef.current = key;
      void dispatchSlabGuardAlert({
        phone: guardPhone,
        units: monthlyUnits,
        projectedUnits,
        threshold: guardThreshold,
        provider,
        lang,
      }).then((res) => setGuardDispatch(res));
    }
  }, [guardEnabled, consumerMode, monthlyUnits, projectedUnits, guardThreshold, guardPhone, provider, lang]);

  const dailyData = useMemo(
    () => [
      { label: '00:00', consumption: 0.9, solar: 0 },
      { label: '04:00', consumption: 0.7, solar: 0 },
      { label: '08:00', consumption: 1.4, solar: hasSolar ? 1.8 : 0 },
      { label: '12:00', consumption: 2.3, solar: hasSolar ? 4.1 : 0 },
      { label: '16:00', consumption: 2.1, solar: hasSolar ? 2.7 : 0 },
      { label: '20:00', consumption: 3.1, solar: 0 },
      { label: '23:00', consumption: 1.5, solar: 0 },
    ],
    [hasSolar]
  );

  const weeklyData = useMemo(
    () => [
      { label: 'Mon', consumption: 11.2, solar: hasSolar ? 18.4 : 0 },
      { label: 'Tue', consumption: 12.6, solar: hasSolar ? 19.1 : 0 },
      { label: 'Wed', consumption: 10.8, solar: hasSolar ? 16.5 : 0 },
      { label: 'Thu', consumption: 13.4, solar: hasSolar ? 20.2 : 0 },
      { label: 'Fri', consumption: 14.1, solar: hasSolar ? 19.8 : 0 },
      { label: 'Sat', consumption: 15.0, solar: hasSolar ? 21.0 : 0 },
      { label: 'Sun', consumption: 14.3, solar: hasSolar ? 20.4 : 0 },
    ],
    [hasSolar]
  );

  const monthlyData = useMemo(
    () => [
      { label: 'Jun', consumption: 265, solar: hasSolar ? 310 : 0 },
      { label: 'Jul', consumption: 295, solar: hasSolar ? 290 : 0 },
      { label: 'Aug', consumption: 280, solar: hasSolar ? 300 : 0 },
      { label: 'Sep', consumption: 235, solar: hasSolar ? 285 : 0 },
      { label: 'Oct', consumption: 204, solar: hasSolar ? 270 : 0 },
      { label: 'Nov', consumption: monthlyUnits, solar: hasSolar ? 255 : 0 },
    ],
    [monthlyUnits, hasSolar]
  );

  const forecastData = useMemo(
    () => [
      { label: 'Day 5', projected: Math.round(projectedUnits * 0.16) },
      { label: 'Day 10', projected: Math.round(projectedUnits * 0.34) },
      { label: 'Day 15', projected: Math.round(projectedUnits * 0.52) },
      { label: 'Day 20', projected: Math.round(projectedUnits * 0.71) },
      { label: 'Day 25', projected: Math.round(projectedUnits * 0.89) },
      { label: 'Day 30', projected: projectedUnits },
    ],
    [projectedUnits]
  );

  const applianceChartData = useMemo(() => {
    return appliances
      .map((a) => ({
        label: a.name.split(' ')[0],
        units: Math.round(getApplianceMonthlyKwh(a)),
      }))
      .sort((a, b) => b.units - a.units);
  }, [appliances]);

  const showProtectedWarning =
    consumerMode === 'residential' && projectedUnits >= 170 && projectedUnits <= 215;

  const budgetPercent = Math.min(
    100,
    Math.round((billBreakdown.totalBillPKR / Math.max(500, monthlyBudgetPKR)) * 100)
  );
  const overBudget = billBreakdown.totalBillPKR > monthlyBudgetPKR;

  return (
    <div className="space-y-8 pb-16">
      {/* TOP SMART ALERT / INSIGHT BANNER */}
      <GlassCard className="p-4" glowColor={showProtectedWarning || overBudget ? 'amber' : 'emerald'}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-xl shrink-0 ${
                showProtectedWarning || overBudget
                  ? 'bg-amber-500/15 text-amber-300'
                  : 'bg-emerald-500/15 text-emerald-400'
              }`}
            >
              {showProtectedWarning || overBudget ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
            </div>
            <div className="text-xs sm:text-sm text-[#D4D4D8]">
              <span className="font-semibold text-[#F3DCA8] mr-2">
                {showProtectedWarning ? t.protectedAlertTitle : t.aiInsightTitle}:
              </span>
              {showProtectedWarning
                ? isUr
                  ? `آپ کی بجلی کا استعمال 200 یونٹ کی حد کے قریب ہے (تقریباً ${projectedUnits} یونٹس)۔`
                  : `Approaching the 200-unit threshold (~${projectedUnits} units projected).`
                : isUr
                  ? `آپ کا متوقع استعمال ${projectedUnits} یونٹس ہے (${billBreakdown.tariffCategory})۔`
                  : `Projected ${projectedUnits} units under ${billBreakdown.tariffCategory}.`}
            </div>
          </div>
          {showProtectedWarning && (
            <button
              onClick={() => setActivePage('optimization')}
              className="text-xs font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap cursor-pointer"
            >
              {isUr ? 'شیڈول بہتر بنائیں ←' : 'Optimize Schedule →'}
            </button>
          )}
        </div>
      </GlassCard>

      {/* CLEAN HERO DIGITAL TWIN */}
      <section className="relative pt-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Controls & Summary */}
          <div className="lg:col-span-5 space-y-5 z-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#11131A] border border-white/10 text-[#D4D4D8] text-xs font-medium">
                <Sparkles className="w-3.5 h-3.5 text-[#E2B96F]" />
                {t.heroBadge} • {city} ({provider})
              </span>
            </div>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="text-3xl sm:text-4xl xl:text-5xl font-bold tracking-tight text-[#F5F5F7] leading-[1.1]"
            >
              {t.heroTagline1} <span className="text-[#E2B96F]">{t.heroTagline2}</span>
            </motion.h1>

            <p className="text-sm sm:text-base text-[#D4D4D8] leading-relaxed">
              {easyMode ? t.heroDescEasy : t.heroDescPro}
            </p>

            {/* Clean Setup Controls: Home vs Business + Energy Mode */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <div className="inline-flex p-1 rounded-xl bg-[#11131A] border border-white/10">
                  <button
                    onClick={() => setConsumerMode('residential')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      consumerMode === 'residential'
                        ? 'bg-[#E2B96F] text-[#07080B] font-semibold'
                        : 'text-[#9CA3AF] hover:text-[#F5F5F7]'
                    }`}
                  >
                    <Home className="w-3.5 h-3.5" />
                    {isUr ? 'گھر (Residential)' : 'Home'}
                  </button>
                  <button
                    onClick={() => setConsumerMode('commercial')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      consumerMode === 'commercial'
                        ? 'bg-[#E2B96F] text-[#07080B] font-semibold'
                        : 'text-[#9CA3AF] hover:text-[#F5F5F7]'
                    }`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    {isUr ? 'کاروبار / دکان' : 'Small Business'}
                  </button>
                </div>

                <button
                  onClick={() => setGridOutage(!gridOutage)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    gridOutage
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                      : 'bg-[#11131A] border-white/10 text-[#D4D4D8] hover:border-[#E2B96F]/40'
                  }`}
                >
                  {gridOutage ? t.outageActive : t.simOutage}
                </button>
              </div>

              {gridOutage && (
                <div className="text-xs font-mono-num text-amber-300">
                  {hasBattery ? `${t.backupRemaining}: ~${backupSurvivalHours} hrs` : t.noBatteryBackup}
                </div>
              )}

              <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#11131A] border border-white/10">
                <button
                  onClick={() => {
                    setHasSolar(false);
                    setHasBattery(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    !hasSolar && !hasBattery
                      ? 'bg-[#E2B96F] text-[#07080B] font-semibold'
                      : 'text-[#9CA3AF] hover:text-[#F5F5F7]'
                  }`}
                >
                  {t.gridOnly}
                </button>
                <button
                  onClick={() => {
                    setHasSolar(false);
                    setHasBattery(true);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    !hasSolar && hasBattery
                      ? 'bg-[#E2B96F] text-[#07080B] font-semibold'
                      : 'text-[#9CA3AF] hover:text-[#F5F5F7]'
                  }`}
                >
                  {t.gridBattery}
                </button>
                <button
                  onClick={() => {
                    setHasSolar(true);
                    setHasBattery(true);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    hasSolar
                      ? 'bg-[#E2B96F] text-[#07080B] font-semibold'
                      : 'text-[#9CA3AF] hover:text-[#F5F5F7]'
                  }`}
                >
                  {t.solarHybrid}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={() => setActivePage('solar')}
                className="px-5 py-2.5 rounded-xl text-sm btn-primary cursor-pointer inline-flex items-center gap-2"
              >
                {t.planSolarBtn}
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => setActivePage('assistant')}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold glass-panel text-[#F5F5F7] hover:border-[#E2B96F]/40 transition-all cursor-pointer inline-flex items-center gap-2"
              >
                {t.askAiBtn}
              </button>
            </div>
          </div>

          {/* Right: 3D Smart Home */}
          <div className="lg:col-span-7 relative h-[420px] sm:h-[490px] rounded-3xl glass-panel overflow-hidden border border-white/10">
            <SmartHome3D />

            {/* Clean Top-Left & Bottom-Right Floating Telemetry */}
            <div className="hidden sm:block absolute top-4 left-4 w-44 glass-panel rounded-xl p-3 pointer-events-auto">
              <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="live-dot" />
                  <span>LIVE</span>
                </span>
                <Zap className="w-3.5 h-3.5 text-[#F5F5F7]" />
              </div>
              <div className="text-lg font-bold text-[#F5F5F7] mt-0.5">
                <AnimatedNumber value={telemetry.currentLoadKw} decimals={2} suffix=" kW" />
              </div>
            </div>

            <div className="hidden sm:block absolute top-4 right-4 w-48 glass-panel rounded-xl p-3 pointer-events-auto">
              <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                <span>{t.kpiEstBill}</span>
                <Receipt className="w-3.5 h-3.5 text-[#E2B96F]" />
              </div>
              <div className="text-lg font-bold text-[#F5F5F7] mt-0.5">
                <AnimatedNumber value={billBreakdown.totalBillPKR} prefix="PKR " />
              </div>
            </div>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-[#07080B]/90 backdrop-blur-md border border-white/10 text-[11px] text-[#D4D4D8] pointer-events-none text-center whitespace-nowrap">
              {easyMode ? t.orbitHintEasy : t.orbitHintPro}
            </div>
          </div>
        </div>
      </section>

      {/* 4 SIMPLE STEP CARDS (Easy View) */}
      {easyMode && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            onClick={() => setActivePage('meter')}
            className="glass-panel rounded-2xl p-4 text-left hover:border-[#E2B96F]/40 transition-all cursor-pointer flex items-start gap-3"
          >
            <div className="p-2.5 rounded-xl bg-[#E2B96F]/15 text-[#E2B96F] shrink-0">
              <ScanLine className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#F5F5F7]">{t.step1Title}</div>
              <div className="text-xs text-[#9CA3AF] mt-0.5">{t.step1Desc}</div>
            </div>
          </button>

          <button
            onClick={() => setActivePage('appliances')}
            className="glass-panel rounded-2xl p-4 text-left hover:border-[#E2B96F]/40 transition-all cursor-pointer flex items-start gap-3"
          >
            <div className="p-2.5 rounded-xl bg-[#E2B96F]/15 text-[#E2B96F] shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#F5F5F7]">{t.step2Title}</div>
              <div className="text-xs text-[#9CA3AF] mt-0.5">{t.step2Desc}</div>
            </div>
          </button>

          <button
            onClick={() => setActivePage('solar')}
            className="glass-panel rounded-2xl p-4 text-left hover:border-[#E2B96F]/40 transition-all cursor-pointer flex items-start gap-3"
          >
            <div className="p-2.5 rounded-xl bg-[#E2B96F]/15 text-[#E2B96F] shrink-0">
              <Sun className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#F5F5F7]">{t.step3Title}</div>
              <div className="text-xs text-[#9CA3AF] mt-0.5">{t.step3Desc}</div>
            </div>
          </button>

          <button
            onClick={() => setActivePage('assistant')}
            className="glass-panel rounded-2xl p-4 text-left hover:border-[#E2B96F]/40 transition-all cursor-pointer flex items-start gap-3"
          >
            <div className="p-2.5 rounded-xl bg-[#E2B96F]/15 text-[#E2B96F] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#F5F5F7]">{t.step4Title}</div>
              <div className="text-xs text-[#9CA3AF] mt-0.5">{t.step4Desc}</div>
            </div>
          </button>
        </section>
      )}

      {/* 4 CLEAN KPI CARDS */}
      <StaggerGroup className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <GlassCard className="p-5 h-full" glowColor="none">
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span>{t.kpiMonthlyUnits}</span>
              <Activity className="w-4 h-4 text-[#E2B96F]" />
            </div>
            <div className="text-2xl font-bold text-[#F5F5F7] mt-2">
              <AnimatedNumber value={monthlyUnits} suffix=" kWh" />
            </div>
            <div className="text-[11px] text-[#9CA3AF] mt-1">{projectedUnits} units projected</div>
          </GlassCard>
        </StaggerItem>

        <StaggerItem>
          <GlassCard className="p-5 h-full" glowColor="purple">
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span>{t.kpiEstBill}</span>
              <Receipt className="w-4 h-4 text-[#E2B96F]" />
            </div>
            <div className="text-2xl font-bold text-[#F5F5F7] mt-2">
              <AnimatedNumber value={billBreakdown.totalBillPKR} prefix="PKR " />
            </div>
            <div className="text-[11px] text-[#9CA3AF] mt-1">
              ₨ {billBreakdown.effectiveRatePerUnit}/unit • {provider}
            </div>
          </GlassCard>
        </StaggerItem>

        <StaggerItem>
          <GlassCard className="p-5 h-full" glowColor="emerald">
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span className="inline-flex items-center gap-1.5">
                {hasSolar && <span className="live-dot" />}
                {t.kpiSolarOutput}
              </span>
              <Sun className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-[#F5F5F7] mt-2">
              <AnimatedNumber value={telemetry.solarGenerationKw} decimals={2} suffix=" kW" />
            </div>
            <div className="text-[11px] text-[#9CA3AF] mt-1">
              {hasSolar ? t.solarGenLabel : t.gridOnly}
            </div>
          </GlassCard>
        </StaggerItem>

        <StaggerItem>
          <GlassCard className="p-5 h-full" glowColor="emerald">
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span>{t.kpiEffScore}</span>
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-center justify-between mt-2">
              <div>
                <div className="text-2xl font-bold text-[#F5F5F7]">
                  <AnimatedNumber value={telemetry.efficiencyScore} suffix="/100" />
                </div>
                <div className="text-[11px] text-[#9CA3AF] mt-1">
                  <BatteryCharging className="w-3 h-3 inline mr-1" />
                  {telemetry.batteryPercent}% {t.kpiBatteryStatus}
                </div>
              </div>
              <ProgressRing value={telemetry.efficiencyScore} size={44} color="#10b981" />
            </div>
          </GlassCard>
        </StaggerItem>
      </StaggerGroup>

      {/* CHART + CLEAN SMART BUDGET & VOLTAGE STATUS */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassCard className="lg:col-span-8 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-lg font-semibold text-[#F5F5F7]">{t.chartTitle}</h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5">{t.chartSub}</p>
            </div>
            <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#11131A] border border-white/10">
              {(
                [
                  ['daily', t.tabs.daily],
                  ['weekly', t.tabs.weekly],
                  ['monthly', t.tabs.monthly],
                  ['forecast', t.tabs.forecast],
                  ['appliances', t.tabs.appliances],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setChartTab(id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    chartTab === id
                      ? 'bg-[#E2B96F]/20 text-[#F3DCA8] border border-[#E2B96F]/35'
                      : 'text-[#9CA3AF] hover:text-[#D4D4D8]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartTab === 'appliances' ? (
                <BarChart data={applianceChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#9CA3AF" fontSize={11} />
                  <YAxis stroke="#9CA3AF" fontSize={11} unit=" kWh" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#11131A',
                      border: '1px solid rgba(226,185,111,0.3)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="units"
                    name="Monthly kWh"
                    fill="#E2B96F"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={!reducedMotion}
                    animationDuration={800}
                  />
                </BarChart>
              ) : chartTab === 'forecast' ? (
                <AreaChart data={forecastData}>
                  <defs>
                    <linearGradient id="projGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E2B96F" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#E2B96F" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#9CA3AF" fontSize={11} />
                  <YAxis stroke="#9CA3AF" fontSize={11} unit=" u" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#11131A',
                      border: '1px solid rgba(226,185,111,0.35)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="projected"
                    name="Projected Units"
                    stroke="#E2B96F"
                    fill="url(#projGrad)"
                    strokeWidth={2.5}
                    isAnimationActive={!reducedMotion}
                    animationDuration={800}
                  />
                </AreaChart>
              ) : (
                <AreaChart
                  data={
                    chartTab === 'daily'
                      ? dailyData
                      : chartTab === 'weekly'
                        ? weeklyData
                        : monthlyData
                  }
                >
                  <defs>
                    <linearGradient id="solarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="loadGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E2B96F" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#E2B96F" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#9CA3AF" fontSize={11} />
                  <YAxis stroke="#9CA3AF" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#11131A',
                      border: '1px solid rgba(226,185,111,0.3)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="solar"
                    name="Solar Generation"
                    stroke="#10b981"
                    fill="url(#solarGrad)"
                    strokeWidth={2.2}
                    isAnimationActive={!reducedMotion}
                    animationDuration={800}
                  />
                  <Area
                    type="monotone"
                    dataKey="consumption"
                    name="Consumption"
                    stroke="#E2B96F"
                    fill="url(#loadGrad)"
                    strokeWidth={2.2}
                    isAnimationActive={!reducedMotion}
                    animationDuration={800}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Right Column: Clean Budget + Voltage Health + Alert */}
        <div className="lg:col-span-4 space-y-5">
          {/* Monthly Budget Goal */}
          <GlassCard className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">
                {isUr ? 'ماہانہ بجٹ ہدف' : 'Monthly Bill Budget'}
              </span>
              <span
                className={`text-xs font-mono-num font-semibold ${
                  overBudget ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                {budgetPercent}%
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-mono-num text-[#F5F5F7]">
                {formatPKR(billBreakdown.totalBillPKR)}
              </span>
              <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                <span>/</span>
                <input
                  type="number"
                  step={500}
                  min={1000}
                  value={monthlyBudgetPKR}
                  onChange={(e) => setMonthlyBudgetPKR(Number(e.target.value))}
                  className="w-24 px-2 py-1 rounded-lg bg-[#11131A] border border-white/15 text-xs font-mono-num text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                />
              </div>
            </div>

            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  overBudget ? 'bg-amber-400' : 'bg-[#E2B96F]'
                }`}
                style={{ width: `${budgetPercent}%` }}
              />
            </div>

            {/* Voltage & Line Health */}
            <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
              <span className="text-[#9CA3AF]">
                {isUr ? 'لائن وولٹیج اور صحت' : 'Line Voltage Health'}
              </span>
              <span className="font-mono-num font-semibold text-[#F5F5F7]">
                {voltageV > 0 ? `${voltageV}V • Normal` : '0V • Grid Outage'}
              </span>
            </div>
          </GlassCard>

          {/* AI Anomaly Detection Card */}
          <GlassCard className="p-5 space-y-3" glowColor="none">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#F3DCA8] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-[#E2B96F]" />
                {isUr ? 'AI خرابی اور اسائک الرٹس' : 'AI Anomaly Detection'}
              </span>
              <span className="text-[10px] font-mono-num text-[#9CA3AF]">Z-Score • IQR</span>
            </div>

            <div className="space-y-2.5">
              {detectConsumptionAnomalies({
                dailySeriesKwh: weeklyData.map((d) => d.consumption),
                appliances,
                nightHourKw: dailyData.slice(0, 2).map((d) => d.consumption),
                consumerMode,
              }).map((alert) => {
                const badgeStyle =
                  alert.severity === 'high'
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                    : alert.severity === 'medium'
                      ? 'border-amber-400/40 bg-amber-500/10 text-amber-300'
                      : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300';
                const showWhy = activeWhyId === alert.id;

                return (
                  <div
                    key={alert.id}
                    className={`p-3 rounded-xl border text-xs space-y-1.5 ${badgeStyle}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F5F5F7]">
                        {isUr ? alert.titleUr : alert.title}
                      </span>
                      <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-black/30">
                        {alert.metric}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#D4D4D8] leading-snug">
                      {isUr ? alert.summaryUr : alert.summary}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveWhyId(showWhy ? null : alert.id)}
                      className="text-[10px] font-semibold underline underline-offset-2 text-[#E2B96F] cursor-pointer"
                    >
                      {isUr ? 'کیوں فلیگ ہوا؟' : 'Why flagged?'}
                    </button>
                    {showWhy && (
                      <div className="mt-1 p-2 rounded-lg bg-[#07080B]/90 border border-white/10 text-[11px] text-[#9CA3AF]">
                        {isUr ? alert.whyFlaggedUr : alert.whyFlagged}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </GlassCard>
          {/* 200-Unit WhatsApp Slab Guard */}
          <GlassCard className="p-5 space-y-3" glowColor="emerald">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5" />
                {isUr ? '200 یونٹ واٹس ایپ گارڈ' : '200-Unit WhatsApp Guard'}
              </span>
              <button
                type="button"
                onClick={() => setGuardEnabled((v) => !v)}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer ${
                  guardEnabled
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'bg-white/5 border-white/10 text-[#9CA3AF]'
                }`}
              >
                {guardEnabled ? (isUr ? 'آن' : 'AUTO ON') : isUr ? 'آف' : 'OFF'}
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                <span>{isUr ? 'الرٹ حد' : 'Alert Threshold'}</span>
                <span className="font-mono-num font-semibold text-[#E2B96F]">
                  {guardThreshold} / 200 u
                </span>
              </div>
              <input
                type="range"
                min={170}
                max={199}
                value={guardThreshold}
                onChange={(e) => setGuardThreshold(Number(e.target.value))}
                className="w-full gridwise-slider"
                aria-label="WhatsApp alert threshold"
              />
              <div className="flex items-center gap-2">
                <input
                  type="tel"
                  value={guardPhone}
                  onChange={(e) => setGuardPhone(e.target.value)}
                  placeholder="+923001234567"
                  aria-label="WhatsApp phone number"
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#11131A] border border-white/15 text-xs font-mono-num text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                />
                <button
                  type="button"
                  disabled={guardSending}
                  onClick={() => void triggerWhatsAppGuard(true)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30 cursor-pointer disabled:opacity-50"
                >
                  {guardSending ? '...' : isUr ? 'ٹیسٹ الرٹ' : 'Test Alert'}
                </button>
              </div>
            </div>

            {guardDispatch && (
              <div className="p-3 rounded-xl bg-[#07080B]/90 border border-emerald-500/30 space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-300">
                    {guardDispatch.mode === 'api-sent'
                      ? isUr
                        ? 'واٹس ایپ خودکار بھیج دیا گیا'
                        : 'Auto-Sent via WhatsApp API'
                      : isUr
                        ? 'واٹس ایپ الرٹ تیار ہے'
                        : 'Slab Alert Armed & Ready'}
                  </span>
                  <span className="font-mono-num text-[#9CA3AF]">{guardDispatch.timestamp}</span>
                </div>
                <p className="text-[#D4D4D8] line-clamp-2">{guardDispatch.message}</p>
                <a
                  href={guardDispatch.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-semibold hover:bg-emerald-500/25"
                >
                  <MessageCircle className="w-3 h-3" />
                  {isUr ? 'واٹس ایپ میں کھولیں' : 'Open in WhatsApp'}
                </a>
              </div>
            )}
          </GlassCard>
        </div>
      </section>
    </div>
  );
};
