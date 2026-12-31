"use client";

/* فروش‌یار — سازنده مجموعه داده نمونه
   یک فروشگاه زنجیره‌ای کوچک با سابقه ۶ ماه: کالا، انبار، فاکتور، خرید،
   مرجوعی، انتقال، انبارگردانی، صندوق و باشگاه مشتریان — همه سازگار با هم */

import type { ProData } from "./store";
import {
  defaultProfile,
  type CashAccount,
  type CashTransaction,
  type Category,
  type CountSession,
  type Customer,
  type Invoice,
  type InvoiceItem,
  type PriceChange,
  type Product,
  type Profile,
  type Purchase,
  type PurchaseItem,
  type ReturnDoc,
  type StockMovement,
  type Supplier,
  type TransferDoc,
  type Warehouse,
} from "./types";

/* مولد تصادفی با بذر ثابت — تا داده‌های نمونه هر بار یکسان باشند */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(1388);
const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
const rint = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));

const DAY = 86400000;
const now = Date.now();
const at = (daysAgo: number, hour = 10) => {
  const d = new Date(now - daysAgo * DAY);
  d.setHours(hour, rint(0, 59), 0, 0);
  return d.getTime();
};

/* ---------------- پایه‌ها ---------------- */

const categories: Category[] = [
  { id: "cat1", name: "نوشیدنی", parentId: null, createdAt: at(180) },
  { id: "cat2", name: "لبنیات", parentId: null, createdAt: at(180) },
  { id: "cat3", name: "خواربار", parentId: null, createdAt: at(180) },
  { id: "cat4", name: "شویندگان و بهداشتی", parentId: null, createdAt: at(180) },
  { id: "cat5", name: "تنقلات", parentId: null, createdAt: at(180) },
  { id: "cat6", name: "کاغذی و مصرفی", parentId: null, createdAt: at(180) },
  { id: "cat7", name: "خدمات", parentId: null, createdAt: at(180) },
];

interface PSeed {
  id: string;
  name: string;
  code: string;
  categoryId: string;
  unit: string;
  purchase: number;
  sale: number;
  min: number;
  max: number;
  type?: "goods" | "service";
}

const productSeeds: PSeed[] = [
  { id: "p1", name: "نوشابه خانواده پپسی ۱.۵ لیتری", code: "6261001950", categoryId: "cat1", unit: "عدد", purchase: 38000, sale: 48000, min: 24, max: 300 },
  { id: "p2", name: "نوشیدنی انرژی‌زا ۲۵۰ میلی‌لیتری", code: "6261002155", categoryId: "cat1", unit: "عدد", purchase: 22000, sale: 32000, min: 30, max: 300 },
  { id: "p3", name: "شیر پرچرب پگاه ۱ لیتری", code: "6263000110", categoryId: "cat2", unit: "عدد", purchase: 32000, sale: 42000, min: 20, max: 200 },
  { id: "p4", name: "ماست موسیر علی‌آباد ۴۰۰ گرمی", code: "6263000240", categoryId: "cat2", unit: "عدد", purchase: 28000, sale: 38000, min: 0, max: 0 },
  { id: "p5", name: "پنیر لیقوان تبریز ۴۰۰ گرمی", code: "6263000420", categoryId: "cat2", unit: "عدد", purchase: 95000, sale: 128000, min: 10, max: 120 },
  { id: "p6", name: "برنج ایرانی هاشمی ۵ کیلویی", code: "6264000155", categoryId: "cat3", unit: "کیلوگرم", purchase: 480000, sale: 620000, min: 15, max: 150 },
  { id: "p7", name: "روغن سرخ‌کردنی قو ۱.۳۵ لیتری", code: "6265000240", categoryId: "cat3", unit: "عدد", purchase: 118000, sale: 149000, min: 12, max: 150 },
  { id: "p8", name: "چای کیسه‌ای گلستان ۱۰۰ عددی", code: "6265000785", categoryId: "cat3", unit: "بسته", purchase: 85000, sale: 115000, min: 0, max: 0 },
  { id: "p9", name: "رب گوجه‌فرنگی چین ۸۰۰ گرمی", code: "6266000430", categoryId: "cat3", unit: "عدد", purchase: 62000, sale: 85000, min: 10, max: 120 },
  { id: "p10", name: "مایع ظرفشویی ریکا ۳.۲ لیتری", code: "6267000315", categoryId: "cat4", unit: "عدد", purchase: 96000, sale: 132000, min: 8, max: 100 },
  { id: "p11", name: "پودر لباسشویی پرسیل ۳ کیلویی", code: "6267000560", categoryId: "cat4", unit: "عدد", purchase: 175000, sale: 229000, min: 8, max: 90 },
  { id: "p12", name: "شامپو کلیر ۴۰۰ میلی‌لیتری", code: "6267000822", categoryId: "cat4", unit: "عدد", purchase: 89000, sale: 119000, min: 8, max: 0 },
  { id: "p13", name: "بیسکویت ساقه لاوی ۶ بسته‌ای", code: "6268000174", categoryId: "cat5", unit: "بسته", purchase: 42000, sale: 58000, min: 20, max: 200 },
  { id: "p14", name: "دستمال کاغذی سایزا ۳۰۰ برگ", code: "6269000251", categoryId: "cat6", unit: "بسته", purchase: 38000, sale: 55000, min: 25, max: 200 },
  { id: "p15", name: "نصب و راه‌اندازی صندوق فروشگاهی", code: "SRV-001", categoryId: "cat7", unit: "خدمت", purchase: 0, sale: 350000, min: 0, max: 0, type: "service" },
];

