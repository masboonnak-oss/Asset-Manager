import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getSocket } from "@/lib/socket";
import type { TikTokEvent } from "@workspace/api-client-react";

type OverlayVariant = "join" | "gift";

interface QueueItem extends TikTokEvent {
  uniqueId: string;
  variant: OverlayVariant;
}

function addToQueue(
  prev: QueueItem[],
  event: TikTokEvent,
  variant: OverlayVariant
): QueueItem[] {
  const item: QueueItem = {
    ...event,
    uniqueId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    variant,
  };
  const next = [...prev, item];
  return next.length > 4 ? next.slice(next.length - 4) : next;
}

export default function Overlay() {
  const [queue, setQueue] = useState<QueueItem[]>([]);

  useEffect(() => {
    document.documentElement.classList.add("dark");
    document.body.style.background = "transparent";
    document.body.classList.add("overflow-hidden");

    const socket = getSocket();
    socket.emit("join_overlay");

    const dismiss = (uid: string, delay: number) => {
      setTimeout(() => {
        setQueue((prev) => prev.filter((q) => q.uniqueId !== uid));
      }, delay);
    };

    const onHighLevelJoin = (event: TikTokEvent) => {
      setQueue((prev) => {
        const next = addToQueue(prev, event, "join");
        const uid = next[next.length - 1]!.uniqueId;
        dismiss(uid, 5000);
        return next;
      });
    };

    const onGiftReceived = (event: TikTokEvent) => {
      setQueue((prev) => {
        const next = addToQueue(prev, event, "gift");
        const uid = next[next.length - 1]!.uniqueId;
        dismiss(uid, 4500);
        return next;
      });
    };

    socket.on("high_level_join", onHighLevelJoin);
    socket.on("gift_received", onGiftReceived);

    return () => {
      socket.off("high_level_join", onHighLevelJoin);
      socket.off("gift_received", onGiftReceived);
      document.body.style.background = "";
      document.body.classList.remove("overflow-hidden");
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none p-8 flex flex-col items-end justify-start gap-4 z-50">
      <AnimatePresence>
        {queue.map((item) =>
          item.variant === "gift" ? (
            <GiftCard key={item.uniqueId} item={item} />
          ) : (
            <JoinCard key={item.uniqueId} item={item} />
          )
        )}
      </AnimatePresence>
    </div>
  );
}

function JoinCard({ item }: { item: QueueItem }) {
  return (
    <motion.div
      initial={{ x: 320, opacity: 0, scale: 0.8, filter: "blur(10px)" }}
      animate={{ x: 0, opacity: 1, scale: 1, filter: "blur(0px)" }}
      exit={{ x: 320, opacity: 0, scale: 0.8, filter: "blur(10px)" }}
      transition={{ type: "spring", bounce: 0.4, duration: 0.8 }}
      className="relative"
    >
      <div className="absolute inset-0 bg-primary/30 blur-2xl rounded-full scale-150 animate-pulse pointer-events-none" />
      <div className="relative flex items-center bg-gradient-to-r from-card/90 to-background/90 backdrop-blur-xl border border-primary/50 rounded-full p-2 pr-8 shadow-[0_0_30px_rgba(155,81,224,0.6)]">
        <Avatar nickname={item.nickname} url={item.profilePictureUrl} glowColor="rgba(155,81,224,1)" borderColor="border-primary" />
        <div className="ml-4 flex flex-col justify-center">
          <span className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-white to-white/70 drop-shadow-[0_0_10px_rgba(255,255,255,0.8)] tracking-wide">
            {item.nickname}
          </span>
          <div className="flex items-center mt-1 gap-2">
            <span className="px-3 py-0.5 rounded-full text-sm font-bold bg-primary text-white shadow-[0_0_10px_rgba(155,81,224,0.8)] border border-white/20">
              LV. {item.level}
            </span>
            <span className="text-primary-foreground/80 font-medium italic text-sm">เข้าสู่ห้อง!</span>
          </div>
        </div>
        <Particles color="bg-secondary" glowColor="rgba(236,72,153,1)" />
      </div>
    </motion.div>
  );
}

function GiftCard({ item }: { item: QueueItem }) {
  return (
    <motion.div
      initial={{ x: 320, opacity: 0, scale: 0.8, filter: "blur(10px)" }}
      animate={{ x: 0, opacity: 1, scale: 1, filter: "blur(0px)" }}
      exit={{ x: 320, opacity: 0, scale: 0.8, filter: "blur(10px)" }}
      transition={{ type: "spring", bounce: 0.5, duration: 0.7 }}
      className="relative"
    >
      <div className="absolute inset-0 bg-pink-500/30 blur-2xl rounded-full scale-150 animate-pulse pointer-events-none" />
      <div className="relative flex items-center bg-gradient-to-r from-pink-950/90 to-card/90 backdrop-blur-xl border border-pink-500/60 rounded-full p-2 pr-8 shadow-[0_0_30px_rgba(236,72,153,0.7)]">
        <Avatar nickname={item.nickname} url={item.profilePictureUrl} glowColor="rgba(236,72,153,1)" borderColor="border-pink-500" />
        <div className="ml-4 flex flex-col justify-center">
          <span className="text-2xl font-black text-white tracking-wide drop-shadow-[0_0_10px_rgba(255,255,255,0.8)]">
            {item.nickname}
          </span>
          <div className="flex items-center mt-1 gap-2">
            <span className="text-lg">🎁</span>
            <span className="text-pink-300 font-bold text-sm">{item.giftName ?? "ของขวัญ"}</span>
            {item.giftCount && item.giftCount > 1 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-pink-500/40 text-pink-100 border border-pink-400/40">
                x{item.giftCount}
              </span>
            )}
            {item.diamondCount ? (
              <span className="text-xs text-pink-200/70">💎 {item.diamondCount}</span>
            ) : null}
          </div>
        </div>
        <Particles color="bg-pink-400" glowColor="rgba(236,72,153,1)" />
      </div>
    </motion.div>
  );
}

function Avatar({
  nickname,
  url,
  glowColor,
  borderColor,
}: {
  nickname: string;
  url: string | null;
  glowColor: string;
  borderColor: string;
}) {
  return (
    <div
      className={`relative w-16 h-16 rounded-full overflow-hidden border-2 ${borderColor} shrink-0 z-10`}
      style={{ boxShadow: `0 0 15px ${glowColor}` }}
    >
      {url ? (
        <img src={url} alt={nickname} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full bg-primary/20 flex items-center justify-center">
          <span className="text-primary font-bold text-xl">{nickname.charAt(0)}</span>
        </div>
      )}
    </div>
  );
}

function Particles({ color, glowColor }: { color: string; glowColor: string }) {
  return (
    <motion.div
      className="absolute inset-0 pointer-events-none"
      initial="hidden"
      animate="visible"
      variants={{ hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } }}
    >
      {[...Array(6)].map((_, i) => (
        <motion.div
          key={i}
          className={`absolute w-2 h-2 ${color} rounded-full`}
          style={{ left: "50%", top: "50%", boxShadow: `0 0 8px ${glowColor}` }}
          variants={{
            hidden: { x: "0%", y: "0%", scale: 0, opacity: 0 },
            visible: {
              x: `${(Math.random() * 200 - 100)}%`,
              y: `${(Math.random() * 200 - 100)}%`,
              scale: [0, 1.5, 0],
              opacity: [0, 1, 0],
              transition: { duration: 1.5 + Math.random(), repeat: Infinity },
            },
          }}
        />
      ))}
    </motion.div>
  );
}
