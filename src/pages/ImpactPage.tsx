import React, { useEffect, useMemo, useRef } from 'react';
import {
  TrendingDown,
  Sun,
  Leaf,
  Receipt,
  Printer,
  Share2,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { useEnergy } from '../context/EnergyContext';
import { GlassCard } from '../components/ui/GlassCard';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { StaggerGroup, StaggerItem } from '../components/ui/Motion';
import {
  calculatePakistanBill,
  calculateSolarPlan,
  generate24HourProfile,
  getApplianceMonthlyKwh,
  formatPKR,
  PAKISTAN_CITIES,
} from '../engine/energyEngine';
import { fireSavingsConfetti } from '../utils/celebrate';

export const ImpactPage: React.FC = () => {
  const {
    appliances,
    provider,
    city,
    consumerMode,
    solarCapacityKw,
    batteryCapacityKwh,
    reducedMotion,
    lang,
    t,
  } = useEnergy();
  const isUr = lang === 'ur';
  const celebratedRef = useRef(false);

  const metrics = useMemo(() => {
    const grossUnits = Math.max(
      25,
      Math.round(appliances.reduce((sum, app) => sum + getApplianceMonthlyKwh(app), 0))
    );

    const beforeBill = calculatePakistanBill(grossUnits, provider, consumerMode);

    const solarPlan = calculateSolarPlan({
      monthlyUnits: grossUnits,
      dailyConsumptionKwh: grossUnits / 30,
      city,
      peakSimultaneousLoadKw: consumerMode === 'commercial' ? 7.5 : 4.0,
      daytimePercent: 55,
      backupHours: 4,
      budgetPKR: consumerMode === 'commercial' ? 2800000 : 1400000,
    });

    const optProfile = generate24HourProfile(
      appliances,
      solarCapacityKw,
      batteryCapacityKwh,
      true
    );

    const netUnitsAfter = Math.max(
      15,
      Math.round(grossUnits - solarPlan.estimatedMonthlyGenerationKwh * 0.78 - optProfile.unitsSavedMonthly * 0.4)
    );
    const afterBill = calculatePakistanBill(netUnitsAfter, provider, consumerMode);

    const monthlySavedPKR = Math.max(
      optProfile.savingsMonthlyPKR,
      beforeBill.totalBillPKR - afterBill.totalBillPKR
    );

    // Pakistan grid emission factor ~0.00062 metric tons CO2 per kWh
    const annualKwhOffset = (grossUnits - netUnitsAfter) * 12;
    const annualCo2Tons = Number(Math.max(0.4, annualKwhOffset * 0.00062).toFixed(2));

    return {
      grossUnits,
      netUnitsAfter,
      beforeBill,
      afterBill,
      monthlySavedPKR,
      solarPlan,
      annualCo2Tons,
    };
  }, [appliances, provider, city, consumerMode, solarCapacityKw, batteryCapacityKwh]);

  useEffect(() => {
    if (!celebratedRef.current && metrics.monthlySavedPKR > 0) {
      celebratedRef.current = true;
      fireSavingsConfetti(reducedMotion);
    }
  }, [metrics.monthlySavedPKR, reducedMotion]);

  const comparisonData = [
    {
      name: isUr ? 'پہلے (واپڈا)' : 'Before (Grid-Only)',
      bill: metrics.beforeBill.totalBillPKR,
      color: '#a855f7',
    },
    {
      name: isUr ? 'بعد (سولر + بچت)' : 'After (Solar + Opt)',
      bill: metrics.afterBill.totalBillPKR,
      color: '#10b981',
    },
  ];

  const shareSavings = () => {
    const msg = encodeURIComponent(
      `GRIDWISE AI Impact Summary (${city} • ${provider})\n` +
        `Before Bill: ${formatPKR(metrics.beforeBill.totalBillPKR)} (${metrics.grossUnits} u)\n` +
        `After Solar + Optimization: ${formatPKR(metrics.afterBill.totalBillPKR)} (${metrics.netUnitsAfter} u)\n` +
        `Monthly Savings: ${formatPKR(metrics.monthlySavedPKR)}\n` +
        `Solar Payback: ~${metrics.solarPlan.paybackYears} years\n` +
        `Annual CO2 Avoided: ${metrics.annualCo2Tons} tons`
    );
    window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F5F5F7]">{t.impactTitle}</h1>
          <p className="text-sm text-[#9CA3AF] mt-1">{t.impactSub}</p>
        </div>

        <div className="flex items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl bg-[#11131A] border border-white/15 text-xs font-medium text-[#D4D4D8] hover:text-[#F5F5F7] hover:border-[#E2B96F]/40 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#E2B96F]" />
            {t.printReport}
          </button>
          <button
            type="button"
            onClick={shareSavings}
            className="px-4 py-2.5 rounded-xl text-xs btn-primary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            {t.shareSavingsBtn}
          </button>
        </div>
      </div>

      {/* 4 BIG HEADLINE NUMBERS */}
      <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <GlassCard
            className="p-6 h-full border-[#E2B96F]/45 shadow-[0_0_28px_rgba(226,185,111,0.16)]"
            glowColor="sky"
          >
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span>{t.impactMonthlySaved}</span>
              <TrendingDown className="w-4 h-4 text-[#E2B96F]" />
            </div>
            <div className="text-3xl font-bold text-[#F3DCA8] mt-2">
              <AnimatedNumber value={metrics.monthlySavedPKR} prefix="PKR " />
            </div>
            <div className="text-xs text-[#9CA3AF] mt-1">
              {formatPKR(metrics.monthlySavedPKR * 12)} / {isUr ? 'سال' : 'year'}
            </div>
          </GlassCard>
        </StaggerItem>

        <StaggerItem>
          <GlassCard className="p-6 h-full" glowColor="emerald">
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span>{t.impactPayback}</span>
              <Sun className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-3xl font-bold text-[#F5F5F7] mt-2">
              <AnimatedNumber
                value={metrics.solarPlan.paybackYears}
                decimals={1}
                suffix={isUr ? ' سال' : ' yrs'}
              />
            </div>
            <div className="text-xs text-[#9CA3AF] mt-1">
              {metrics.solarPlan.recommendedCapacityKw} kW ({metrics.solarPlan.panelCount} panels)
            </div>
          </GlassCard>
        </StaggerItem>

        <StaggerItem>
          <GlassCard className="p-6 h-full" glowColor="emerald">
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span>{t.impactCo2}</span>
              <Leaf className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-3xl font-bold text-[#F5F5F7] mt-2">
              <AnimatedNumber
                value={metrics.annualCo2Tons}
                decimals={2}
                suffix={isUr ? ' ٹن' : ' tons'}
              />
            </div>
            <div className="text-xs text-emerald-400 mt-1">
              ~{Math.round(metrics.annualCo2Tons * 45)} {isUr ? 'درختوں کے برابر' : 'trees equivalent'}
            </div>
          </GlassCard>
        </StaggerItem>

        <StaggerItem>
          <GlassCard className="p-6 h-full" glowColor="purple">
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span>{t.impactBillAfter}</span>
              <Receipt className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl font-bold text-[#F5F5F7] mt-2 flex items-center gap-1.5 flex-wrap">
              <span className="text-sm text-[#9CA3AF] line-through font-mono-num">
                {formatPKR(metrics.beforeBill.totalBillPKR)}
              </span>
              <ArrowRight className="w-4 h-4 text-[#E2B96F]" />
              <AnimatedNumber value={metrics.afterBill.totalBillPKR} prefix="PKR " />
            </div>
            <div className="text-xs text-[#9CA3AF] mt-1 font-mono-num">
              {metrics.grossUnits} u → {metrics.netUnitsAfter} u
            </div>
          </GlassCard>
        </StaggerItem>
      </StaggerGroup>

      {/* BEFORE / AFTER SPLIT COMPARISON + BAR CHART */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassCard className="lg:col-span-6 p-6 space-y-5">
          <h2 className="text-lg font-semibold text-[#F5F5F7]">
            {isUr ? 'پہلے بمقابلہ بعد کا موازنہ' : 'Before vs After Comparison'}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#11131A] border border-purple-400/25 space-y-2">
              <div className="text-xs font-semibold text-purple-300">{t.impactBeforeLabel}</div>
              <div className="text-2xl font-bold text-[#F5F5F7] font-mono-num">
                {formatPKR(metrics.beforeBill.totalBillPKR)}
              </div>
              <div className="text-xs text-[#9CA3AF] font-mono-num">
                {metrics.grossUnits} kWh/mo • ₨ {metrics.beforeBill.effectiveRatePerUnit}/unit
              </div>
              <div className="text-[11px] text-[#9CA3AF] pt-1">
                {metrics.beforeBill.tariffCategory}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#11131A] border border-emerald-400/35 space-y-2">
              <div className="text-xs font-semibold text-emerald-400">{t.impactAfterLabel}</div>
              <div className="text-2xl font-bold text-[#F5F5F7] font-mono-num">
                {formatPKR(metrics.afterBill.totalBillPKR)}
              </div>
              <div className="text-xs text-[#9CA3AF] font-mono-num">
                {metrics.netUnitsAfter} kWh/mo • ₨ {metrics.afterBill.effectiveRatePerUnit}/unit
              </div>
              <div className="text-[11px] text-emerald-400 pt-1">
                {metrics.afterBill.tariffCategory}
              </div>
            </div>
          </div>

          {/* Tariff Source Note */}
          <div className="p-4 rounded-xl bg-[#07080B] border border-white/10 flex items-start gap-3 text-xs text-[#9CA3AF]">
            <ShieldCheck className="w-4 h-4 text-[#E2B96F] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#D4D4D8]">
                {isUr ? 'ٹیرف اور سولر سورس نوٹ:' : 'Tariff & Solar Source Note:'}
              </span>{' '}
              Calculated live using <strong className="text-[#F5F5F7]">{provider}</strong>{' '}
              <span className="text-[#D4D4D8]">{metrics.beforeBill.tariffCategory}</span> slabs
              (including FPA ₨2.15/u, QTR ₨1.72/u, FC ₨0.43/u, 1.5% Duty, PTV fee &amp; 18% GST)
              and <strong className="text-[#F5F5F7]">{city}</strong> irradiance (
              {PAKISTAN_CITIES[city]?.peakSunHours ?? 5.1} peak sun hrs/day).
            </div>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-6 p-6">
          <h2 className="text-lg font-semibold text-[#F5F5F7] mb-1">
            {isUr ? 'ماہانہ بل میں کمی (روپے)' : 'Monthly Bill Reduction (PKR)'}
          </h2>
          <p className="text-xs text-[#9CA3AF] mb-5">
            {isUr
              ? 'اپنے آلات، شہر اور سولر پلان کے مطابق اصل موازنہ'
              : 'Live comparison driven by your appliances, city irradiance, and tariff slabs'}
          </p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="name" stroke="#9CA3AF" fontSize={12} />
                <YAxis stroke="#9CA3AF" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#11131A',
                    border: '1px solid rgba(226,185,111,0.35)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="bill"
                  name="Monthly Bill (PKR)"
                  radius={[8, 8, 0, 0]}
                  isAnimationActive={!reducedMotion}
                  animationDuration={800}
                >
                  {comparisonData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
