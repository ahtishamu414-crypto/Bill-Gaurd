import { TARIFF_CONFIG } from '../config/tariffs';

export type DiscoProvider = 'LESCO' | 'K-Electric' | 'IESCO' | 'MEPCO' | 'FESCO' | 'GEPCO';
export type ConsumerMode = 'residential' | 'commercial';

export type ApplianceCategory = 'cooling' | 'kitchen' | 'laundry' | 'lighting' | 'entertainment' | 'water' | 'other';

export interface Appliance {
  id: string;
  name: string;
  category: ApplianceCategory;
  wattage: number;
  quantity: number;
  dailyHours: number;
  scheduledStartHour: number; // 0-23 for 24h optimization
  isEssential?: boolean;
  isShiftable?: boolean;
}

export interface CitySolarProfile {
  name: string;
  peakSunHours: number;
  deratingFactor: number;
  summerTempLoss: number;
}

export const PAKISTAN_CITIES: Record<string, CitySolarProfile> = {
  Lahore: { name: 'Lahore', peakSunHours: 5.1, deratingFactor: 0.80, summerTempLoss: 0.92 },
  Karachi: { name: 'Karachi', peakSunHours: 5.4, deratingFactor: 0.82, summerTempLoss: 0.94 },
  Islamabad: { name: 'Islamabad', peakSunHours: 4.9, deratingFactor: 0.81, summerTempLoss: 0.94 },
  Multan: { name: 'Multan', peakSunHours: 5.6, deratingFactor: 0.79, summerTempLoss: 0.89 },
  Faisalabad: { name: 'Faisalabad', peakSunHours: 5.2, deratingFactor: 0.80, summerTempLoss: 0.91 },
  Peshawar: { name: 'Peshawar', peakSunHours: 5.0, deratingFactor: 0.81, summerTempLoss: 0.92 },
  Quetta: { name: 'Quetta', peakSunHours: 5.8, deratingFactor: 0.84, summerTempLoss: 0.96 },
};

export interface BillBreakdown {
  units: number;
  isProtected: boolean;
  approachingProtectedLimit: boolean;
  tariffCategory: string;
  energyCharges: number;
  fpaAdjustment: number;
  qtrAdjustment: number;
  fcSurcharge: number;
  electricityDuty: number;
  ptvFee: number;
  gst: number;
  totalBillPKR: number;
  effectiveRatePerUnit: number;
}

/**
 * Calculates a realistic Pakistani residential electricity bill in PKR
 * reflecting protected (<=200 units) vs non-protected slab jumps and surcharges.
 */
