"use client";

/* فروش‌یار — صفحه کاربران و دسترسی‌ها (نقش‌ها، مجوزها و گزارش فعالیت کاربران) */

import { useEffect, useMemo, useState } from "react";
import {
  Eye,
  EyeOff,
  History,
  MoreVertical,
  Pencil,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/pro/store";
import {
  PERMISSION_LABEL,
  ROLE_LABEL,
  type PermissionId,
  type UserRole,
  type UserRow,
} from "@/lib/pro/types";
import { faDateLong, faNum, faTime, toEnDigits, toFa } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog, EmptyState, PageHeader, SectionCard } from "./ui";

/* ---------------- پیش‌فرض مجوزها بر اساس نقش ---------------- */

const ALL_PERMISSIONS = Object.keys(PERMISSION_LABEL) as PermissionId[];

const ROLE_PRESETS: Record<UserRole, PermissionId[]> = {
  owner: [...ALL_PERMISSIONS],
  manager: ALL_PERMISSIONS.filter((p) => p !== "users"),
  sales: ["invoices", "customers"],
  warehouse: ["warehouse", "products"],
  accountant: ["accounting", "checks", "reports", "profitView"],
  custom: [],
};

const ROLES = Object.keys(ROLE_LABEL) as UserRole[];

const ROLE_TONE: Record<UserRole, string> = {
  owner: "bg-tint text-brand",
  manager: "bg-success-soft text-success",
  sales: "bg-warning-soft text-warning",
  warehouse: "bg-muted text-muted-foreground",
  accountant: "bg-muted text-muted-foreground",
  custom: "bg-muted text-muted-foreground",
};

/* ---------------- دیالوگ افزودن / ویرایش کاربر ---------------- */