const products: Product[] = productSeeds.map((s) => ({
  id: s.id,
  name: s.name,
  code: s.code,
  categoryId: s.categoryId,
  type: s.type ?? "goods",
  unit: s.unit,
  purchasePrice: s.purchase,
  salePrice: s.sale,
  minStock: s.min,
  maxStock: s.max,
  image: "",
  note: "",
  active: true,
  createdAt: at(180, 9),
}));

const customers: Customer[] = [
  { id: "c1", name: "سوپرمارکت آفتاب", phone: "09123334455", address: "تهران، خیابان ولیعصر، پلاک ۱۲۰", postalCode: "1968834211", sheba: "", nationalId: "", creditLimit: 3000000, redeemedPoints: 0, note: "خرید عمده هفتگی", createdAt: at(170) },
  { id: "c2", name: "کافه چلچراغ", phone: "09151112233", address: "تهران، بلوار کشاورز، پلاک ۸", postalCode: "", sheba: "", nationalId: "", creditLimit: 2000000, redeemedPoints: 0, note: "", createdAt: at(160) },
  { id: "c3", name: "فروشگاه زنجیره‌ای سپهر", phone: "09127778899", address: "کرج، مهرشهر، بلوار ارم", postalCode: "", sheba: "", nationalId: "14003567891", creditLimit: 5000000, redeemedPoints: 0, note: "شرکت رسمی — نیاز به فاکتور رسمی", createdAt: at(155) },
  { id: "c4", name: "آقای رضایی محمدی", phone: "09391234567", address: "", postalCode: "", sheba: "", nationalId: "", creditLimit: 0, redeemedPoints: 0, note: "", createdAt: at(140) },
  { id: "c5", name: "خانم مهسا کریمی", phone: "09104445566", address: "", postalCode: "", sheba: "", nationalId: "", creditLimit: 0, redeemedPoints: 0, note: "", createdAt: at(120) },
  { id: "c6", name: "رستوران بامداد", phone: "09122114566", address: "تهران، سعادت‌آباد، میدان کاج", postalCode: "", sheba: "", nationalId: "", creditLimit: 4000000, redeemedPoints: 0, note: "تحویل صبح‌ها", createdAt: at(110) },
  { id: "c7", name: "آقای حسین شریفی", phone: "09195678912", address: "", postalCode: "", sheba: "", nationalId: "", creditLimit: 0, redeemedPoints: 0, note: "", createdAt: at(90) },
  { id: "c8", name: "آشپزخانه صنعتی بهار", phone: "09132223344", address: "اصفهان، خیابان جی", postalCode: "", sheba: "", nationalId: "14003456712", creditLimit: 6000000, redeemedPoints: 0, note: "قرارداد ماهانه", createdAt: at(75) },
];

const suppliers: Supplier[] = [
  { id: "s1", name: "پخش سراسری کوثر", phone: "02144556677", address: "تهران، جاده مخصوص", sheba: "IR120170000000123456789001", note: "پیش‌فاکتور قبل از ارسال", createdAt: at(170) },
  { id: "s2", name: "شرکت لبنی پگاه", phone: "02188776655", address: "تهران، جاده لشگری", sheba: "IR580180000000987654321002", note: "", createdAt: at(168) },
  { id: "s3", name: "بازرگانی البرز کالا", phone: "03133445566", address: "اصفهان، خیابان مشتاق دوم", sheba: "", note: "", createdAt: at(150) },
];

const warehouses: Warehouse[] = [
  { id: "w1", name: "انبار اصلی", note: "مغازه مرکزی", isDefault: true, createdAt: at(180) },
  { id: "w2", name: "شعبه دوم — ولیعصر", note: "", isDefault: false, createdAt: at(100) },
];

const accounts: CashAccount[] = [
  { id: "acc1", name: "صندوق فروشگاه", type: "cash", bankName: "", cardNumber: "", accountNumber: "", sheba: "", note: "", createdAt: at(180) },
  { id: "acc2", name: "بانک ملت — جاری ۳۳۴۵", type: "bank", bankName: "ملت", cardNumber: "6104337822114455", accountNumber: "3345890211", sheba: "IR440120330000003345890211", note: "", createdAt: at(180) },
];