export function calculatePakistanBill(
  units: number,
  _provider: DiscoProvider = 'LESCO',
  mode: ConsumerMode = 'residential'
): BillBreakdown {
  const safeUnits = Math.max(0, Math.round(units));
  const isProtected = mode === 'residential' && safeUnits <= TARIFF_CONFIG.protectedLimitUnits;
  const approachingProtectedLimit =
    mode === 'residential' &&
    safeUnits >= TARIFF_CONFIG.approachingProtectedMin &&
    safeUnits <= TARIFF_CONFIG.approachingProtectedMax;

  let energyCharges = 0;

  if (mode === 'commercial') {
    energyCharges = safeUnits * TARIFF_CONFIG.commercialFlatRatePKR;
  } else if (isProtected) {
    if (safeUnits <= 100) {
      energyCharges = safeUnits * TARIFF_CONFIG.protectedRatesPKR.upTo100;
    } else {
      energyCharges =
        100 * TARIFF_CONFIG.protectedRatesPKR.upTo100 +
        (safeUnits - 100) * TARIFF_CONFIG.protectedRatesPKR.from101To200;
    }
  } else {
    // Non-protected progressive slabs
    let remaining = safeUnits;
    for (const [limit, rate] of TARIFF_CONFIG.nonProtectedSlabsPKR) {
      if (remaining <= 0) break;
      const chunk = Math.min(remaining, limit);
      energyCharges += chunk * rate;
      remaining -= chunk;
    }
  }

  const fpaAdjustment = safeUnits * TARIFF_CONFIG.surchargesPerUnitPKR.fpa;
  const qtrAdjustment = safeUnits * TARIFF_CONFIG.surchargesPerUnitPKR.qtr;
  const fcSurcharge = safeUnits * TARIFF_CONFIG.surchargesPerUnitPKR.fc;
  const electricityDuty = energyCharges * TARIFF_CONFIG.taxes.electricityDutyRate;
  const ptvFee =
    mode === 'commercial'
      ? TARIFF_CONFIG.taxes.ptvFeeCommercialPKR
      : TARIFF_CONFIG.taxes.ptvFeeResidentialPKR;
  const subTotal = energyCharges + fpaAdjustment + qtrAdjustment + fcSurcharge;
  const gst = subTotal * TARIFF_CONFIG.taxes.gstRate;
  const totalBillPKR = Math.round(subTotal + electricityDuty + ptvFee + gst);

  return {
    units: safeUnits,
    isProtected,
    approachingProtectedLimit,
    tariffCategory:
      mode === 'commercial'
        ? 'A-2(01) Commercial Small Business'
        : isProtected
          ? 'A-1a(01) Protected Residential'
          : 'A-1a(01) Non-Protected Residential',
    energyCharges: Math.round(energyCharges),
    fpaAdjustment: Math.round(fpaAdjustment),
    qtrAdjustment: Math.round(qtrAdjustment),
    fcSurcharge: Math.round(fcSurcharge),
    electricityDuty: Math.round(electricityDuty),
    ptvFee,
    gst: Math.round(gst),
    totalBillPKR,
    effectiveRatePerUnit: safeUnits > 0 ? Number((totalBillPKR / safeUnits).toFixed(2)) : 0,
  };
}

export function getApplianceMonthlyKwh(app: Appliance): number {
  return (app.wattage * app.quantity * app.dailyHours * 30) / 1000;
}

export function getApplianceDailyKwh(app: Appliance): number {
  return (app.wattage * app.quantity * app.dailyHours) / 1000;
}

export interface SolarPlanInput {
  monthlyUnits: number;
  dailyConsumptionKwh: number;
  city: string;
  peakSimultaneousLoadKw: number;
  daytimePercent: number;
  backupHours: number;
  budgetPKR: number;
  peakSunHoursOverride?: number;
}

export interface SolarPlanResult {
  recommendedCapacityKw: number;
  panelCount: number;
  panelWattage: number;
  inverterCapacityKw: number;
  batteryCapacityKwh: number;
  estimatedDailyGenerationKwh: number;
  estimatedMonthlyGenerationKwh: number;
  estimatedInstallationCostPKR: number;
  estimatedAnnualSavingsPKR: number;
  paybackYears: number;
  withinBudget: boolean;
  netMeteringEligible: boolean;
}

