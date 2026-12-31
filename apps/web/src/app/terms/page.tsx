import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal/LegalPage';
import { TERMS, TERMS_INTRO } from '@/lib/legal';

export const metadata: Metadata = {
  title: "Terms · Wasn't Me",
  description: "The terms for playing Wasn't Me: free to play, be decent in chat and names, no warranty.",
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <LegalPage
      form="Case file · form WM-T"
      title="Terms"
      intro={TERMS_INTRO}
      sections={TERMS}
      other={{ href: '/privacy', label: 'Privacy' }}
    />
  );
}