/* موجودی اولیه هر کالا در هر انبار */
const initialStock: { productId: string; warehouseId: string; qty: number }[] = [
  { productId: "p1", warehouseId: "w1", qty: 120 },
  { productId: "p2", warehouseId: "w1", qty: 150 },
  { productId: "p3", warehouseId: "w1", qty: 90 },
  { productId: "p4", warehouseId: "w1", qty: 80 },
  { productId: "p5", warehouseId: "w1", qty: 40 },
  { productId: "p6", warehouseId: "w1", qty: 60 },
  { productId: "p7", warehouseId: "w1", qty: 70 },
  { productId: "p8", warehouseId: "w1", qty: 50 },
  { productId: "p9", warehouseId: "w1", qty: 55 },
  { productId: "p10", warehouseId: "w1", qty: 45 },
  { productId: "p11", warehouseId: "w1", qty: 35 },
  { productId: "p12", warehouseId: "w1", qty: 60 },
  { productId: "p13", warehouseId: "w1", qty: 90 },
  { productId: "p14", warehouseId: "w1", qty: 100 },
  { productId: "p1", warehouseId: "w2", qty: 30 },
  { productId: "p3", warehouseId: "w2", qty: 20 },
  { productId: "p6", warehouseId: "w2", qty: 15 },
  { productId: "p13", warehouseId: "w2", qty: 25 },
  { productId: "p14", warehouseId: "w2", qty: 20 },
];

/* سقف فروش هر کالا — تا موجودی منفی نشود */
const sellCap: Record<string, number> = {
  p1: 55, p2: 65, p3: 55, p4: 35, p5: 14, p6: 22, p7: 28,
  p8: 26, p9: 22, p10: 18, p11: 12, p12: 60, p13: 55, p14: 78, p15: 6,
};
const soldCounter: Record<string, number> = {};

function takeQty(productId: string, want: number): number {
  const cap = sellCap[productId] ?? 20;
  const left = Math.max(0, cap - (soldCounter[productId] ?? 0));
  const q = Math.min(want, left);
  soldCounter[productId] = (soldCounter[productId] ?? 0) + q;
  return q;
}

const productOf = (id: string) => productSeeds.find((x) => x.id === id)!;
const customerOf = (id: string) => customers.find((x) => x.id === id)!;
const wName = (id: string) => warehouses.find((w) => w.id === id)?.name ?? "";

/* ---------------- ساخت فاکتور ---------------- */

let itemSeq = 0;
function makeItem(
  productId: string | null,
  name: string,
  qty: number,
  unitPrice: number,
  unit: string,
  discountType: "percent" | "amount" = "amount",
  discountValue = 0
): InvoiceItem {
  itemSeq += 1;
  const gross = Math.max(0, Math.round(qty * unitPrice));
  const disc =
    discountValue > 0
      ? discountType === "percent"
        ? Math.round((gross * Math.min(discountValue, 100)) / 100)
        : Math.min(discountValue, gross)
      : 0;
  return {
    id: `itm-${itemSeq}`,
    productId,
    name,
    qty,
    unit,
    unitPrice,
    discountType,
    discountValue,
    total: gross - disc,
  };
}

function makeInvoice(opts: {
  n: number;
  day: number;
  customerId: string | null;
  warehouseId: string;
  items: InvoiceItem[];
  payMethod?: "cash" | "card" | "transfer" | null;
  payRatio?: number; // نسبت پرداخت (۱ = کامل، ۰ = هیچ)
  tax?: boolean;
  ship?: number;
  invDiscount?: { type: "percent" | "amount"; value: number };
  quotation?: boolean;
  note?: string;
}): Invoice {
  const {
    n, day, customerId, warehouseId, items,
    payMethod = null, payRatio = 1, tax = false, ship = 0, invDiscount, quotation = false, note = "",
  } = opts;
  const c = customerId ? customerOf(customerId) : null;
  const subtotal = items.reduce((s, i) => s + i.total, 0);
  const invDisc = invDiscount
    ? invDiscount.type === "percent"
      ? Math.round((subtotal * invDiscount.value) / 100)
      : invDiscount.value
    : 0;
  const taxable = Math.max(0, subtotal - invDisc);
  const taxAmount = tax ? Math.round((taxable * 10) / 100) : 0;
  const total = taxable + taxAmount + ship;
  const date = at(day, rint(9, 20));
  let payments: Invoice["payments"] = [];
  if (!quotation && payMethod && payRatio > 0) {
    const amount = payRatio >= 1 ? total : Math.max(1000, Math.round((total * payRatio) / 1000) * 1000);
    if (payRatio >= 1 || amount > 0) {
      payments = [
        { id: `pay-${n}`, method: payMethod, amount, accountId: payMethod === "cash" ? "acc1" : "acc2", date, note: "" },
      ];
    }
  }
  return {
    id: `inv-${n}`,
    number: String(n),
    type: quotation ? "quotation" : "sale",
    customerId,
    customerName: c?.name ?? "مشتری متفرقه",
    customerPhone: c?.phone ?? "",
    customerAddress: c?.address ?? "",
    customerPostalCode: c?.postalCode ?? "",
    customerSheba: c?.sheba ?? "",
    warehouseId,
    items,
    discountType: invDiscount?.type ?? "amount",
    discountValue: invDiscount?.value ?? 0,
    taxEnabled: tax,
    taxRate: 10,
    shipping: ship,
    payments,
    issueDate: date,
    dueDate: !quotation && payRatio < 1 ? date + 30 * DAY : null,
    note,
    createdAt: date,
    updatedAt: date,
  };
}

