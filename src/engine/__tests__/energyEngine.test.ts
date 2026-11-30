import { describe, expect, it } from 'vitest';
import { calculatePakistanBill, calculateSolarPlan } from '../energyEngine';
import { detectConsumptionAnomalies } from '../anomaly';

describe('energyEngine — NEPRA Pakistani Tariff Slabs', () => {
  it('handles 0 units cleanly with only fixed PTV fee', () => {
    const res = calculatePakistanBill(0, 'LESCO', 'residential');
    expect(res.isProtected).toBe(true);
    expect(res.energyCharges).toBe(0);
    expect(res.totalBillPKR).toBe(35);
  });

  it('calculates Protected <= 100 units at PKR 10.54/unit', () => {
    const res = calculatePakistanBill(80, 'LESCO', 'residential');
    expect(res.isProtected).toBe(true);
    expect(res.tariffCategory).toContain('Protected');
    expect(res.energyCharges).toBe(Math.round(80 * 10.54));
  });

  it('calculates Protected 101-200 units using two protected tiers', () => {
    const res = calculatePakistanBill(180, 'IESCO', 'residential');
    expect(res.isProtected).toBe(true);
    expect(res.energyCharges).toBe(Math.round(100 * 10.54 + 80 * 13.01));
  });

  it('triggers Non-Protected progressive slab jump at 201 units', () => {
    const p200 = calculatePakistanBill(200, 'LESCO', 'residential');
    const p201 = calculatePakistanBill(201, 'LESCO', 'residential');
    expect(p200.isProtected).toBe(true);
    expect(p201.isProtected).toBe(false);
    expect(p201.tariffCategory).toContain('Non-Protected');
    expect(p201.totalBillPKR).toBeGreaterThan(p200.totalBillPKR + 2500);
  });

  it('calculates multi-slab Non-Protected consumption at 350 units', () => {
    const res = calculatePakistanBill(350, 'K-Electric', 'residential');
    const expectedEnergy = 100 * 22.44 + 100 * 28.91 + 100 * 33.10 + 50 * 36.46;
    expect(res.isProtected).toBe(false);
    expect(res.energyCharges).toBe(Math.round(expectedEnergy));
    expect(res.gst).toBeGreaterThan(0);
  });

  it('calculates high-tier >700 units using 47.20/kWh top slab', () => {
    const res = calculatePakistanBill(750, 'MEPCO', 'residential');
    const expectedEnergy =
      100 * 22.44 +
      100 * 28.91 +
      100 * 33.10 +
      100 * 36.46 +
      100 * 38.95 +
      100 * 40.22 +
      100 * 41.85 +
      50 * 47.20;
    expect(res.energyCharges).toBe(Math.round(expectedEnergy));
  });

  it('calculates Commercial A-2(01) flat rate with PKR 60 PTV fee', () => {
    const res = calculatePakistanBill(300, 'LESCO', 'commercial');
    expect(res.isProtected).toBe(false);
    expect(res.tariffCategory).toContain('A-2(01)');
    expect(res.energyCharges).toBe(Math.round(300 * 46.5));
    expect(res.ptvFee).toBe(60);
  });

  it('sizes solar system and respects live peakSunHoursOverride', () => {
    const plan = calculateSolarPlan({
      monthlyUnits: 420,
      dailyConsumptionKwh: 14,
      city: 'Lahore',
      peakSimultaneousLoadKw: 4,
      daytimePercent: 55,
      backupHours: 4,
      budgetPKR: 1500000,
      peakSunHoursOverride: 6.0,
    });
    expect(plan.recommendedCapacityKw).toBeGreaterThanOrEqual(3);
    expect(plan.panelCount).toBeGreaterThan(0);
    expect(plan.paybackYears).toBeGreaterThan(0);
  });

  it('flags daily consumption spikes via rolling Z-score / IQR', () => {
    const alerts = detectConsumptionAnomalies({
      dailySeriesKwh: [10.2, 10.5, 9.8, 10.1, 10.4, 22.8],
      appliances: [],
      nightHourKw: [0.6, 0.7],
      consumerMode: 'residential',
    });
    expect(alerts.some((a) => a.id === 'daily-spike')).toBe(true);
  });
});