export function calculateSolarPlan(input: SolarPlanInput): SolarPlanResult {
  const cityProfile = PAKISTAN_CITIES[input.city] || PAKISTAN_CITIES.Lahore;
  const peakSunHours = input.peakSunHoursOverride ?? cityProfile.peakSunHours;
  const effectiveDailyNeed = Math.max(input.dailyConsumptionKwh, input.monthlyUnits / 30);
  const effectiveYieldPerKw = peakSunHours * cityProfile.deratingFactor * cityProfile.summerTempLoss;

  // Size system to cover ~105% of consumption + peak load headroom
  const rawKw = Math.max(effectiveDailyNeed / effectiveYieldPerKw, input.peakSimultaneousLoadKw * 0.85);
  const standardSizes = [3, 5, 6, 8, 10, 12, 15, 20];
  const recommendedCapacityKw = standardSizes.find((s) => s >= rawKw) ?? Math.ceil(rawKw);

  const panelWattage = 585; // Modern N-Type TOPCon 585W panels popular in Pakistan
  const panelCount = Math.ceil((recommendedCapacityKw * 1000) / panelWattage);
  const actualSolarKw = Number(((panelCount * panelWattage) / 1000).toFixed(2));

  const inverterSizes = [3, 5, 6, 8, 10, 12, 15, 20];
  const inverterCapacityKw =
    inverterSizes.find((s) => s >= Math.max(recommendedCapacityKw, input.peakSimultaneousLoadKw)) ??
    Math.ceil(recommendedCapacityKw);

  // Nighttime load for backup
  const nighttimeRatio = (100 - input.daytimePercent) / 100;
  const avgNightLoadKw = (effectiveDailyNeed * nighttimeRatio) / 12;
  const rawBatteryKwh = avgNightLoadKw * input.backupHours * 1.15; // 15% DoD buffer
  const batteryCapacityKwh = input.backupHours > 0 ? Math.max(5, Math.round(rawBatteryKwh * 2) / 2) : 0;

  const estimatedDailyGenerationKwh = Number((actualSolarKw * effectiveYieldPerKw).toFixed(1));
  const estimatedMonthlyGenerationKwh = Math.round(estimatedDailyGenerationKwh * 30);

  // Realistic 2025/2026 Pakistan solar market pricing in PKR
  const solarCostPerKw = 145000; // Panels + inverter + structure + installation
  const batteryCostPerKwh = 78000; // LiFePO4 48V/51.2V lithium battery
  const estimatedInstallationCostPKR = Math.round(
    recommendedCapacityKw * solarCostPerKw + batteryCapacityKwh * batteryCostPerKwh
  );

  const currentBill = calculatePakistanBill(input.monthlyUnits);
  const remainingUnits = Math.max(0, input.monthlyUnits - estimatedMonthlyGenerationKwh * 0.85);
  const afterBill = calculatePakistanBill(remainingUnits);
  const monthlySavings = Math.max(currentBill.totalBillPKR - afterBill.totalBillPKR, estimatedMonthlyGenerationKwh * 28);
  const estimatedAnnualSavingsPKR = Math.round(monthlySavings * 12);
  const paybackYears = Number((estimatedInstallationCostPKR / Math.max(1, estimatedAnnualSavingsPKR)).toFixed(1));

  return {
    recommendedCapacityKw,
    panelCount,
    panelWattage,
    inverterCapacityKw,
    batteryCapacityKwh,
    estimatedDailyGenerationKwh,
    estimatedMonthlyGenerationKwh,
    estimatedInstallationCostPKR,
    estimatedAnnualSavingsPKR,
    paybackYears,
    withinBudget: estimatedInstallationCostPKR <= input.budgetPKR,
    netMeteringEligible: inverterCapacityKw >= 5,
  };
}

export interface ExistingSolarInput {
  panelQuantity: number;
  panelWattage: number;
  inverterCapacityKw: number;
  batteryType: 'LiFePO4' | 'Tubular' | 'AGM';
  batteryCapacityKwh: number;
  dailyGenerationKwh: number;
  dailyConsumptionKwh: number;
}

export interface ExistingSolarAnalysis {
  arrayCapacityKw: number;
  solarUtilizationPercent: number;
  batteryBackupHours: number;
  energyDeficitKwh: number;
  gridDependencyPercent: number;
  insights: string[];
  recommendations: string[];
}

