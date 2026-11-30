import confetti from 'canvas-confetti';

/**
 * Fires a subtle champagne-gold & emerald confetti burst for savings milestones.
 * Skips automatically if reduced motion is active.
 */
export function fireSavingsConfetti(reducedMotion: boolean) {
  if (reducedMotion) return;
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }

  try {
    confetti({
      particleCount: 42,
      spread: 60,
      origin: { y: 0.65 },
      colors: ['#E2B96F', '#F3DCA8', '#10B981', '#F5F5F7'],
      disableForReducedMotion: true,
    });
  } catch {
    // ignore in non-browser environments
  }
}
