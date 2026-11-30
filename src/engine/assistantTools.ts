import {
  calculatePakistanBill,
  calculateSolarPlan,
  formatPKR,
  generate24HourProfile,
  getApplianceMonthlyKwh,
  type Appliance,
  type ConsumerMode,
  type DiscoProvider,
} from './energyEngine';

export interface AssistantContext {
  appliances: Appliance[];
  monthlyUnits: number;
  projectedUnits: number;
  city: string;
  provider: DiscoProvider;
  consumerMode: ConsumerMode;
  solarCapacityKw: number;
  batteryCapacityKwh: number;
  hasSolar: boolean;
  hasBattery: boolean;
}

export interface AssistantCardResult {
  reply: string;
  engineGrounded: boolean;
  toolsUsed: string[];
  comparisonCard?: {
    beforeLabel: string;
    afterLabel: string;
    beforeUnits: number;
    afterUnits: number;
    beforeBillPKR: number;
    afterBillPKR: number;
    monthlySavingsPKR: number;
  };
  solarCard?: {
    kw: number;
    panels: number;
    cost: string;
    payback: number;
  };
  chartData?: Array<{ name: string; before?: number; after?: number; value?: number }>;
}

export function toolCalculateBill(units: number, category: ConsumerMode = 'residential', provider: DiscoProvider = 'LESCO') {
  return calculatePakistanBill(units, provider, category);
}

export function toolSimulateApplianceChange(
  ctx: AssistantContext,
  params: { applianceId: string; hoursPerDay?: number; quantity?: number; acTempC?: number; shiftOffPeak?: boolean }
) {
  const beforeUnits = Math.round(
    ctx.appliances.reduce((s, a) => s + getApplianceMonthlyKwh(a), 0)
  ) || ctx.monthlyUnits;

  const q = params.applianceId.toLowerCase();
  const updated = ctx.appliances.map((a) => {
    const matches =
      a.id.toLowerCase() === q ||
      a.name.toLowerCase().includes(q) ||
      (q.includes('ac') && a.category === 'cooling') ||
      (q.includes('wash') && a.category === 'laundry');
    if (!matches) return a;

    let nextWattage = a.wattage;
    if (typeof params.acTempC === 'number' && a.category === 'cooling') {
      const deltaC = Math.max(-4, Math.min(6, params.acTempC - 24));
      nextWattage = Math.round(a.wattage * Math.max(0.65, 1 - deltaC * 0.06));
    }

    return {
      ...a,
      wattage: nextWattage,
      dailyHours: typeof params.hoursPerDay === 'number' ? Math.max(0, params.hoursPerDay) : a.dailyHours,
      quantity: typeof params.quantity === 'number' ? Math.max(0, Math.round(params.quantity)) : a.quantity,
      scheduledStartHour: params.shiftOffPeak ? 11 : a.scheduledStartHour,
    };
  });

  const afterUnits = Math.round(
    updated.reduce((s, a) => s + getApplianceMonthlyKwh(a), 0)
  );

  const beforeBill = calculatePakistanBill(beforeUnits, ctx.provider, ctx.consumerMode);
  const afterBill = calculatePakistanBill(afterUnits, ctx.provider, ctx.consumerMode);

  // Also factor off-peak/solar-peak shifting if solar is active
  const shiftBonusPKR =
    params.shiftOffPeak && ctx.hasSolar
      ? generate24HourProfile(updated, ctx.solarCapacityKw, ctx.hasBattery ? ctx.batteryCapacityKwh : 0, true)
          .savingsMonthlyPKR
      : 0;

  const totalSavingsPKR = Math.max(0, beforeBill.totalBillPKR - afterBill.totalBillPKR + Math.round(shiftBonusPKR * 0.35));

  return {
    beforeUnits,
    afterUnits,
    beforeBillPKR: beforeBill.totalBillPKR,
    afterBillPKR: Math.max(0, beforeBill.totalBillPKR - totalSavingsPKR),
    monthlySavingsPKR: totalSavingsPKR,
  };
}

export function toolSolarSizing(city: string, monthlyUnits: number, appliances: Appliance[]) {
  const dailyKwh = appliances.reduce((s, a) => s + getApplianceMonthlyKwh(a), 0) / 30;
  return calculateSolarPlan({
    monthlyUnits,
    dailyConsumptionKwh: dailyKwh,
    city,
    peakSimultaneousLoadKw: 4.0,
    daytimePercent: 55,
    backupHours: 4,
    budgetPKR: 1500000,
  });
}

