"use client";

/* فروش‌یار — پیش‌نمایش و چاپ فاکتور روی برگه A4 */

import { useState } from "react";
import { Printer, Undo2 } from "lucide-react";
import type { Invoice } from "@/lib/pro/types";
import { faNum } from "@/lib/persian";
import { Button } from "@/components/ui/button";
import { PrintMount } from "@/components/pro/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { InvoicePaper } from "./invoice-paper";
import { ReturnDialog } from "./return-dialog";

function showNumber(n: string): string {
  return /^\d+$/.test(n) ? faNum(parseInt(n, 10)) : n;
}

export function InvoicePreviewDialog({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: Invoice | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [returnOpen, setReturnOpen] = useState(false);
  const isSale = invoice?.type === "sale";

  return (
    <>
      <Dialog open={open && Boolean(invoice)} onOpenChange={onOpenChange}>
        <DialogContent className="grid gap-0 p-0 sm:max-w-3xl">
          {/* نوار عملیات */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-6 py-4">
            <DialogHeader className="text-right">
              <DialogTitle>
                پیش‌نمایش {isSale ? "فاکتور فروش" : "پیش‌فاکتور"}
                {invoice ? ` ${showNumber(invoice.number)}` : ""}
              </DialogTitle>
              <DialogDescription className="sr-only">پیش‌نمایش برگه سند</DialogDescription>
            </DialogHeader>
            <div className="flex items-center gap-2">
              {isSale && invoice && (
                <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => setReturnOpen(true)}>
                  <Undo2 className="h-4 w-4" />
                  ثبت مرجوعی
                </Button>
              )}
              <Button size="sm" className="gap-1.5 text-xs" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                چاپ
              </Button>
            </div>
          </div>

          {/* کاغذ فاکتور */}
          <div className="fy-scrollbar max-h-[70vh] overflow-y-auto bg-muted/50 p-4 md:p-6">
            {invoice && <InvoicePaper invoice={invoice} />}
          </div>
        </DialogContent>
      </Dialog>

      {/* نسخه چاپی — همان برگه پیش‌نمایش، مستقیم زیر body */}
      {invoice && open && (
        <PrintMount>
          <div className="fy-print-sheet">
            <InvoicePaper invoice={invoice} />
          </div>
        </PrintMount>
      )}

      {invoice && <ReturnDialog invoice={invoice} open={returnOpen} onOpenChange={setReturnOpen} />}
    </>
  );
}
