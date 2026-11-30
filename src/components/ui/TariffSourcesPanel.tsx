import React from 'react';
import { BookOpen, CheckCircle2, ShieldCheck } from 'lucide-react';
import { GlassCard } from './GlassCard';
import { TARIFF_SOURCE_META } from '../../config/tariffs';

export const TariffSourcesPanel: React.FC<{ isUr?: boolean }> = ({ isUr = false }) => {
  return (
    <GlassCard className="p-5 sm:p-6 space-y-4" glowColor="none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <h3 className="text-base font-semibold text-[#F5F5F7] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#E2B96F]" />
            {isUr ? 'نیپرا ٹیرف ذرائع اور تصدیق' : 'NEPRA Tariff Sources & Verification'}
          </h3>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            {TARIFF_SOURCE_META.regulator} • {TARIFF_SOURCE_META.scheduleName}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-mono-num text-emerald-300 self-start sm:self-auto">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {isUr ? 'آخری تصدیق' : 'Last Verified'}: {TARIFF_SOURCE_META.lastVerified}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {TARIFF_SOURCE_META.citations.map((item) => (
          <div
            key={item.code}
            className="p-3.5 rounded-xl bg-[#07080B]/85 border border-white/10 space-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E2B96F]">{item.code}</span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </div>
            <div className="text-xs font-medium text-[#F5F5F7]">{item.label}</div>
            <div className="text-[11px] font-mono-num text-[#9CA3AF]">{item.detail}</div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
};