function saleOutMovements(inv: Invoice): StockMovement[] {
  if (inv.type !== "sale") return [];
  return inv.items
    .filter((i) => i.productId && i.qty > 0)
    .map((i) => ({
      id: `mv-so-${i.id}`,
      productId: i.productId!,
      productName: i.name,
      warehouseId: inv.warehouseId,
      warehouseName: wName(inv.warehouseId),
      type: "sale_out" as const,
      qty: i.qty,
      signed: -i.qty,
      unitCost: 0,
      refType: "invoice" as const,
      refId: inv.id,
      refLabel: `فاکتور ${inv.number}`,
      note: "",
      createdAt: inv.issueDate,
    }));
}

/* ---------------- ۱) فاکتورهای مشخص روزهای اخیر ---------------- */

const explicitInvoices: Invoice[] = [
  makeInvoice({
    n: 128, day: 0, customerId: "c4", warehouseId: "w1", payMethod: "cash",
    items: [
      makeItem("p1", productOf("p1").name, takeQty("p1", 6), 48000, "عدد"),
      makeItem("p13", productOf("p13").name, takeQty("p13", 4), 58000, "بسته"),
    ],
  }),
  makeInvoice({
    n: 127, day: 0, customerId: "c3", warehouseId: "w1", payMethod: null, payRatio: 0, ship: 50000,
    items: [
      makeItem("p11", productOf("p11").name, takeQty("p11", 10), 229000, "عدد"),
      makeItem("p7", productOf("p7").name, takeQty("p7", 8), 149000, "عدد"),
    ],
    note: "تحویل پنجشنبه هفته بعد",
  }),
  makeInvoice({
    n: 126, day: 1, customerId: "c6", warehouseId: "w2", payMethod: "card",
    items: [
      makeItem("p3", productOf("p3").name, takeQty("p3", 12), 42000, "عدد"),
      makeItem("p4", productOf("p4").name, takeQty("p4", 6), 38000, "عدد"),
    ],
  }),
  makeInvoice({
    n: 125, day: 2, customerId: "c2", warehouseId: "w1", payMethod: "cash", payRatio: 0.5, tax: true,
    items: [
      makeItem("p6", productOf("p6").name, takeQty("p6", 2), 620000, "کیلوگرم"),
      makeItem("p8", productOf("p8").name, takeQty("p8", 2), 115000, "بسته"),
    ],
    note: "نیمه‌تسویه — بقیه تا آخر هفته",
  }),
  makeInvoice({
    n: 124, day: 3, customerId: "c3", warehouseId: "w1", payMethod: null, payRatio: 0, tax: true,
    items: [
      makeItem("p6", productOf("p6").name, takeQty("p6", 6), 620000, "کیلوگرم"),
      makeItem("p5", productOf("p5").name, takeQty("p5", 8), 128000, "عدد"),
    ],
  }),
  makeInvoice({
    n: 123, day: 4, customerId: "c1", warehouseId: "w1", payMethod: "transfer",
    items: [
      makeItem("p7", productOf("p7").name, takeQty("p7", 6), 149000, "عدد"),
      makeItem("p10", productOf("p10").name, takeQty("p10", 4), 132000, "عدد"),
      makeItem("p14", productOf("p14").name, takeQty("p14", 8), 55000, "بسته"),
    ],
    invDiscount: { type: "percent", value: 5 },
  }),
  makeInvoice({
    n: 122, day: 6, customerId: "c8", warehouseId: "w1", payMethod: "transfer",
    items: [
      makeItem("p6", productOf("p6").name, takeQty("p6", 8), 620000, "کیلوگرم"),
      makeItem("p15", productOf("p15").name, 1, 350000, "خدمت"),
    ],
  }),
  makeInvoice({
    n: 121, day: 8, customerId: "c5", warehouseId: "w1", payMethod: "cash",
    items: [
      makeItem("p12", productOf("p12").name, takeQty("p12", 2), 119000, "عدد"),
      makeItem("p14", productOf("p14").name, takeQty("p14", 3), 55000, "بسته"),
    ],
  }),
];

/* ---------------- ۲) فاکتورهای تصادفی ۶ ماه ---------------- */

const custIds = ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"];
const saleable = productSeeds.filter((p) => p.type !== "service").map((p) => p.id);

