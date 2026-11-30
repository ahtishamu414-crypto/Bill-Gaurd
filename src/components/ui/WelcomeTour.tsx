import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowRight, Check } from 'lucide-react';
import { useEnergy } from '../../context/EnergyContext';

export const WelcomeTour: React.FC = () => {
  const { showTour, setShowTour, setActivePage, lang } = useEnergy();
  const [step, setStep] = useState(0);
  const isUr = lang === 'ur';

  const steps = isUr
    ? [
        {
          title: '1. 3D اسمارٹ ہوم دیکھیں',
          desc: 'گھر کو گھمانے کے لیے ماؤس سے ڈریگ کریں اور سولر، بیٹری یا واپڈا پر کلک کر کے تفصیل دیکھیں۔',
          action: () => setActivePage('overview'),
        },
        {
          title: '2. میٹر تصویر یا آلات چیک کریں',
          desc: 'میٹر کی تصویر اپ لوڈ کریں اور خودکار بل دیکھیں، یا اے سی اور پنکھوں کے گھنٹے سیٹ کریں۔',
          action: () => setActivePage('meter'),
        },
        {
          title: '3. سولر سسٹم پلان کریں',
          desc: 'اپنے شہر اور یونٹس کے مطابق سولر پینلز، بیٹری اور روپے میں بچت کا حساب لگائیں۔',
          action: () => setActivePage('solar'),
        },
      ]
    : [
        {
          title: '1. Explore the 3D Smart Home',
          desc: 'Drag to rotate the 3D home or shop, and click the solar panels, battery, or meter to inspect live power.',
          action: () => setActivePage('overview'),
        },
        {
          title: '2. Upload Meter or Check Appliances',
          desc: 'Upload a meter photo for automatic bill calculation, or adjust appliance hours to see slab impact.',
          action: () => setActivePage('meter'),
        },
        {
          title: '3. Plan Your Solar System',
          desc: 'Compare On-Grid vs Hybrid solar costs, payback years, and AEDB net-metering readiness.',
          action: () => setActivePage('solar'),
        },
      ];

  const closeTour = () => {
    setShowTour(false);
    try {
      localStorage.setItem('gridwise_tour_done_v1', 'true');
    } catch {
      // ignore
    }
  };

  const current = steps[step];

  return (
    <AnimatePresence>
      {showTour && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-40 w-[calc(100%-2rem)] max-w-sm glass-panel rounded-2xl p-4 border border-[#E2B96F]/40 shadow-2xl print:hidden"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#E2B96F]">
              {isUr ? `ویب سائٹ گائیڈ (${step + 1}/3)` : `Quick Guide (${step + 1}/3)`}
            </div>
            <button
              onClick={closeTour}
              className="text-[#9CA3AF] hover:text-[#F5F5F7] cursor-pointer"
              aria-label="Close guide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h4 className="text-sm font-semibold text-[#F5F5F7] mt-1.5">{current.title}</h4>
          <p className="text-xs text-[#D4D4D8] mt-1 leading-relaxed">{current.desc}</p>

          <div className="flex items-center justify-between mt-3.5 pt-2.5 border-t border-white/10">
            <div className="flex gap-1.5">
              {steps.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all ${
                    i === step ? 'w-5 bg-[#E2B96F]' : 'w-1.5 bg-white/20'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  current.action();
                  if (step < steps.length - 1) {
                    setStep(step + 1);
                  } else {
                    closeTour();
                  }
                }}
                className="px-3 py-1.5 rounded-lg text-xs btn-primary inline-flex items-center gap-1 cursor-pointer"
              >
                {step < steps.length - 1 ? (
                  <>
                    {isUr ? 'اگلا' : 'Next'}
                    <ArrowRight className="w-3 h-3" />
                  </>
                ) : (
                  <>
                    {isUr ? 'مکمل' : 'Done'}
                    <Check className="w-3 h-3" />
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
