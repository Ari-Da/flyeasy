/** Time label inside a chat: "Today, 2:05 PM", "Yesterday, 9:30 AM",
 * "Dec 24, 2:05 PM". Uses the phone's own time zone. */
export function messageTimeLabel(iso: string, now: Date = new Date()): string {
  const at = new Date(iso);
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (at.toDateString() === now.toDateString()) return `Today, ${time}`;
  if (at.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  const date = at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${date}, ${time}`;
}

/** Whether a message starts a new block in a chat: the first one, a new day, or
 * more than an hour after the previous one. */
export function startsTimeBlock(iso: string, previousIso: string | undefined): boolean {
  if (!previousIso) return true;
  const at = new Date(iso);
  const previous = new Date(previousIso);
  return (
    at.toDateString() !== previous.toDateString() ||
    at.getTime() - previous.getTime() > 60 * 60 * 1000
  );
}

/** Compact relative time for last-message stamps: "now", "5m", "3h", "2d". */
export function relativeTime(iso: string | null, now: Date = new Date()): string {
  if (!iso) return '';
  const diffMs = now.getTime() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return 'now';
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  return `${Math.floor(hr / 24)}d`;
}
