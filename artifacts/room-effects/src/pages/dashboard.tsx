import { useEffect, useState, useCallback } from "react";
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
import { Activity, Radio, Users, MessageSquare, Zap, LogOut, ChevronDown, ChevronUp, KeyRound } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function Dashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [username, setUsername] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [showSessionId, setShowSessionId] = useState(false);

  const { data: status, isLoading: isStatusLoading } = useGetTikTokStatus({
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

    const onConnectionState = (state: any) => {
      queryClient.setQueryData(getGetTikTokStatusQueryKey(), state);
    };

    const onNewEvent = (event: any) => {
      queryClient.setQueryData(getGetRecentEventsQueryKey(), (old: any = []) => {
        return [event, ...old].slice(0, 50);
      });
    };

    const onHighLevelJoin = (event: any) => {
      // It also comes through new_event, but we might want to pop a toast
      toast({
        title: "✨ ผู้เล่นระดับสูงเข้าห้อง!",
        description: `${event.nickname} (Level ${event.level}) เข้าสู่ห้อง`,
        variant: "default",
      });
    };

    socket.on("connection_state", onConnectionState);
    socket.on("new_event", onNewEvent);
    socket.on("high_level_join", onHighLevelJoin);

    return () => {
      socket.off("connection_state", onConnectionState);
      socket.off("new_event", onNewEvent);
      socket.off("high_level_join", onHighLevelJoin);
    };
  }, [queryClient, toast]);

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;
    
    connectTikTok.mutate(
      { data: { username, sessionId: sessionId.trim() || null } },
      {
        onSuccess: () => {
          toast({ title: "กำลังเชื่อมต่อ..." });
          queryClient.invalidateQueries({ queryKey: getGetTikTokStatusQueryKey() });
        },
        onError: () => {
          toast({ 
            title: "เกิดข้อผิดพลาด", 
            description: "ไม่สามารถเชื่อมต่อได้ กรุณาตรวจสอบ username",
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

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]">
            แดชบอร์ด
          </h1>
          <p className="text-muted-foreground mt-1">ควบคุมและตรวจสอบสถานะการเชื่อมต่อ TikTok LIVE</p>
        </div>
      </div>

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
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-4 w-4 bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)]"></span>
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
              <form onSubmit={handleConnect} className="space-y-3">
                <div className="flex gap-4">
                  <div className="flex-1">
                    <Input
                      placeholder="ใส่ TikTok Username..."
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      disabled={isConnecting || connectTikTok.isPending}
                      data-testid="input-username"
                      className="bg-background/50 border-white/10 text-lg py-6 focus-visible:ring-primary focus-visible:border-primary"
                    />
                  </div>
                  <Button 
                    type="submit" 
                    size="lg" 
                    disabled={isConnecting || connectTikTok.isPending || !username.trim()}
                    data-testid="btn-connect"
                    className="py-6 px-8 text-md font-bold shadow-[0_0_15px_rgba(155,81,224,0.4)]"
                  >
                    {isConnecting || connectTikTok.isPending ? (
                      <Activity className="w-5 h-5 mr-2 animate-spin" />
                    ) : (
                      <Radio className="w-5 h-5 mr-2" />
                    )}
                    เชื่อมต่อ
                  </Button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSessionId(!showSessionId)}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors"
                  data-testid="toggle-session-id"
                >
                  <KeyRound className="w-3 h-3" />
                  {showSessionId ? "ซ่อน Session ID" : "ใส่ Session ID (สำหรับ VPS / IP ที่ถูกบล็อก)"}
                  {showSessionId ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
                {showSessionId && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Input
                      placeholder="sessionid=... (optional — ได้จาก Cookie TikTok)"
                      value={sessionId}
                      onChange={(e) => setSessionId(e.target.value)}
                      disabled={isConnecting || connectTikTok.isPending}
                      data-testid="input-session-id"
                      type="password"
                      className="bg-background/50 border-primary/20 text-sm focus-visible:ring-primary focus-visible:border-primary font-mono"
                    />
                    <p className="text-xs text-muted-foreground mt-1.5 pl-1">
                      ช่วยให้เชื่อมต่อได้เมื่อ TikTok บล็อก IP ของ server — เปิด TikTok บนเบราว์เซอร์ → DevTools → Cookies → คัดลอกค่า <code className="bg-white/10 px-1 rounded">sessionid</code>
                    </p>
                  </motion.div>
                )}
              </form>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4">
          <Card className="bg-card/40 backdrop-blur-xl border-white/5">
            <CardContent className="p-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">เหตุการณ์ทั้งหมด</p>
                <p className="text-3xl font-bold mt-1 text-white">{status?.eventCount || 0}</p>
              </div>
              <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center">
                <Activity className="w-6 h-6 text-blue-400" />
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card/40 backdrop-blur-xl border-primary/20 relative overflow-hidden">
            <div className="absolute inset-0 bg-primary/5"></div>
            <CardContent className="p-6 flex items-center justify-between relative z-10">
              <div>
                <p className="text-sm font-medium text-primary-foreground/80">Level สูงที่เข้าห้อง</p>
                <p className="text-3xl font-bold mt-1 text-primary drop-shadow-[0_0_8px_rgba(155,81,224,0.6)]">
                  {status?.highLevelCount || 0}
                </p>
              </div>
              <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center shadow-[0_0_15px_rgba(155,81,224,0.4)]">
                <Zap className="w-6 h-6 text-primary" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="border-white/5 bg-card/40 backdrop-blur-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-secondary" />
            เหตุการณ์แบบเรียลไทม์
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[400px] overflow-y-auto pr-4 space-y-3 custom-scrollbar">
            {isEventsLoading ? (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                <Activity className="w-6 h-6 animate-spin mr-2" />
                กำลังโหลด...
              </div>
            ) : recentEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <MessageSquare className="w-10 h-10 mb-3 opacity-20" />
                <p>ยังไม่มีเหตุการณ์ใดๆ</p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {recentEvents.map((event) => (
                  <motion.div
                    key={event.id}
                    initial={{ opacity: 0, y: -20, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    className={`p-4 rounded-lg border flex items-start gap-4 transition-colors ${
                      event.triggered 
                        ? "bg-primary/10 border-primary/50 shadow-[0_0_10px_rgba(155,81,224,0.2)]" 
                        : "bg-white/5 border-white/5 hover:bg-white/10"
                    }`}
                  >
                    <div className="shrink-0 mt-1">
                      {event.type === "join" ? (
                        <Users className={`w-5 h-5 ${event.triggered ? "text-primary" : "text-muted-foreground"}`} />
                      ) : (
                        <MessageSquare className="w-5 h-5 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-foreground truncate">
                          {event.nickname}
                        </span>
                        {event.level > 0 && (
                          <Badge variant={event.triggered ? "default" : "secondary"} className={event.triggered ? "shadow-[0_0_8px_rgba(155,81,224,0.5)]" : ""}>
                            Level {event.level}
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground ml-auto whitespace-nowrap">
                          {new Date(event.timestamp).toLocaleTimeString('th-TH')}
                        </span>
                      </div>
                      <p className="text-sm mt-1 text-muted-foreground break-words">
                        {event.type === "join" ? "เข้าสู่ห้อง" : event.message}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
