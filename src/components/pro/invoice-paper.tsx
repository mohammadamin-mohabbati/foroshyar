"use client";

/* فروش‌یار — برگه چاپی فاکتور (A4)
   کاملاً معرفی (presentational) — همه رنگ‌ها مشکی روی سفید، جز نوار سبز عنوان */

import { useStore } from "@/lib/pro/store";
import { PAY_METHOD_LABEL, type Invoice, type Profile } from "@/lib/pro/types";
import {
  PAY_STATE_LABEL,
  customerStats,
  fmtMoney,
  invoiceTotals,
  itemDiscount,
  itemTotal,
  paidTotal,
  paymentStateOf,
  remainingOf,
} from "@/lib/pro/helpers";
import { faDate, faNum, moneyToPersianWords, toFa } from "@/lib/persian";
import { APP_VERSION } from "@/lib/version";
import { cn } from "@/lib/utils";

function showNumber(n: string): string {
  return /^\d+$/.test(n) ? faNum(parseInt(n, 10)) : n;
}

function InfoRow({
  label,
  value,
  ltr,
  bold,
}: {
  label: string;
  value: string;
  ltr?: boolean;
  bold?: boolean;
}) {
  if (!value) return null;
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="shrink-0 text-gray-500">{label}:</span>
      <span
        dir={ltr ? "ltr" : undefined}
        title={value}
        className={cn("min-w-0 truncate text-left", bold && "font-extrabold")}
      >
        {value}
      </span>
    </div>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-gray-700">
      <span>{label}</span>
      <span className="font-bold tabular-nums">{value}</span>
    </div>
  );
}

const TH = "border border-gray-300 px-2 py-1.5 font-bold";

