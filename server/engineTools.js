// Deterministic Pakistani DISCO & Solar Engine Tools for LLM Tool Calling

const PAKISTAN_CITIES = {
  Lahore: { peakSunHours: 5.1, deratingFactor: 0.8, summerTempLoss: 0.92 },
  Karachi: { peakSunHours: 5.4, deratingFactor: 0.82, summerTempLoss: 0.94 },
  Islamabad: { peakSunHours: 4.9, deratingFactor: 0.81, summerTempLoss: 0.94 },
  Multan: { peakSunHours: 5.6, deratingFactor: 0.79, summerTempLoss: 0.89 },
  Faisalabad: { peakSunHours: 5.2, deratingFactor: 0.8, summerTempLoss: 0.91 },
  Peshawar: { peakSunHours: 5.0, deratingFactor: 0.81, summerTempLoss: 0.92 },
  Quetta: { peakSunHours: 5.8, deratingFactor: 0.84, summerTempLoss: 0.96 },
};

export function calculateBillTool(units, category = 'residential') {
  const safeUnits = Math.max(0, Math.round(Number(units) || 0));
  const mode = String(category).toLowerCase().includes('commercial') ? 'commercial' : 'residential';
  const isProtected = mode === 'residential' && safeUnits <= 200;

  let energyCharges = 0;
  if (mode === 'commercial') {
    energyCharges = safeUnits * 46.5;
  } else if (isProtected) {
    energyCharges =
      safeUnits <= 100
        ? safeUnits * 10.54
        : 100 * 10.54 + (safeUnits - 100) * 13.01;
  } else {
    let remaining = safeUnits;
    const slabs = [
      [100, 22.44],
      [100, 28.91],
      [100, 33.10],
      [100, 36.46],
      [100, 38.95],
      [100, 40.22],
      [100, 41.85],
      [Infinity, 47.20],
    ];
    for (const [limit, rate] of slabs) {
      if (remaining <= 0) break;
      const chunk = Math.min(remaining, limit);
      energyCharges += chunk * rate;
      remaining -= chunk;
    }
  }

  const fpaAdjustment = safeUnits * 2.15;
  const qtrAdjustment = safeUnits * 0.52;
  const fcSurcharge = safeUnits * 3.23;
  const electricityDuty = energyCharges * 0.015;
  const ptvFee = mode === 'commercial' ? 60 : 35;
  const subTotal = energyCharges + fpaAdjustment + qtrAdjustment + fcSurcharge;
  const gst = subTotal * 0.18;
  const totalBillPKR = Math.round(subTotal + electricityDuty + ptvFee + gst);

  return {
    units: safeUnits,
    isProtected,
    tariffCategory:
      mode === 'commercial'
        ? 'A-2(01) Commercial Small Business'
        : isProtected
          ? 'A-1a(01) Protected Residential'
          : 'A-1a(01) Non-Protected Residential',
    energyCharges: Math.round(energyCharges),
    gst: Math.round(gst),
    totalBillPKR,
    effectiveRatePerUnit: safeUnits > 0 ? Number((totalBillPKR / safeUnits).toFixed(2)) : 0,
  };
}

export function simulateApplianceChangeTool(
  { applianceId, hoursPerDay, quantity, acTempC },
  context
) {
  const appliances = Array.isArray(context?.appliances) ? context.appliances : [];
  const mode = context?.consumerMode === 'commercial' ? 'commercial' : 'residential';

  const beforeUnits = Math.round(
    appliances.reduce((s, a) => s + (a.wattage * a.quantity * a.dailyHours * 30) / 1000, 0)
  ) || Number(context?.monthlyUnits || 240);

  const idQuery = String(applianceId || '').toLowerCase();
  const updated = appliances.map((a) => {
    const matches =
      a.id.toLowerCase() === idQuery ||
      a.name.toLowerCase().includes(idQuery) ||
      (idQuery.includes('ac') && a.category === 'cooling') ||
      (idQuery.includes('wash') && a.category === 'laundry');

    if (!matches) return a;

    let newWattage = a.wattage;
    if (typeof acTempC === 'number' && a.category === 'cooling') {
      // Every 1°C above 24°C saves ~6% compressor wattage
      const deltaC = Math.max(-4, Math.min(6, acTempC - 24));
      newWattage = Math.round(a.wattage * Math.max(0.65, 1 - deltaC * 0.06));
    }

    return {
      ...a,
      wattage: newWattage,
      dailyHours: typeof hoursPerDay === 'number' ? Math.max(0, hoursPerDay) : a.dailyHours,
      quantity: typeof quantity === 'number' ? Math.max(0, Math.round(quantity)) : a.quantity,
    };
  });

  const afterUnits = Math.round(
    updated.reduce((s, a) => s + (a.wattage * a.quantity * a.dailyHours * 30) / 1000, 0)
  );

  const beforeBill = calculateBillTool(beforeUnits, mode);
  const afterBill = calculateBillTool(afterUnits, mode);
  const monthlySavingsPKR = Math.max(0, beforeBill.totalBillPKR - afterBill.totalBillPKR);

  return {
    applianceMatched: idQuery || 'appliances',
    beforeUnits,
    afterUnits,
    unitsSaved: Math.max(0, beforeUnits - afterUnits),
    beforeBillPKR: beforeBill.totalBillPKR,
    afterBillPKR: afterBill.totalBillPKR,
    monthlySavingsPKR,
    beforeTariff: beforeBill.tariffCategory,
    afterTariff: afterBill.tariffCategory,
  };
}