const randomInvoices: Invoice[] = [];
/* شماره‌گذاری از بعد از آخرین فاکتور مشخص — بدون تداخل */
let num = 128;
for (let day = 12; day <= 175 && randomInvoices.length < 20; day += 2) {
  if (rnd() < 0.28) continue;
  const cId = rnd() < 0.9 ? pick(custIds) : null;
  const warehouseId = rnd() < 0.85 ? "w1" : "w2";
  const itemCount = rint(1, 4);
  const items: InvoiceItem[] = [];
  const used = new Set<string>();
  for (let i = 0; i < itemCount; i++) {
    const pid = pick(saleable);
    if (used.has(pid) || (soldCounter[pid] ?? 0) >= (sellCap[pid] ?? 0)) continue;
    used.add(pid);
    const p = productOf(pid);
    const qty = takeQty(pid, rint(1, 6));
    if (qty <= 0) continue;
    const disc = rnd() < 0.25 ? { type: "percent" as const, value: rint(3, 10) } : { type: "amount" as const, value: 0 };
    items.push(makeItem(pid, p.name, qty, p.sale, p.unit, disc.type, disc.value));
  }
  if (items.length === 0) continue;
  num += 1;
  const method = pick(["cash", "cash", "card", "card", "transfer"] as const);
  const ratio = rnd() < 0.62 ? 1 : rnd() < 0.75 ? 0.5 : 0;
  const inv = makeInvoice({
    n: num, day, customerId: cId, warehouseId, items,
    payMethod: method,
    payRatio: ratio,
    tax: rnd() < 0.55,
    ship: rnd() < 0.2 ? pick([25000, 40000, 60000]) : 0,
    invDiscount: rnd() < 0.18 ? { type: "percent", value: rint(3, 8) } : undefined,
  });
  randomInvoices.push(inv);
}

/* دو پیش‌فاکتور — شماره‌ها ادامه فاکتورهای تصادفی */
const qBase = 128 + randomInvoices.length;
const quotations: Invoice[] = [
  makeInvoice({
    n: qBase + 1, day: 1, customerId: "c8", warehouseId: "w1", quotation: true,
    items: [
      makeItem("p6", productOf("p6").name, 10, 615000, "کیلوگرم"),
      makeItem("p7", productOf("p7").name, 12, 147000, "عدد"),
    ],
    invDiscount: { type: "percent", value: 4 },
    note: "معتبر تا ۱۰ روز",
  }),
  makeInvoice({
    n: qBase + 2, day: 3, customerId: "c2", warehouseId: "w1", quotation: true,
    items: [
      makeItem("p2", productOf("p2").name, 24, 31500, "عدد"),
      makeItem("p13", productOf("p13").name, 12, 57000, "بسته"),
    ],
    note: "بدون احتساب ارسال",
  }),
];

const invoices = [...explicitInvoices, ...randomInvoices, ...quotations].sort(
  (a, b) => b.issueDate - a.issueDate
);

/* ---------------- ۳) خریدها ---------------- */

function purchaseMovements(p: Purchase): StockMovement[] {
  return p.items
    .filter((i) => i.productId && i.qty > 0)
    .map((i) => ({
      id: `mv-pi-${i.id}`,
      productId: i.productId!,
      productName: i.name,
      warehouseId: p.warehouseId,
      warehouseName: wName(p.warehouseId),
      type: "purchase_in" as const,
      qty: i.qty,
      signed: i.qty,
      unitCost: i.unitCost,
      refType: "purchase" as const,
      refId: p.id,
      refLabel: `خرید ${p.number}`,
      note: "",
      createdAt: p.issueDate,
    }));
}

function makePurchase(opts: {
  n: number; day: number; supplierId: string;
  items: { productId: string; qty: number; cost?: number }[];
  payMethod?: "cash" | "card" | "transfer" | null;
  payRatio?: number;
  tax?: boolean;
  updateCost?: boolean;
  ship?: number;
}): Purchase {
  const { n, day, supplierId, items, payMethod = "transfer", payRatio = 1, tax = false, updateCost = true, ship = 0 } = opts;
  const sup = suppliers.find((s) => s.id === supplierId)!;
  const pItems: PurchaseItem[] = items.map((it, idx) => {
    const p = productOf(it.productId);
    const cost = it.cost ?? p.purchase;
    return {
      id: `pi-${n}-${idx}`,
      productId: it.productId,
      name: p.name,
      qty: it.qty,
      unit: p.unit,
      unitCost: cost,
      total: Math.round(it.qty * cost),
    };
  });
  const subtotal = pItems.reduce((s, i) => s + i.total, 0);
  const taxAmount = tax ? Math.round(subtotal * 0.1) : 0;
  const total = subtotal + taxAmount + ship;
  const date = at(day, rint(8, 17));
  const payments: Purchase["payments"] = [];
  if (payMethod && payRatio > 0) {
    const amount = payRatio >= 1 ? total : Math.max(1000, Math.round((total * payRatio) / 1000) * 1000);
    payments.push({ id: `ppay-${n}`, method: payMethod, amount, accountId: payMethod === "cash" ? "acc1" : "acc2", date, note: "" });
  }
  return {
    id: `pur-${n}`,
    number: String(n),
    supplierId,
    supplierName: sup.name,
    supplierPhone: sup.phone,
    warehouseId: "w1",
    items: pItems,
    discountType: "amount",
    discountValue: 0,
    taxEnabled: tax,
    taxRate: 10,
    shipping: ship,
    payments,
    issueDate: date,
    dueDate: payRatio < 1 ? date + 30 * DAY : null,
    note: "",
    updateCost,
    createdAt: date,
    updatedAt: date,
  };
}

