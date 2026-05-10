import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Gamepad2, LayoutDashboard, Settings, Wifi, WifiOff } from "lucide-react";
import { getSocket } from "@/lib/socket";

export function Sidebar() {
  const [location] = useLocation();
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const socket = getSocket();
    
    function onConnect() {
      setIsConnected(true);
    }
    
    function onDisconnect() {
      setIsConnected(false);
    }

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    
    if (socket.connected) {
      setIsConnected(true);
    }

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, []);

  return (
    <div className="w-64 bg-sidebar border-r border-sidebar-border flex flex-col h-full shrink-0">
      <div className="h-16 flex items-center px-6 border-b border-sidebar-border bg-sidebar-accent/30">
        <Gamepad2 className="w-6 h-6 text-primary mr-3" />
        <h1 className="font-bold text-lg text-sidebar-foreground tracking-wide flex-1">เอฟเฟคเข้าห้อง</h1>
      </div>

      <nav className="flex-1 py-6 px-4 space-y-2">
        <Link href="/" className={`flex items-center px-4 py-3 rounded-md transition-all duration-200 ${location === "/" ? "bg-primary/20 text-primary font-medium border border-primary/30" : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"}`}>
          <LayoutDashboard className="w-5 h-5 mr-3" />
          แดชบอร์ด
        </Link>
        <Link href="/settings" className={`flex items-center px-4 py-3 rounded-md transition-all duration-200 ${location === "/settings" ? "bg-primary/20 text-primary font-medium border border-primary/30" : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"}`}>
          <Settings className="w-5 h-5 mr-3" />
          การตั้งค่า
        </Link>
      </nav>

      <div className="p-4 border-t border-sidebar-border bg-sidebar-accent/10">
        <div className="flex items-center px-4 py-3 rounded-md bg-sidebar-accent/50 border border-sidebar-border">
          {isConnected ? (
            <Wifi className="w-5 h-5 text-green-500 mr-3" />
          ) : (
            <WifiOff className="w-5 h-5 text-destructive mr-3" />
          )}
          <span className="text-sm font-medium text-sidebar-foreground">
            {isConnected ? "เชื่อมต่อแล้ว" : "ไม่ได้เชื่อมต่อ"}
          </span>
        </div>
      </div>
    </div>
  );
}
