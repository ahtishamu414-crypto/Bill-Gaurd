import React, { useEffect, useMemo, useState } from 'react';
import {
  ScanLine,
  Upload,
  CheckCircle2,
  FileText,
  Sparkles,
  Calendar,
  Building2,
  AlertCircle,
  Calculator,
  Printer,
  Share2,
  History,
  UserCircle2,
} from 'lucide-react';
import { useEnergy } from '../context/EnergyContext';
import { useAuth } from '../context/AuthContext';
import { GlassCard } from '../components/ui/GlassCard';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { StaggerGroup, StaggerItem } from '../components/ui/Motion';
import { TariffSourcesPanel } from '../components/ui/TariffSourcesPanel';
import { calculatePakistanBill, formatPKR, type DiscoProvider } from '../engine/energyEngine';
import {
  scanBillWithFallback,
  scanMeterPhotoReal,
  normalizeDisco,
  type ScannedBillData,
  type BillScanResult,
} from '../utils/billScanner';

export const MeterBillsPage: React.FC = () => {
  const { provider, setProvider, lang, t } = useEnergy();
  const isUr = lang === 'ur';
  const { currentUser, recordMeterBill, setLoginModalOpen } = useAuth();

  // Meter Scanner State (auto-seeded from logged-in user's last meter reading)
  const [meterPreview, setMeterPreview] = useState<string | null>(null);
  const [scanningMeter, setScanningMeter] = useState(false);
  const [meterScanned, setMeterScanned] = useState(false);
  const [ocrConfidence, setOcrConfidence] = useState<string>('Ready — Upload meter photo');
  const [meterRawText, setMeterRawText] = useState<string>('');
  const [prevReadingInput, setPrevReadingInput] = useState(String(currentUser.lastMeterReading));
  const [currReadingInput, setCurrReadingInput] = useState(
    String(currentUser.lastMeterReading + 197)
  );
  const [prevDate, setPrevDate] = useState('2026-10-28');
  const [currDate, setCurrDate] = useState('2026-11-28');
  const [calculatedAt, setCalculatedAt] = useState<number>(Date.now());

  useEffect(() => {
    setPrevReadingInput(String(currentUser.lastMeterReading));
    setCurrReadingInput(String(currentUser.lastMeterReading + 197));
  }, [currentUser.id, currentUser.lastMeterReading]);

  // Bill Intelligence State
  const [billPreview, setBillPreview] = useState<string | null>(null);
  const [scanningBill, setScanningBill] = useState(false);
  const [billMode, setBillMode] = useState<'estimated' | 'official'>('estimated');
  const [scannedBill, setScannedBill] = useState<ScannedBillData | null>(null);
  const [scanMethod, setScanMethod] = useState<BillScanResult['method'] | null>(null);
  const [billRawText, setBillRawText] = useState<string>('');
  const [billConfirmed, setBillConfirmed] = useState(false);

  const prevReading = Math.max(0, Number(prevReadingInput) || 0);
  const currReading = Math.max(0, Number(currReadingInput) || 0);
  const consumedUnits = Math.max(0, currReading - prevReading);
  const readingError = currReadingInput !== '' && prevReadingInput !== '' && currReading < prevReading;

  const { elapsedDays, dailyAvg, predictedCycleUnits } = useMemo(() => {
    const d1 = new Date(prevDate).getTime();
    const d2 = new Date(currDate).getTime();
    const diffDays = !isNaN(d1) && !isNaN(d2) && d2 > d1 ? Math.round((d2 - d1) / 86400000) : 30;
    const safeDays = Math.max(1, diffDays);
    const avg = consumedUnits / safeDays;
    const predicted = safeDays >= 28 ? consumedUnits : Math.round(avg * 30);
    return {
      elapsedDays: safeDays,
      dailyAvg: Number(avg.toFixed(1)),
      predictedCycleUnits: predicted,
    };
  }, [prevDate, currDate, consumedUnits, calculatedAt]);

  const bill = calculatePakistanBill(consumedUnits, provider);
  const predictedBill = calculatePakistanBill(predictedCycleUnits, provider);

  const triggerMeterScan = (previewUrl?: string) => {
    if (previewUrl) setMeterPreview(previewUrl);
    setScanningMeter(true);
    setMeterScanned(false);
    setTimeout(() => {
      const nextReading = currentUser.lastMeterReading + 197;
      setScanningMeter(false);
      setMeterScanned(true);
      setOcrConfidence('99.2% Confidence (Demo)');
      setPrevReadingInput(String(currentUser.lastMeterReading));
      setCurrReadingInput(String(nextReading));
      setCalculatedAt(Date.now());

      const units = Math.max(0, nextReading - currentUser.lastMeterReading);
      const calcBill = calculatePakistanBill(units, provider);
      recordMeterBill({
        date: currDate,
        prevReading: currentUser.lastMeterReading,
        currReading: nextReading,
        units,
        billPKR: calcBill.totalBillPKR,
        provider,
        source: 'Demo Scan',
      });
    }, 1500);
  };

  const handleCalculatePredict = () => {
    setCalculatedAt(Date.now());
    setBillMode('estimated');
    if (consumedUnits > 0) {
      recordMeterBill({
        date: currDate,
        prevReading,
        currReading,
        units: consumedUnits,
        billPKR: bill.totalBillPKR,
        provider,
        source: 'Manual',
      });
    }
  };

  const handleMeterFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setMeterPreview(url);
    setScanningMeter(true);
    setMeterScanned(false);
    setMeterRawText('');

    try {
      const res = await scanMeterPhotoReal(file, prevReading);
      setMeterRawText(res.rawText);

      if (res.reading !== null && res.reading > 0) {
        const detectedCurr = res.reading;
        setCurrReadingInput(String(detectedCurr));
        const pct = Math.round(res.confidence * 100);
        setOcrConfidence(
          res.method === 'vision-llm'
            ? `Vision AI • ${pct}% Confidence`
            : `Real OCR • ${pct}% Confidence`
        );

        const autoUnits = Math.max(0, detectedCurr - prevReading);
        const autoBill = calculatePakistanBill(autoUnits, provider);
        if (autoUnits > 0) {
          recordMeterBill({
            date: currDate,
            prevReading,
            currReading: detectedCurr,
            units: autoUnits,
            billPKR: autoBill.totalBillPKR,
            provider,
            source: res.method === 'vision-llm' ? 'Vision AI' : 'OCR Photo',
          });
        }
      } else {
        setOcrConfidence('No clear digits found — edit manually');
      }
      setMeterScanned(true);
      setCalculatedAt(Date.now());
    } catch {
      setOcrConfidence('OCR failed — please enter digits manually');
      setMeterScanned(true);
    } finally {
      setScanningMeter(false);
    }
  };

  const shareBillWhatsApp = () => {
    const msg = encodeURIComponent(
      `GRIDWISE AI Bill Estimate (${provider})\nConsumed: ${consumedUnits} units (${elapsedDays} days)\n30-Day Forecast: ${predictedCycleUnits} units\nEstimated Total Bill: ${formatPKR(
        bill.totalBillPKR
      )}\nTariff: ${bill.tariffCategory}`
    );
    window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const handleBillFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBillPreview(URL.createObjectURL(file));
    setScanningBill(true);
    setBillConfirmed(false);
    setBillRawText('');
    try {
      const result = await scanBillWithFallback(file, provider, currentUser.lastMeterReading);
      setScannedBill(result.data);
      setScanMethod(result.method);
      setBillRawText(result.rawText || '');
      setBillMode('official');
    } finally {
      setScanningBill(false);
    }
  };

  const applyScannedBillForecast = () => {
    if (!scannedBill) return;
    const matchedDisco = normalizeDisco(scannedBill.disco, provider);
    setProvider(matchedDisco);
    setPrevReadingInput(String(scannedBill.previousReading));
    setCurrReadingInput(String(scannedBill.currentReading));
    setCalculatedAt(Date.now());
    setBillConfirmed(true);
    const units = Math.max(0, scannedBill.units || scannedBill.currentReading - scannedBill.previousReading);
    const calc = calculatePakistanBill(units, matchedDisco);
    recordMeterBill({
      date: currDate,
      prevReading: scannedBill.previousReading,
      currReading: scannedBill.currentReading,
      units,
      billPKR: scannedBill.billAmount || calc.totalBillPKR,
      provider: matchedDisco,
      source: scanMethod === 'vision-llm' ? 'Vision AI' : scanMethod === 'tesseract-ocr' ? 'OCR Photo' : 'Demo Scan',
    });
  };

  const progressRatio = Math.min(100, Math.round((consumedUnits / 250) * 100));

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F5F5F7]">{t.meterTitle}</h1>
          <p className="text-sm text-[#9CA3AF] mt-1">{t.meterSub}</p>
        </div>

        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[#E2B96F]" />
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as DiscoProvider)}
            className="px-3.5 py-2 rounded-xl bg-[#11131A] border border-white/10 text-xs font-semibold text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
          >
            <option value="LESCO">LESCO (Lahore)</option>
            <option value="K-Electric">K-Electric (Karachi)</option>
            <option value="IESCO">IESCO (Islamabad)</option>
            <option value="MEPCO">MEPCO (Multan)</option>
            <option value="FESCO">FESCO (Faisalabad)</option>
            <option value="GEPCO">GEPCO (Gujranwala)</option>
          </select>
        </div>
      </div>

      {/* Logged-in User Last Month Bill & Reading Strip */}
      <GlassCard className="p-4 flex flex-wrap items-center justify-between gap-4" glowColor="none">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-[#E2B96F]/15 text-[#E2B96F]">
            <UserCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[#F5F5F7]">
              {currentUser.name} ({currentUser.city} • {currentUser.provider})
            </div>
            <div className="text-xs text-[#9CA3AF] font-mono-num">
              {isUr ? 'حوالہ' : 'Ref'}: {currentUser.referenceNo} •{' '}
              {isUr ? 'پچھلی ریڈنگ' : 'Last Reading'}: {currentUser.lastMeterReading} kWh •{' '}
              {isUr ? 'پچھلا بل' : 'Last Bill'}: {formatPKR(currentUser.lastMonthBillPKR)}
            </div>
          </div>
        </div>
        <button
          onClick={() => setLoginModalOpen(true)}
          className="px-3.5 py-1.5 rounded-xl bg-[#11131A] border border-white/15 text-xs font-medium text-[#D4D4D8] hover:text-[#F5F5F7] hover:border-[#E2B96F]/40 cursor-pointer"
        >
          {isUr ? 'اکاؤنٹ تبدیل کریں' : 'Switch User / Account'}
        </button>
      </GlassCard>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT: METER OCR SCANNER & CALCULATOR */}
        <GlassCard className="lg:col-span-6 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#F5F5F7] flex items-center gap-2">
                <ScanLine className="w-5 h-5 text-[#E2B96F]" />
                {t.scannerTitle}
              </h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5">{t.scannerSub}</p>
            </div>
            <button
              onClick={() => triggerMeterScan()}
              className="px-3 py-1.5 rounded-lg bg-[#11131A] border border-[#E2B96F]/35 text-xs font-semibold text-[#E2B96F] hover:bg-[#E2B96F]/10 cursor-pointer"
            >
              {t.runDemoScan}
            </button>
          </div>

          {/* Animated Scanning Dropzone */}
          <label className="relative block h-48 rounded-2xl border-2 border-dashed border-white/15 bg-[#07080B]/80 overflow-hidden cursor-pointer hover:border-[#E2B96F]/50 transition-colors">
            <input type="file" accept="image/*" onChange={handleMeterFile} className="hidden" />
            {meterPreview ? (
              <img
                src={meterPreview}
                alt="Electricity meter preview"
                className="w-full h-full object-cover opacity-75"
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <div className="w-11 h-11 rounded-2xl bg-[#E2B96F]/10 border border-[#E2B96F]/30 flex items-center justify-center text-[#E2B96F] mb-2.5">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="text-sm font-medium text-[#F5F5F7]">
                  {t.dropMeterPhoto}
                </div>
                <div className="text-xs text-[#9CA3AF] mt-1">
                  {t.simOcrSub}
                </div>
                <div className="mt-2.5 px-4 py-1 rounded-lg bg-[#11131A] border border-white/10 font-mono-num text-sm tracking-[0.25em] text-[#F5F5F7]">
                  {currReading.toString().padStart(6, '0')} kWh
                </div>
              </div>
            )}

            {scanningMeter && (
              <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#E2B96F] to-transparent shadow-[0_0_20px_#E2B96F] animate-scan-beam" />
            )}
          </label>

          {/* OCR Extraction + Manual Confirmation */}
          <div className="p-4 rounded-xl bg-[#11131A]/90 border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#D4D4D8] flex items-center gap-1.5">
                <CheckCircle2
                  className={`w-4 h-4 ${
                    meterScanned ? 'text-emerald-400 animate-pulse' : 'text-[#E2B96F]'
                  }`}
                />
                {scanningMeter ? 'Extracting OCR digits...' : 'OCR Result (Editable Confirmation)'}
              </span>
              {meterScanned && (
                <span className="text-[11px] font-mono-num px-2 py-0.5 rounded bg-[#E2B96F]/10 border border-[#E2B96F]/25 text-[#E2B96F]">
                  {ocrConfidence}
                </span>
              )}
            </div>

            {scanningMeter ? (
              <div className="space-y-3 py-2">
                <div className="grid grid-cols-2 gap-3">
                  <div className="h-11 skeleton" />
                  <div className="h-11 skeleton" />
                </div>
                <div className="h-16 skeleton" />
              </div>
            ) : (
              <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#9CA3AF] mb-1">{t.prevReading}</label>
                <input
                  type="number"
                  min={0}
                  value={prevReadingInput}
                  onChange={(e) => setPrevReadingInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#07080B] border border-white/15 text-sm font-mono-num text-[#F5F5F7] focus:border-[#E2B96F] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#9CA3AF] mb-1">{t.currReading}</label>
                <input
                  type="number"
                  min={0}
                  value={currReadingInput}
                  onChange={(e) => setCurrReadingInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#07080B] border border-white/15 text-sm font-mono-num text-[#F5F5F7] focus:border-[#E2B96F] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#9CA3AF] mb-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> {t.prevDate}
                </label>
                <input
                  type="date"
                  value={prevDate}
                  onChange={(e) => setPrevDate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#07080B] border border-white/15 text-xs text-[#D4D4D8] outline-none focus:border-[#E2B96F]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#9CA3AF] mb-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> {t.currDate}
                </label>
                <input
                  type="date"
                  value={currDate}
                  onChange={(e) => setCurrDate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#07080B] border border-white/15 text-xs text-[#D4D4D8] outline-none focus:border-[#E2B96F]"
                />
              </div>
            </div>

            {readingError && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-400/30 text-xs text-amber-300">
                Current reading should be greater than or equal to previous reading.
              </div>
            )}

            <button
              type="button"
              onClick={handleCalculatePredict}
              className="w-full py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Calculator className="w-4 h-4" />
              {t.calcPredictBtn}
            </button>

            {meterRawText && (
              <div className="p-2.5 rounded-lg bg-[#07080B] border border-white/10 text-[10px] font-mono-num text-[#9CA3AF] max-h-16 overflow-y-auto">
                OCR Raw: {meterRawText}
              </div>
            )}

            {/* Calculated Units & 30-Day Prediction */}
            <StaggerGroup className="grid grid-cols-3 gap-2.5 pt-1">
              <StaggerItem className="p-3 rounded-xl bg-[#07080B] border border-white/10">
                <div className="text-[10px] text-[#9CA3AF]">
                  {isUr ? `خرچ شدہ (${elapsedDays} دن)` : `Consumed (${elapsedDays}d)`}
                </div>
                <div className="text-base font-bold text-[#F5F5F7] mt-0.5">
                  <AnimatedNumber value={consumedUnits} suffix=" kWh" />
                </div>
              </StaggerItem>
              <StaggerItem className="p-3 rounded-xl bg-[#07080B] border border-white/10">
                <div className="text-[10px] text-[#9CA3AF]">
                  {isUr ? '30 دن کا اندازہ' : '30-Day Forecast'}
                </div>
                <div className="text-base font-bold text-[#F5F5F7] mt-0.5">
                  <AnimatedNumber value={predictedCycleUnits} suffix=" kWh" />
                </div>
                <div className="text-[10px] text-[#9CA3AF] font-mono-num">{dailyAvg} u/day</div>
              </StaggerItem>
              <StaggerItem className="p-3 rounded-xl bg-[#07080B] border border-[#E2B96F]/30">
                <div className="text-[10px] text-[#9CA3AF]">
                  {isUr ? 'متوقع بل' : 'Predicted Bill'}
                </div>
                <div className="text-base font-bold text-[#F5F5F7] mt-0.5">
                  <AnimatedNumber value={predictedBill.totalBillPKR} prefix="PKR " />
                </div>
                <div className="text-[10px] text-[#E2B96F]">
                  {predictedBill.isProtected
                    ? isUr
                      ? 'پروٹیکٹڈ'
                      : 'Protected'
                    : isUr
                      ? 'نان پروٹیکٹڈ'
                      : 'Non-Protected'}
                </div>
              </StaggerItem>
            </StaggerGroup>
              </>
            )}

            {/* Animated Comparison Bar */}
            <div className="pt-1">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#9CA3AF]">Actual Consumed Units vs 200-Unit Limit</span>
                <span className="font-mono-num font-bold text-[#F5F5F7]">
                  {consumedUnits} kWh
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden relative">
                <div
                  className={`h-full transition-all duration-700 ${
                    consumedUnits > 200 ? 'bg-amber-400' : 'bg-[#E2B96F]'
                  }`}
                  style={{ width: `${progressRatio}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-[#9CA3AF] mt-1 font-mono-num">
                <span>0 u</span>
                <span>200 u Protected Limit</span>
                <span>250+ u</span>
              </div>
            </div>
          </div>
        </GlassCard>

        {/* RIGHT: BILL DOCUMENT INTELLIGENCE */}
        <GlassCard className="lg:col-span-6 p-6 space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[#F5F5F7] flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#E2B96F]" />
                {t.billDocTitle}
              </h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5">{t.billDocSub}</p>
            </div>

            <span className="px-3 py-1 rounded-full text-[11px] font-semibold border border-[#E2B96F]/35 bg-[#E2B96F]/10 text-[#E2B96F]">
              {billMode === 'official' ? 'OFFICIAL DISCO BILL' : 'ESTIMATED BILL'}
            </span>
          </div>

          {/* Bill Upload Strip */}
          <div className="flex items-center gap-3">
            <label className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-dashed border-white/20 bg-[#11131A] hover:border-[#E2B96F]/50 text-xs font-medium text-[#D4D4D8] cursor-pointer transition-colors">
              <Upload className="w-4 h-4 text-[#E2B96F]" />
              {scanningBill
                ? 'Analyzing Bill Document...'
                : billPreview
                  ? 'Bill Uploaded — Replace Image'
                  : 'Upload Official Electricity Bill Image'}
              <input type="file" accept="image/*" onChange={handleBillFile} className="hidden" />
            </label>
            <button
              onClick={() => setBillMode(billMode === 'estimated' ? 'official' : 'estimated')}
              className="px-3.5 py-2.5 rounded-xl bg-[#11131A] border border-white/15 text-xs text-[#D4D4D8] hover:text-[#F5F5F7] cursor-pointer"
            >
              Toggle View
            </button>
          </div>

          {/* Bill Preview with Champagne-Gold Scan Line + Green Check Pulse */}
          {billPreview && (
            <div className="relative h-36 rounded-xl overflow-hidden border border-white/10 bg-[#07080B]">
              <img
                src={billPreview}
                alt="Uploaded electricity bill"
                className="w-full h-full object-cover opacity-75"
              />
              {scanningBill ? (
                <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#E2B96F] to-transparent shadow-[0_0_22px_#E2B96F] animate-scan-beam" />
              ) : (
                <div className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[11px] font-semibold animate-pulse">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Bill Scanned
                </div>
              )}
            </div>
          )}

          {/* Structured Bill Breakdown */}
          {scanningBill ? (
            <div className="p-5 rounded-2xl bg-[#07080B]/90 border border-white/10 space-y-3">
              <div className="h-6 w-1/2 skeleton" />
              <div className="h-4 w-full skeleton" />
              <div className="h-4 w-4/5 skeleton" />
              <div className="h-10 w-full skeleton mt-2" />
            </div>
          ) : (
            <>
              {scannedBill && (
                <div className="p-4 rounded-2xl bg-[#11131A]/90 border border-[#E2B96F]/35 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-[#F3DCA8] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#E2B96F]" />
                      {isUr ? 'اسکین شدہ بل کی تصدیق' : 'Extracted Bill Confirmation (Editable)'}
                    </span>
                    <span className="text-[11px] font-mono-num px-2 py-0.5 rounded-full bg-[#E2B96F]/15 border border-[#E2B96F]/30 text-[#E2B96F]">
                      {scanMethod === 'vision-llm'
                        ? 'Vision AI'
                        : scanMethod === 'tesseract-ocr'
                          ? 'Tesseract OCR'
                          : 'Demo Scan'}{' '}
                      • {Math.round(scannedBill.confidence * 100)}%
                    </span>
                  </div>

                  <StaggerGroup className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <StaggerItem>
                      <label className="block text-[10px] text-[#9CA3AF] mb-1">DISCO</label>
                      <input
                        type="text"
                        value={scannedBill.disco}
                        onChange={(e) => setScannedBill({ ...scannedBill, disco: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#07080B] border border-white/15 text-xs text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      />
                    </StaggerItem>
                    <StaggerItem>
                      <label className="block text-[10px] text-[#9CA3AF] mb-1">Units (kWh)</label>
                      <input
                        type="number"
                        value={scannedBill.units}
                        onChange={(e) => setScannedBill({ ...scannedBill, units: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#07080B] border border-white/15 text-xs font-mono-num text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      />
                    </StaggerItem>
                    <StaggerItem>
                      <label className="block text-[10px] text-[#9CA3AF] mb-1">Bill Amount (PKR)</label>
                      <input
                        type="number"
                        value={scannedBill.billAmount}
                        onChange={(e) => setScannedBill({ ...scannedBill, billAmount: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#07080B] border border-white/15 text-xs font-mono-num text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      />
                    </StaggerItem>
                    <StaggerItem>
                      <label className="block text-[10px] text-[#9CA3AF] mb-1">Previous Reading</label>
                      <input
                        type="number"
                        value={scannedBill.previousReading}
                        onChange={(e) =>
                          setScannedBill({ ...scannedBill, previousReading: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#07080B] border border-white/15 text-xs font-mono-num text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      />
                    </StaggerItem>
                    <StaggerItem>
                      <label className="block text-[10px] text-[#9CA3AF] mb-1">Current Reading</label>
                      <input
                        type="number"
                        value={scannedBill.currentReading}
                        onChange={(e) =>
                          setScannedBill({ ...scannedBill, currentReading: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#07080B] border border-white/15 text-xs font-mono-num text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      />
                    </StaggerItem>
                    <StaggerItem>
                      <label className="block text-[10px] text-[#9CA3AF] mb-1">Arrears (PKR)</label>
                      <input
                        type="number"
                        value={scannedBill.arrears}
                        onChange={(e) => setScannedBill({ ...scannedBill, arrears: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#07080B] border border-white/15 text-xs font-mono-num text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      />
                    </StaggerItem>
                    <StaggerItem>
                      <label className="block text-[10px] text-[#9CA3AF] mb-1">Due Date</label>
                      <input
                        type="text"
                        value={scannedBill.dueDate}
                        onChange={(e) => setScannedBill({ ...scannedBill, dueDate: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#07080B] border border-white/15 text-xs font-mono-num text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      />
                    </StaggerItem>
                    <StaggerItem className="col-span-1 sm:col-span-2">
                      <label className="block text-[10px] text-[#9CA3AF] mb-1">Tariff Category</label>
                      <input
                        type="text"
                        value={scannedBill.tariffCategory}
                        onChange={(e) => setScannedBill({ ...scannedBill, tariffCategory: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#07080B] border border-white/15 text-xs text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      />
                    </StaggerItem>
                  </StaggerGroup>

                  <button
                    type="button"
                    onClick={applyScannedBillForecast}
                    className="w-full py-2 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {billConfirmed
                      ? isUr
                        ? 'پیش گوئی اپ ڈیٹ ہو گئی'
                        : 'Applied & Forecast Updated'
                      : isUr
                        ? 'تصدیق کریں اور پیش گوئی چلائیں'
                        : 'Confirm & Run Forecast'}
                  </button>

                  {billRawText && (
                    <div className="p-2.5 rounded-lg bg-[#07080B] border border-white/10 text-[10px] font-mono-num text-[#9CA3AF] max-h-20 overflow-y-auto">
                      OCR Extracted Text: {billRawText}
                    </div>
                  )}
                </div>
              )}

          <div className="p-5 rounded-2xl bg-[#07080B]/90 border border-white/10 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <div className="text-xs text-[#9CA3AF]">Electricity Provider</div>
                <div className="text-base font-bold text-[#F5F5F7]">{provider}</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-[#9CA3AF]">Billing Period ({elapsedDays} days)</div>
                <div className="text-xs font-mono-num text-[#D4D4D8]">
                  {prevDate} → {currDate}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9CA3AF]">Tariff Category</span>
              <span className="font-semibold text-[#F5F5F7]">{bill.tariffCategory}</span>
            </div>

            <div className="space-y-2.5 text-sm pt-1">
              <div className="flex justify-between text-[#D4D4D8]">
                <span>{isUr ? `بجلی کے چارجز (${bill.units} یونٹس)` : `Energy Charges (${bill.units} units)`}</span>
                <span className="font-mono-num text-[#F5F5F7]">{formatPKR(bill.energyCharges)}</span>
              </div>
              <div className="flex justify-between text-[#9CA3AF] text-xs">
                <span>{isUr ? 'فیول پرائس ایڈجسٹمنٹ (FPA)' : 'Fuel Price Adjustment (FPA)'}</span>
                <span className="font-mono-num">{formatPKR(bill.fpaAdjustment)}</span>
              </div>
              <div className="flex justify-between text-[#9CA3AF] text-xs">
                <span>{isUr ? 'سہ ماہی ایڈجسٹمنٹ + FC سرچارج' : 'QTR Tariff Adjustment + FC Surcharge'}</span>
                <span className="font-mono-num">
                  {formatPKR(bill.qtrAdjustment + bill.fcSurcharge)}
                </span>
              </div>
              <div className="flex justify-between text-[#9CA3AF] text-xs">
                <span>{isUr ? 'ٹیکسز (GST 18% + ڈیوٹی + PTV)' : 'Taxes (GST 18% + Electricity Duty + PTV)'}</span>
                <span className="font-mono-num">
                  {formatPKR(bill.gst + bill.electricityDuty + bill.ptvFee)}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between">
              <div>
                <div className="text-xs text-[#9CA3AF]">
                  {billMode === 'official'
                    ? isUr
                      ? 'سرکاری بل کل رقم'
                      : 'Official Billed Total'
                    : isUr
                      ? 'اندازاً کل بل'
                      : 'Estimated Total Bill'}
                </div>
                <div className="text-[11px] text-[#9CA3AF]">
                  {isUr ? 'اوسط ریٹ' : 'Effective rate'}: ₨ {bill.effectiveRatePerUnit}/unit
                </div>
              </div>
              <div className="text-2xl font-bold text-[#F5F5F7]">
                <AnimatedNumber value={bill.totalBillPKR} prefix="PKR " />
              </div>
            </div>

            {!bill.isProtected && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-start gap-2.5 text-xs text-[#D4D4D8]">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Consumption exceeded 200 units, moving from Protected to Non-Protected tariff
                  slabs.
                </span>
              </div>
            )}
          </div>
            </>
          )}

          <div className="flex items-center justify-between gap-2 pt-1 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 py-2 px-3 rounded-xl bg-[#11131A] border border-white/15 text-xs font-medium text-[#D4D4D8] hover:text-[#F5F5F7] hover:border-[#E2B96F]/40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#E2B96F]" />
              {t.printReport}
            </button>
            <button
              type="button"
              onClick={shareBillWhatsApp}
              className="flex-1 py-2 px-3 rounded-xl bg-[#11131A] border border-white/15 text-xs font-medium text-[#D4D4D8] hover:text-[#F5F5F7] hover:border-emerald-400/40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-400" />
              {t.shareWhatsapp}
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#9CA3AF]">
            <Sparkles className="w-3.5 h-3.5 text-[#E2B96F]" />
            Slabs & surcharges use simulated Pakistani residential tariff models for demonstration.
          </div>
        </GlassCard>
      </div>

      {/* SAVED PER-USER BILL & METER HISTORY */}
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-[#F5F5F7] flex items-center gap-2">
              <History className="w-4 h-4 text-[#E2B96F]" />
              {currentUser.name} — {t.savedHistoryTitle}
            </h3>
            <p className="text-xs text-[#9CA3AF] mt-0.5">{t.savedHistorySub}</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#9CA3AF]">
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Prev → Curr</th>
                <th className="py-2.5 pr-4">Units</th>
                <th className="py-2.5 pr-4">Provider</th>
                <th className="py-2.5 pr-4">Source</th>
                <th className="py-2.5 text-right">Bill (PKR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {currentUser.history.map((h) => (
                <tr key={h.id} className="text-[#D4D4D8]">
                  <td className="py-2.5 pr-4 font-mono-num">{h.date}</td>
                  <td className="py-2.5 pr-4 font-mono-num">
                    {h.prevReading} → {h.currReading}
                  </td>
                  <td className="py-2.5 pr-4 font-mono-num font-semibold text-[#F5F5F7]">
                    {h.units} kWh
                  </td>
                  <td className="py-2.5 pr-4">{h.provider}</td>
                  <td className="py-2.5 pr-4">
                    <span className="px-2 py-0.5 rounded bg-[#11131A] border border-white/10 text-[10px]">
                      {h.source}
                    </span>
                  </td>
                  <td className="py-2.5 text-right font-mono-num font-bold text-[#F5F5F7]">
                    {formatPKR(h.billPKR)}
                  </td>
                </tr>
              ))}
              {currentUser.history.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#9CA3AF]">
                    No meter scans saved yet. Upload a meter photo above to record your first bill.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* NEPRA TARIFF SOURCES & VERIFICATION */}
      <TariffSourcesPanel isUr={isUr} />
    </div>
  );
};