const purchases: Purchase[] = [
  makePurchase({ n: 205, day: 20, supplierId: "s2", items: [{ productId: "p10", qty: 20 }, { productId: "p11", qty: 15 }], payRatio: 0.33 }),
  makePurchase({ n: 204, day: 30, supplierId: "s1", items: [{ productId: "p13", qty: 50 }, { productId: "p14", qty: 60 }], payMethod: "cash" }),
  makePurchase({ n: 203, day: 45, supplierId: "s3", items: [{ productId: "p6", qty: 30 }], tax: true, updateCost: false, payRatio: 1 }),
  makePurchase({ n: 202, day: 60, supplierId: "s2", items: [{ productId: "p3", qty: 50 }, { productId: "p4", qty: 30 }, { productId: "p5", qty: 20 }], payRatio: 0.46 }),
  makePurchase({ n: 201, day: 90, supplierId: "s1", items: [{ productId: "p1", qty: 60 }, { productId: "p2", qty: 80 }] }),
];

/* ---------------- ۴) مرجوعی ---------------- */

const invDay2 = explicitInvoices.find((i) => i.number === "125")!;
const invDay1 = explicitInvoices.find((i) => i.number === "126")!;

const returns: ReturnDoc[] = [
  {
    id: "ret1",
    number: "501",
    invoiceId: invDay2.id,
    invoiceNumber: invDay2.number,
    customerId: invDay2.customerId,
    customerName: invDay2.customerName,
    warehouseId: invDay2.warehouseId,
    items: [{ id: "ri1", productId: "p8", name: productOf("p8").name, qty: 1, unit: "بسته", unitPrice: 115000, total: 115000 }],
    total: 115000,
    reason: "customer",
    restock: true,
    refundMethod: "credit",
    refundAmount: 115000,
    note: "یک بسته اضافه آمده بود",
    createdAt: at(1, 14),
  },
  {
    id: "ret2",
    number: "502",
    invoiceId: invDay1.id,
    invoiceNumber: invDay1.number,
    customerId: invDay1.customerId,
    customerName: invDay1.customerName,
    warehouseId: invDay1.warehouseId,
    items: [{ id: "ri2", productId: "p3", name: productOf("p3").name, qty: 2, unit: "عدد", unitPrice: 42000, total: 84000 }],
    total: 84000,
    reason: "mismatch",
    restock: true,
    refundMethod: "cash",
    refundAmount: 84000,
    note: "تاریخ انقضا نزدیک",
    createdAt: at(0, 15),
  },
];

const returnMovements: StockMovement[] = returns.flatMap((r, idx) =>
  r.items
    .filter((i) => i.productId && r.restock)
    .map((i) => ({
      id: `mv-ret-${i.id}`,
      productId: i.productId!,
      productName: i.name,
      warehouseId: r.warehouseId,
      warehouseName: wName(r.warehouseId),
      type: (idx === 0 ? "return_in" : "return_in") as StockMovement["type"],
      qty: i.qty,
      signed: i.qty,
      unitCost: 0,
      refType: "return" as const,
      refId: r.id,
      refLabel: `مرجوعی ${r.number}`,
      note: "",
      createdAt: r.createdAt,
    }))
);

/* ---------------- ۵) انتقال بین انبارها ---------------- */

const transfer: TransferDoc = {
  id: "tr1",
  number: "601",
  fromWarehouseId: "w1",
  fromWarehouseName: wName("w1"),
  toWarehouseId: "w2",
  toWarehouseName: wName("w2"),
  items: [
    { id: "ti1", productId: "p1", productName: productOf("p1").name, qty: 10, unit: "عدد" },
    { id: "ti2", productId: "p13", productName: productOf("p13").name, qty: 10, unit: "بسته" },
    { id: "ti3", productId: "p14", productName: productOf("p14").name, qty: 5, unit: "بسته" },
  ],
  note: "تکمیل قفسه شعبه دو",
  createdAt: at(12, 11),
};

const transferMovements: StockMovement[] = transfer.items.flatMap((i) => {
  const base = {
    productId: i.productId,
    productName: i.productName,
    unitCost: 0,
    refType: "transfer" as const,
    refId: transfer.id,
    refLabel: `انتقال ${transfer.number}`,
    note: "",
    createdAt: transfer.createdAt,
  };
  return [
    { ...base, id: `mv-to-${i.id}`, warehouseId: "w1", warehouseName: wName("w1"), type: "transfer_out" as const, qty: i.qty, signed: -i.qty },
    { ...base, id: `mv-ti-${i.id}`, warehouseId: "w2", warehouseName: wName("w2"), type: "transfer_in" as const, qty: i.qty, signed: i.qty },
  ];
});

