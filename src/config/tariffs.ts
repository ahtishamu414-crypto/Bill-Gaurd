export interface TariffSourceMetadata {
  regulator: string;
  scheduleName: string;
  lastVerified: string;
  protectedLimitUnits: number;
  citations: Array<{
    code: string;
    label: string;
    detail: string;
  }>;
}

export const TARIFF_SOURCE_META: TariffSourceMetadata = {
  regulator: 'NEPRA (National Electric Power Regulatory Authority)',
  scheduleName: 'Uniform National Tariff (XWDISCOs & KE) — FY 2025-26',
  lastVerified: '2026-11-28',
  protectedLimitUnits: 200,
  citations: [
    {
      code: 'A-1a(01) Protected',
      label: '≤ 200 units/month (6-month consecutive)',
      detail: '0–100 u @ PKR 10.54/kWh • 101–200 u @ PKR 13.01/kWh',
    },
    {
      code: 'A-1a(01) Non-Protected',
      label: 'Progressive Residential Slabs (> 200 u)',
      detail: 'PKR 22.44 (0–100) • 28.91 (101–200) • 33.10 (201–300) • up to 47.20 (>700)',
    },
    {
      code: 'A-2(01) Commercial',
      label: 'Small Business / General Supply',
      detail: 'Flat energy tariff PKR 46.50/kWh + PTV PKR 60 + 18% GST',
    },
    {
      code: 'Surcharges & Taxes',
      label: 'Monthly Fuel, QTR & Debt Surcharges',
      detail: 'FPA PKR 2.15/u • QTR PKR 0.52/u • FC PKR 3.23/u • Duty 1.5% • GST 18%',
    },
  ],
};

export const TARIFF_CONFIG = {
  protectedLimitUnits: 200,
  approachingProtectedMin: 170,
  approachingProtectedMax: 215,
  commercialFlatRatePKR: 46.5,
  protectedRatesPKR: {
    upTo100: 10.54,
    from101To200: 13.01,
  },
  nonProtectedSlabsPKR: [
    [100, 22.44],
    [100, 28.91],
    [100, 33.10],
    [100, 36.46],
    [100, 38.95],
    [100, 40.22],
    [100, 41.85],
    [Infinity, 47.20],
  ] as ReadonlyArray<readonly [number, number]>,
  surchargesPerUnitPKR: {
    fpa: 2.15,
    qtr: 0.52,
    fc: 3.23,
  },
  taxes: {
    electricityDutyRate: 0.015,
    gstRate: 0.18,
    ptvFeeResidentialPKR: 35,
    ptvFeeCommercialPKR: 60,
  },
  solarMarketPKR: {
    costPerKw: 145000,
    batteryCostPerKwh: 78000,
    panelWattage: 585,
  },
} as const;
