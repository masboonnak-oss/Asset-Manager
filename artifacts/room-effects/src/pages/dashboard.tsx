import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetTikTokStatus, 
  useGetRecentEvents, 
  useConnectTikTok, 
  useDisconnectTikTok,
  getGetTikTokStatusQueryKey,
  getGetRecentEventsQueryKey
} from "@workspace/api-client-react";
import { getSocket } from "@/lib/socket";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Activity, Radio, Users, MessageSquare, Zap, LogOut, Gift, Heart, UserPlus, Share2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type EventType = "join" | "chat" | "gift" | "like" | "follow" | "share";

const EVENT_CONFIG: Record<EventType, { icon: React.ReactNode; label: string; color: string; bg: string }> = {
  join:   { icon: <Users className="w-4 h-4" />,       label: "เข้าห้อง",  color: "text-blue-400",   bg: "bg-blue-500/10 border-blue-500/20" },
  chat:   { icon: <MessageSquare className="w-4 h-4" />, label: "แชท",     color: "text-slate-400",  bg: "bg-white/5 border-white/5" },
  gift:   { icon: <Gift className="w-4 h-4" />,         label: "ของขวัญ",  color: "text-pink-400",   bg: "bg-pink-500/10 border-pink-500/30" },
  like:   { icon: <Heart className="w-4 h-4" />,        label: "ไลค์",     color: "text-red-400",    bg: "bg-red-500/10 border-red-500/20" },
  follow: { icon: <UserPlus className="w-4 h-4" />,     label: "ติดตาม",   color: "text-green-400",  bg: "bg-green-500/10 border-green-500/20" },
  share:  { icon: <Share2 className="w-4 h-4" />,       label: "แชร์",     color: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/20" },
};

export default function Dashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [username, setUsername] = useState("");
  const [filter, setFilter] = useState<"all" | EventType>("all");

  const { data: status } = useGetTikTokStatus({
    query: { queryKey: getGetTikTokStatusQueryKey() }
  });

  const { data: recentEvents = [], isLoading: isEventsLoading } = useGetRecentEvents({
    query: { queryKey: getGetRecentEventsQueryKey() }
  });

  const connectTikTok = useConnectTikTok();
  const disconnectTikTok = useDisconnectTikTok();

  useEffect(() => {
    const socket = getSocket();
    socket.emit("join_admin");

    const onConnectionState = (state: unknown) => {
      queryClient.setQueryData(getGetTikTokStatusQueryKey(), state);
    };

    const onNewEvent = (event: unknown) => {
      queryClient.setQueryData(getGetRecentEventsQueryKey(), (old: unknown[] = []) => {
        return [event, ...old].slice(0, 100);
      });
    };

    const onHighLevelJoin = (event: { nickname: string; level: number }) => {
      toast({
        title: "✨ Level สูงเข้าห้อง!",
        description: `${event.nickname} (Level ${event.level}) เข้าสู่ห้อง`,
      });
    };

    const onGiftReceived = (event: { nickname: string; giftName: string; giftCount: number }) => {
      toast({
        title: "🎁 ได้รับของขวัญ!",
        description: `${event.nickname} ส่ง ${event.giftName} x${event.giftCount}`,
      });
    };

    socket.on("connection_state", onConnectionState);
    socket.on("new_event", onNewEvent);
    socket.on("high_level_join", onHighLevelJoin);
    socket.on("gift_received", onGiftReceived);

    return () => {
      socket.off("connection_state", onConnectionState);
      socket.off("new_event", onNewEvent);
      socket.off("high_level_join", onHighLevelJoin);
      socket.off("gift_received", onGiftReceived);
    };
  }, [queryClient, toast]);

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;
    connectTikTok.mutate(
      { data: { username: username.trim() } },
      {
        onSuccess: () => {
          toast({ title: "กำลังเชื่อมต่อ..." });
          queryClient.invalidateQueries({ queryKey: getGetTikTokStatusQueryKey() });
        },
        onError: () => {
          toast({ 
            title: "เกิดข้อผิดพลาด", 
            description: "ตรวจสอบ username และลองใหม่อีกครั้ง",
            variant: "destructive"
          });
        }
      }
    );
  };

  const handleDisconnect = () => {
    disconnectTikTok.mutate(undefined, {
      onSuccess: () => {
        toast({ title: "ตัดการเชื่อมต่อแล้ว" });
        queryClient.invalidateQueries({ queryKey: getGetTikTokStatusQueryKey() });
      }
    });
  };

  const isLive = status?.state === "LIVE";
  const isConnecting = status?.state === "CONNECTING";

  const filteredEvents = filter === "all"
    ? recentEvents
    : recentEvents.filter((e) => e.type === filter);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]">
          แดชบอร์ด
        </h1>
        <p className="text-muted-foreground mt-1">ควบคุมและตรวจสอบสถานะการเชื่อมต่อ TikTok LIVE</p>
      </div>

      {/* Connection + stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="col-span-1 md:col-span-2 border-primary/20 bg-card/40 backdrop-blur-xl shadow-[0_0_15px_rgba(155,81,224,0.1)]">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Radio className="w-5 h-5 text-primary" />
              การเชื่อมต่อ TikTok LIVE
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLive ? (
              <div className="flex items-center justify-between p-4 rounded-lg bg-primary/10 border border-primary/30">
                <div className="flex items-center gap-4">
                  <div className="relative flex h-4 w-4">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-4 w-4 bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)]" />
                  </div>
                  <div>
                    <p className="font-semibold text-lg">{status?.username}</p>
                    <p className="text-sm text-muted-foreground">กำลังถ่ายทอดสด</p>
                  </div>
                </div>
                <Button
                  variant="destructive"
                  onClick={handleDisconnect}
                  disabled={disconnectTikTok.isPending}
                  data-testid="btn-disconnect"
                  className="shadow-[0_0_10px_rgba(239,68,68,0.5)]"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  ตัดการเชื่อมต่อ
                </Button>
              </div>
            ) : (
              <form onSubmit={handleConnect} className="flex gap-3">
                <Input
                  placeholder="ใส่ TikTok Username ของคนที่ไลฟ์..."
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={isConnecting || connectTikTok.isPending}
                  data-testid="input-username"
                  className="bg-background/50 border-white/10 text-lg py-6 focus-visible:ring-primary focus-visible:border-primary"
                />
                <Button
                  type="submit"
                  size="lg"
                  disabled={isConnecting || connectTikTok.isPending || !username.trim()}
                  data-testid="btn-connect"
                  className="py-6 px-8 font-bold shadow-[0_0_15px_rgba(155,81,224,0.4)] shrink-0"
                >
                  {isConnecting || connectTikTok.isPending ? (
                    <Activity className="w-5 h-5 mr-2 animate-spin" />
                  ) : (
                    <Radio className="w-5 h-5 mr-2" />
                  )}
                  เชื่อมต่อ
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-1 gap-3">
          <Card className="bg-card/40 backdrop-blur-xl border-white/5">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">เหตุการณ์ทั้งหมด</p>
                <p className="text-3xl font-bold text-white">{status?.eventCount ?? 0}</p>
              </div>
              <div className="w-11 h-11 rounded-full bg-blue-500/20 flex items-center justify-center">
                <Activity className="w-5 h-5 text-blue-400" />
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card/40 backdrop-blur-xl border-pink-500/20">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">ของขวัญที่ได้รับ</p>
                <p className="text-3xl font-bold text-pink-400 drop-shadow-[0_0_8px_rgba(236,72,153,0.6)]">
                  {status?.giftCount ?? 0}
                </p>
              </div>
              <div className="w-11 h-11 rounded-full bg-pink-500/20 flex items-center justify-center">
                <Gift className="w-5 h-5 text-pink-400" />
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card/40 backdrop-blur-xl border-primary/20 relative overflow-hidden">
            <div className="absolute inset-0 bg-primary/5" />
            <CardContent className="p-5 flex items-center justify-between relative z-10">
              <div>
                <p className="text-xs text-muted-foreground">Level สูงที่เข้าห้อง</p>
                <p className="text-3xl font-bold text-primary drop-shadow-[0_0_8px_rgba(155,81,224,0.6)]">
                  {status?.highLevelCount ?? 0}
                </p>
              </div>
              <div className="w-11 h-11 rounded-full bg-primary/20 flex items-center justify-center shadow-[0_0_15px_rgba(155,81,224,0.4)]">
                <Zap className="w-5 h-5 text-primary" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Event feed */}
      <Card className="border-white/5 bg-card/40 backdrop-blur-xl">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-secondary" />
              เหตุการณ์แบบเรียลไทม์
            </CardTitle>
            {/* Filter tabs */}
            <div className="flex gap-1.5 flex-wrap">
              {(["all", "join", "chat", "gift", "like", "follow", "share"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    filter === f
                      ? "bg-primary text-primary-foreground shadow-[0_0_8px_rgba(155,81,224,0.5)]"
                      : "bg-white/5 text-muted-foreground hover:bg-white/10"
                  }`}
                >
                  {f === "all" ? "ทั้งหมด" : EVENT_CONFIG[f].label}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[450px] overflow-y-auto pr-2 space-y-2 custom-scrollbar">
            {isEventsLoading ? (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                <Activity className="w-6 h-6 animate-spin mr-2" />
                กำลังโหลด...
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <MessageSquare className="w-10 h-10 mb-3 opacity-20" />
                <p>ยังไม่มีเหตุการณ์</p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {filteredEvents.map((event) => {
                  const cfg = EVENT_CONFIG[event.type as EventType] ?? EVENT_CONFIG.chat;
                  const isHighlight = event.triggered || event.type === "gift";
                  return (
                    <motion.div
                      key={event.id}
                      initial={{ opacity: 0, y: -16, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.18 }}
                      className={`p-3 rounded-lg border flex items-start gap-3 ${
                        isHighlight
                          ? event.type === "gift"
                            ? "bg-pink-500/10 border-pink-500/30 shadow-[0_0_10px_rgba(236,72,153,0.15)]"
                            : "bg-primary/10 border-primary/40 shadow-[0_0_10px_rgba(155,81,224,0.2)]"
                          : cfg.bg
                      }`}
                    >
                      {/* Icon */}
                      <div className={`shrink-0 mt-0.5 ${isHighlight && event.type !== "gift" ? "text-primary" : cfg.color}`}>
                        {cfg.icon}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-foreground truncate">
                            {event.nickname}
                          </span>
                          {event.level > 0 && (
                            <Badge
                              variant={event.triggered ? "default" : "secondary"}
                              className={`text-xs ${event.triggered ? "shadow-[0_0_6px_rgba(155,81,224,0.5)]" : ""}`}
                            >
                              Lv.{event.level}
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground ml-auto whitespace-nowrap">
                            {new Date(event.timestamp).toLocaleTimeString("th-TH")}
                          </span>
                        </div>
                        <p className={`text-sm mt-0.5 break-words ${event.type === "gift" ? "text-pink-300" : "text-muted-foreground"}`}>
                          {event.type === "gift" ? `🎁 ${event.message}${event.diamondCount ? ` (${event.diamondCount} 💎)` : ""}` : event.message}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
