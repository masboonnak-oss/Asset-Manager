import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetTikTokSettings, 
  useUpdateTikTokSettings, 
  useTestEffect,
  getGetTikTokSettingsQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Settings as SettingsIcon, Play, Copy, Link as LinkIcon, Volume2 } from "lucide-react";

export default function Settings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useGetTikTokSettings({
    query: { queryKey: getGetTikTokSettingsQueryKey() }
  });

  const updateSettings = useUpdateTikTokSettings();
  const testEffect = useTestEffect();

  const handleUpdate = (updates: { minLevel?: number; effectsEnabled?: boolean; soundEnabled?: boolean }) => {
    updateSettings.mutate(
      { data: updates },
      {
        onSuccess: (newSettings) => {
          queryClient.setQueryData(getGetTikTokSettingsQueryKey(), newSettings);
          toast({ title: "บันทึกการตั้งค่าแล้ว" });
        },
        onError: () => {
          toast({ title: "เกิดข้อผิดพลาดในการบันทึก", variant: "destructive" });
        }
      }
    );
  };

  const handleTestEffect = () => {
    testEffect.mutate(undefined, {
      onSuccess: () => {
        toast({ title: "ส่งเอฟเฟคทดสอบแล้ว", description: "ตรวจสอบที่หน้า Overlay" });
      }
    });
  };

  const copyOverlayUrl = () => {
    const url = `${window.location.origin}${import.meta.env.BASE_URL}overlay/room-effects`;
    navigator.clipboard.writeText(url);
    toast({ title: "คัดลอก URL แล้ว", description: "นำไปวางใน OBS Browser Source ได้เลย" });
  };

  if (isLoading) {
    return <div className="p-6 text-center text-muted-foreground">กำลังโหลด...</div>;
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shadow-[0_0_15px_rgba(155,81,224,0.3)]">
          <SettingsIcon className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-foreground">การตั้งค่าเอฟเฟค</h1>
          <p className="text-muted-foreground">ปรับแต่งพฤติกรรมและการแสดงผลของ Overlay</p>
        </div>
      </div>

      <div className="grid gap-6">
        <Card className="bg-card/40 backdrop-blur-xl border-white/5">
          <CardHeader>
            <CardTitle>การทำงานของเอฟเฟค</CardTitle>
            <CardDescription>เงื่อนไขที่จะทำให้เกิดเอฟเฟคในไลฟ์</CardDescription>
          </CardHeader>
          <CardContent className="space-y-8">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label className="text-base">เปิดใช้งานเอฟเฟค</Label>
                <p className="text-sm text-muted-foreground">อนุญาตให้แสดงเอฟเฟคหน้าจอ</p>
              </div>
              <Switch 
                checked={settings?.effectsEnabled ?? true} 
                onCheckedChange={(checked) => handleUpdate({ effectsEnabled: checked })}
                data-testid="switch-effects"
              />
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <Label className="text-base">Level ขั้นต่ำ</Label>
                <span className="text-2xl font-bold text-primary">{settings?.minLevel ?? 20}</span>
              </div>
              <Slider 
                value={[settings?.minLevel ?? 20]} 
                min={1} 
                max={50} 
                step={1}
                onValueChange={(val) => handleUpdate({ minLevel: val[0] })}
                className="py-4"
                data-testid="slider-min-level"
              />
              <p className="text-sm text-muted-foreground">
                ผู้ชมที่มี Level ตั้งแต่ {settings?.minLevel ?? 20} ขึ้นไปจะแสดงเอฟเฟคเมื่อเข้าห้อง
              </p>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label className="text-base flex items-center gap-2">
                  <Volume2 className="w-4 h-4" /> เสียงเอฟเฟค
                </Label>
                <p className="text-sm text-muted-foreground">เล่นเสียงพร้อมกับเอฟเฟคบนจอ</p>
              </div>
              <Switch 
                checked={settings?.soundEnabled ?? true} 
                onCheckedChange={(checked) => handleUpdate({ soundEnabled: checked })}
                data-testid="switch-sound"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/40 backdrop-blur-xl border-secondary/20 shadow-[0_0_20px_rgba(236,72,153,0.05)]">
          <CardHeader>
            <CardTitle className="text-secondary">OBS Overlay</CardTitle>
            <CardDescription>นำ URL นี้ไปใส่ใน Browser Source ของ OBS</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  readOnly 
                  value={`${window.location.origin}${import.meta.env.BASE_URL}overlay/room-effects`}
                  className="pl-10 bg-background/50 border-white/10 font-mono text-sm text-muted-foreground"
                />
              </div>
              <Button variant="secondary" onClick={copyOverlayUrl} data-testid="btn-copy">
                <Copy className="w-4 h-4 mr-2" />
                คัดลอก
              </Button>
            </div>
            
            <div className="p-4 rounded-lg bg-white/5 border border-white/10 text-sm space-y-2 text-muted-foreground">
              <p><strong>แนะนำการตั้งค่าใน OBS:</strong></p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Width: 1920, Height: 1080</li>
                <li>ทำเครื่องหมายถูกที่ "Shutdown source when not visible"</li>
              </ul>
            </div>
          </CardContent>
          <CardFooter className="border-t border-white/5 pt-6">
            <Button 
              className="w-full shadow-[0_0_15px_rgba(155,81,224,0.4)]" 
              size="lg" 
              onClick={handleTestEffect}
              data-testid="btn-test"
            >
              <Play className="w-5 h-5 mr-2" />
              ทดสอบเอฟเฟคหน้าจอ
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
