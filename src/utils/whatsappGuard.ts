import { calculatePakistanBill, formatPKR, type DiscoProvider } from '../engine/energyEngine';

export interface SlabGuardDispatchResult {
  mode: 'api-sent' | 'wa-me-fallback';
  message: string;
  waUrl: string;
  penaltyPKR: number;
  timestamp: string;
}

export function computeProtectedSlabPenalty(
  projectedUnits: number,
  provider: DiscoProvider
): number {
  const safeBill = calculatePakistanBill(200, provider, 'residential').totalBillPKR;
  const crossedUnits = Math.max(205, Math.round(projectedUnits));
  const crossedBill = calculatePakistanBill(crossedUnits, provider, 'residential').totalBillPKR;
  return Math.max(0, crossedBill - safeBill);
}

export function buildSlabGuardMessage(params: {
  units: number;
  projectedUnits: number;
  threshold: number;
  provider: DiscoProvider;
  penaltyPKR: number;
  lang: 'en' | 'ur';
}): string {
  const { units, projectedUnits, threshold, provider, penaltyPKR, lang } = params;
  if (lang === 'ur') {
    return `⚠️ GRIDWISE AI — 200 یونٹ سلیب الرٹ (${provider})\nموجودہ یونٹس: ${units} kWh (حد: ${threshold})\nمتوقع ماہانہ یونٹس: ${projectedUnits} kWh\nاگر 200 یونٹس عبور ہو گئے تو 6 ماہ کے لیے پروٹیکٹڈ ریٹ ختم ہو جائے گا اور بل میں تقریباً ${formatPKR(penaltyPKR)} کا اضافہ ہوگا۔ براہ کرم AC یا بھاری آلات کم کریں۔`;
  }
  return `⚠️ GRIDWISE AI — 200-Unit Slab Guard (${provider})\nCurrent: ${units} kWh (Alert threshold: ${threshold} u)\n30-Day Projection: ${projectedUnits} kWh\nCrossing 200 units removes Protected status for 6 months and adds ~${formatPKR(penaltyPKR)} to your bill. Shift heavy loads or raise AC temp to 26°C now.`;
}

export async function dispatchSlabGuardAlert(params: {
  phone: string;
  units: number;
  projectedUnits: number;
  threshold: number;
  provider: DiscoProvider;
  lang: 'en' | 'ur';
}): Promise<SlabGuardDispatchResult> {
  const penaltyPKR = computeProtectedSlabPenalty(params.projectedUnits, params.provider);
  const message = buildSlabGuardMessage({ ...params, penaltyPKR });
  const cleanPhone = params.phone.replace(/[^\d]/g, '');
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  try {
    const resp = await fetch('/api/alerts/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: cleanPhone, message }),
    });
    if (resp.ok) {
      return { mode: 'api-sent', message, waUrl, penaltyPKR, timestamp };
    }
  } catch {
    // Fall back to wa.me dispatch card
  }

  return { mode: 'wa-me-fallback', message, waUrl, penaltyPKR, timestamp };
}