export function solarSizingTool({ city = 'Lahore', monthlyUnits = 300 }) {
  const profile = PAKISTAN_CITIES[city] || PAKISTAN_CITIES.Lahore;
  const units = Math.max(50, Number(monthlyUnits) || 300);
  const dailyNeed = units / 30;
  const effectiveYield = profile.peakSunHours * profile.deratingFactor * profile.summerTempLoss;
  const rawKw = dailyNeed / effectiveYield;
  const standardSizes = [3, 5, 6, 8, 10, 12, 15, 20];
  const recommendedCapacityKw = standardSizes.find((s) => s >= rawKw) ?? Math.ceil(rawKw);
  const panelWattage = 585;
  const panelCount = Math.ceil((recommendedCapacityKw * 1000) / panelWattage);
  const actualSolarKw = Number(((panelCount * panelWattage) / 1000).toFixed(2));
  const estimatedDailyGenerationKwh = Number((actualSolarKw * effectiveYield).toFixed(1));
  const estimatedMonthlyGenerationKwh = Math.round(estimatedDailyGenerationKwh * 30);
  const batteryCapacityKwh = 5;
  const estimatedInstallationCostPKR = Math.round(recommendedCapacityKw * 145000 + batteryCapacityKwh * 78000);
  const currentBill = calculateBillTool(units);
  const remainingUnits = Math.max(0, units - estimatedMonthlyGenerationKwh * 0.85);
  const afterBill = calculateBillTool(remainingUnits);
  const monthlySavings = Math.max(currentBill.totalBillPKR - afterBill.totalBillPKR, estimatedMonthlyGenerationKwh * 28);
  const estimatedAnnualSavingsPKR = Math.round(monthlySavings * 12);
  const paybackYears = Number((estimatedInstallationCostPKR / Math.max(1, estimatedAnnualSavingsPKR)).toFixed(1));

  return {
    city,
    monthlyUnits: units,
    recommendedCapacityKw,
    panelCount,
    panelWattage,
    estimatedDailyGenerationKwh,
    estimatedMonthlyGenerationKwh,
    estimatedInstallationCostPKR,
    monthlySavingsPKR: Math.round(monthlySavings),
    paybackYears,
  };
}

export function compareSetupsTool({ gridOnly = true, hybrid = true, offGrid = true }, context) {
  const units = Math.max(50, Number(context?.monthlyUnits || 320));
  const city = context?.city || 'Lahore';
  const gridBill = calculateBillTool(units, context?.consumerMode || 'residential');
  const solar = solarSizingTool({ city, monthlyUnits: units });

  const setups = [];
  if (gridOnly) {
    setups.push({
      setup: 'Grid-Only',
      monthlyBillPKR: gridBill.totalBillPKR,
      installCostPKR: 0,
      backupHours: 0,
    });
  }
  if (hybrid) {
    const hybridRemaining = Math.max(0, units - solar.estimatedMonthlyGenerationKwh * 0.85);
    const hybridBill = calculateBillTool(hybridRemaining, context?.consumerMode || 'residential');
    setups.push({
      setup: 'Solar Hybrid',
      monthlyBillPKR: hybridBill.totalBillPKR,
      installCostPKR: solar.estimatedInstallationCostPKR,
      backupHours: 5,
    });
  }
  if (offGrid) {
    setups.push({
      setup: 'Off-Grid Solar',
      monthlyBillPKR: 0,
      installCostPKR: Math.round(solar.estimatedInstallationCostPKR * 1.45),
      backupHours: 12,
    });
  }

  return { units, city, setups };
}

export const ASSISTANT_TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'calculate_bill',
      description: 'Calculate an exact Pakistani DISCO electricity bill in PKR for given monthly units and consumer category.',
      parameters: {
        type: 'object',
        properties: {
          units: { type: 'number', description: 'Monthly electricity units (kWh)' },
          category: { type: 'string', enum: ['residential', 'commercial'] },
        },
        required: ['units'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'simulate_appliance_change',
      description: 'Simulate changing appliance daily hours, quantity, or AC temperature (acTempC) and compute before/after bill savings.',
      parameters: {
        type: 'object',
        properties: {
          applianceId: { type: 'string', description: 'Appliance id or keyword such as ac, fridge, washing, pump, fan' },
          hoursPerDay: { type: 'number', description: 'New daily running hours' },
          quantity: { type: 'number', description: 'New appliance quantity' },
          acTempC: { type: 'number', description: 'New AC thermostat temperature in Celsius (e.g. 26)' },
        },
        required: ['applianceId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'solar_sizing',
      description: 'Calculate recommended solar kW, panel count, installation cost, and payback years for a Pakistani city.',
      parameters: {
        type: 'object',
        properties: {
          city: { type: 'string' },
          monthlyUnits: { type: 'number' },
        },
        required: ['city', 'monthlyUnits'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'compare_setups',
      description: 'Compare monthly bills and installation costs across Grid-Only, Solar Hybrid, and Off-Grid setups.',
      parameters: {
        type: 'object',
        properties: {
          gridOnly: { type: 'boolean' },
          hybrid: { type: 'boolean' },
          offGrid: { type: 'boolean' },
        },
      },
    },
  },
];

export function executeEngineTool(name, args, context) {
  switch (name) {
    case 'calculate_bill':
      return calculateBillTool(args.units, args.category || context?.consumerMode);
    case 'simulate_appliance_change':
      return simulateApplianceChangeTool(args, context);
    case 'solar_sizing':
      return solarSizingTool(args);
    case 'compare_setups':
      return compareSetupsTool(args, context);
    default:
      return { error: `Unknown tool: ${name}` };
  }
}
