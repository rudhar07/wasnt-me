import { StatusScreen } from '@/components/screens/StatusScreen';

export default function NotFound() {
  return (
    <StatusScreen
      emoji="🔍"
      mood="caught"
      title="404: nothing to see here"
      body="Wasn’t us. That page doesn’t exist."
      action="Back to the lobby"
    />
  );
}
