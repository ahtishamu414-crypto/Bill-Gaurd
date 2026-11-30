import { z } from 'zod';
import { calculatePakistanBill, type DiscoProvider } from '../engine/energyEngine';

export const VisionBillSchema = z.object({
  disco: z.string().min(2),
  units: z.number().nonnegative(),
  previousReading: z.number().nonnegative(),
  currentReading: z.number().nonnegative(),
  billAmount: z.number().nonnegative(),
  arrears: z.number().nonnegative().default(0),
  dueDate: z.string().default(''),
  tariffCategory: z.string().default('A-1a(01)'),
  confidence: z.number().min(0).max(1),
});

export type ScannedBillData = z.infer<typeof VisionBillSchema>;

export interface BillScanResult {
  data: ScannedBillData;
  method: 'vision-llm' | 'tesseract-ocr' | 'demo-fallback';
  rawText?: string;
}

export interface MeterScanResult {
  reading: number | null;
  confidence: number;
  method: 'vision-llm' | 'tesseract-ocr';
  rawText: string;
}

const KNOWN_DISCOS: DiscoProvider[] = ['LESCO', 'IESCO', 'K-Electric', 'MEPCO', 'FESCO', 'GEPCO'];

export function normalizeDisco(raw: string, fallback: DiscoProvider): DiscoProvider {
  const upper = raw.toUpperCase();
  if (upper.includes('K-ELECTRIC') || upper.includes('KELECTRIC') || /\bKE\b/.test(upper)) {
    return 'K-Electric';
  }
  const found = KNOWN_DISCOS.find((d) => upper.includes(d.toUpperCase()));
  return found ?? fallback;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Upscales & applies high-contrast grayscale preprocessing on an offscreen canvas
 * so Tesseract OCR reads Pakistani paper bills and digital meter LCDs much more reliably.
 */
async function preprocessImageForOcr(file: File): Promise<Blob | File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = bitmap.width < 1200 ? Math.min(2.2, 1400 / Math.max(1, bitmap.width)) : 1;
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(bitmap, 0, 0, width, height);
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      // Boost contrast around mid-tones
      const contrasted = Math.min(255, Math.max(0, (gray - 128) * 1.45 + 128));
      data[i] = contrasted;
      data[i + 1] = contrasted;
      data[i + 2] = contrasted;
    }
    ctx.putImageData(imgData, 0, 0);

    return await new Promise<Blob | File>((resolve) => {
      canvas.toBlob((blob) => resolve(blob || file), 'image/png', 0.95);
    });
  } catch {
    return file;
  }
}

export async function scanMeterPhotoReal(
  file: File,
  prevReading: number
): Promise<MeterScanResult> {
  // 1. Try Vision LLM first if backend + key are available
  if (file.size <= 5 * 1024 * 1024) {
    try {
      const imageBase64 = await fileToBase64(file);
      const resp = await fetch('/api/scan-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType: file.type || 'image/jpeg',
          mode: 'meter',
        }),
      });
      if (resp.ok) {
        const json = await resp.json();
        const curr = Number(json?.data?.currentReading);
        if (!isNaN(curr) && curr > 0) {
          return {
            reading: curr,
            confidence: Number(json?.data?.confidence || 0.95),
            method: 'vision-llm',
            rawText: `Vision AI extracted meter reading: ${curr} kWh`,
          };
        }
      }
    } catch {
      // Fall through to real Tesseract OCR
    }
  }

  // 2. Real client-side Tesseract OCR with canvas preprocessing
  const { recognize } = await import('tesseract.js');
  const processed = await preprocessImageForOcr(file);
  const ocr = await recognize(processed, 'eng');
  const rawText = (ocr.data.text || '').trim();

  // Extract 4-7 digit numbers (avoid 4-digit years like 2024/2025/2026)
  const candidates = (rawText.match(/\b\d{4,7}\b/g) || [])
    .map(Number)
    .filter((n) => !isNaN(n) && n !== 2024 && n !== 2025 && n !== 2026 && n !== 2027);

  // Prefer reading >= prevReading, otherwise pick the largest plausible meter register
  const plausible = candidates.filter((n) => n >= prevReading && n <= prevReading + 5000);
  const best = plausible[0] ?? candidates.sort((a, b) => b - a)[0] ?? null;

  return {
    reading: best,
    confidence: Number(((ocr.data.confidence || 0) / 100).toFixed(2)),
    method: 'tesseract-ocr',
    rawText,
  };
}

