export type ActivityType = "giro" | "claim" | "react" | "sphere" | "soul" | "kl";

export interface ActivityEntry {
  id: string;
  type: ActivityType;
  guildId: string;
  channelId: string;
  discordUsername: string;
  discordUserId: string;
  botOwner: string;
  detail?: string;
  timestamp: number;
}

const MAX_PER_GUILD = 500;
const GLOBAL_MAX = 3000;
const activities: ActivityEntry[] = [];
let idCounter = 0;

export function pushActivity(data: Omit<ActivityEntry, "id" | "timestamp">) {
  if (!data.guildId) return;
  const entry: ActivityEntry = { ...data, id: String(++idCounter), timestamp: Date.now() };
  activities.unshift(entry);

  const guildEntries = activities.filter((a) => a.guildId === data.guildId);
  if (guildEntries.length > MAX_PER_GUILD) {
    const toRemove = guildEntries.slice(MAX_PER_GUILD);
    for (const r of toRemove) {
      const idx = activities.indexOf(r);
      if (idx >= 0) activities.splice(idx, 1);
    }
  }

  if (activities.length > GLOBAL_MAX) activities.splice(GLOBAL_MAX);
}

export function getActivitiesForGuild(guildId: string, types?: ActivityType[]): ActivityEntry[] {
  let result = activities.filter((a) => a.guildId === guildId);
  if (types && types.length > 0) result = result.filter((a) => types.includes(a.type));
  return result;
}