/* ---------------- ۶) انبارگردانی اعمال‌شده ---------------- */

const countSession: CountSession = {
  id: "cs1",
  warehouseId: "w2",
  warehouseName: wName("w2"),
  status: "applied",
  lines: [
    { productId: "p1", productName: productOf("p1").name, systemQty: 30, countedQty: 29 },
    { productId: "p3", productName: productOf("p3").name, systemQty: 20, countedQty: 22 },
  ],
  note: "شمارش پایان ماه",
  createdAt: at(10, 9),
  appliedAt: at(10, 18),
};

const countMovements: StockMovement[] = [
  { id: "mv-adj1", productId: "p1", productName: productOf("p1").name, warehouseId: "w2", warehouseName: wName("w2"), type: "adjust", qty: 1, signed: -1, unitCost: 0, refType: "adjust", refId: "cs1", refLabel: "انبارگردانی", note: "شمارش فیزیکی کمتر از سیستم", createdAt: at(10, 18) },
  { id: "mv-adj2", productId: "p3", productName: productOf("p3").name, warehouseId: "w2", warehouseName: wName("w2"), type: "adjust", qty: 2, signed: 2, unitCost: 32000, refType: "adjust", refId: "cs1", refLabel: "انبارگردانی", note: "شمارش فیزیکی بیشتر", createdAt: at(10, 18) },
  { id: "mv-man1", productId: "p12", productName: productOf("p12").name, warehouseId: "w1", warehouseName: wName("w1"), type: "manual_out", qty: 40, signed: -40, unitCost: 0, refType: "manual", refId: "", refLabel: "خروج دستی", note: "کالای آسیب‌دیده در جابه‌جایی — خروج از انبار", createdAt: at(5, 16) },
];

/* ---------------- ۷) گردش‌های انبار نهایی ---------------- */

const initialMovements: StockMovement[] = initialStock.map((s, idx) => ({
  id: `mv-init-${idx}`,
  productId: s.productId,
  productName: productOf(s.productId).name,
  warehouseId: s.warehouseId,
  warehouseName: wName(s.warehouseId),
  type: "initial" as const,
  qty: s.qty,
  signed: s.qty,
  unitCost: productOf(s.productId).purchase,
  refType: "initial" as const,
  refId: "",
  refLabel: "موجودی اولیه",
  note: "",
  createdAt: at(180, 9),
}));

const stockMovements: StockMovement[] = [
  ...initialMovements,
  ...invoices.flatMap(saleOutMovements),
  ...purchases.flatMap(purchaseMovements),
  ...returnMovements,
  ...transferMovements,
  ...countMovements,
].sort((a, b) => a.createdAt - b.createdAt);

/* ---------------- ۸) تراکنش‌های صندوق ---------------- */

const transactions: CashTransaction[] = [];
let txSeq = 0;
const addTx = (t: Omit<CashTransaction, "id" | "createdAt">) => {
  txSeq += 1;
  transactions.push({ id: `tx-${txSeq}`, createdAt: Date.now(), ...t });
};

/* سرمایه اولیه */
addTx({ accountId: "acc1", type: "in", amount: 60000000, category: "سرمایه اولیه", description: "آغاز کار فروشگاه", refType: "manual", refId: "", date: at(180, 9) });
addTx({ accountId: "acc2", type: "in", amount: 40000000, category: "سرمایه اولیه", description: "شارژ حساب جاری", refType: "manual", refId: "", date: at(180, 10) });

/* پرداخت‌های فاکتور فروش */
for (const inv of invoices) {
  for (const p of inv.payments) {
    if (p.amount <= 0) continue;
    addTx({
      accountId: p.accountId ?? "acc1",
      type: "in",
      amount: p.amount,
      category: "فروش",
      description: `دریافت فاکتور ${inv.number}`,
      refType: "invoice",
      refId: inv.id,
      date: p.date || inv.issueDate,
    });
  }
}

/* پرداخت‌های خرید */
for (const p of purchases) {
  for (const pay of p.payments) {
    if (pay.amount <= 0) continue;
    addTx({
      accountId: pay.accountId ?? "acc1",
      type: "out",
      amount: pay.amount,
      category: "خرید کالا",
      description: `پرداخت فاکتور خرید ${p.number}`,
      refType: "purchase",
      refId: p.id,
      date: pay.date || p.issueDate,
    });
  }
}

/* عودت نقدی مرجوعی */
addTx({ accountId: "acc1", type: "out", amount: 84000, category: "مرجوعی فروش", description: "عودت نقدی مرجوعی ۵۰۲", refType: "return", refId: "ret2", date: at(0, 15) });

