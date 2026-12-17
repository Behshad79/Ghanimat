import { jdate, jday } from '@/shared/lib/fa'
import { downloadXlsx, type Sheet } from '@/shared/lib/xlsx'
import type { DB } from '@/shared/data/seed'
import { costOf, dealOf, myAccount, priceOf, stockOf, supplierProducts, type MySale, type PortalReq } from '@/shared/data/portal'
import { storeUrl } from '../admin/pages/_shared'
import { DUE, units } from './ui'

export const payState = (r: MySale, party: string) => { const due = r.due.filter((t) => t.to === party); return due.every((t) => t.state === 'payable') ? 'payable' : due.find((t) => t.state !== 'payable')?.state ?? 'payable' }
const title = (d: DB, id: string) => d.products.find((p) => p.id === id)?.title ?? id
const KIND: Record<PortalReq['kind'], string> = { price: 'قیمت', desc: 'توضیحات', specs: 'مشخصات فنی' }
const ST: Record<PortalReq['status'], string> = { pending: 'در انتظار تأیید', approved: 'تأیید و اعمال شد', applied: 'اعمال شد', rejected: 'رد شد' }

export function salesSheet(d: DB, party: string, L: MySale[], filters: string[] = []): Sheet {
  const deal = dealOf(d, party)
  return { name: 'فروش', meta: [`فروش کالاهای ${d.stock.parties.find((p) => p.id === party)?.name ?? ''} در غنیمت`, ...filters], total: [3, 5, 6, 7, 8, 9, 10, 11],
    head: ['ردیف', 'تاریخ', 'کالا', 'تعداد', 'قیمت واحد', 'مبلغ فروش', 'کسورات', 'قیمت خرید شما', 'سود قابل تقسیم', `سهم شما (${100 - deal.ourPct}٪)`, `سهم غنیمت (${deal.ourPct}٪)`, 'مبلغ متعلق به شما', 'وضعیت پرداخت'],
    rows: L.map((r, i) => [i + 1, jdate(r.x.at), title(d, r.x.productId), r.x.qty, r.x.price, r.gross, r.ded, r.costT, r.profit, r.mine, r.ours, r.payout, DUE[payState(r, party)]]) }
}

export function productsSheet(d: DB, party: string, sales: MySale[]): Sheet {
  const deal = dealOf(d, party)
  return { name: 'کالاها', meta: [`کالاهای ${d.stock.parties.find((p) => p.id === party)?.name ?? ''} روی سایت غنیمت`, `تاریخ گزارش: ${jday(Date.now())}`],
    head: ['ردیف', 'کالا', 'برند', 'کد کالا', 'وضعیت', 'قیمت در غنیمت', 'قیمت خرید شما', 'سود هر عدد', 'سهم شما از هر عدد', 'موجودی', 'فروخته‌شده', 'فروش ۳۰ روز', 'بازدید', 'امتیاز', 'پیوند صفحهٔ کالا'], total: [9, 10, 11],
    rows: supplierProducts(d, party).map((p, i) => { const pr = priceOf(p); const c = costOf(d, party, p.id); const st = stockOf(d, party, p.id); const L = sales.filter((r) => r.x.productId === p.id)
      return [i + 1, p.title, p.brand, p.code, p.status !== 'product.published' ? 'منتشر نشده' : st > 0 ? 'روی سایت' : 'ناموجود', pr, c, pr - c, Math.round(((pr - c) * (100 - deal.ourPct)) / 100), st, units(L), units(L.filter((r) => Date.now() - +new Date(r.x.at) < 30 * 864e5)), p.views, p.rating, storeUrl(p)] }) }
}

export function moneySheets(d: DB, party: string): Sheet[] {
  const acc = myAccount(d, party); const name = d.stock.parties.find((p) => p.id === party)?.name ?? ''
  return [
    { name: 'پرداختی‌ها', meta: [`صورت‌حساب ${name} با غنیمت · ${jday(Date.now())}`, `طلب کل: ${acc.total.toLocaleString('en-US')} تومان · قابل پرداخت الان: ${Math.max(0, acc.payable).toLocaleString('en-US')} تومان`], total: [3],
      head: ['ردیف', 'تاریخ', 'شرح', 'مبلغ (تومان)', 'شمارهٔ پیگیری'], rows: acc.paid.map((t, i) => [i + 1, jdate(t.at), `${t.sign > 0 ? 'پرداخت غنیمت به شما' : 'پرداخت شما به غنیمت'}${t.note ? ` · ${t.note}` : ''}`, t.sign * t.amount, t.ref]) },
    { name: 'پرداخت‌های آینده', meta: ['مبالغی که پس از رسیدن پول و پایان مهلت مرجوعی قابل پرداخت می‌شوند'], total: [2],
      head: ['ردیف', 'زمان', 'مبلغ (تومان)', 'توضیح'], rows: acc.later.map((l, i) => [i + 1, l.at.includes('-') ? jday(l.at) : l.at, l.amount, l.why]) },
  ]
}

export function reqsSheet(d: DB, reqs: PortalReq[]): Sheet {
  const show = (r: PortalReq, v: PortalReq['before']) => r.kind === 'price' ? (v.price ?? '') : r.kind === 'specs' ? Object.entries(v.specs ?? {}).map(([k, x]) => `${k}: ${x}`).join(' | ') : v.short ?? ''
  return { name: 'درخواست‌ها', head: ['ردیف', 'تاریخ', 'کالا', 'نوع', 'پیش از تغییر', 'پس از تغییر', 'وضعیت', 'توضیح شما', 'پاسخ غنیمت'],
    rows: reqs.map((r, i) => [i + 1, jdate(r.at), title(d, r.productId), KIND[r.kind], show(r, r.before), show(r, r.after), ST[r.status], r.note ?? '', r.why ?? '']) }
}

export const save = (name: string, sheets: Sheet[]) => downloadXlsx(`${name}-${jday(Date.now()).replace(/\//g, '-')}`, sheets)
