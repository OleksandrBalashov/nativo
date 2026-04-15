// Utility functions for user activity status
// These can be used on both server and client

// Check if user is online (last seen within 5 minutes)
export function isUserOnline(lastSeen: string | null): boolean {
  if (!lastSeen) return false;

  const lastSeenDate = new Date(lastSeen);
  const now = new Date();
  const diffMinutes = (now.getTime() - lastSeenDate.getTime()) / (1000 * 60);

  return diffMinutes <= 5;
}

// Format last seen time
export function formatLastSeen(lastSeen: string | null): string {
  if (!lastSeen) return 'Невідомо';

  const lastSeenDate = new Date(lastSeen);
  const now = new Date();
  const diffMinutes = Math.floor((now.getTime() - lastSeenDate.getTime()) / (1000 * 60));

  if (diffMinutes < 1) return 'Щойно в мережі';
  if (diffMinutes < 5) return 'В мережі';
  if (diffMinutes < 60) return `${diffMinutes} хв тому`;
  if (diffMinutes < 1440) return `${Math.floor(diffMinutes / 60)} год тому`;
  if (diffMinutes < 10080) return `${Math.floor(diffMinutes / 1440)} дн тому`;

  return lastSeenDate.toLocaleDateString('uk-UA');
}
