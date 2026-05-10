import { WebcastPushConnection } from "tiktok-live-connector";
import { logger } from "./logger";
import { emitToOverlay, emitToAdmin, emitToAll } from "./socket";

export type ConnectionState = "OFFLINE" | "CONNECTING" | "LIVE";

export interface TikTokEvent {
  id: string;
  type: "join" | "chat";
  nickname: string;
  username: string;
  level: number;
  profilePictureUrl: string | null;
  message: string | null;
  timestamp: string;
  triggered: boolean;
}

export interface EffectSettings {
  minLevel: number;
  effectsEnabled: boolean;
  soundEnabled: boolean;
}

let connection: WebcastPushConnection | null = null;
let state: ConnectionState = "OFFLINE";
let currentUsername: string | null = null;
let retryCount = 0;
const MAX_RETRIES = 3;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

const recentEvents: TikTokEvent[] = [];
const MAX_EVENTS = 100;

let settings: EffectSettings = {
  minLevel: 20,
  effectsEnabled: true,
  soundEnabled: true,
};

let eventCount = 0;
let highLevelCount = 0;

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function setState(newState: ConnectionState): void {
  state = newState;
  emitToAll("connection_state", {
    state,
    username: currentUsername,
    eventCount,
    highLevelCount,
  });
  logger.info({ state, username: currentUsername }, "TikTok connection state changed");
}

function addEvent(event: TikTokEvent): void {
  recentEvents.unshift(event);
  if (recentEvents.length > MAX_EVENTS) {
    recentEvents.pop();
  }
  eventCount++;
  emitToAdmin("new_event", event);
}

function handleHighLevelUser(event: TikTokEvent): void {
  if (!settings.effectsEnabled) return;
  highLevelCount++;

  const payload = {
    ...event,
    settings,
  };

  emitToOverlay("high_level_join", payload);
  emitToAdmin("high_level_join", payload);

  logger.info(
    { nickname: event.nickname, level: event.level },
    "High level user joined — effect triggered"
  );
}

function setupConnectionEvents(conn: WebcastPushConnection): void {
  conn.on("connected", (state: unknown) => {
    logger.info({ state }, "TikTok LIVE connected");
    retryCount = 0;
    setState("LIVE");
  });

  conn.on("disconnected", () => {
    logger.info("TikTok LIVE disconnected");
    if (state !== "OFFLINE") {
      scheduleRetry();
    }
  });

  conn.on("error", (err: unknown) => {
    logger.error({ err }, "TikTok connection error");
    if (state !== "OFFLINE") {
      scheduleRetry();
    }
  });

  conn.on("member", (data: Record<string, unknown>) => {
    const level = extractLevel(data);
    const event: TikTokEvent = {
      id: generateId(),
      type: "join",
      nickname: String(data["nickname"] ?? "Unknown"),
      username: String(data["uniqueId"] ?? ""),
      level,
      profilePictureUrl: String(data["profilePictureUrl"] ?? "") || null,
      message: null,
      timestamp: new Date().toISOString(),
      triggered: level >= settings.minLevel,
    };

    addEvent(event);
    emitToAdmin("room_join", event);

    if (level >= settings.minLevel) {
      handleHighLevelUser(event);
    }
  });

  conn.on("chat", (data: Record<string, unknown>) => {
    const level = extractLevel(data);
    const event: TikTokEvent = {
      id: generateId(),
      type: "chat",
      nickname: String(data["nickname"] ?? "Unknown"),
      username: String(data["uniqueId"] ?? ""),
      level,
      profilePictureUrl: String(data["profilePictureUrl"] ?? "") || null,
      message: String(data["comment"] ?? ""),
      timestamp: new Date().toISOString(),
      triggered: false,
    };

    addEvent(event);
  });
}

function extractLevel(data: Record<string, unknown>): number {
  try {
    const userDetails = data["userDetails"] as Record<string, unknown> | undefined;
    if (userDetails) {
      const fansInfo = userDetails["fansClubInfo"] as Record<string, unknown> | undefined;
      if (fansInfo && typeof fansInfo["level"] === "number") {
        return fansInfo["level"];
      }
    }

    const userBadges = data["userBadges"] as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(userBadges)) {
      for (const badge of userBadges) {
        if (badge["type"] === "pm_mt_membership_2021" || badge["type"] === "fans-club") {
          const lvl = badge["level"];
          if (typeof lvl === "number") return lvl;
        }
      }
    }

    const topFanFinder = data["topFanNumber"] as number | undefined;
    if (typeof topFanFinder === "number") return topFanFinder;
  } catch {
    // ignore parse errors
  }
  return 0;
}

function scheduleRetry(): void {
  if (retryCount >= MAX_RETRIES) {
    logger.warn({ retryCount }, "Max retries reached, giving up");
    setState("OFFLINE");
    currentUsername = null;
    connection = null;
    retryCount = 0;
    return;
  }

  const delay = Math.pow(2, retryCount) * 3000;
  retryCount++;
  setState("CONNECTING");

  logger.info({ retryCount, delay }, "Scheduling TikTok reconnect");

  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    if (currentUsername) {
      connectInternal(currentUsername).catch((err) => {
        logger.error({ err }, "Retry connection failed");
      });
    }
  }, delay);
}

async function connectInternal(username: string): Promise<void> {
  if (connection) {
    try {
      connection.disconnect();
    } catch {
      // ignore
    }
    connection = null;
  }

  const conn = new WebcastPushConnection(username, {
    processInitialData: true,
    enableExtendedGiftInfo: true,
    enableWebsocketUpgrade: true,
    requestPollingIntervalMs: 2000,
    sessionId: undefined,
  });

  connection = conn;
  setupConnectionEvents(conn);

  await conn.connect();
}

export async function connect(username: string): Promise<void> {
  if (state === "LIVE" || state === "CONNECTING") {
    await disconnect();
  }

  currentUsername = username;
  retryCount = 0;
  eventCount = 0;
  highLevelCount = 0;
  recentEvents.length = 0;
  setState("CONNECTING");

  await connectInternal(username);
}

export async function disconnect(): Promise<void> {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }

  if (connection) {
    try {
      connection.disconnect();
    } catch {
      // ignore
    }
    connection = null;
  }

  currentUsername = null;
  retryCount = 0;
  setState("OFFLINE");
}

export function getStatus() {
  return {
    state,
    username: currentUsername,
    eventCount,
    highLevelCount,
  };
}

export function getSettings(): EffectSettings {
  return { ...settings };
}

export function updateSettings(updates: Partial<EffectSettings>): EffectSettings {
  settings = { ...settings, ...updates };
  emitToAll("settings_updated", settings);
  return getSettings();
}

export function getRecentEvents(): TikTokEvent[] {
  return [...recentEvents];
}

export function sendTestEffect(): void {
  const testEvent: TikTokEvent = {
    id: generateId(),
    type: "join",
    nickname: "TestUser ทดสอบ",
    username: "testuser",
    level: 30,
    profilePictureUrl: null,
    message: null,
    timestamp: new Date().toISOString(),
    triggered: true,
  };

  emitToOverlay("high_level_join", { ...testEvent, settings });
  emitToAdmin("high_level_join", { ...testEvent, settings });
}