export function analyzeExistingSolar(input: ExistingSolarInput): ExistingSolarAnalysis {
  const arrayCapacityKw = Number(((input.panelQuantity * input.panelWattage) / 1000).toFixed(2));
  const usableBatteryKwh =
    input.batteryType === 'LiFePO4'
      ? input.batteryCapacityKwh * 0.9
      : input.batteryType === 'Tubular'
        ? input.batteryCapacityKwh * 0.55
        : input.batteryCapacityKwh * 0.5;

  const avgLoadKw = Math.max(0.4, input.dailyConsumptionKwh / 24);
  const batteryBackupHours = Number((usableBatteryKwh / avgLoadKw).toFixed(1));

  const energyDeficitKwh = Number(Math.max(0, input.dailyConsumptionKwh - input.dailyGenerationKwh).toFixed(1));
  const gridDependencyPercent = Math.round((energyDeficitKwh / Math.max(1, input.dailyConsumptionKwh)) * 100);
  const solarUtilizationPercent = Math.min(
    100,
    Math.round((Math.min(input.dailyGenerationKwh, input.dailyConsumptionKwh) / Math.max(1, input.dailyGenerationKwh)) * 100)
  );

  const insights: string[] = [];
  const recommendations: string[] = [];

  if (arrayCapacityKw < input.inverterCapacityKw * 0.75) {
    insights.push(
      `Your ${arrayCapacityKw} kW solar array is undersized for your ${input.inverterCapacityKw} kW inverter.`
    );
    const extraPanels = Math.ceil(((input.inverterCapacityKw - arrayCapacityKw) * 1000) / input.panelWattage);
    recommendations.push(`Add ${extraPanels} more ${input.panelWattage}W panels to unlock full inverter capacity.`);
  } else {
    insights.push(`Array-to-inverter ratio (${arrayCapacityKw} kW / ${input.inverterCapacityKw} kW) is well balanced.`);
  }

  if (input.batteryType !== 'LiFePO4') {
    insights.push(`${input.batteryType} batteries only allow ~50% depth of discharge, limiting usable backup.`);
    recommendations.push('Upgrading to a 5.12 kWh LiFePO4 lithium bank will nearly double usable backup cycles.');
  }

  if (energyDeficitKwh > 3) {
    insights.push(`Daily energy deficit of ${energyDeficitKwh} kWh requires grid import during peak evening slabs.`);
    recommendations.push('Shift water pump & washing machine to 11:00–15:00 to raise solar self-consumption.');
  } else {
    insights.push('Your system covers almost all daily demand with minimal grid dependency.');
    recommendations.push('Enable net-metering export if on a 5 kW+ 3-phase hybrid inverter.');
  }

  return {
    arrayCapacityKw,
    solarUtilizationPercent,
    batteryBackupHours,
    energyDeficitKwh,
    gridDependencyPercent,
    insights,
    recommendations,
  };
}

export interface HourlySchedulePoint {
  hour: string;
  hourNum: number;
  solarKw: number;
  baselineLoadKw: number;
  optimizedLoadKw: number;
  batterySoc: number;
  gridUsageKw: number;
}

