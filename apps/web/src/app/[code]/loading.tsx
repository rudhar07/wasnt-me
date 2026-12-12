import { CaseLoader } from '@/components/screens/CaseLoader';

/** While the room page loads in: the case file being dusted for prints. */
export default function Loading() {
  return <CaseLoader text="Opening the case file…" />;
}
