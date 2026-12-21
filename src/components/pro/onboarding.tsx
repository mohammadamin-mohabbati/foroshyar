"use client";

/* ورود اولیه — فقط بار اول نمایش داده می‌شود */

import { useState } from "react";
import { Package, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/pro/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function OnboardingDialog() {
  const onboarded = useStore((s) => s.profile.onboarded);
  const hydrated = useStore((s) => s.hydrated);
  const updateProfile = useStore((s) => s.updateProfile);
  const loadDemoData = useStore((s) => s.loadDemoData);
  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const valid = name.trim().length >= 2 && businessName.trim().length >= 2;

  if (!hydrated || onboarded) return null;

  const start = (demo: boolean) => {
    const patch = {
      name: name.trim(),
      businessName: businessName.trim(),
      onboarded: true,
    };
    if (demo) {
      loadDemoData(patch);
      toast.success("داده‌های نمونه بارگذاری شد — همه بخش‌ها را با اعداد واقعی ببینید");
    } else {
      updateProfile(patch);
    }
  };

  return (
    <Dialog open>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-right">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-b from-deep to-brand text-white">
              <Package className="h-4.5 w-4.5" />
            </span>
            به فروش‌یار پرو خوش آمدید
          </DialogTitle>
          <DialogDescription className="text-right leading-relaxed">
            سامانه کامل مدیریت فروش، فاکتور و انبارداری. برای شروع دو مورد زیر را پر کنید.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="ob-name">نام شما</Label>
            <Input id="ob-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً محمدامین" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ob-biz">نام کسب‌وکار</Label>
            <Input
              id="ob-biz"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="مثلاً فروشگاه نمونه"
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="outline" disabled={!valid} onClick={() => start(true)}>
              <Sparkles className="h-4 w-4" />
              شروع با داده نمونه
            </Button>
            <Button disabled={!valid} onClick={() => start(false)}>
              شروع خالی
            </Button>
          </div>
          <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
            با «داده نمونه» یک فروشگاه پرمشتری با فاکتور، خرید، انبار و صندوق فعال بارگذاری می‌شود؛ هر زمان می‌توانید از
            تنظیمات همه را پاک کنید.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
