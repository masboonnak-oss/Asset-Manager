import {
  TikTokLiveConnection,
  WebcastEvent,
  ControlEvent,
} from "tiktok-live-connector";
import type {
  WebcastMemberMessage,
  WebcastChatMessage,
  User,
  Image,
  FansClubMember,
} from "tiktok-live-connector";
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

export interface ConnectOptions {
  sessionId?: string;
}

let connection: TikTokLiveConnection | null = null;
let state: ConnectionState = "OFFLINE";
let currentUsername: string | null = null;
let currentConnectOptions: ConnectOptions = {};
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
  emitToAll("connection_state", { state, username: currentUsername, eventCount, highLevelCount });
}

function handleHighLevelUser(event: TikTokEvent): void {
  if (!settings.effectsEnabled) return;
  highLevelCount++;
  const payload = { ...event, settings };
  emitToOverlay("high_level_join", payload);
  emitToAdmin("high_level_join", payload);
  logger.info(
    { nickname: event.nickname, level: event.level },
    "High level user joined — effect triggered"
  );
}

function getProfilePicUrl(pic: Image | undefined): string | null {
  if (!pic) return null;
  if (Array.isArray(pic.url) && pic.url.length > 0) return pic.url[0] ?? null;
  return null;
}

function getLevelFromFansClub(fansClub: FansClubMember | undefined): number {
  if (!fansClub?.data) return 0;
  return fansClub.data.level ?? 0;
}

function extractFromUser(user: User | undefined): {
  nickname: string;
  username: string;
  level: number;
  profilePictureUrl: string | null;
} {
  if (!user) {
    return { nickname: "Unknown", username: "", level: 0, profilePictureUrl: null };
  }
  return {
    nickname: user.nickname || "Unknown",
    username: user.uniqueId || "",
    level: getLevelFromFansClub(user.fansClub),
    profilePictureUrl: getProfilePicUrl(user.profilePicture),
  };
}

function setupConnectionEvents(conn: TikTokLiveConnection): void {
  conn.on(ControlEvent.CONNECTED, () => {
    logger.info({ username: currentUsername }, "TikTok LIVE connected");
    retryCount = 0;
    setState("LIVE");
  });

  conn.on(ControlEvent.DISCONNECTED, () => {
    logger.info("TikTok LIVE disconnected");
    if (state !== "OFFLINE") {
      scheduleRetry();
    }
  });

  conn.on(ControlEvent.ERROR, (err: unknown) => {
    logger.error({ err }, "TikTok connection error");
    if (state !== "OFFLINE") {
      scheduleRetry();
    }
  });

  conn.on(WebcastEvent.MEMBER, (data: WebcastMemberMessage) => {
    const { nickname, username, level, profilePictureUrl } = extractFromUser(data.user);

    const event: TikTokEvent = {
      id: generateId(),
      type: "join",
      nickname,
      username,
      level,
      profilePictureUrl,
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

  conn.on(WebcastEvent.CHAT, (data: WebcastChatMessage) => {
    const { nickname, username, level, profilePictureUrl } = extractFromUser(data.user);

    const event: TikTokEvent = {
      id: generateId(),
      type: "chat",
      nickname,
      username,
      level,
      profilePictureUrl,
      message: data.comment || "",
      timestamp: new Date().toISOString(),
      triggered: false,
    };

    addEvent(event);
  });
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

  logger.info({ retryCount, delay, maxRetries: MAX_RETRIES }, "Scheduling TikTok reconnect");

  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    if (currentUsername) {
      connectInternal(currentUsername, currentConnectOptions).catch((err) => {
        logger.error({ err }, "Retry connection failed");
        scheduleRetry();
      });
    }
  }, delay);
}

async function connectInternal(username: string, opts: ConnectOptions = {}): Promise<void> {
  if (connection) {
    try { connection.disconnect(); } catch { /* ignore */ }
    connection = null;
  }

  // Build connection options based on whether sessionId is provided
  const baseOpts = {
    processInitialData: false,
    enableExtendedGiftInfo: false,
    connectWithUniqueId: true,
    requestPollingIntervalMs: 2000,
    fetchRoomInfoOnConnect: true,
  } as const;

  const conn = opts.sessionId
    ? new TikTokLiveConnection(username, {
        ...baseOpts,
        sessionId: opts.sessionId,
        ttTargetIdc: "maliva",
        authenticateWs: false,
      })
    : new TikTokLiveConnection(username, {
        ...baseOpts,
        sessionId: null,
      });

  connection = conn;
  setupConnectionEvents(conn);
  await conn.connect();
}

export async function connect(username: string, opts: ConnectOptions = {}): Promise<void> {
  if (state === "LIVE" || state === "CONNECTING") {
    await disconnect();
  }

  currentUsername = username;
  currentConnectOptions = opts;
  retryCount = 0;
  eventCount = 0;
  highLevelCount = 0;
  recentEvents.length = 0;
  setState("CONNECTING");

  await connectInternal(username, opts);
}

export async function disconnect(): Promise<void> {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (connection) {
    try { connection.disconnect(); } catch { /* ignore */ }
    connection = null;
  }
  currentUsername = null;
  currentConnectOptions = {};
  retryCount = 0;
  setState("OFFLINE");
}

export function getStatus() {
  return { state, username: currentUsername, eventCount, highLevelCount };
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
