import ZAI from 'z-ai-web-dev-sdk';

const queries = [
  { q: 'invoice app features list for small business 2025', n: 8 },
  { q: 'best invoicing apps android features partial payments customer balance', n: 8 },
  { q: 'قابلیت های نرم افزار صدور فاکتور فروش اندروید', n: 8 },
  { q: 'برنامه موبایل مدیریت فاکتور مشتری پرداخت اقساط کافه بازار', n: 8 },
  { q: 'Invoice Simple app features list', n: 6 },
  { q: 'invoice app report customer outstanding balance unpaid invoices feature', n: 6 },
];

const zai = await ZAI.create();

for (const { q, n } of queries) {
  console.log('\n==================================================');
  console.log('QUERY: ' + q);
  console.log('==================================================');
  try {
    const res = await zai.functions.invoke('web_search', { query: q, num: n });
    for (const item of res) {
      console.log(`- [${item.rank}] ${item.name}  (${item.host_name})`);
      console.log(`  URL: ${item.url}`);
      console.log(`  ${(item.snippet || '').replace(/\s+/g, ' ').slice(0, 400)}`);
    }
  } catch (e) {
    console.log('SEARCH ERROR: ' + e.message);
  }
}
