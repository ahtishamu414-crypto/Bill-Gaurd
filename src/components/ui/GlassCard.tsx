import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  glowColor?: 'emerald' | 'sky' | 'purple' | 'amber' | 'none';
  onClick?: () => void;
  delay?: number;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  glowColor = 'sky',
  onClick,
  delay = 0,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSpot({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true });
  };

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      whileHover={glowColor !== 'none' ? { y: -3, scale: 1.005 } : undefined}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
      onClick={onClick}
      className={`glass-panel rounded-2xl text-[#F5F5F7] transition-colors duration-300 overflow-hidden ${
        glowColor !== 'none'
          ? 'hover:border-[#E2B96F]/40 hover:shadow-[0_24px_60px_-12px_rgba(226,185,111,0.14)]'
          : ''
      } ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {spot.active && (
        <div
          className="pointer-events-none absolute -inset-px transition-opacity duration-300"
          style={{
            background: `radial-gradient(280px circle at ${spot.x}px ${spot.y}px, rgba(226, 185, 111, 0.09), transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
};
