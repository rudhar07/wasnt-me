'use client';

import { RULES } from './content';
import { QuickCards } from './QuickCards';
import { WinBanner } from './WinBanner';

/** The rules at a glance: three picture cards, then how you win. */
export function RulesQuick({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      <QuickCards cards={RULES.quick} />
      <WinBanner text={RULES.win} />
    </div>
  );
}
