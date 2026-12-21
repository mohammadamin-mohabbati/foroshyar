"use client";

/* فروش‌یار پرو — ماژول مرجوعی‌های فروش
   فهرست اسناد مرجوعی ثبت‌شده روی فاکتورهای فروش، همراه با جزئیات بازشو */

import { useMemo, useState } from "react";
import {
  ChevronDown,
  CircleDollarSign,
  ExternalLink,
  PackageCheck,
  PackageOpen,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/pro/store";
import { fmtMoney } from "@/lib/pro/helpers";
import { REFUND_METHOD_LABEL, RETURN_REASON_LABEL } from "@/lib/pro/types";
import type { ReturnDoc } from "@/lib/pro/types";
import { faDate, faNum, toEnDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Chip, ConfirmDialog, EmptyState, PageHeader, SearchInput, StatCard } from "@/components/pro/ui";

const REASON_TONE: Record<ReturnDoc["reason"], string> = {
  damaged: "bg-danger-soft text-danger-text",
  mismatch: "bg-warning-soft text-warning",
  customer: "bg-tint text-brand",
  other: "bg-muted text-muted-foreground",
};

const REFUND_TONE: Record<ReturnDoc["refundMethod"], string> = {
  cash: "bg-success-soft text-success",
  card: "bg-success-soft text-success",
  credit: "bg-warning-soft text-warning",
};

export function ReturnsScreen() {
  const returns = useStore((s) => s.returns);
  const currency = useStore((s) => s.profile.currency);
  const setScreen = useStore((s) => s.setScreen);
  const deleteReturn = useStore((s) => s.deleteReturn);

  const [query, setQuery] = useState("");
  const [chip, setChip] = useState<"all" | "restock" | "credit">("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const deleteTarget = useMemo(
    () => returns.find((r) => r.id === deleteTargetId) ?? null,
    [returns, deleteTargetId]
  );

  const stats = useMemo(() => {
    let total = 0;
    let cashCount = 0;
    let restockCount = 0;
    for (const r of returns) {
      total += r.total;
      if (r.refundMethod !== "credit") cashCount += 1;
      if (r.restock) restockCount += 1;
    }
    return { count: returns.length, total, cashCount, restockCount };
  }, [returns]);

  const filtered = useMemo(() => {
    const q = query.trim();
    const qd = toEnDigits(q);
    return [...returns]
      .filter((r) => {
        if (chip === "restock" && !r.restock) return false;
        if (chip === "credit" && r.refundMethod !== "credit") return false;
        if (!q) return true;
        return r.number.includes(qd) || r.invoiceNumber.includes(qd) || r.customerName.includes(q);
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [returns, query, chip]);

  return (
    <div>
      <PageHeader
        title="مرجوعی‌های فروش"
        icon={RotateCcw}
        subtitle="اسناد مرجوعی ثبت‌شده روی فاکتورهای فروش"
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="تعداد سند"
          value={faNum(stats.count)}
          hint="کل مرجوعی‌های ثبت‌شده"
          icon={RotateCcw}
          tone="brand"
        />
        <StatCard
          label="جمع مرجوعی"
          value={fmtMoney(stats.total, currency)}
          icon={CircleDollarSign}
          tone="warning"
        />
        <StatCard
          label="عودت نقدی / کارت"
          value={faNum(stats.cashCount)}
          hint="مرجوعی با بازگشت وجه به صندوق"
          icon={Undo2}
          tone="success"
        />
        <StatCard
          label="برگشت به انبار"
          value={faNum(stats.restockCount)}
          hint="اسنادی که موجودی آن‌ها برگشت خورده است"
          icon={PackageCheck}
          tone="brand"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="جستجوی شماره سند، مشتری یا فاکتور مرجع..."
          className="w-full sm:w-72"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Chip active={chip === "all"} onClick={() => setChip("all")} count={returns.length}>
            همه
          </Chip>
          <Chip active={chip === "restock"} onClick={() => setChip("restock")} count={stats.restockCount}>
            برگشت به انبار
          </Chip>
          <Chip
            active={chip === "credit"}
            onClick={() => setChip("credit")}
            count={returns.filter((r) => r.refundMethod === "credit").length}
          >
            عودت اعتباری
          </Chip>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-5">
          {returns.length === 0 ? (
            <EmptyState
              icon={PackageOpen}
              title="هنوز مرجوعی ثبت نشده"
              desc="از پیش‌نمایش فاکتور فروش، دکمه ثبت مرجوعی را بزنید."
            />
          ) : (
            <EmptyState title="موردی یافت نشد" desc="عبارت جستجو یا فیلتر را تغییر دهید." />
          )}
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-2xl border bg-card">
          <Table className="min-w-[960px]">
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="w-10" />
                <TableHead>شماره</TableHead>
                <TableHead>تاریخ</TableHead>
                <TableHead>فاکتور مرجع</TableHead>
                <TableHead>مشتری</TableHead>
                <TableHead>اقلام</TableHead>
                <TableHead className="text-left">مبلغ مرجوعی</TableHead>
                <TableHead>دلیل</TableHead>
                <TableHead>روش عودت</TableHead>
                <TableHead className="text-left">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => {
                const isOpen = expandedId === r.id;
                const summary = r.items.map((it) => `${it.name} ×${faNum(it.qty)}`).join(" | ");
                return (
                  <TableRow key={r.id} className={cn(isOpen && "bg-muted/40 hover:bg-muted/40")}>
                    <TableCell className="w-10">
                      <button
                        type="button"
                        aria-label={isOpen ? `بستن جزئیات مرجوعی ${r.number}` : `نمایش جزئیات مرجوعی ${r.number}`}
                        aria-expanded={isOpen}
                        onClick={() => setExpandedId(isOpen ? null : r.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted"
                      >
                        <ChevronDown className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")} />
                      </button>
                    </TableCell>
                    <TableCell className="font-extrabold tabular-nums">
                      {faNum(parseInt(r.number, 10) || 0)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">{faDate(r.createdAt)}</TableCell>
                    <TableCell className="whitespace-nowrap font-bold tabular-nums">
                      #{faNum(parseInt(r.invoiceNumber, 10) || 0)}
                    </TableCell>
                    <TableCell className="max-w-[150px]">
                      <span className="block truncate font-bold" title={r.customerName}>
                        {r.customerName.trim() || "مشتری عمومی"}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-[200px]">
                      <span className="block truncate text-xs text-muted-foreground" title={summary}>
                        {summary || "—"}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-left font-bold tabular-nums">
                      {fmtMoney(r.total, currency)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={cn("border-transparent font-bold", REASON_TONE[r.reason])}>
                        {RETURN_REASON_LABEL[r.reason]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={cn("border-transparent font-bold", REFUND_TONE[r.refundMethod])}>
                        {REFUND_METHOD_LABEL[r.refundMethod]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-left">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`حذف مرجوعی ${r.number}`}
                        className="h-8 w-8 text-danger-text hover:text-danger-text"
                        onClick={() => setDeleteTargetId(r.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
              {filtered.map((r) =>
                expandedId === r.id ? (
                  <TableRow key={`${r.id}-expanded`} className="bg-muted/40 hover:bg-muted/40">
                    <TableCell colSpan={10} className="p-0">
                      <div className="space-y-3 border-t px-4 py-4">
                        <div className="overflow-hidden rounded-xl border bg-card">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-muted/50 hover:bg-muted/50">
                                <TableHead>کالا</TableHead>
                                <TableHead className="text-center">مقدار</TableHead>
                                <TableHead className="text-center">واحد</TableHead>
                                <TableHead className="text-left">قیمت</TableHead>
                                <TableHead className="text-left">جمع</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {r.items.map((it) => (
                                <TableRow key={it.id}>
                                  <TableCell className="font-bold">{it.name}</TableCell>
                                  <TableCell className="text-center tabular-nums">{faNum(it.qty)}</TableCell>
                                  <TableCell className="text-center text-muted-foreground">{it.unit}</TableCell>
                                  <TableCell className="whitespace-nowrap text-left tabular-nums">
                                    {fmtMoney(it.unitPrice, currency)}
                                  </TableCell>
                                  <TableCell className="whitespace-nowrap text-left font-bold tabular-nums">
                                    {fmtMoney(it.total, currency)}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          {r.note ? (
                            <p className="text-xs leading-relaxed text-muted-foreground">یادداشت: {r.note}</p>
                          ) : (
                            <span />
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 text-xs"
                            onClick={() => setScreen("invoices")}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            مشاهده فاکتور مرجع
                          </Button>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : null
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(o) => {
          if (!o) setDeleteTargetId(null);
        }}
        title={`حذف مرجوعی ${deleteTarget?.number ?? ""}`}
        message="در صورت حذف، کالای برگشتی از انبار کسر و تراکنش عودت حذف می‌شود. این عمل قابل بازگشت نیست."
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteReturn(deleteTarget.id);
          toast.success(`مرجوعی ${deleteTarget.number} حذف شد`);
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
}