export function InvoicePaper({ invoice }: { invoice: Invoice }) {
  const profile: Profile = useStore((s) => s.profile);
  const customers = useStore((s) => s.customers);
  const invoices = useStore((s) => s.invoices);
  const returns = useStore((s) => s.returns);
  const currency = profile.currency;
  const isSale = invoice.type === "sale";

  const t = invoiceTotals(invoice);
  const paid = paidTotal(invoice);
  const remaining = remainingOf(invoice);
  const stateLabel = PAY_STATE_LABEL[paymentStateOf(invoice)];

  /* امتیاز باشگاه مشتریِ طرف حساب */
  const stat = invoice.customerId ? customerStats(customers, invoices, returns, profile).get(invoice.customerId) : undefined;
  const correctsOf = invoice.correctsId ? invoices.find((i) => i.id === invoice.correctsId) : undefined;

  const hasPayInfo = Boolean(
    profile.cardNumber || profile.sheba || profile.accountNumber || profile.bankName || profile.accountHolder
  );

  return (
    <div
      id="invoice-paper"
      dir="rtl"
      className="mx-auto w-full max-w-[820px] rounded-xl bg-white p-8 text-black shadow-sm"
    >
      {/* سربرگ */}
      <div className="flex items-start justify-between gap-4 border-b border-gray-200 pb-4">
        <div className="flex min-w-0 items-start gap-3">
          {profile.logo && (
            <img src={profile.logo} alt="لوگوی کسب‌وکار" className="h-16 w-16 shrink-0 rounded-lg object-contain" />
          )}
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold">{profile.businessName || "فروش‌یار"}</p>
            {profile.businessAddress && (
              <p className="mt-1 text-xs leading-relaxed text-gray-500">{profile.businessAddress}</p>
            )}
            {profile.businessPhone && (
              <p className="mt-0.5 text-xs text-gray-500">
                تلفن: <span dir="ltr">{profile.businessPhone}</span>
              </p>
            )}
            {profile.nationalId && (
              <p className="mt-0.5 text-xs text-gray-500">
                کد ملی فروشنده: <span dir="ltr">{profile.nationalId}</span>
              </p>
            )}
          </div>
        </div>
        <div className="shrink-0 text-left">
          <p className="text-sm font-extrabold text-gray-400">فروش‌یار</p>
          <p className="mt-0.5 text-[10px] text-gray-400">
            نسخه {toFa(APP_VERSION)} — سامانه مدیریت فروش
          </p>
        </div>
      </div>

      {/* نوار عنوان */}
      <div className="mt-4 rounded-lg bg-[#0F8A6B] py-2 text-center text-sm font-extrabold text-white">
        {isSale ? "فاکتور فروش کالا و خدمات" : "پیش‌فاکتور (استعلام قیمت)"}
      </div>

      {/* مهر ابطال سند */}
      {invoice.status === "voided" && (
        <div className="mt-3 rounded-lg border-2 border-dashed border-red-600 bg-red-50 px-4 py-2 text-center text-sm font-extrabold text-red-700">
          ابطال‌شده — این سند اثر مالی ندارد
          {invoice.voidedAt ? ` — تاریخ ابطال: ${faDate(invoice.voidedAt)}` : ""}
          {invoice.voidReason ? ` — دلیل: ${invoice.voidReason}` : ""}
        </div>
      )}
      {invoice.correctsId && (
        <div className="mt-2 rounded-lg border border-[#0F8A6B]/40 bg-[#0F8A6B]/5 px-4 py-2 text-center text-xs font-bold text-[#0B5D50]">
          سند اصلاحی — جانشین سند ابطال‌شده شماره {showNumber(correctsOf?.number ?? "")}
        </div>
      )}

      {/* اطلاعات سند */}
      <div className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-gray-200 p-3 text-xs sm:grid-cols-2">
        <div className="space-y-1.5">
          <InfoRow label="طرف حساب" value={invoice.customerName?.trim() || "مشتری عمومی"} bold />
          <InfoRow label="تلفن" value={invoice.customerPhone} ltr />
          <InfoRow label="آدرس" value={invoice.customerAddress} />
          <InfoRow label="شبا مشتری" value={invoice.customerSheba} ltr />
          <InfoRow label="کدپستی" value={invoice.customerPostalCode} ltr />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="shrink-0 text-gray-500">شماره:</span>
            <span dir="ltr" className="text-left font-extrabold">{showNumber(invoice.number)}</span>
          </div>
          <InfoRow label="تاریخ" value={faDate(invoice.issueDate)} />
          {invoice.dueDate !== null && <InfoRow label="سررسید" value={faDate(invoice.dueDate)} />}
          <div className="flex items-center justify-between gap-2">
            <span className="shrink-0 text-gray-500">وضعیت:</span>
            <span className="rounded-full border border-gray-300 bg-gray-100 px-2 py-0.5 text-[10px] font-bold">
              {stateLabel}
            </span>
          </div>
          <InfoRow label="واحد پول" value={currency === "toman" ? "تومان" : "ریال"} />
        </div>
      </div>

      {/* جدول اقلام */}
      <table className="mt-4 w-full border-collapse text-xs">
        <thead>
          <tr className="bg-gray-100">
            <th className={cn(TH, "w-10 text-center")}>ردیف</th>
            <th className={cn(TH, "text-right")}>شرح</th>
            <th className={cn(TH, "w-16 text-center")}>مقدار</th>
            <th className={cn(TH, "w-20 text-center")}>واحد</th>
            <th className={cn(TH, "w-28 text-center")}>مبلغ واحد</th>
            <th className={cn(TH, "w-28 text-center")}>تخفیف قلم</th>
            <th className={cn(TH, "w-32 text-center")}>مبلغ کل</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((it, idx) => {
            const disc = itemDiscount(it);
            return (
              <tr key={it.id}>
                <td className="border border-gray-300 px-2 py-1.5 text-center tabular-nums">{faNum(idx + 1)}</td>
                <td className="border border-gray-300 px-2 py-1.5">{it.name}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-center tabular-nums">{faNum(it.qty)}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-center">{it.unit || "—"}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-center tabular-nums">
                  {fmtMoney(it.unitPrice, currency)}
                </td>
                <td className="border border-gray-300 px-2 py-1.5 text-center tabular-nums">
                  {disc > 0 ? fmtMoney(disc, currency) : "—"}
                </td>
                <td className="border border-gray-300 px-2 py-1.5 text-center font-bold tabular-nums">
                  {fmtMoney(itemTotal(it), currency)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* جمع‌ها — سمت چپ برگه */}
      <div className="mt-4 flex justify-end">
        <div className="w-full max-w-xs space-y-1.5 text-xs">
          <TotalRow label="جمع اقلام" value={fmtMoney(t.itemsGross, currency)} />
          <TotalRow label="تخفیف اقلام" value={fmtMoney(t.itemsDiscount, currency)} />
          <TotalRow label="تخفیف فاکتور" value={fmtMoney(t.invoiceDiscount, currency)} />
          {t.pointsDiscount > 0 && (
            <TotalRow
              label={`تخفیف امتیاز باشگاه (${faNum(invoice.redeemedPoints ?? 0)} امتیاز)`}
              value={fmtMoney(t.pointsDiscount, currency)}
            />
          )}
          <TotalRow
            label={`مالیات${invoice.taxEnabled ? ` (${faNum(invoice.taxRate)}٪)` : ""}`}
            value={fmtMoney(t.tax, currency)}
          />
          <TotalRow label="هزینه ارسال" value={fmtMoney(t.shipping, currency)} />
          <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-[#0F8A6B]/40 bg-[#0F8A6B]/10 px-3 py-2 text-sm font-extrabold">
            <span>مبلغ قابل پرداخت</span>
            <span className="tabular-nums">{fmtMoney(t.total, currency)}</span>
          </div>
          {isSale && <TotalRow label="پرداخت‌شده" value={fmtMoney(paid, currency)} />}
          {isSale && <TotalRow label="مانده" value={fmtMoney(remaining, currency)} />}
          {isSale && stat && stat.points > 0 && (
            <TotalRow label="امتیاز کسب‌شده" value={`${faNum(stat.points)} امتیاز`} />
          )}
        </div>
      </div>

      {/* مبلغ به حروف */}
      <p className="mt-3 text-[11px] text-gray-600">
        مبلغ به حروف: {moneyToPersianWords(t.total, currency)} تمام
      </p>

      {/* پرداخت‌ها */}
      {invoice.payments.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 text-xs font-bold">پرداخت‌های ثبت‌شده</p>
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-gray-100">
                <th className={cn(TH, "text-center")}>روش</th>
                <th className={cn(TH, "text-center")}>مبلغ</th>
                <th className={cn(TH, "text-center")}>تاریخ</th>
                <th className={cn(TH, "text-right")}>توضیح</th>
              </tr>
            </thead>
            <tbody>
              {invoice.payments.map((p) => (
                <tr key={p.id}>
                  <td className="border border-gray-300 px-2 py-1 text-center">{PAY_METHOD_LABEL[p.method]}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center tabular-nums">
                    {fmtMoney(p.amount, currency)}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-center tabular-nums">{faDate(p.date)}</td>
                  <td className="border border-gray-300 px-2 py-1">{p.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* اطلاعات پرداخت فروشنده */}
      {hasPayInfo && (
        <div className="mt-4 rounded-lg border border-gray-200 p-3 text-[11px]">
          <p className="mb-1.5 font-bold">اطلاعات پرداخت فروشنده</p>
          <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-3">
            {profile.cardNumber && <InfoRow label="شماره کارت" value={profile.cardNumber} ltr />}
            {profile.sheba && <InfoRow label="شماره شبا" value={profile.sheba} ltr />}
            {profile.accountNumber && <InfoRow label="شماره حساب" value={profile.accountNumber} ltr />}
            {profile.bankName && <InfoRow label="نام بانک" value={profile.bankName} />}
            {profile.accountHolder && <InfoRow label="صاحب حساب" value={profile.accountHolder} />}
          </div>
        </div>
      )}

      {/* توضیحات */}
      {invoice.note && (
        <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-3 text-[11px] leading-relaxed">
          <span className="font-bold">توضیحات: </span>
          {invoice.note}
        </div>
      )}

      {/* پانوشت و مهر */}
      <div className="mt-6 flex items-end justify-between gap-4 border-t border-gray-200 pt-4 text-[11px]">
        <div className="min-w-0 space-y-1">
          <p className="font-bold text-gray-700">{profile.footerThanks || "با تشکر از اعتماد شما"}</p>
          <p className="text-gray-500">
            {profile.businessName || "فروش‌یار"}
            {profile.footerNote ? ` — ${profile.footerNote}` : ""}
          </p>
        </div>
        {(profile.stamp || profile.signature) && (
          <div className="flex shrink-0 items-center gap-4">
            {profile.stamp && <img src={profile.stamp} alt="مهر" className="h-20 w-20 object-contain" />}
            {profile.signature && <img src={profile.signature} alt="امضا" className="h-20 w-20 object-contain" />}
          </div>
        )}
      </div>
    </div>
  );
}
