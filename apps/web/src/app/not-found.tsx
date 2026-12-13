import type { Metadata } from 'next';
import { StatusScreen } from '@/components/screens/StatusScreen';

// A dead link's tab (and history entry) says what it is, not just the game's name.
export const metadata: Metadata = {
  title: "Page not found · Wasn't Me",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <StatusScreen
      icon="search"
      mood="caught"
      title="404: nothing to see here"
      body="Wasn’t us. That page doesn’t exist."
      action="Back to start"
    />
  );
}