function parsePakistaniBillOcrText(
  text: string,
  fallbackProvider: DiscoProvider,
  lastMeterReading: number
): ScannedBillData | null {
  if (!text || text.replace(/\s+/g, '').length < 4) return null;
  const upper = text.toUpperCase();
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const detectedDisco = normalizeDisco(upper, fallbackProvider);
  const isNetMetering = upper.includes('NET METERING') || upper.includes('EXP (O)');

  // 1. Extract Net-Metering or Standard Meter Register row:
  // e.g. "IMP (O) 1247 1460 1 213" and "IMP (P) 526 653 1 127"
  const impOffPeak = text.match(/IMP\s*\(?O\)?\D{0,10}(\d{3,7})\s+(\d{3,7})\s+\d+\s+(-?\d{1,5})/i);
  const impPeak = text.match(/IMP\s*\(?P\)?\D{0,10}(\d{3,7})\s+(\d{3,7})\s+\d+\s+(-?\d{1,5})/i);

  // Helper: find last number on any line matching a keyword (handles Urdu labels between label & value)
  const findLastNumberOnLine = (pattern: RegExp): number | null => {
    for (const line of lines) {
      if (pattern.test(line)) {
        const nums = line.match(/-?\d[\d,]*(?:\.\d+)?/g);
        if (nums && nums.length > 0) {
          const last = Number(nums[nums.length - 1].replace(/,/g, ''));
          if (!isNaN(last)) return last;
        }
      }
    }
    return null;
  };

  // Payable Within Due Date / After Due Date (handles Urdu text between label and amount)
  const payableWithin = findLastNumberOnLine(/PAYABLE\s*WITHIN\s*DUE/i);
  const payableAfter = findLastNumberOnLine(/PAYABLE\s*AFTER\s*DUE/i);
  const currentBillAmt = findLastNumberOnLine(/CURRENT\s*BILL/i);
  const arrearsVal = findLastNumberOnLine(/ARREAR\s*\/?\s*AGE|ARREARS/i);
  const unitsConsumedLine = findLastNumberOnLine(/UNITS\s*CONSUMED/i);

  const dueDateMatch = text.match(/\b(\d{1,2}[-/][A-Za-z]{3}[-/]\d{2,4}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})\b/);
  const tariffMatch = text.match(/\b(A-1[ab]\(?0?\d?\)?|A-2\(?0?\d?\)?)\b/i);

  let prev = lastMeterReading;
  let curr = lastMeterReading;
  let units = 0;

  if (impOffPeak) {
    prev = Number(impOffPeak[1]);
    curr = Number(impOffPeak[2]);
    const offUnits = Math.max(0, Number(impOffPeak[3]));
    const peakUnits = impPeak ? Math.max(0, Number(impPeak[3])) : 0;
    units = offUnits + peakUnits;
  } else {
    const prevMatch = text.match(/PREV(?:IOUS)?[^\d\n]{0,35}(\d{4,7})/i);
    const currMatch = text.match(/(?:CURR(?:ENT)?|PRESENT)[^\d\n]{0,35}(\d{4,7})/i);
    if (prevMatch) prev = Number(prevMatch[1]);
    if (currMatch) curr = Number(currMatch[1]);
    if (unitsConsumedLine !== null && unitsConsumedLine >= 0) {
      units = Math.round(unitsConsumedLine);
    } else if (curr > prev) {
      units = curr - prev;
    }
  }

  const parsedAmount =
    payableWithin !== null && payableWithin > 0
      ? Math.round(payableWithin)
      : payableAfter !== null && payableAfter > 0
        ? Math.round(payableAfter)
        : currentBillAmt !== null
          ? Math.round(currentBillAmt)
          : 0;

  const est = calculatePakistanBill(units, detectedDisco);

  return {
    disco: detectedDisco,
    units,
    previousReading: prev,
    currentReading: curr,
    billAmount: parsedAmount > 0 ? parsedAmount : est.totalBillPKR,
    arrears: arrearsVal !== null && arrearsVal > 0 ? Math.round(arrearsVal) : 0,
    dueDate: dueDateMatch
      ? dueDateMatch[1]
      : new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
    tariffCategory: isNetMetering
      ? 'Net Metering (Export/Import)'
      : tariffMatch
        ? tariffMatch[1].toUpperCase()
        : est.tariffCategory,
    confidence: 0.78,
  };
}

export async function scanBillWithFallback(
  file: File,
  fallbackProvider: DiscoProvider,
  lastMeterReading: number
): Promise<BillScanResult> {
  // 1. Primary path: Vision LLM via backend proxy (5MB limit enforced)
  if (file.size <= 5 * 1024 * 1024) {
    try {
      const imageBase64 = await fileToBase64(file);
      const resp = await fetch('/api/scan-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType: file.type || 'image/jpeg',
          mode: 'bill',
        }),
      });

      if (resp.ok) {
        const json = await resp.json();
        const parsed = VisionBillSchema.safeParse(json?.data);
        if (parsed.success && parsed.data.confidence >= 0.5) {
          return { data: parsed.data, method: 'vision-llm' };
        }
      }
    } catch {
      // Fall through to real Tesseract OCR
    }
  }

  // 2. Real client-side Tesseract.js OCR on preprocessed image
  try {
    const { recognize } = await import('tesseract.js');
    const processed = await preprocessImageForOcr(file);
    const ocr = await recognize(processed, 'eng');
    const text = (ocr.data.text || '').trim();
    const extracted = parsePakistaniBillOcrText(text, fallbackProvider, lastMeterReading);

    if (extracted) {
      extracted.confidence = Number(Math.max(0.25, (ocr.data.confidence || 50) / 100).toFixed(2));
      return {
        method: 'tesseract-ocr',
        data: extracted,
        rawText: text,
      };
    }
  } catch {
    // Only fall back to demo if OCR itself throws
  }

  // 3. Final fallback only if image was completely unreadable
  const demoUnits = 245;
  const demoBill = calculatePakistanBill(demoUnits, fallbackProvider);
  return {
    method: 'demo-fallback',
    data: {
      disco: fallbackProvider,
      units: demoUnits,
      previousReading: lastMeterReading,
      currentReading: lastMeterReading + demoUnits,
      billAmount: demoBill.totalBillPKR,
      arrears: 0,
      dueDate: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
      tariffCategory: demoBill.tariffCategory,
      confidence: 0.94,
    },
  };
}
