import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getSocket } from "@/lib/socket";
import type { TikTokEvent } from "@workspace/api-client-react";

interface QueueItem extends TikTokEvent {
  uniqueId: string;
}

export default function Overlay() {
  const [queue, setQueue] = useState<QueueItem[]>([]);

  useEffect(() => {
    document.documentElement.classList.add('dark');
    document.body.style.background = 'transparent';
    document.body.classList.add('overflow-hidden');

    const socket = getSocket();
    socket.emit("join_overlay");

    const onHighLevelJoin = (event: TikTokEvent) => {
      const item: QueueItem = { ...event, uniqueId: Math.random().toString(36).substring(7) };
      setQueue((prev) => {
        // Keep max 3 on screen
        const next = [...prev, item];
        if (next.length > 3) return next.slice(next.length - 3);
        return next;
      });

      // Auto dismiss after 5s
      setTimeout(() => {
        setQueue((prev) => prev.filter((q) => q.uniqueId !== item.uniqueId));
      }, 5000);
    };

    socket.on("high_level_join", onHighLevelJoin);

    return () => {
      socket.off("high_level_join", onHighLevelJoin);
      document.body.style.background = '';
      document.body.classList.remove('overflow-hidden');
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none p-8 flex flex-col items-end justify-start gap-4 z-50">
      <AnimatePresence>
        {queue.map((event) => (
          <motion.div
            key={event.uniqueId}
            initial={{ x: 300, opacity: 0, scale: 0.8, filter: 'blur(10px)' }}
            animate={{ x: 0, opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ x: 300, opacity: 0, scale: 0.8, filter: 'blur(10px)' }}
            transition={{ type: "spring", bounce: 0.4, duration: 0.8 }}
            className="relative"
          >
            {/* Glow backdrop */}
            <div className="absolute inset-0 bg-primary/30 blur-2xl rounded-full scale-150 animate-pulse pointer-events-none" />
            
            <div className="relative flex items-center bg-gradient-to-r from-card/90 to-background/90 backdrop-blur-xl border border-primary/50 rounded-full p-2 pr-8 shadow-[0_0_30px_rgba(155,81,224,0.6)]">
              {/* Avatar */}
              <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-primary shrink-0 z-10 shadow-[0_0_15px_rgba(155,81,224,1)]">
                {event.profilePictureUrl ? (
                  <img src={event.profilePictureUrl} alt={event.nickname} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-primary/20 flex items-center justify-center">
                    <span className="text-primary font-bold text-xl">{event.nickname.charAt(0)}</span>
                  </div>
                )}
              </div>

              {/* Text info */}
              <div className="ml-4 flex flex-col justify-center">
                <span className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-white to-white/70 drop-shadow-[0_0_10px_rgba(255,255,255,0.8)] tracking-wide">
                  {event.nickname}
                </span>
                <div className="flex items-center mt-1">
                  <span className="px-3 py-0.5 rounded-full text-sm font-bold bg-primary text-white shadow-[0_0_10px_rgba(155,81,224,0.8)] border border-white/20">
                    LV. {event.level}
                  </span>
                  <span className="ml-2 text-primary-foreground/80 font-medium italic text-sm">
                    เข้าสู่ห้อง!
                  </span>
                </div>
              </div>

              {/* Particles */}
              <motion.div 
                className="absolute inset-0 pointer-events-none"
                initial="hidden"
                animate="visible"
                variants={{
                  hidden: { opacity: 0 },
                  visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
                }}
              >
                {[...Array(6)].map((_, i) => (
                  <motion.div
                    key={i}
                    className="absolute w-2 h-2 bg-secondary rounded-full shadow-[0_0_8px_rgba(236,72,153,1)]"
                    variants={{
                      hidden: { x: "50%", y: "50%", scale: 0, opacity: 0 },
                      visible: { 
                        x: `${50 + (Math.random() * 200 - 100)}%`, 
                        y: `${50 + (Math.random() * 200 - 100)}%`, 
                        scale: [0, 1.5, 0], 
                        opacity: [0, 1, 0],
                        transition: { duration: 1.5 + Math.random(), repeat: Infinity }
                      }
                    }}
                    style={{ left: "50%", top: "50%" }}
                  />
                ))}
              </motion.div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
