import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sun,
  Battery,
  Zap,
  CheckCircle2,
  TrendingUp,
  Sparkles,
  Compass,
  Printer,
  Share2,
} from 'lucide-react';
import { GlassCard } from '../components/ui/GlassCard';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { StaggerGroup, StaggerItem } from '../components/ui/Motion';
import { SolarEnvironment3D } from '../components/three/SolarEnvironment3D';
import { fireSavingsConfetti } from '../utils/celebrate';
import {
  PAKISTAN_CITIES,
  calculateSolarPlan,
  analyzeExistingSolar,
  formatPKR,
} from '../engine/energyEngine';
import { fetchCitySolarIrradiance, type LiveIrradianceResult } from '../utils/solarIrradiance';
import { useEnergy } from '../context/EnergyContext';

type SolarJourney = 'plan' | 'analyze';

export const SolarPage: React.FC = () => {
  const { city, setCity, monthlyUnits, reducedMotion, t } = useEnergy();
  const [journey, setJourney] = useState<SolarJourney>('plan');
  const [sunHour, setSunHour] = useState<number>(12);
  const [liveIrradiance, setLiveIrradiance] = useState<LiveIrradianceResult | null>(null);
  const celebratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetchCitySolarIrradiance(city).then((res) => {
      if (!cancelled) setLiveIrradiance(res);
    });
    return () => {
      cancelled = true;
    };
  }, [city]);

  // Journey A: Plan My Solar System
  const [planUnits, setPlanUnits] = useState(Math.max(350, monthlyUnits));
  const [planDailyKwh, setPlanDailyKwh] = useState(14);
  const [peakLoadKw, setPeakLoadKw] = useState(4.2);
  const [daytimePct, setDaytimePct] = useState(55);
  const [backupHours, setBackupHours] = useState(4);
  const [budgetPKR, setBudgetPKR] = useState(1400000);
  const [aedbChecks, setAedbChecks] = useState([true, true, false, false]);

  // Journey B: Analyze Existing Solar System
  const [panelQty, setPanelQty] = useState(8);
  const [panelWatt, setPanelWatt] = useState(550);
  const [invKw, setInvKw] = useState(5);
  const [battType, setBattType] = useState<'LiFePO4' | 'Tubular' | 'AGM'>('LiFePO4');
  const [battKwh, setBattKwh] = useState(5.12);
  const [dailyGen, setDailyGen] = useState(18.5);
  const [currCons, setCurrCons] = useState(21.0);

  const planResult = useMemo(
    () =>
      calculateSolarPlan({
        monthlyUnits: planUnits,
        dailyConsumptionKwh: planDailyKwh,
        city,
        peakSimultaneousLoadKw: peakLoadKw,
        daytimePercent: daytimePct,
        backupHours,
        budgetPKR,
        peakSunHoursOverride: liveIrradiance?.peakSunHours,
      }),
    [planUnits, planDailyKwh, city, peakLoadKw, daytimePct, backupHours, budgetPKR, liveIrradiance]
  );

  const existingResult = useMemo(
    () =>
      analyzeExistingSolar({
        panelQuantity: panelQty,
        panelWattage: panelWatt,
        inverterCapacityKw: invKw,
        batteryType: battType,
        batteryCapacityKwh: battKwh,
        dailyGenerationKwh: dailyGen,
        dailyConsumptionKwh: currCons,
      }),
    [panelQty, panelWatt, invKw, battType, battKwh, dailyGen, currCons]
  );

  useEffect(() => {
    if (!celebratedRef.current && planResult.estimatedAnnualSavingsPKR > 0) {
      celebratedRef.current = true;
      fireSavingsConfetti(reducedMotion);
    }
  }, [planResult.estimatedAnnualSavingsPKR, reducedMotion]);

  return (
    <div className="space-y-8 pb-16">
      {/* Header + Journey Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">{t.solarTitle}</h1>
          <p className="text-sm text-slate-400 mt-1">{t.solarSub}</p>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-[#11131A] border border-white/10 self-start">
          <button
            onClick={() => setJourney('plan')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              journey === 'plan'
                ? 'bg-[#E2B96F] text-[#07080B] shadow-lg'
                : 'text-[#9CA3AF] hover:text-[#F5F5F7]'
            }`}
          >
            {t.planJourney}
          </button>
          <button
            onClick={() => setJourney('analyze')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              journey === 'analyze'
                ? 'bg-[#E2B96F] text-[#07080B] shadow-lg'
                : 'text-[#9CA3AF] hover:text-[#F5F5F7]'
            }`}
          >
            {t.analyzeJourney}
          </button>
        </div>
      </div>

      {/* 3D Solar Environment */}
      <GlassCard className="p-4 sm:p-5 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 px-1">
          <div className="flex items-center gap-2 flex-wrap text-xs font-semibold text-[#F5F5F7]">
            <Compass className="w-4 h-4 text-[#E2B96F]" />
            <span>
              Interactive 3D Solar & Battery Twin ({city} •{' '}
              {liveIrradiance?.peakSunHours ?? PAKISTAN_CITIES[city]?.peakSunHours ?? 5.1}h Peak Sun)
            </span>
            {liveIrradiance?.isLive ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-semibold text-emerald-300">
                <span className="live-dot" />
                Live data ({liveIrradiance.source})
              </span>
            ) : (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] text-[#9CA3AF]">
                Static Profile
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] text-[#9CA3AF] whitespace-nowrap">
              3D Sun Time: <strong className="font-mono-num text-[#F5F5F7]">{sunHour}:00</strong>
            </span>
            <input
              type="range"
              min={6}
              max={18}
              step={1}
              value={sunHour}
              onChange={(e) => setSunHour(Number(e.target.value))}
              className="w-32 sm:w-44 gridwise-slider"
              aria-label="Adjust 3D Sun Position"
            />
          </div>
        </div>
        <div className="h-[400px] sm:h-[460px] rounded-2xl bg-[#07080B]/80 border border-white/10 overflow-hidden relative">
          <SolarEnvironment3D
            panelCount={journey === 'plan' ? planResult.panelCount : panelQty}
            inverterKw={journey === 'plan' ? planResult.inverterCapacityKw : invKw}
            batteryKwh={journey === 'plan' ? planResult.batteryCapacityKwh : battKwh}
            dailyGenKwh={journey === 'plan' ? planResult.estimatedDailyGenerationKwh : dailyGen}
            sunHour={sunHour}
          />
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-[#07080B]/85 backdrop-blur-md border border-white/10 text-[10px] text-[#D4D4D8] pointer-events-none">
            Drag to rotate 3D house & solar • Move Sun slider to see real-time shadows
          </div>
        </div>
      </GlassCard>

      {journey === 'plan' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Inputs */}
          <GlassCard className="lg:col-span-5 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">System Requirements</h2>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-[#9CA3AF]">Feeder Load-Shedding Preset</label>
                <span className="text-[11px] font-mono-num text-[#E2B96F]">
                  {backupHours} hrs backup
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['0 hrs', 0],
                  ['2–4 hrs/day', 4],
                  ['6+ hrs/day', 7],
                ].map(([label, hrs]) => (
                  <button
                    key={String(label)}
                    type="button"
                    onClick={() => setBackupHours(Number(hrs))}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      backupHours === Number(hrs)
                        ? 'bg-[#E2B96F] text-[#07080B] border-[#E2B96F] font-semibold'
                        : 'bg-[#11131A] border-white/10 text-[#9CA3AF] hover:text-[#F5F5F7]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm text-white outline-none focus:border-emerald-400"
                >
                  {Object.keys(PAKISTAN_CITIES).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Monthly Units (kWh)</label>
                <input
                  type="number"
                  min={50}
                  max={3000}
                  value={planUnits}
                  onChange={(e) => setPlanUnits(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm font-mono-num text-white outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-[#9CA3AF]">Feeder Load-Shedding Preset</label>
                <span className="text-[11px] font-mono-num text-[#E2B96F]">
                  {backupHours} hrs backup
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['0 hrs', 0],
                  ['2–4 hrs/day', 4],
                  ['6+ hrs/day', 7],
                ].map(([label, hrs]) => (
                  <button
                    key={String(label)}
                    type="button"
                    onClick={() => setBackupHours(Number(hrs))}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      backupHours === Number(hrs)
                        ? 'bg-[#E2B96F] text-[#07080B] border-[#E2B96F] font-semibold'
                        : 'bg-[#11131A] border-white/10 text-[#9CA3AF] hover:text-[#F5F5F7]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Daily Consumption (kWh)</label>
                <input
                  type="number"
                  min={2}
                  max={100}
                  value={planDailyKwh}
                  onChange={(e) => setPlanDailyKwh(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm font-mono-num text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Peak Load (kW)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  step={0.5}
                  value={peakLoadKw}
                  onChange={(e) => setPeakLoadKw(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm font-mono-num text-white outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1">
                <span>Daytime vs Nighttime Split</span>
                <span className="font-mono-num text-[#F3DCA8]">
                  {daytimePct}% Day / {100 - daytimePct}% Night
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={85}
                value={daytimePct}
                onChange={(e) => setDaytimePct(Number(e.target.value))}
                className="w-full gridwise-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-[#9CA3AF]">Feeder Load-Shedding Preset</label>
                <span className="text-[11px] font-mono-num text-[#E2B96F]">
                  {backupHours} hrs backup
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['0 hrs', 0],
                  ['2–4 hrs/day', 4],
                  ['6+ hrs/day', 7],
                ].map(([label, hrs]) => (
                  <button
                    key={String(label)}
                    type="button"
                    onClick={() => setBackupHours(Number(hrs))}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      backupHours === Number(hrs)
                        ? 'bg-[#E2B96F] text-[#07080B] border-[#E2B96F] font-semibold'
                        : 'bg-[#11131A] border-white/10 text-[#9CA3AF] hover:text-[#F5F5F7]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Backup Hours Needed</label>
                <input
                  type="number"
                  min={0}
                  max={16}
                  value={backupHours}
                  onChange={(e) => setBackupHours(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm font-mono-num text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Target Budget (PKR)</label>
                <input
                  type="number"
                  step={50000}
                  value={budgetPKR}
                  onChange={(e) => setBudgetPKR(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm font-mono-num text-white outline-none"
                />
              </div>
            </div>
          </GlassCard>

          {/* Cinematic Results */}
          <GlassCard className="lg:col-span-7 p-6 space-y-6" glowColor="emerald">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  Recommended Solar Architecture
                </div>
                <h2 className="text-2xl font-bold text-white mt-0.5">
                  {planResult.recommendedCapacityKw} kW Hybrid Solar System
                </h2>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                  planResult.withinBudget
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                }`}
              >
                {planResult.withinBudget ? 'Within Target Budget' : 'Above Target Budget'}
              </span>
            </div>

            <StaggerGroup className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              <StaggerItem className="p-4 rounded-xl bg-[#11131A] border border-white/10">
                <div className="text-[11px] text-slate-400">Solar Panels</div>
                <div className="text-xl font-bold text-white mt-1 font-mono-num">
                  {planResult.panelCount} × {planResult.panelWattage}W
                </div>
                <div className="text-[10px] text-emerald-400 mt-0.5">N-Type TOPCon</div>
              </StaggerItem>

              <StaggerItem className="p-4 rounded-xl bg-[#11131A] border border-white/10">
                <div className="text-[11px] text-slate-400">Inverter Capacity</div>
                <div className="text-xl font-bold text-white mt-1 font-mono-num">
                  {planResult.inverterCapacityKw} kW
                </div>
                <div className="text-[10px] text-[#E2B96F] mt-0.5">
                  {planResult.netMeteringEligible ? 'Net-Metering Ready' : 'Standard Hybrid'}
                </div>
              </StaggerItem>

              <StaggerItem className="p-4 rounded-xl bg-[#11131A] border border-white/10">
                <div className="text-[11px] text-slate-400">Lithium Battery</div>
                <div className="text-xl font-bold text-[#F3DCA8] mt-1 font-mono-num">
                  {planResult.batteryCapacityKwh} kWh
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">{backupHours}h backup target</div>
              </StaggerItem>

              <StaggerItem className="p-4 rounded-xl bg-[#11131A] border border-white/10">
                <div className="text-[11px] text-slate-400">Est. Daily Generation</div>
                <div className="text-xl font-bold text-emerald-300 mt-1">
                  <AnimatedNumber value={planResult.estimatedDailyGenerationKwh} decimals={1} suffix=" kWh" />
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  ~{planResult.estimatedMonthlyGenerationKwh} kWh/mo
                </div>
              </StaggerItem>

              <StaggerItem className="p-4 rounded-xl bg-[#11131A] border border-white/10">
                <div className="text-[11px] text-slate-400">Est. Installation Cost</div>
                <div className="text-lg font-bold text-white mt-1">
                  <AnimatedNumber value={planResult.estimatedInstallationCostPKR} prefix="PKR " />
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">Turnkey estimate</div>
              </StaggerItem>

              <StaggerItem className="p-4 rounded-xl bg-[#11131A] border border-[#E2B96F]/45 shadow-[0_0_24px_rgba(226,185,111,0.16)]">
                <div className="text-[11px] text-slate-400">Annual Savings &amp; Payback</div>
                <div className="text-lg font-bold text-[#F3DCA8] mt-1">
                  <AnimatedNumber value={planResult.estimatedAnnualSavingsPKR} prefix="PKR " />
                </div>
                <div className="text-[10px] text-[#F3DCA8] mt-0.5">
                  Payback: ~{planResult.paybackYears} years
                </div>
              </StaggerItem>
            </StaggerGroup>

            {/* Clean On-Grid vs Hybrid vs Off-Grid Comparison */}
            <div className="pt-3 border-t border-white/10">
              <div className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wider mb-3">
                Compare System Options
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#11131A] border border-white/10">
                  <div className="font-semibold text-[#F5F5F7]">On-Grid (Net Metering)</div>
                  <div className="font-mono-num text-[#E2B96F] font-bold mt-1">
                    {formatPKR(planResult.recommendedCapacityKw * 130000)}
                  </div>
                  <div className="text-[#9CA3AF] mt-1">Lowest cost • No battery backup</div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#11131A] border border-[#E2B96F]/45">
                  <div className="font-semibold text-[#F5F5F7]">Hybrid (Recommended)</div>
                  <div className="font-mono-num text-[#E2B96F] font-bold mt-1">
                    {formatPKR(planResult.estimatedInstallationCostPKR)}
                  </div>
                  <div className="text-[#9CA3AF] mt-1">
                    Net metering + {backupHours}h LiFePO4 backup
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#11131A] border border-white/10">
                  <div className="font-semibold text-[#F5F5F7]">Off-Grid (Independent)</div>
                  <div className="font-mono-num text-[#E2B96F] font-bold mt-1">
                    {formatPKR(Math.round(planResult.estimatedInstallationCostPKR * 1.22))}
                  </div>
                  <div className="text-[#9CA3AF] mt-1">Extra battery bank • Zero WAPDA</div>
                </div>
              </div>
            </div>

            {/* AEDB Net-Metering Readiness Checklist */}
            <div className="pt-3 border-t border-white/10">
              <div className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wider mb-2.5">
                AEDB 3-Phase Green Meter Checklist
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  '5 kW+ 3-Phase Hybrid/On-Grid Inverter',
                  'Dedicated DC & AC Earthing (< 2 Ohm)',
                  'Type-2 SPD Surge Protection Installed',
                  'DISCO Net-Metering Application Submitted',
                ].map((label, idx) => (
                  <label
                    key={idx}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-[#11131A] border border-white/10 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={aedbChecks[idx]}
                      onChange={() =>
                        setAedbChecks((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                      }
                      className="accent-[#E2B96F] rounded cursor-pointer"
                    />
                    <span className={aedbChecks[idx] ? 'text-[#F5F5F7]' : 'text-[#9CA3AF]'}>
                      {label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#11131A] border border-white/15 text-xs font-medium text-[#D4D4D8] hover:text-[#F5F5F7] hover:border-[#E2B96F]/40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#E2B96F]" />
                {t.printReport}
              </button>
              <button
                type="button"
                onClick={() => {
                  const msg = encodeURIComponent(
                    `GRIDWISE AI Solar Plan (${city})\nSystem: ${planResult.recommendedCapacityKw} kW Hybrid\nPanels: ${planResult.panelCount} x ${planResult.panelWattage}W\nInverter: ${planResult.inverterCapacityKw} kW\nBattery: ${planResult.batteryCapacityKwh} kWh\nEst. Cost: ${formatPKR(
                      planResult.estimatedInstallationCostPKR
                    )}\nAnnual Savings: ${formatPKR(planResult.estimatedAnnualSavingsPKR)} (Payback ~${
                      planResult.paybackYears
                    } yrs)`
                  );
                  window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#11131A] border border-white/15 text-xs font-medium text-[#D4D4D8] hover:text-[#F5F5F7] hover:border-emerald-400/40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-emerald-400" />
                {t.shareWhatsapp}
              </button>
            </div>
          </GlassCard>
        </div>
      ) : (
        /* JOURNEY B: ANALYZE EXISTING SOLAR */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <GlassCard className="lg:col-span-5 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Existing System Specs</h2>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-[#9CA3AF]">Feeder Load-Shedding Preset</label>
                <span className="text-[11px] font-mono-num text-[#E2B96F]">
                  {backupHours} hrs backup
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['0 hrs', 0],
                  ['2–4 hrs/day', 4],
                  ['6+ hrs/day', 7],
                ].map(([label, hrs]) => (
                  <button
                    key={String(label)}
                    type="button"
                    onClick={() => setBackupHours(Number(hrs))}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      backupHours === Number(hrs)
                        ? 'bg-[#E2B96F] text-[#07080B] border-[#E2B96F] font-semibold'
                        : 'bg-[#11131A] border-white/10 text-[#9CA3AF] hover:text-[#F5F5F7]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Panel Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={panelQty}
                  onChange={(e) => setPanelQty(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm font-mono-num text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Panel Wattage (W)</label>
                <input
                  type="number"
                  min={150}
                  max={800}
                  step={5}
                  value={panelWatt}
                  onChange={(e) => setPanelWatt(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm font-mono-num text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Inverter (kW)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={invKw}
                  onChange={(e) => setInvKw(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm font-mono-num text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Battery Type</label>
                <select
                  value={battType}
                  onChange={(e) => setBattType(e.target.value as 'LiFePO4' | 'Tubular' | 'AGM')}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm text-white outline-none"
                >
                  <option value="LiFePO4">LiFePO4 Lithium</option>
                  <option value="Tubular">Tall Tubular</option>
                  <option value="AGM">AGM / Dry</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Battery Capacity (kWh)</label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  step={0.5}
                  value={battKwh}
                  onChange={(e) => setBattKwh(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm font-mono-num text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Daily Gen (kWh)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  step={0.5}
                  value={dailyGen}
                  onChange={(e) => setDailyGen(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm font-mono-num text-white outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Current Daily Consumption (kWh)</label>
              <input
                type="number"
                min={1}
                max={120}
                step={0.5}
                value={currCons}
                onChange={(e) => setCurrCons(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm font-mono-num text-white outline-none"
              />
            </div>
          </GlassCard>

          <GlassCard className="lg:col-span-7 p-6 space-y-5" glowColor="sky">
            <h2 className="text-xl font-bold text-white">
              System Diagnostics ({existingResult.arrayCapacityKw} kW Array)
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-[#11131A] border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Sun className="w-3.5 h-3.5 text-emerald-400" /> Solar Utilization
                </div>
                <div className="text-xl font-bold text-emerald-300 mt-1 font-mono-num">
                  {existingResult.solarUtilizationPercent}%
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#11131A] border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Battery className="w-3.5 h-3.5 text-[#E2B96F]" /> Battery Backup
                </div>
                <div className="text-xl font-bold text-[#F3DCA8] mt-1 font-mono-num">
                  {existingResult.batteryBackupHours} hrs
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#11131A] border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <TrendingUp className="w-3.5 h-3.5 text-amber-400" /> Energy Deficit
                </div>
                <div className="text-xl font-bold text-amber-300 mt-1 font-mono-num">
                  {existingResult.energyDeficitKwh} kWh
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#11131A] border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Zap className="w-3.5 h-3.5 text-purple-400" /> Grid Dependency
                </div>
                <div className="text-xl font-bold text-purple-300 mt-1 font-mono-num">
                  {existingResult.gridDependencyPercent}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#11131A] border border-white/10 space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#F3DCA8] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Performance Insights
                </div>
                {existingResult.insights.map((item, i) => (
                  <p key={i} className="text-xs text-slate-300 leading-relaxed">
                    • {item}
                  </p>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/25 space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Improvement Recommendations
                </div>
                {existingResult.recommendations.map((item, i) => (
                  <p key={i} className="text-xs text-slate-200 leading-relaxed">
                    • {item}
                  </p>
                ))}
              </div>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
};