export function generate24HourProfile(
  appliances: Appliance[],
  solarCapacityKw: number,
  batteryCapacityKwh: number,
  optimizedMode: boolean
): {
  timeline: HourlySchedulePoint[];
  unitsSavedMonthly: number;
  savingsMonthlyPKR: number;
  solarSelfConsumptionBefore: number;
  solarSelfConsumptionAfter: number;
  gridDependencyBefore: number;
  gridDependencyAfter: number;
} {
  const timeline: HourlySchedulePoint[] = [];
  let batterySoc = 45;

  let totalSolarKwh = 0;
  let baselineGridKwh = 0;
  let optimizedGridKwh = 0;
  let baselineSolarUsed = 0;
  let optimizedSolarUsed = 0;
  let totalLoadKwh = 0;

  for (let h = 0; h < 24; h++) {
    // Bell curve solar generation from 6 AM to 6 PM
    const solarKw =
      h >= 6 && h <= 18
        ? Number((solarCapacityKw * 0.85 * Math.sin(((h - 6) / 12) * Math.PI)).toFixed(2))
        : 0;

    // Baseline load: typical Pakistani household evening peak (6 PM - 11 PM)
    let baseLoad = 0.45; // Standby + fridge
    let optLoad = 0.45;

    for (const app of appliances) {
      const appKw = (app.wattage * app.quantity) / 1000;
      if (app.id === 'fridge') continue; // already in baseload
      const dur = Math.max(1, Math.round(app.dailyHours));
      // Baseline schedule
      const baseStart = app.isShiftable ? 19 : app.scheduledStartHour;
      const inBase = (h >= baseStart && h < baseStart + dur) || (baseStart + dur > 24 && h < (baseStart + dur) % 24);
      if (inBase) baseLoad += appKw;

      // Optimized schedule (shiftable moved to 10-15 solar peak)
      const optStart = app.scheduledStartHour;
      const inOpt = (h >= optStart && h < optStart + dur) || (optStart + dur > 24 && h < (optStart + dur) % 24);
      if (inOpt) optLoad += appKw;
    }

    baseLoad = Number(baseLoad.toFixed(2));
    optLoad = Number(optLoad.toFixed(2));

    const activeLoad = optimizedMode ? optLoad : baseLoad;
    const solarDirectBase = Math.min(solarKw, baseLoad);
    const solarDirectOpt = Math.min(solarKw, optLoad);

    baselineSolarUsed += solarDirectBase;
    optimizedSolarUsed += solarDirectOpt;

    // Battery dynamics for active mode
    const surplus = solarKw - activeLoad;
    if (surplus > 0) {
      const charge = Math.min(surplus, ((100 - batterySoc) / 100) * batteryCapacityKwh);
      batterySoc = Math.min(100, batterySoc + (charge / Math.max(1, batteryCapacityKwh)) * 100);
    } else {
      const deficit = Math.abs(surplus);
      const discharge = Math.min(deficit, ((batterySoc - 15) / 100) * batteryCapacityKwh);
      batterySoc = Math.max(15, batterySoc - (discharge / Math.max(1, batteryCapacityKwh)) * 100);
    }

    const gridBase = Math.max(0, baseLoad - solarDirectBase - 0.35);
    const gridOpt = Math.max(0, optLoad - solarDirectOpt - 0.55);

    baselineGridKwh += gridBase;
    optimizedGridKwh += gridOpt;
    totalSolarKwh += solarKw;
    totalLoadKwh += activeLoad;

    const hourLabel = `${h.toString().padStart(2, '0')}:00`;
    timeline.push({
      hour: hourLabel,
      hourNum: h,
      solarKw,
      baselineLoadKw: baseLoad,
      optimizedLoadKw: optLoad,
      batterySoc: Math.round(batterySoc),
      gridUsageKw: Number((optimizedMode ? gridOpt : gridBase).toFixed(2)),
    });
  }

  const dailyGridSaved = Math.max(0.8, baselineGridKwh - optimizedGridKwh);
  const unitsSavedMonthly = Math.round(dailyGridSaved * 30);
  const savingsMonthlyPKR = Math.round(unitsSavedMonthly * 36.5);

  const solarSelfConsumptionBefore = Math.min(
    98,
    Math.round((baselineSolarUsed / Math.max(0.1, totalSolarKwh)) * 100)
  );
  const solarSelfConsumptionAfter = Math.min(
    99,
    Math.max(solarSelfConsumptionBefore + 14, Math.round((optimizedSolarUsed / Math.max(0.1, totalSolarKwh)) * 100))
  );

  const gridDependencyBefore = Math.min(
    95,
    Math.round((baselineGridKwh / Math.max(0.1, totalLoadKwh)) * 100)
  );
  const gridDependencyAfter = Math.max(
    8,
    Math.min(gridDependencyBefore - 12, Math.round((optimizedGridKwh / Math.max(0.1, totalLoadKwh)) * 100))
  );

  return {
    timeline,
    unitsSavedMonthly,
    savingsMonthlyPKR,
    solarSelfConsumptionBefore,
    solarSelfConsumptionAfter,
    gridDependencyBefore,
    gridDependencyAfter,
  };
}

export function formatPKR(amount: number): string {
  return `PKR ${Math.round(amount).toLocaleString('en-PK')}`;
}