export function toolCompareSetups(ctx: AssistantContext) {
  const gridBill = calculatePakistanBill(ctx.monthlyUnits, ctx.provider, ctx.consumerMode);
  const solar = toolSolarSizing(ctx.city, ctx.monthlyUnits, ctx.appliances);
  const hybridRemaining = Math.max(0, ctx.monthlyUnits - solar.estimatedMonthlyGenerationKwh * 0.85);
  const hybridBill = calculatePakistanBill(hybridRemaining, ctx.provider, ctx.consumerMode);

  return [
    { name: 'Grid-Only', billPKR: gridBill.totalBillPKR, installPKR: 0 },
    { name: 'Solar Hybrid', billPKR: hybridBill.totalBillPKR, installPKR: solar.estimatedInstallationCostPKR },
    { name: 'Off-Grid', billPKR: 0, installPKR: Math.round(solar.estimatedInstallationCostPKR * 1.45) },
  ];
}

export function runLocalToolAssistant(
  query: string,
  lang: 'en' | 'ur',
  ctx: AssistantContext
): AssistantCardResult {
  const q = query.toLowerCase();
  const isUr = lang === 'ur';

  // 1. What-if AC temp / washing machine / off-peak / hours simulation
  const tempMatch = q.match(/(\d{2})\s*°?\s*c\b/);
  const hasWhatIf =
    q.includes('what if') ||
    q.includes('shift') ||
    q.includes('off-peak') ||
    q.includes('26') ||
    q.includes('washing') ||
    q.includes('ac') ||
    Boolean(tempMatch);

  if (hasWhatIf && !q.includes('battery') && !q.includes('panel')) {
    const acTempC = tempMatch ? Number(tempMatch[1]) : q.includes('ac') ? 26 : undefined;
    const shiftOffPeak = q.includes('off-peak') || q.includes('off peak') || q.includes('shift') || q.includes('daytime');

    const sim = toolSimulateApplianceChange(ctx, {
      applianceId: q.includes('ac') ? 'ac' : q.includes('wash') ? 'washing' : 'ac',
      acTempC,
      shiftOffPeak,
    });

    const reply = isUr
      ? `اگر آپ ${acTempC ? `AC کو ${acTempC}°C پر چلائیں` : 'اوقات تبدیل کریں'}${shiftOffPeak ? ' اور واشنگ مشین کو آف پیک/سولر اوقات میں منتقل کریں' : ''} تو ماہانہ یونٹس ${sim.beforeUnits} سے کم ہو کر ${sim.afterUnits} ہو جائیں گے۔ آپ کا بل ${formatPKR(sim.beforeBillPKR)} سے کم ہو کر ${formatPKR(sim.afterBillPKR)} رہ جائے گا — ماہانہ بچت: ${formatPKR(sim.monthlySavingsPKR)}۔`
      : `Simulating ${acTempC ? `AC at ${acTempC}°C` : 'load adjustment'}${shiftOffPeak ? ' + shifting washing machine to off-peak/solar hours' : ''}: your monthly consumption drops from ${sim.beforeUnits} kWh to ${sim.afterUnits} kWh. Estimated bill drops from ${formatPKR(sim.beforeBillPKR)} to ${formatPKR(sim.afterBillPKR)}, saving ${formatPKR(sim.monthlySavingsPKR)}/month.`;

    return {
      reply,
      engineGrounded: true,
      toolsUsed: ['simulate_appliance_change', 'calculate_bill'],
      comparisonCard: {
        beforeLabel: isUr ? 'پہلے' : 'Before',
        afterLabel: isUr ? 'بعد میں' : 'After What-If',
        beforeUnits: sim.beforeUnits,
        afterUnits: sim.afterUnits,
        beforeBillPKR: sim.beforeBillPKR,
        afterBillPKR: sim.afterBillPKR,
        monthlySavingsPKR: sim.monthlySavingsPKR,
      },
      chartData: [
        { name: isUr ? 'پہلے بل' : 'Before Bill', value: sim.beforeBillPKR },
        { name: isUr ? 'بعد بل' : 'After Bill', value: sim.afterBillPKR },
      ],
    };
  }

  // 2. Compare setups (Grid-Only vs Hybrid vs Off-Grid)
  if (q.includes('compare') || q.includes('hybrid') || q.includes('off-grid') || q.includes('setup')) {
    const setups = toolCompareSetups(ctx);
    const grid = setups[0];
    const hybrid = setups[1];
    const reply = isUr
      ? `${ctx.city} میں ${ctx.monthlyUnits} یونٹس کے لیے موازنہ: گرڈ اونلی بل ${formatPKR(grid.billPKR)}/ماہ، سولر ہائبرڈ بل ${formatPKR(hybrid.billPKR)}/ماہ (سسٹم لاگت ${formatPKR(hybrid.installPKR)})، اور آف گرڈ بل PKR 0/ماہ۔`
      : `Comparison for ${ctx.monthlyUnits} units/mo in ${ctx.city}: Grid-Only costs ${formatPKR(grid.billPKR)}/mo, Solar Hybrid reduces your bill to ${formatPKR(hybrid.billPKR)}/mo (est. ${formatPKR(hybrid.installPKR)} install), and Off-Grid brings your DISCO bill to PKR 0.`;

    return {
      reply,
      engineGrounded: true,
      toolsUsed: ['compare_setups', 'calculate_bill'],
      chartData: setups.map((s) => ({ name: s.name, value: s.billPKR })),
    };
  }

  // 3. Solar sizing
  if (q.includes('solar') || q.includes('panel')) {
    const plan = toolSolarSizing(ctx.city, ctx.monthlyUnits, ctx.appliances);
    const reply = isUr
      ? `${ctx.city} میں ${ctx.monthlyUnits} یونٹس کے لیے آپ کو ${plan.recommendedCapacityKw} kW سولر سسٹم (${plan.panelCount} × ${plan.panelWattage}W پینلز) درکار ہے، جس کی لاگت تقریباً ${formatPKR(plan.estimatedInstallationCostPKR)} اور واپسی ${plan.paybackYears} سال ہے۔`
      : `For ${ctx.monthlyUnits} monthly units in ${ctx.city}, the engine recommends a ${plan.recommendedCapacityKw} kW system (${plan.panelCount} × ${plan.panelWattage}W panels) generating ~${plan.estimatedDailyGenerationKwh} kWh/day with a ${plan.paybackYears}-year payback.`;

    return {
      reply,
      engineGrounded: true,
      toolsUsed: ['solar_sizing'],
      solarCard: {
        kw: plan.recommendedCapacityKw,
        panels: plan.panelCount,
        cost: formatPKR(plan.estimatedInstallationCostPKR),
        payback: plan.paybackYears,
      },
    };
  }

  // 4. Calculate bill for explicit unit number
  const unitQuery = q.match(/\b(\d{2,4})\s*(?:units|kwh)\b/);
  if (unitQuery || q.includes('bill') || q.includes('slab')) {
    const units = unitQuery ? Number(unitQuery[1]) : ctx.projectedUnits;
    const b = toolCalculateBill(units, ctx.consumerMode, ctx.provider);
    const reply = isUr
      ? `${units} یونٹس (${b.tariffCategory}) پر ${ctx.provider} کا تخمینہ شدہ بل ${formatPKR(b.totalBillPKR)} ہے (اوسط ریٹ ₨ ${b.effectiveRatePerUnit}/یونٹ، بشمول 18% GST)۔`
      : `At ${units} units on ${ctx.provider} (${b.tariffCategory}), your engine-calculated bill is ${formatPKR(b.totalBillPKR)} (effective rate ₨ ${b.effectiveRatePerUnit}/unit, incl. 18% GST & surcharges).`;

    return {
      reply,
      engineGrounded: true,
      toolsUsed: ['calculate_bill'],
      chartData: [
        { name: 'Energy', value: b.energyCharges },
        { name: 'FPA+QTR', value: b.fpaAdjustment + b.qtrAdjustment },
        { name: 'GST+Duty', value: b.gst + b.electricityDuty },
      ],
    };
  }

  // 5. Top appliance / battery default
  const sorted = [...ctx.appliances].sort((a, b) => getApplianceMonthlyKwh(b) - getApplianceMonthlyKwh(a));
  const top = sorted[0];
  const currentBill = toolCalculateBill(ctx.monthlyUnits, ctx.consumerMode, ctx.provider);

  const reply = isUr
    ? `آپ کا موجودہ اندازاً بل ${formatPKR(currentBill.totalBillPKR)} (${ctx.monthlyUnits} یونٹس) ہے۔ سب سے زیادہ بجلی ${top?.name || 'AC'} خرچ کر رہا ہے۔ آپ مجھ سے "AC 26C" یا سولر پینلز کے بارے میں پوچھ سکتے ہیں۔`
    : `Your live ${ctx.city} model is at ${ctx.monthlyUnits} kWh/mo (${formatPKR(currentBill.totalBillPKR)}). Top load: ${top?.name || 'AC'} (${Math.round(top ? getApplianceMonthlyKwh(top) : 0)} kWh/mo). Try asking: "What if I shift the washing machine to off-peak and run AC at 26C?"`;

  return {
    reply,
    engineGrounded: true,
    toolsUsed: ['calculate_bill'],
    chartData: sorted.slice(0, 5).map((a) => ({
      name: a.name.split(' ')[0],
      value: Math.round(getApplianceMonthlyKwh(a)),
    })),
  };
}
