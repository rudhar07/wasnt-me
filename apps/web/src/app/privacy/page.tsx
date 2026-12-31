import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal/LegalPage';
import { DATA_ITEMS, PRIVACY, PRIVACY_INTRO } from '@/lib/legal';

export const metadata: Metadata = {
  title: "Privacy · Wasn't Me",
  description: "What Wasn't Me keeps about you, why, and for how long. No accounts, no ads, no selling.",
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      form="Case file · form WM-P"
      title="Privacy"
      intro={PRIVACY_INTRO}
      data={DATA_ITEMS}
      sections={PRIVACY}
      other={{ href: '/terms', label: 'Terms' }}
    />
  );
}
