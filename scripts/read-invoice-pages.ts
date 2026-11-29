import ZAI from 'z-ai-web-dev-sdk';

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;|&#8220;|&#8221;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

const pages = [
  { name: 'HESABIS-15-Iranian-apps', url: 'https://hesabis.ir/best-android-invoice-software' },
  { name: 'BILLDU-10-features', url: 'https://www.billdu.com/blog/invoicing-software-features' },
  { name: 'CAFEBAZAAR-chapfactor', url: 'https://cafebazaar.ir/app/ir.narmafzaryab.chapfactor' },
  { name: 'CAFEBAZAAR-factor-fida', url: 'https://cafebazaar.ir/app/com.MohammadHosseinShabani.factor' },
  { name: 'CAFEBAZAAR-moshtari-fori', url: 'https://cafebazaar.ir/app/com.moshtaribarghi.app' },
];

const zai = await ZAI.create();

for (const p of pages) {
  console.log('\n##################################################');
  console.log('PAGE: ' + p.name);
  console.log('##################################################');
  try {
    const res: any = await zai.functions.invoke('page_reader', { url: p.url });
    const html = res?.data?.html || res?.html || '';
    const text = htmlToText(html);
    console.log(text.slice(0, 5500));
  } catch (e) {
    console.log('READ ERROR: ' + e.message);
  }
}
