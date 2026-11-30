import { getApplianceDailyKwh, type Appliance, type ConsumerMode } from './energyEngine';

export type AnomalySeverity = 'high' | 'medium' | 'low';

export interface AnomalyAlert {
  id: string;
  severity: AnomalySeverity;
  title: string;
  titleUr: string;
  summary: string;
  summaryUr: string;
  whyFlagged: string;
  whyFlaggedUr: string;
  metric: string;
}

export interface AnomalyDetectionInput {
  dailySeriesKwh: number[];
  appliances: Appliance[];
  nightHourKw: number[]; // e.g., 00:00..05:00 kW readings
  consumerMode: ConsumerMode;
}

function computeStats(values: number[]): { mean: number; std: number; q1: number; q3: number; iqr: number } {
  if (values.length === 0) return { mean: 0, std: 0, q1: 0, q3: 0, iqr: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  const std = Math.sqrt(variance);
  const q1 = sorted[Math.floor(sorted.length * 0.25)] ?? mean;
  const q3 = sorted[Math.floor(sorted.length * 0.75)] ?? mean;
  return { mean, std, q1, q3, iqr: Math.max(0.1, q3 - q1) };
}

export function detectConsumptionAnomalies(input: AnomalyDetectionInput): AnomalyAlert[] {
  const alerts: AnomalyAlert[] = [];

  // 1. Rolling Z-Score & IQR Spike Check on daily consumption
  if (input.dailySeriesKwh.length >= 5) {
    const baseline = input.dailySeriesKwh.slice(0, -1);
    const latest = input.dailySeriesKwh[input.dailySeriesKwh.length - 1];
    const { mean, std, q3, iqr } = computeStats(baseline);
    const zScore = std > 0.05 ? (latest - mean) / std : 0;
    const iqrUpper = q3 + 1.5 * iqr;

    if (zScore >= 1.6 || latest > iqrUpper) {
      alerts.push({
        id: 'daily-spike',
        severity: zScore >= 2.2 ? 'high' : 'medium',
        title: 'Daily Consumption Spike Detected',
        titleUr: 'روزانہ بجلی کے استعمال میں غیر معمولی اضافہ',
        summary: `Latest day (${latest.toFixed(1)} kWh) exceeded rolling baseline (${mean.toFixed(1)} kWh).`,
        summaryUr: `آخری دن (${latest.toFixed(1)} kWh) معمول کی اوسط (${mean.toFixed(1)} kWh) سے زیادہ رہا۔`,
        whyFlagged: `Rolling z-score = ${zScore.toFixed(2)} (threshold ≥ 1.60) and IQR upper fence = ${iqrUpper.toFixed(1)} kWh.`,
        whyFlaggedUr: `رولنگ زیڈ اسکور = ${zScore.toFixed(2)} اور IQR حد = ${iqrUpper.toFixed(1)} kWh عبور ہوئی۔`,
        metric: `+${Math.round(((latest - mean) / Math.max(0.1, mean)) * 100)}%`,
      });
    }
  }

  // 2. Possibly Faulty or Overworked Appliance Check
  const fridge = input.appliances.find((a) => a.category === 'kitchen' || a.id.includes('fridge'));
  if (fridge && getApplianceDailyKwh(fridge) > 3.6) {
    const dailyKwh = getApplianceDailyKwh(fridge);
    alerts.push({
      id: 'faulty-fridge',
      severity: 'medium',
      title: `Possible Faulty Load: ${fridge.name}`,
      titleUr: `ممکنہ خراب آلہ: ${fridge.name}`,
      summary: `Drawing ${dailyKwh.toFixed(1)} kWh/day — higher than normal inverter fridge range.`,
      summaryUr: `روزانہ ${dailyKwh.toFixed(1)} kWh خرچ ہو رہا ہے جو عام فریج سے زیادہ ہے۔`,
      whyFlagged: `Expected continuous refrigerator draw is 1.5–3.2 kWh/day; >3.6 kWh/day often indicates worn door gasket or dirty condenser coils.`,
      whyFlaggedUr: `عام فریج روزانہ 1.5–3.2 kWh لیتا ہے؛ زیادہ کھپت ربڑ سیل یا کمپریسر خرابی کی علامت ہو سکتی ہے۔`,
      metric: `${dailyKwh.toFixed(1)} kWh/d`,
    });
  }

  // 3. Suspicious Night-Time Usage (00:00 - 05:00)
  const maxNightKw = Math.max(0, ...input.nightHourKw);
  const nightLimit = input.consumerMode === 'commercial' ? 2.2 : 1.1;
  if (maxNightKw > nightLimit) {
    alerts.push({
      id: 'night-anomaly',
      severity: maxNightKw > nightLimit * 1.6 ? 'high' : 'low',
      title: 'Elevated Night-Time Standby / Load',
      titleUr: 'رات کے اوقات میں مشکوک بجلی کا استعمال',
      summary: `Overnight draw reached ${maxNightKw.toFixed(2)} kW between 00:00 and 05:00.`,
      summaryUr: `رات 12 سے صبح 5 بجے کے درمیان لوڈ ${maxNightKw.toFixed(2)} kW تک پہنچ گیا۔`,
      whyFlagged: `Nighttime load exceeded ${nightLimit.toFixed(1)} kW baseline without daytime cooling schedule; check water pump, geyser, or idle equipment.`,
      whyFlaggedUr: `رات کا بیس لوڈ ${nightLimit.toFixed(1)} kW سے تجاوز کر گیا؛ واٹر پمپ یا فالتو آلات چیک کریں۔`,
      metric: `${maxNightKw.toFixed(2)} kW`,
    });
  }

  // Healthy fallback insight if no anomalies
  if (alerts.length === 0) {
    alerts.push({
      id: 'healthy-baseline',
      severity: 'low',
      title: 'All Circuits Within Normal IQR Band',
      titleUr: 'تمام آلات معمول کے مطابق کام کر رہے ہیں',
      summary: 'No abnormal spikes, faulty compressor draws, or night-time leaks detected.',
      summaryUr: 'کوئی غیر معمولی اضافہ یا رات کا مشکوک لوڈ نہیں ملا۔',
      whyFlagged: 'Rolling z-score < 1.60 and overnight draw is within expected standby bounds.',
      whyFlaggedUr: 'رولنگ زیڈ اسکور 1.60 سے کم ہے اور رات کا لوڈ معمول کے مطابق ہے۔',
      metric: 'Normal',
    });
  }

  return alerts;
}