function UserDialog({
  open,
  user,
  presetRole,
  onOpenChange,
}: {
  open: boolean;
  user: UserRow | null;
  presetRole: UserRole;
  onOpenChange: (o: boolean) => void;
}) {
  const users = useStore((s) => s.users);
  const addUser = useStore((s) => s.addUser);
  const updateUser = useStore((s) => s.updateUser);
  const logActivity = useStore((s) => s.logActivity);

  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>("custom");
  const [pin, setPin] = useState("");
  const [active, setActive] = useState(true);
  const [permissions, setPermissions] = useState<PermissionId[]>([]);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ریست فرم هنگام باز شدن دیالوگ
    if (user) {
      setName(user.name);
      setRole(user.role);
      setPin(user.pin);
      setActive(user.active);
      setPermissions([...user.permissions]);
    } else {
      setName("");
      setRole(presetRole);
      setPin("");
      setActive(true);
      setPermissions([...ROLE_PRESETS[presetRole]]);
    }
  }, [open, user, presetRole]);

  const handleRoleChange = (r: UserRole) => {
    setRole(r);
    setPermissions([...ROLE_PRESETS[r]]);
  };

  const togglePermission = (p: PermissionId, checked: boolean) => {
    setPermissions((prev) => (checked ? [...prev, p] : prev.filter((x) => x !== p)));
  };

  const save = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      toast.error("نام کاربر الزامی است");
      return;
    }
    const cleanPin = toEnDigits(pin).replace(/\D/g, "");
    if (!/^\d{4,6}$/.test(cleanPin)) {
      toast.error("رمز باید ۴ تا ۶ رقم عددی باشد");
      return;
    }
    if (users.some((u) => u.pin === cleanPin && u.id !== user?.id)) {
      toast.error("این رمز قبلاً برای کاربر دیگری ثبت شده است");
      return;
    }
    /* آخرین مدیر کل فعال نباید غیرفعال شود یا نقشش عوض شود */
    if (user && user.role === "owner" && user.active) {
      const otherOwners = users.filter((u) => u.id !== user.id && u.role === "owner" && u.active).length;
      if (otherOwners === 0 && (!active || role !== "owner")) {
        toast.error("حداقل یک مدیر کل فعال باید باقی بماند");
        return;
      }
    }
    if (user) {
      updateUser(user.id, { name: cleanName, role, pin: cleanPin, active, permissions });
      logActivity("ویرایش کاربر", `${cleanName} (${ROLE_LABEL[role]})`);
      toast.success("اطلاعات کاربر ذخیره شد");
    } else {
      const res = addUser({ name: cleanName, role, pin: cleanPin, active, permissions });
      if (!res.ok) {
        toast.error(res.error ?? "ثبت کاربر ممکن نشد");
        return;
      }
      toast.success(`کاربر «${cleanName}» ایجاد شد`);
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid gap-0 p-0 sm:max-w-lg">
        <div className="fy-scrollbar max-h-[85vh] overflow-y-auto p-6">
          <DialogHeader className="mb-4 text-right">
            <DialogTitle>{user ? "ویرایش کاربر" : "کاربر جدید"}</DialogTitle>
            <DialogDescription>
              نقش و مجوزهای دسترسی کاربر را تعیین کنید؛ رمز عددی ۴ تا ۶ رقمی برای ورود سریع استفاده می‌شود.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* نام و نقش */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">نام کاربر</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً علی رضایی"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">نقش</Label>
                <Select value={role} onValueChange={(v) => handleRoleChange(v as UserRole)}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">رمز ورود (۴ تا ۶ رقم)</Label>
                <Input
                  value={pin}
                  onChange={(e) => setPin(toEnDigits(e.target.value).replace(/\D/g, "").slice(0, 6))}
                  placeholder="۱۲۳۴"
                  inputMode="numeric"
                  dir="ltr"
                  className="h-9 text-left tabular-nums"
                />
              </div>
              <div className="flex items-end">
                <div className="flex w-full items-center justify-between rounded-xl border px-3 py-2">
                  <div>
                    <p className="text-xs font-bold">کاربر فعال</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">کاربر غیرفعال اجازه ورود ندارد</p>
                  </div>
                  <Switch checked={active} onCheckedChange={setActive} aria-label="وضعیت فعال بودن کاربر" />
                </div>
              </div>
            </div>

            {/* مجوزهای دسترسی */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-brand" />
                مجوزهای دسترسی
              </Label>
              <div className="grid gap-1 rounded-2xl border bg-muted/40 p-3 sm:grid-cols-2">
                {ALL_PERMISSIONS.map((p) => (
                  <label
                    key={p}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-background"
                  >
                    <Checkbox
                      checked={permissions.includes(p)}
                      onCheckedChange={(v) => togglePermission(p, v === true)}
                    />
                    <span>{PERMISSION_LABEL[p]}</span>
                  </label>
                ))}
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {role !== "custom"
                  ? `مجوزهای پیش‌فرض نقش «${ROLE_LABEL[role]}» اعمال شد؛ می‌توانید موارد را دستی تغییر دهید.`
                  : "برای نقش سفارشی، مجوزهای موردنظر را دستی انتخاب کنید."}
              </p>
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              انصراف
            </Button>
            <Button className="gap-1.5" onClick={save}>
              <UserPlus className="h-4 w-4" />
              ذخیره
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- صفحه کاربران و دسترسی‌ها ---------------- */

export function UsersScreen() {
  const users = useStore((s) => s.users);
  const currentUserId = useStore((s) => s.currentUserId);
  const activityLog = useStore((s) => s.activityLog);
  const updateUser = useStore((s) => s.updateUser);
  const deleteUser = useStore((s) => s.deleteUser);
  const setCurrentUser = useStore((s) => s.setCurrentUser);
  const logActivity = useStore((s) => s.logActivity);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [presetRole, setPresetRole] = useState<UserRole>("custom");
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [revealed, setRevealed] = useState<string[]>([]);

  const recentActivity = useMemo(() => activityLog.slice(0, 100), [activityLog]);
  const activeOwners = users.filter((u) => u.role === "owner" && u.active).length;

  const openNew = (role: UserRole) => {
    setEditing(null);
    setPresetRole(role);
    setDialogOpen(true);
  };

  const openEdit = (u: UserRow) => {
    setEditing(u);
    setDialogOpen(true);
  };

  const toggleReveal = (id: string) =>
    setRevealed((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleActive = (u: UserRow, checked: boolean) => {
    if (!checked && u.role === "owner" && activeOwners <= 1) {
      toast.error("حداقل یک مدیر کل فعال باید باقی بماند");
      return;
    }
    updateUser(u.id, { active: checked });
    logActivity("تغییر وضعیت کاربر", `${u.name} (${checked ? "فعال" : "غیرفعال"})`);
    toast.success(checked ? `کاربر «${u.name}» فعال شد` : `کاربر «${u.name}» غیرفعال شد`);
  };

  const handleSetCurrent = (u: UserRow) => {
    if (!u.active) {
      toast.error("کاربر غیرفعال را نمی‌توان به‌عنوان کاربر فعال انتخاب کرد");
      return;
    }
    setCurrentUser(u.id);
    logActivity("تعویض کاربر فعال", u.name);
    toast.success(`«${u.name}» به‌عنوان کاربر فعال انتخاب شد`);
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const res = deleteUser(deleteTarget.id);
    if (res.ok) {
      toast.success(`کاربر «${deleteTarget.name}» حذف شد`);
    } else {
      toast.error(res.error ?? "حذف کاربر ممکن نشد");
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="کاربران و دسترسی‌ها"
        subtitle="نقش‌ها، مجوزها و گزارش فعالیت کاربران"
        icon={Users}
      />

      {/* بخش کاربران */}
      <SectionCard
        title="کاربران"
        icon={Users}
        actions={
          <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => openNew("custom")}>
            <UserPlus className="h-3.5 w-3.5" />
            کاربر جدید
          </Button>
        }
      >
        {users.length === 0 ? (
          <EmptyState
            icon={Users}
            title="هیچ کاربری ثبت نشده — کاربر مدیر را اضافه کنید"
            desc="برای مدیریت دسترسی‌ها و ثبت گزارش فعالیت، نخست کاربر مدیر کل را ایجاد کنید."
            action={
              <Button size="lg" className="gap-2" onClick={() => openNew("owner")}>
                <ShieldCheck className="h-4 w-4" />
                ایجاد کاربر مدیر کل
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>کاربر</TableHead>
                  <TableHead>نقش</TableHead>
                  <TableHead>رمز</TableHead>
                  <TableHead>وضعیت</TableHead>
                  <TableHead className="text-center">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => {
                  const isCurrent = u.id === currentUserId;
                  const isRevealed = revealed.includes(u.id);
                  return (
                    <TableRow key={u.id} className={cn(isCurrent && "bg-muted/40")}>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn("text-sm font-bold", !u.active && "text-muted-foreground")}>
                            {u.name}
                          </span>
                          {isCurrent && (
                            <Badge className="border-transparent bg-primary text-primary-foreground">
                              کاربر فعال
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={cn("border-transparent font-bold", ROLE_TONE[u.role])}>
                          {ROLE_LABEL[u.role]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <span dir="ltr" className="text-xs font-bold tabular-nums tracking-widest">
                            {isRevealed ? toFa(u.pin) : "●●●●"}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            aria-label={isRevealed ? `پنهان‌کردن رمز ${u.name}` : `نمایش رمز ${u.name}`}
                            onClick={() => toggleReveal(u.id)}
                          >
                            {isRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={u.active}
                            onCheckedChange={(c) => toggleActive(u, c)}
                            aria-label={`فعال/غیرفعال ${u.name}`}
                          />
                          <span className={cn("text-[11px] font-bold", u.active ? "text-success" : "text-muted-foreground")}>
                            {u.active ? "فعال" : "غیرفعال"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`عملیات کاربر ${u.name}`}>
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-52 text-xs">
                            <DropdownMenuItem onClick={() => openEdit(u)}>
                              <Pencil className="h-4 w-4" />
                              ویرایش
                            </DropdownMenuItem>
                            <DropdownMenuItem disabled={isCurrent} onClick={() => handleSetCurrent(u)}>
                              <UserCheck className="h-4 w-4" />
                              انتخاب به‌عنوان کاربر فعال
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => {
                                setDeleteTarget(u);
                                setDeleteOpen(true);
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                              حذف
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>

      {/* بخش گزارش فعالیت */}
      <SectionCard
        title="گزارش فعالیت"
        icon={History}
        actions={
          <span className="text-[11px] text-muted-foreground">{faNum(recentActivity.length)} رکورد آخر</span>
        }
      >
        {recentActivity.length === 0 ? (
          <EmptyState
            icon={History}
            title="هنوز فعالیتی ثبت نشده"
            desc="پس از انجام عملیات در برنامه، گزارش فعالیت کاربران اینجا نمایش داده می‌شود."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>تاریخ</TableHead>
                    <TableHead>کاربر</TableHead>
                    <TableHead>عملیات</TableHead>
                    <TableHead>جزئیات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentActivity.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <p className="text-xs tabular-nums">{faDateLong(row.at)}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">{faTime(row.at)}</p>
                      </TableCell>
                      <TableCell className="text-xs font-bold">{row.userName}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="border-transparent bg-tint font-bold text-brand">
                          {row.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[220px] text-xs text-muted-foreground">
                        <span className="block truncate">{row.detail || "—"}</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5" />
              گزارش فعالیت قابل حذف نیست
            </p>
          </>
        )}
      </SectionCard>

      {/* دیالوگ افزودن / ویرایش کاربر */}
      <UserDialog
        open={dialogOpen}
        user={editing}
        presetRole={presetRole}
        onOpenChange={(o) => {
          setDialogOpen(o);
          if (!o) setEditing(null);
        }}
      />

      {/* تأیید حذف کاربر */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`حذف کاربر ${deleteTarget ? `«${deleteTarget.name}»` : ""}`}
        message="با حذف کاربر، دسترسی او به برنامه به‌طور کامل برداشته می‌شود و امکان بازگردانی نیست."
        onConfirm={handleDelete}
      />
    </div>
  );
}
