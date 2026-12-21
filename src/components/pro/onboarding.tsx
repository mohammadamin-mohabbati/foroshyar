"use client";

/* ورود اولیه — فقط بار اول نمایش داده می‌شود */

import { useState } from "react";
import { Package } from "lucide-react";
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
  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const valid = name.trim().length >= 2 && businessName.trim().length >= 2;

  if (!hydrated || onboarded) return null;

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
            سامانه کامل مدیریت فروش، فاکتور و انبارداری — کاملاً آفلاین و بدون سرور.
            همه داده‌ها فقط روی همین دستگاه ذخیره می‌شود. برای شروع دو مورد زیر را پر کنید.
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
          <Button
            className="w-full"
            disabled={!valid}
            onClick={() =>
              updateProfile({ name: name.trim(), businessName: businessName.trim(), onboarded: true })
            }
          >
            شروع کار
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
