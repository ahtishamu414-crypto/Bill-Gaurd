import React, { useMemo, useState } from 'react';
import { Sliders, Sun, Zap, TrendingDown, Sparkles, Clock } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useEnergy } from '../context/EnergyContext';
import { GlassCard } from '../components/ui/GlassCard';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { StaggerGroup, StaggerItem } from '../components/ui/Motion';
import { generate24HourProfile } from '../engine/energyEngine';

export const OptimizationPage: React.FC = () => {
  const {
    appliances,
    updateAppliance,
    solarCapacityKw,
    batteryCapacityKwh,
    hasSolar,
    hasBattery,
    reducedMotion,
    lang,
    t,
  } = useEnergy();
  const isUr = lang === 'ur';
  const [optimizedMode, setOptimizedMode] = useState(true);

  const profile = useMemo(
    () =>
      generate24HourProfile(
        appliances,
        hasSolar ? solarCapacityKw : 0,
        hasBattery ? batteryCapacityKwh : 0,
        optimizedMode
      ),
    [appliances, solarCapacityKw, batteryCapacityKwh, optimizedMode, hasSolar, hasBattery]
  );

  const autoOptimize = () => {
    setOptimizedMode(true);
    appliances.forEach((app) => {
      const lower = app.name.toLowerCase();
      if (lower.includes('wash')) updateAppliance(app.id, { scheduledStartHour: 11 });
      else if (lower.includes('pump')) updateAppliance(app.id, { scheduledStartHour: 12 });
      else if (lower.includes('dish')) updateAppliance(app.id, { scheduledStartHour: 13 });
      else if (lower.includes('ac')) updateAppliance(app.id, { scheduledStartHour: 13 });
    });
  };

  const schedulable = appliances.filter((a) => !a.isEssential || a.name.toLowerCase().includes('ac'));

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">{t.optTitle}</h1>
          <p className="text-sm text-slate-400 mt-1">{t.optSub}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setOptimizedMode(!optimizedMode)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              optimizedMode
                ? 'bg-[#E2B96F]/20 border-[#E2B96F]/40 text-[#F3DCA8]'
                : 'bg-[#11131A] border-white/15 text-slate-400'
            }`}
          >
            View: {optimizedMode ? 'Optimized Schedule' : 'Baseline Evening Peak'}
          </button>
          <button
            onClick={autoOptimize}
            className="px-4 py-2 rounded-xl text-xs btn-primary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t.autoOptBtn}
          </button>
        </div>
      </div>

      {/* Before & After Optimization Results */}
      <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <GlassCard className="p-5 h-full" glowColor="emerald">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{isUr ? 'ماہانہ یونٹس کی بچت' : 'Est. Monthly Units Saved'}</span>
              <Zap className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-emerald-300 mt-2">
              <AnimatedNumber value={profile.unitsSavedMonthly} suffix=" kWh" />
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {isUr ? 'پیک آورز سے منتقل شدہ' : 'Shifted from peak grid hours'}
            </div>
          </GlassCard>
        </StaggerItem>

        <StaggerItem>
          <GlassCard className="p-5 h-full border-[#E2B96F]/40 shadow-[0_0_24px_rgba(226,185,111,0.14)]" glowColor="sky">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{isUr ? 'ماہانہ مالی بچت' : 'Monthly Financial Savings'}</span>
              <TrendingDown className="w-4 h-4 text-[#E2B96F]" />
            </div>
            <div className="text-2xl font-bold text-[#F3DCA8] mt-2">
              <AnimatedNumber value={profile.savingsMonthlyPKR} prefix="PKR " />
            </div>
            <div className="text-[11px] text-[#F3DCA8] mt-1">
              {isUr ? 'سلیب اور سرچارج میں کمی' : 'Reduced slab & surcharge impact'}
            </div>
          </GlassCard>
        </StaggerItem>

        <StaggerItem>
          <GlassCard className="p-5 h-full" glowColor="emerald">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{isUr ? 'سولر کا خودکار استعمال' : 'Solar Self-Consumption'}</span>
              <Sun className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-sm font-mono-num text-slate-500 line-through">
                {profile.solarSelfConsumptionBefore}%
              </span>
              <span className="text-2xl font-bold text-emerald-300 font-mono-num">
                → {profile.solarSelfConsumptionAfter}%
              </span>
            </div>
            <div className="text-[11px] text-emerald-400 mt-1">
              {isUr ? 'دن کے وقت سولر کا استعمال' : 'Daytime PV utilization'}
            </div>
          </GlassCard>
        </StaggerItem>

        <StaggerItem>
          <GlassCard className="p-5 h-full" glowColor="purple">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{isUr ? 'واپڈا پر انحصار' : 'Grid Dependency'}</span>
              <Sliders className="w-4 h-4 text-purple-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-sm font-mono-num text-slate-500 line-through">
                {profile.gridDependencyBefore}%
              </span>
              <span className="text-2xl font-bold text-purple-300 font-mono-num">
                → {profile.gridDependencyAfter}%
              </span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {isUr ? 'گرڈ بجلی میں کمی' : 'Lower DISCO import'}
            </div>
          </GlassCard>
        </StaggerItem>
      </StaggerGroup>

      {/* 24-Hour Dynamic Timeline */}
      <GlassCard className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-white">{t.timelineTitle}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isUr
                ? 'سولر (سبز)، گھر کا لوڈ (سفید)، بیٹری % (نیلا)، واپڈا (جامنی)'
                : 'Solar generation (Green), Household load (White), Battery SoC % (Blue), Grid import (Purple)'}
            </p>
          </div>
        </div>

        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={profile.timeline}>
              <defs>
                <linearGradient id="optSolar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="optGrid" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="hour" stroke="#64748b" fontSize={11} interval={2} />
              <YAxis yAxisId="kw" stroke="#64748b" fontSize={11} unit=" kW" />
              <YAxis yAxisId="soc" orientation="right" stroke="#38bdf8" fontSize={11} unit="%" domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#090e1a',
                  border: '1px solid rgba(56,189,248,0.35)',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Area
                yAxisId="kw"
                type="monotone"
                dataKey="solarKw"
                name="Solar (kW)"
                stroke="#10b981"
                fill="url(#optSolar)"
                strokeWidth={2.2}
                isAnimationActive={!reducedMotion}
                animationDuration={800}
              />
              <Area
                yAxisId="kw"
                type="monotone"
                dataKey="gridUsageKw"
                name="Grid Import (kW)"
                stroke="#a855f7"
                fill="url(#optGrid)"
                strokeWidth={2}
                isAnimationActive={!reducedMotion}
                animationDuration={800}
              />
              <Line
                yAxisId="kw"
                type="monotone"
                dataKey={optimizedMode ? 'optimizedLoadKw' : 'baselineLoadKw'}
                name="Household Load (kW)"
                stroke="#f8fafc"
                strokeWidth={2}
                dot={false}
                isAnimationActive={!reducedMotion}
                animationDuration={800}
              />
              <Line
                yAxisId="soc"
                type="monotone"
                dataKey="batterySoc"
                name="Battery SoC (%)"
                stroke="#38bdf8"
                strokeWidth={2}
                strokeDasharray="4 3"
                dot={false}
                isAnimationActive={!reducedMotion}
                animationDuration={800}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>

      {/* Interactive Appliance Scheduling */}
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#E2B96F]" />
              {t.schedTitle}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {isUr
                ? 'سولر کے اوقات (10 تا 15 بجے) میں آلات چلانے کے لیے سلائیڈر کھینچیں'
                : 'Drag start hour sliders into the 10:00–15:00 solar window to watch savings update live'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {schedulable.map((app) => {
            const inSolarWindow = app.scheduledStartHour >= 10 && app.scheduledStartHour <= 15;
            return (
              <div
                key={app.id}
                className="p-4 rounded-xl bg-[#11131A] border border-white/10 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-white">{app.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono-num">
                      {app.wattage}W • {app.dailyHours}h duration
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono-num font-semibold ${
                      inSolarWindow
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                        : 'bg-purple-500/15 text-purple-300 border border-purple-400/30'
                    }`}
                  >
                    {app.scheduledStartHour.toString().padStart(2, '0')}:00
                    {inSolarWindow ? ' • Solar Peak' : ' • Grid/Batt'}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={23}
                  value={app.scheduledStartHour}
                  onChange={(e) =>
                    updateAppliance(app.id, { scheduledStartHour: Number(e.target.value) })
                  }
                  className="w-full gridwise-slider"
                />
              </div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
};
