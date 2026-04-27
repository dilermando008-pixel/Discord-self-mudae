export interface ClaimNotification {
  id: string;
  username: string;
  characterName: string;
  channelId: string;
  guildId: string;
  superada: boolean;
  claimedAt: number;
  read: boolean;
}

const MAX_NOTIFICATIONS = 200;
const notifications: ClaimNotification[] = [];
let idCounter = 0;

export function pushClaimNotification(data: Omit<ClaimNotification, "id" | "claimedAt" | "read">) {
  const notif: ClaimNotification = {
    ...data,
    id: String(++idCounter),
    claimedAt: Date.now(),
    read: false,
  };
  notifications.unshift(notif);
  if (notifications.length > MAX_NOTIFICATIONS) {
    notifications.splice(MAX_NOTIFICATIONS);
  }
}

export function getClaimNotifications(): ClaimNotification[] {
  return [...notifications];
}

export function markAllRead() {
  for (const n of notifications) n.read = true;
}

export function clearNotifications() {
  notifications.splice(0);
}

export function getUnreadCount(): number {
  return notifications.filter((n) => !n.read).length;
}
