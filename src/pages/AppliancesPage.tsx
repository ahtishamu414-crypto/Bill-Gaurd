import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Wind,
  Refrigerator,
  Fan,
  WashingMachine,
  Tv,
  Lightbulb,
  Droplets,
  Cpu,
  Plus,
  Sparkles,
  Flame,
  Trash2,
  X,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { useEnergy } from '../context/EnergyContext';
import { GlassCard } from '../components/ui/GlassCard';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import {
  type ApplianceCategory,
  getApplianceMonthlyKwh,
  formatPKR,
} from '../engine/energyEngine';

function getApplianceIcon(category: ApplianceCategory, name: string) {
  const lower = name.toLowerCase();
  if (lower.includes('ac') || lower.includes('air')) return Wind;
  if (lower.includes('fan')) return Fan;
  if (category === 'kitchen' || lower.includes('fridge')) return Refrigerator;
  if (category === 'laundry' || lower.includes('wash')) return WashingMachine;
  if (category === 'entertainment' || lower.includes('tv')) return Tv;
  if (category === 'lighting' || lower.includes('led')) return Lightbulb;
  if (category === 'water' || lower.includes('pump')) return Droplets;
  return Cpu;
}

export const AppliancesPage: React.FC = () => {
  const {
    appliances,
    updateAppliance,
    addAppliance,
    removeAppliance,
    billBreakdown,
    reducedMotion,
    lang,
    t,
  } = useEnergy();
  const isUr = lang === 'ur';

  const urAppName = (id: string, fallback: string) => {
    if (!isUr) return fallback;
    const map: Record<string, string> = {
      'ac-1': 'انورٹر ایئر کنڈیشنر (1.5 ٹن)',
      fridge: 'انورٹر ریفریجریٹر',
      fan: 'سیلنگ فین / پنکھے',
      'washing-machine': 'آٹومیٹک واشنگ مشین',
      tv: 'اسمارٹ ایل ای ڈی ٹی وی (55")',
      lights: 'ایل ای ڈی لائٹس',
      'water-pump': 'واٹر موٹر پمپ (1 HP)',
    };
    return map[id] || fallback;
  };
  const [modalOpen, setModalOpen] = useState(false);

  const [newName, setNewName] = useState('Microwave Oven');
  const [newCategory, setNewCategory] = useState<ApplianceCategory>('kitchen');
  const [newWattage, setNewWattage] = useState(1100);
  const [newQty, setNewQty] = useState(1);
  const [newHours, setNewHours] = useState(0.5);

  const totalApplianceKwh = useMemo(
    () => appliances.reduce((sum, a) => sum + getApplianceMonthlyKwh(a), 0),
    [appliances]
  );

  const sortedAppliances = useMemo(() => {
    return [...appliances].sort((a, b) => getApplianceMonthlyKwh(b) - getApplianceMonthlyKwh(a));
  }, [appliances]);

  const topAppliance = sortedAppliances[0];
  const topShare = topAppliance
    ? Math.round((getApplianceMonthlyKwh(topAppliance) / Math.max(1, totalApplianceKwh)) * 100)
    : 0;

  const acAppliance = appliances.find((a) => a.name.toLowerCase().includes('air') || a.name.toLowerCase().includes('ac'));
  const acShare = acAppliance
    ? Math.round((getApplianceMonthlyKwh(acAppliance) / Math.max(1, totalApplianceKwh)) * 100)
    : topShare;

  const chartData = useMemo(
    () =>
      sortedAppliances.map((a, idx) => ({
        name: a.name.split('(')[0].trim().slice(0, 16),
        kwh: Math.round(getApplianceMonthlyKwh(a)),
        isTop: idx === 0,
      })),
    [sortedAppliances]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addAppliance({
      name: newName.trim(),
      category: newCategory,
      wattage: Math.max(5, newWattage),
      quantity: Math.max(1, newQty),
      dailyHours: Math.max(0.2, newHours),
      scheduledStartHour: 12,
      isShiftable: newCategory === 'laundry' || newCategory === 'water',
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">{t.appliancesTitle}</h1>
          <p className="text-sm text-slate-400 mt-1">{t.appliancesSub}</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm btn-primary cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {t.addAppliance}
        </button>
      </div>

      {/* Intelligent Recommendation Banner */}
      <GlassCard className="p-5 border-[#E2B96F]/30" glowColor="sky">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-[#E2B96F]/15 border border-[#E2B96F]/30 text-[#F3DCA8] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#F3DCA8]">
                {t.aiLoadInsight}
              </div>
              <p className="text-sm text-slate-200 mt-1 leading-relaxed">
                {isUr ? (
                  <>
                    آپ کا <span className="font-semibold text-white">AC</span> کل بجلی کا تقریباً{' '}
                    <span className="font-mono-num font-bold text-amber-300">{acShare}%</span> استعمال کرتا ہے۔ روزانہ 2 گھنٹے کم چلانے سے ماہانہ{' '}
                    <span className="font-mono-num font-semibold text-emerald-300">
                      {acAppliance ? Math.round((acAppliance.wattage * acAppliance.quantity * 2 * 30) / 1000) : 60} یونٹس
                    </span>{' '}
                    بچ سکتے ہیں۔
                  </>
                ) : acAppliance ? (
                  <>
                    Your <span className="font-semibold text-white">AC</span> contributes
                    approximately{' '}
                    <span className="font-mono-num font-bold text-amber-300">{acShare}%</span> of
                    your estimated appliance consumption. Reducing daily usage by two hours could
                    save{' '}
                    <span className="font-mono-num font-semibold text-emerald-300">
                      {Math.round((acAppliance.wattage * acAppliance.quantity * 2 * 30) / 1000)} kWh/month
                    </span>
                    .
                  </>
                ) : (
                  <>
                    Your top appliance (<span className="font-semibold text-white">{topAppliance?.name}</span>) accounts for{' '}
                    <span className="font-mono-num font-bold text-amber-300">{topShare}%</span> of total load.
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-6 shrink-0 border-t md:border-t-0 md:border-l border-white/10 pt-3 md:pt-0 md:pl-6">
            <div>
              <div className="text-[11px] text-slate-400">{t.grossLoad}</div>
              <div className="text-xl font-bold text-white">
                <AnimatedNumber value={totalApplianceKwh} suffix=" kWh" />
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">{t.estRate}</div>
              <div className="text-xl font-bold text-emerald-300 font-mono-num">
                ₨ {billBreakdown.effectiveRatePerUnit}/u
              </div>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Main Layout: Interactive Cards + Breakdown Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Appliance Cards */}
        <div className="xl:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          {sortedAppliances.map((app, index) => {
            const Icon = getApplianceIcon(app.category, app.name);
            const monthlyKwh = getApplianceMonthlyKwh(app);
            const share = Math.round((monthlyKwh / Math.max(1, totalApplianceKwh)) * 100);
            const estCost = monthlyKwh * Math.max(18, billBreakdown.effectiveRatePerUnit);
            const isHighConsumer = index === 0 || share >= 25;

            return (
              <GlassCard
                key={app.id}
                glowColor={isHighConsumer ? 'amber' : 'sky'}
                className={`p-5 relative overflow-hidden ${
                  isHighConsumer ? 'border-amber-400/35' : ''
                }`}
              >
                {isHighConsumer && (
                  <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-[10px] font-semibold text-amber-300">
                    <Flame className="w-3 h-3" />
                    {isUr ? `زیادہ خرچ (${share}%)` : `High Consumer (${share}%)`}
                  </div>
                )}

                <div className="flex items-start gap-3.5 pr-24">
                  <div
                    className={`p-3 rounded-xl border shrink-0 ${
                      isHighConsumer
                        ? 'bg-amber-500/15 border-amber-400/30 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.18)]'
                        : 'bg-[#E2B96F]/10 border-[#E2B96F]/25 text-[#F3DCA8]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white leading-snug">
                      {urAppName(app.id, app.name)}
                    </h3>
                    <div className="text-xs text-slate-400 mt-0.5 font-mono-num">
                      {app.wattage}W × {app.quantity}
                    </div>
                  </div>
                </div>

                {/* Metrics Row */}
                <div className="grid grid-cols-3 gap-2 mt-4 p-3 rounded-xl bg-[#11131A] border border-white/10">
                  <div>
                    <div className="text-[10px] text-[#9CA3AF]">{isUr ? 'روزانہ استعمال' : 'Daily Usage'}</div>
                    <div className="text-sm font-bold text-[#F5F5F7] font-mono-num">
                      {app.dailyHours.toFixed(1)} hrs
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#9CA3AF]">{isUr ? 'ماہانہ' : 'Monthly'}</div>
                    <div className="text-sm font-bold text-[#F5F5F7] font-mono-num">
                      {Math.round(monthlyKwh)} kWh
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#9CA3AF]">{isUr ? 'اندازاً لاگت' : 'Est. Cost'}</div>
                    <div className="text-sm font-bold text-[#F5F5F7] font-mono-num">
                      {formatPKR(estCost)}
                    </div>
                  </div>
                </div>

                {/* Interactive Controls */}
                <div className="mt-4 space-y-3">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1.5">
                      <span>{isUr ? 'روزانہ گھنٹے سیٹ کریں' : 'Adjust Daily Hours'}</span>
                      <span className="font-mono-num text-slate-200">{app.dailyHours} h/day</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={24}
                      step={0.5}
                      value={app.dailyHours}
                      onChange={(e) =>
                        updateAppliance(app.id, { dailyHours: parseFloat(e.target.value) })
                      }
                      className="w-full gridwise-slider"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400">Qty:</span>
                      <button
                        onClick={() =>
                          updateAppliance(app.id, { quantity: Math.max(1, app.quantity - 1) })
                        }
                        className="w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="text-xs font-mono-num text-white w-4 text-center">
                        {app.quantity}
                      </span>
                      <button
                        onClick={() => updateAppliance(app.id, { quantity: app.quantity + 1 })}
                        className="w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeAppliance(app.id)}
                      className="text-xs text-[#9CA3AF] hover:text-rose-400 transition-colors inline-flex items-center gap-1 cursor-pointer"
                      aria-label={`Remove ${app.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {isUr ? 'ہٹائیں' : 'Remove'}
                    </button>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>

        {/* Visual Breakdown Chart */}
        <GlassCard className="xl:col-span-4 p-5 sm:p-6 h-fit sticky top-20">
          <h3 className="text-base font-semibold text-white">{t.breakdownTitle}</h3>
          <p className="text-xs text-slate-400 mt-0.5 mb-5">{t.breakdownSub}</p>
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 16 }}>
                <XAxis type="number" stroke="#64748b" fontSize={11} unit=" kWh" />
                <YAxis type="category" dataKey="name" stroke="#94a3b8" fontSize={11} width={96} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#090e1a',
                    border: '1px solid rgba(56,189,248,0.3)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="kwh"
                  name="Monthly kWh"
                  radius={[0, 6, 6, 0]}
                  isAnimationActive={!reducedMotion}
                  animationDuration={800}
                >
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.isTop ? '#f59e0b' : '#38bdf8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      {/* Add Appliance Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.94, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 12 }}
              className="w-full max-w-md glass-panel rounded-2xl p-6 border border-white/15"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">Add Household Appliance</h3>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAdd} className="space-y-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Appliance Name</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm text-white focus:border-[#E2B96F] outline-none"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Category</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as ApplianceCategory)}
                      className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm text-white focus:border-[#E2B96F] outline-none"
                    >
                      <option value="cooling">Cooling</option>
                      <option value="kitchen">Kitchen</option>
                      <option value="laundry">Laundry</option>
                      <option value="water">Water Pump</option>
                      <option value="lighting">Lighting</option>
                      <option value="entertainment">Entertainment</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Wattage (W)</label>
                    <input
                      type="number"
                      min={5}
                      max={10000}
                      value={newWattage}
                      onChange={(e) => setNewWattage(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm text-white font-mono-num focus:border-[#E2B96F] outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Quantity</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={newQty}
                      onChange={(e) => setNewQty(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm text-white font-mono-num focus:border-[#E2B96F] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Daily Hours</label>
                    <input
                      type="number"
                      min={0.2}
                      max={24}
                      step={0.5}
                      value={newHours}
                      onChange={(e) => setNewHours(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#11131A] border border-white/15 text-sm text-white font-mono-num focus:border-[#E2B96F] outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-medium bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-emerald-500 to-sky-500 text-slate-950 cursor-pointer"
                  >
                    Add to Home Twin
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
