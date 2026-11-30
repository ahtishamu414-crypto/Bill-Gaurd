import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  type Appliance,
  type DiscoProvider,
  type ConsumerMode,
  type BillBreakdown,
  calculatePakistanBill,
  getApplianceMonthlyKwh,
} from '../engine/energyEngine';
import { type Lang, TRANSLATIONS } from '../i18n/translations';

export type PageId =
  | 'overview'
  | 'appliances'
  | 'meter'
  | 'solar'
  | 'optimization'
  | 'impact'
  | 'assistant';

export interface TelemetrySnapshot {
  currentLoadKw: number;
  solarGenerationKw: number;
  batteryPercent: number;
  batteryPowerKw: number; // positive = charging, negative = discharging
  gridPowerKw: number; // positive = importing, negative = exporting
  efficiencyScore: number;
}

interface EnergyContextValue {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  provider: DiscoProvider;
  setProvider: (p: DiscoProvider) => void;
  city: string;
  setCity: (c: string) => void;
  appliances: Appliance[];
  updateAppliance: (id: string, patch: Partial<Appliance>) => void;
  addAppliance: (app: Omit<Appliance, 'id'>) => void;
  removeAppliance: (id: string) => void;
  solarCapacityKw: number;
  setSolarCapacityKw: (kw: number) => void;
  batteryCapacityKwh: number;
  setBatteryCapacityKwh: (kwh: number) => void;
  hasSolar: boolean;
  setHasSolar: (v: boolean) => void;
  hasBattery: boolean;
  setHasBattery: (v: boolean) => void;
  gridOutage: boolean;
  setGridOutage: (v: boolean) => void;
  backupSurvivalHours: number;
  consumerMode: ConsumerMode;
  setConsumerMode: (m: ConsumerMode) => void;
  monthlyBudgetPKR: number;
  setMonthlyBudgetPKR: (b: number) => void;
  voltageV: number;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  showTour: boolean;
  setShowTour: (v: boolean) => void;
  monthlyUnits: number;
  projectedUnits: number;
  billBreakdown: BillBreakdown;
  telemetry: TelemetrySnapshot;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  easyMode: boolean;
  setEasyMode: (v: boolean) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (typeof TRANSLATIONS)['en'];
  selected3DNode: string | null;
  setSelected3DNode: (node: string | null) => void;
}

const INITIAL_APPLIANCES: Appliance[] = [
  {
    id: 'ac-1',
    name: 'Inverter Air Conditioner (1.5 Ton)',
    category: 'cooling',
    wattage: 1450,
    quantity: 1,
    dailyHours: 2.5,
    scheduledStartHour: 13,
    isShiftable: false,
  },
  {
    id: 'fridge',
    name: 'Inverter Refrigerator',
    category: 'kitchen',
    wattage: 140,
    quantity: 1,
    dailyHours: 24,
    scheduledStartHour: 0,
    isEssential: true,
    isShiftable: false,
  },
  {
    id: 'fan',
    name: 'BLDC / Ceiling Fans',
    category: 'cooling',
    wattage: 55,
    quantity: 4,
    dailyHours: 10,
    scheduledStartHour: 12,
    isEssential: true,
    isShiftable: false,
  },
  {
    id: 'washing-machine',
    name: 'Automatic Washing Machine',
    category: 'laundry',
    wattage: 500,
    quantity: 1,
    dailyHours: 1.0,
    scheduledStartHour: 11,
    isShiftable: true,
  },
  {
    id: 'tv',
    name: 'Smart LED TV (55")',
    category: 'entertainment',
    wattage: 110,
    quantity: 1,
    dailyHours: 4,
    scheduledStartHour: 19,
    isShiftable: false,
  },
  {
    id: 'lights',
    name: 'LED Home Lighting',
    category: 'lighting',
    wattage: 12,
    quantity: 10,
    dailyHours: 6,
    scheduledStartHour: 18,
    isEssential: true,
    isShiftable: false,
  },
  {
    id: 'water-pump',
    name: 'Water Motor Pump (1 HP)',
    category: 'water',
    wattage: 750,
    quantity: 1,
    dailyHours: 0.7,
    scheduledStartHour: 12,
    isShiftable: true,
  },
];