/* هزینه‌های جاری */
const expenses: [number, string, number][] = [
  [60, "اجاره", 2500000],
  [30, "اجاره", 2500000],
  [65, "حقوق و دستمزد", 1800000],
  [35, "حقوق و دستمزد", 1800000],
  [55, "آب و برق و گاز", 450000],
  [25, "آب و برق و گاز", 520000],
  [50, "تلفن و اینترنت", 300000],
  [40, "حمل و نقل", 900000],
  [10, "لوازم اداری", 650000],
];
for (const [d, cat, amt] of expenses) {
  addTx({ accountId: "acc1", type: "out", amount: amt, category: cat, description: cat, refType: "manual", refId: "", date: at(d, 12) });
}

/* ---------------- ۹) تغییرات قیمت ---------------- */

const priceChanges: PriceChange[] = [
  { id: "pc1", productId: "p6", productName: productOf("p6").name, oldPrice: 560000, newPrice: 620000, kind: "sale", createdAt: at(45, 11) },
  { id: "pc2", productId: "p11", productName: productOf("p11").name, oldPrice: 165000, newPrice: 175000, kind: "purchase", createdAt: at(30, 12) },
  { id: "pc3", productId: "p1", productName: productOf("p1").name, oldPrice: 45000, newPrice: 48000, kind: "sale", createdAt: at(20, 10) },
  { id: "pc4", productId: "p5", productName: productOf("p5").name, oldPrice: 120000, newPrice: 128000, kind: "sale", createdAt: at(8, 13) },
];

/* ---------------- ساخت نهایی ---------------- */

export function buildDemoData(patch: Partial<Profile> = {}): ProData {
  const profile: Profile = {
    ...defaultProfile,
    businessPhone: "02133445566",
    businessAddress: "تهران، خیابان ولیعصر، پلاک ۱۸، فروشگاه مهر",
    taxEnabled: true,
    taxRate: 10,
    invoiceStart: 128 + randomInvoices.length + 3,
    purchaseStart: 206,
    loyaltyPer: 200000,
    footerThanks: "با تشکر از اعتماد شما — فروشگاه مهر",
    ...patch,
    onboarded: true,
  };
  return {
    profile,
    categories,
    products,
    customers,
    suppliers,
    warehouses,
    invoices,
    purchases,
    returns,
    transfers: [transfer],
    countSessions: [countSession],
    accounts,
    transactions,
    stockMovements,
    priceChanges,
    checks: [
      {
        id: "chk-demo-1",
        number: "1",
        kind: "received",
        amount: 2500000,
        checkNumber: "۱۰۲۳۴۵",
        bankName: "بانک ملت",
        issueDate: Date.now() - 5 * 86400000,
        dueDate: Date.now() + 20 * 86400000,
        partyName: customers[0]?.name ?? "مشتری نمونه",
        partyId: customers[0]?.id ?? null,
        accountId: accounts[0]?.id ?? null,
        status: "open",
        invoiceId: invoices[0]?.id ?? null,
        purchaseId: null,
        note: "چک دریافتی بابت فاکتور نمونه",
        clearedAt: null,
        createdAt: Date.now() - 5 * 86400000,
      },
      {
        id: "chk-demo-2",
        number: "2",
        kind: "paid",
        amount: 4800000,
        checkNumber: "۷۶۵۴۳۲",
        bankName: "بانک صادرات",
        issueDate: Date.now() - 10 * 86400000,
        dueDate: Date.now() + 12 * 86400000,
        partyName: suppliers[0]?.name ?? "تأمین‌کننده نمونه",
        partyId: suppliers[0]?.id ?? null,
        accountId: accounts[0]?.id ?? null,
        status: "open",
        invoiceId: null,
        purchaseId: purchases[0]?.id ?? null,
        note: "چک پرداختی به تأمین‌کننده",
        clearedAt: null,
        createdAt: Date.now() - 10 * 86400000,
      },
    ],
    installments: invoices[0]
      ? [
          {
            id: "inst-demo-1",
            number: "1",
            invoiceId: invoices[0].id,
            invoiceNumber: invoices[0].number,
            customerId: invoices[0].customerId,
            customerName: invoices[0].customerName,
            total: 6000000,
            count: 3,
            perAmount: 2000000,
            dueDates: [Date.now() + 10 * 86400000, Date.now() + 40 * 86400000, Date.now() + 70 * 86400000],
            paidAmount: 0,
            status: "open" as const,
            note: "توافق اقساط سه‌ماهه",
            createdAt: Date.now() - 86400000,
          },
        ]
      : [],
    users: [
      {
        id: "user-demo-owner",
        name: profile.name || "مدیر فروشگاه",
        role: "owner" as const,
        pin: "1234",
        permissions: ["products", "productDelete", "invoices", "invoiceVoid", "profitView", "purchases", "warehouse", "accounting", "checks", "reports", "customers", "users", "settings"],
        active: true,
        createdAt: Date.now(),
      },
    ],
    activityLog: [
      { id: "act-demo-1", at: Date.now() - 3600000, userName: profile.name || "مدیر فروشگاه", action: "راه‌اندازی داده نمایشی", detail: "حساب کاری نمونه فروشگاه مهر" },
    ],
  };
}