const COMMERCIAL_APPLIANCES: Appliance[] = [
  {
    id: 'comm-ac',
    name: 'Commercial Inverter AC (2 Ton)',
    category: 'cooling',
    wattage: 2100,
    quantity: 1,
    dailyHours: 7,
    scheduledStartHour: 11,
    isShiftable: false,
  },
  {
    id: 'comm-chiller',
    name: 'Display Beverage Chiller',
    category: 'kitchen',
    wattage: 380,
    quantity: 2,
    dailyHours: 24,
    scheduledStartHour: 0,
    isEssential: true,
    isShiftable: false,
  },
  {
    id: 'comm-pos',
    name: 'POS Counter & Computers',
    category: 'entertainment',
    wattage: 250,
    quantity: 2,
    dailyHours: 10,
    scheduledStartHour: 10,
    isEssential: true,
    isShiftable: false,
  },
  {
    id: 'comm-sign',
    name: 'LED Shop Signboard & Lights',
    category: 'lighting',
    wattage: 18,
    quantity: 16,
    dailyHours: 9,
    scheduledStartHour: 14,
    isEssential: true,
    isShiftable: false,
  },
];

const EnergyContext = createContext<EnergyContextValue | null>(null);

const PROFILE_KEY = 'gridwise_profile_v1';

function loadSavedProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function EnergyProvider({ children }: { children: React.ReactNode }) {
  const saved = useMemo(() => loadSavedProfile(), []);
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [provider, setProvider] = useState<DiscoProvider>(saved?.provider ?? 'LESCO');
  const [city, setCity] = useState<string>(saved?.city ?? 'Lahore');
  const [appliances, setAppliances] = useState<Appliance[]>(
    Array.isArray(saved?.appliances) && saved.appliances.length > 0
      ? saved.appliances
      : INITIAL_APPLIANCES
  );
  const [solarCapacityKw, setSolarCapacityKw] = useState<number>(saved?.solarCapacityKw ?? 5.0);
  const [batteryCapacityKwh, setBatteryCapacityKwh] = useState<number>(
    saved?.batteryCapacityKwh ?? 5.12
  );
  const [hasSolar, setHasSolar] = useState<boolean>(saved?.hasSolar ?? true);
  const [hasBattery, setHasBattery] = useState<boolean>(saved?.hasBattery ?? true);
  const [gridOutage, setGridOutage] = useState<boolean>(false);
  const [consumerMode, setConsumerModeState] = useState<ConsumerMode>(
    saved?.consumerMode ?? 'residential'
  );
  const [monthlyBudgetPKR, setMonthlyBudgetPKR] = useState<number>(
    saved?.monthlyBudgetPKR ?? 8000
  );
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [showTour, setShowTour] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gridwise_tour_done_v1') !== 'true';
    } catch {
      return true;
    }
  });
  const [easyMode, setEasyMode] = useState<boolean>(saved?.easyMode ?? true);
  const [lang, setLang] = useState<Lang>(saved?.lang ?? 'en');
  const [selected3DNode, setSelected3DNode] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        PROFILE_KEY,
        JSON.stringify({
          provider,
          city,
          appliances,
          solarCapacityKw,
          batteryCapacityKwh,
          hasSolar,
          hasBattery,
          easyMode,
          lang,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    provider,
    city,
    appliances,
    solarCapacityKw,
    batteryCapacityKwh,
    hasSolar,
    hasBattery,
    easyMode,
    lang,
  ]);

  // Subtle simulated telemetry tick
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => (t + 1) % 1000);
    }, 3000);
    return () => clearInterval(id);
  }, []);

  const setConsumerMode = (mode: ConsumerMode) => {
    setConsumerModeState(mode);
    if (mode === 'commercial') {
      setAppliances(COMMERCIAL_APPLIANCES);
      setSolarCapacityKw(10);
      setMonthlyBudgetPKR(35000);
    } else {
      setAppliances(INITIAL_APPLIANCES);
      setSolarCapacityKw(5);
      setMonthlyBudgetPKR(8000);
    }
  };

  const updateAppliance = (id: string, patch: Partial<Appliance>) => {
    setAppliances((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const addAppliance = (app: Omit<Appliance, 'id'>) => {
    setAppliances((prev) => [
      ...prev,
      {
        ...app,
        id: `app-${Date.now()}`,
      },
    ]);
  };

  const removeAppliance = (id: string) => {
    setAppliances((prev) => prev.filter((a) => a.id !== id));
  };

  // Gross appliance consumption
  const grossMonthlyUnits = useMemo(() => {
    return appliances.reduce((sum, app) => sum + getApplianceMonthlyKwh(app), 0);
  }, [appliances]);

  // Net grid units after solar self-consumption offset (or 100% gross if no solar)
  const monthlyUnits = useMemo(() => {
    if (!hasSolar) {
      return Math.max(25, Math.round(grossMonthlyUnits));
    }
    const solarOffset = solarCapacityKw * 34;
    return Math.max(45, Math.round(grossMonthlyUnits - solarOffset * 0.65));
  }, [grossMonthlyUnits, solarCapacityKw, hasSolar]);

  const projectedUnits = useMemo(() => {
    return Math.round(monthlyUnits * 1.03);
  }, [monthlyUnits]);

  const billBreakdown = useMemo(() => {
    return calculatePakistanBill(monthlyUnits, provider, consumerMode);
  }, [monthlyUnits, provider, consumerMode]);

  const voltageV = useMemo(() => {
    if (gridOutage) return 0;
    return 226 + Math.round(Math.sin(tick * 0.9) * 4);
  }, [tick, gridOutage]);

  const telemetry: TelemetrySnapshot = useMemo(() => {
    const wave = Math.sin(tick * 0.7) * 0.14;
    const baseKw = Number((grossMonthlyUnits / 720 + 0.65 + wave).toFixed(2));
    const solarGen = hasSolar
      ? Number((solarCapacityKw * 0.68 + Math.cos(tick * 0.5) * 0.18).toFixed(2))
      : 0;
    const net = solarGen - baseKw;
    const batteryPowerKw = hasBattery
      ? gridOutage
        ? Number((-Math.max(0.2, baseKw - solarGen)).toFixed(2))
        : Number((net > 0 ? Math.min(net, 2.2) : Math.max(net * 0.6, -1.8)).toFixed(2))
      : 0;
    const gridPowerKw = gridOutage
      ? 0
      : Number(
          Math.max(
            -2.5,
            baseKw - solarGen - (batteryPowerKw < 0 ? Math.abs(batteryPowerKw) : 0)
          ).toFixed(2)
        );
    const batteryPercent = hasBattery
      ? Math.min(98, Math.max(22, Math.round(78 + Math.sin(tick * 0.3) * 4)))
      : 0;
    const efficiencyScore = Math.min(
      98,
      Math.max(52, Math.round((hasSolar ? 88 : 74) - (monthlyUnits > 200 ? 11 : 0)))
    );

    return {
      currentLoadKw: Math.max(0.4, baseKw),
      solarGenerationKw: Math.max(0, solarGen),
      batteryPercent,
      batteryPowerKw,
      gridPowerKw,
      efficiencyScore,
    };
  }, [tick, grossMonthlyUnits, solarCapacityKw, monthlyUnits, hasSolar, hasBattery, gridOutage]);

  const backupSurvivalHours = useMemo(() => {
    if (!hasBattery) return 0;
    const usableKwh = batteryCapacityKwh * (telemetry.batteryPercent / 100) * 0.9;
    const netDraw = Math.max(0.25, telemetry.currentLoadKw - telemetry.solarGenerationKw);
    return Number((usableKwh / netDraw).toFixed(1));
  }, [hasBattery, batteryCapacityKwh, telemetry]);

  return (
    <EnergyContext.Provider
      value={{
        activePage,
        setActivePage,
        provider,
        setProvider,
        city,
        setCity,
        appliances,
        updateAppliance,
        addAppliance,
        removeAppliance,
        solarCapacityKw,
        setSolarCapacityKw,
        batteryCapacityKwh,
        setBatteryCapacityKwh,
        hasSolar,
        setHasSolar,
        hasBattery,
        setHasBattery,
        gridOutage,
        setGridOutage,
        backupSurvivalHours,
        consumerMode,
        setConsumerMode,
        monthlyBudgetPKR,
        setMonthlyBudgetPKR,
        voltageV,
        soundEnabled,
        setSoundEnabled,
        showTour,
        setShowTour,
        monthlyUnits,
        projectedUnits,
        billBreakdown,
        telemetry,
        reducedMotion,
        setReducedMotion,
        easyMode,
        setEasyMode,
        lang,
        setLang,
        t: TRANSLATIONS[lang],
        selected3DNode,
        setSelected3DNode,
      }}
    >
      <div dir={lang === 'ur' ? 'rtl' : 'ltr'} className={reducedMotion ? 'reduced-motion' : ''}>
        {children}
      </div>
    </EnergyContext.Provider>
  );
}

export function useEnergy() {
  const ctx = useContext(EnergyContext);
  if (!ctx) throw new Error('useEnergy must be used within EnergyProvider');
  return ctx;
}
