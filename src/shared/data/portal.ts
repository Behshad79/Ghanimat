// پرتال اختصاصی شریک تأمین‌کننده (مثل یوسف): ورود با نام کاربری و رمز، فقط دادهٔ کالاهای خودش.
// هر محاسبه‌ای که اینجاست از فروش‌هایی شروع می‌شود که مالکشان همین شریک است؛ هیچ دادهٔ دیگری از غنیمت (مشتری، کالای دیگر، فروش دیگر، هزینه‌های غنیمت) به پرتال نمی‌رسد.
// نکتهٔ توسعه: در نسخهٔ واقعی همین محدودسازی باید در API و با توکن جدای پرتال انجام شود، نه فقط در رابط کاربری.
import type { DB, Product } from './seed'
import { split, type StockSale } from './stock'
import { payoutBetween, tranches, type Tranche } from './payout'

/** سطح دسترسی ویرایش در پرتال: بسته، با تأیید غنیمت، یا مستقیم */
export type PortalPerm = 'none' | 'approve' | 'direct'
export type PortalCfg = {
  on: boolean; username: string; passHash: string
  price: PortalPerm; desc: PortalPerm
  /** مشخصات فنی فقط با تأیید غنیمت اعمال می‌شود */
  specs?: 'none' | 'approve'
  /** کف قیمت: حداقل درصد بالای قیمت خرید شریک */
  floorPct: number
  createdAt?: string; passAt?: string; lastLogin?: string
}
export type PortalReq = {
  id: string; party: string; productId: string; kind: 'price' | 'desc' | 'specs'
  before: { price?: number; short?: string; long?: string; specs?: Record<string, string> }; after: { price?: number; short?: string; long?: string; specs?: Record<string, string> }
  note?: string; at: string; by: string
  status: 'pending' | 'approved' | 'rejected' | 'applied'; decidedBy?: string; decidedAt?: string; why?: string
}

export const PERM_LABEL: Record<PortalPerm, string> = { none: 'بسته', approve: 'با تأیید غنیمت', direct: 'مستقیم' }
export const DEFAULT_PORTAL: Omit<PortalCfg, 'username' | 'passHash'> = { on: true, price: 'approve', desc: 'approve', specs: 'approve', floorPct: 10 }

/** درهم‌سازی رمز (SHA-256 با نمک ثابت پرتال). در نسخهٔ واقعی: Argon2 یا bcrypt سمت سرور. */
export async function hashPass(username: string, pass: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`ghanimat-portal:${username.trim().toLowerCase()}:${pass}`))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
/** رمز تصادفی خوانا (بدون حروف هم‌شکل) */
export function genPass() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ', a = 'abcdefghjkmnpqrstuvwxyz', n = '23456789', sy = '@#$%'
  const pick = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length]
  return pick(A) + Array.from({ length: 5 }, () => pick(a)).join('') + pick(sy) + Array.from({ length: 4 }, () => pick(n)).join('')
}
export const passWeak = (p: string) => p.length < 8 ? 'دست‌کم ۸ نویسه' : !/[A-Za-z]/.test(p) || !/\d/.test(p) ? 'ترکیب حرف و عدد' : ''

/** کالاهای این شریک: هر کالایی که موجودی یا فروشی از او دارد یا مالکش اوست */
export function supplierProducts(d: DB, party: string): Product[] {
  const ids = new Set([...d.stock.lots.filter((l) => l.owner === party).map((l) => l.productId), ...d.stock.sales.filter((x) => x.owner === party).map((x) => x.productId)])
  return d.products.filter((p) => ids.has(p.id) || p.owner === party)
}
const alive = (exp?: string) => !exp || +new Date(exp) > Date.now()
/** موجودی قابل فروش این شریک از یک کالا (بدون محمولهٔ منقضی یا نگه‌داشته) */
export const stockOf = (d: DB, party: string, pid: string) => d.stock.lots.filter((l) => l.owner === party && l.productId === pid && alive(l.expiry) && !l.hold).reduce((a, l) => a + l.qty, 0)
/** قیمت خرید فعلی: آخرین ورود همین شریک */
export const costOf = (d: DB, party: string, pid: string) => [...d.stock.lots].filter((l) => l.owner === party && l.productId === pid).sort((a, b) => b.at.localeCompare(a.at))[0]?.cost ?? 0
export const priceOf = (p: Product) => p.price ?? p.priceNew
/** کف قیمت مجاز برای شریک */
export const floorOf = (d: DB, party: string, pid: string) => { const c = costOf(d, party, pid); const pct = partyOf(d, party)?.portal?.floorPct ?? 0; return Math.ceil((c * (1 + pct / 100)) / 1000) * 1000 }
export const partyOf = (d: DB, id: string) => d.stock.parties.find((p) => p.id === id)
/** قرارداد سهم این شریک با سایت غنیمت */
export const dealOf = (d: DB, party: string) => { const self = d.stock.parties.find((p) => p.kind === 'self')?.id ?? 'gh'; const a = d.stock.agreements.find((x) => x.owner === party && x.seller === self); return { self, model: a?.model ?? 'profit_share', ourPct: a?.model === 'fixed_price' ? 100 : a?.sellerPct ?? 0, note: a?.note } }

export type MySale = { x: StockSale; gross: number; ded: number; costT: number; profit: number; mine: number; ours: number; handling: number; payout: number; due: Tranche[] }
/** فروش‌های کالای این شریک با سهم او؛ فقط ارقامی که به خود او مربوط است */
export function mySales(d: DB, party: string): MySale[] {
  return d.stock.sales.filter((x) => x.owner === party).map((x) => {
    const b = split(d.stock, x)
    return { x, gross: b.gross, ded: b.gross - b.costT - b.profit, costT: b.costT, profit: b.profit, mine: b.ownerProfit, ours: b.profit - b.ownerProfit - b.handling, handling: b.handling, payout: b.ownerTotal, due: tranches(d, x).filter((t) => t.to === party || t.from === party) }
  }).sort((a, b) => b.x.at.localeCompare(a.x.at))
}
/** حساب کل شریک با غنیمت: همهٔ طرف‌های داخلی غنیمت یکی دیده می‌شوند */
export function myAccount(d: DB, party: string) {
  const others = d.stock.parties.filter((p) => p.id !== party).map((p) => p.id)
  const per = others.map((o) => payoutBetween(d, o, party))
  const total = per.reduce((a, r) => a + r.total, 0); const payable = per.reduce((a, r) => a + r.payable, 0)
  const later = new Map<string, { amount: number; why: Set<string> }>()
  per.flatMap((r) => r.later).forEach((l) => { const c = later.get(l.at) ?? { amount: 0, why: new Set<string>() }; c.amount += l.amount; l.why.split('، ').forEach((w) => c.why.add(w.split(':')[0].trim())); later.set(l.at, c) })
  const paid = d.stock.settlements.filter((t) => t.to === party || t.from === party).map((t) => ({ ...t, sign: t.to === party ? 1 : -1 })).sort((a, b) => b.at.localeCompare(a.at))
  return { total, payable, later: [...later].map(([at, v]) => ({ at, amount: v.amount, why: at.includes('-') ? `پرداخت مشتری: ${[...v.why].join('، ')}` : 'سفارش هنوز به مشتری تحویل نشده؛ تاریخ پس از تحویل و پایان مهلت مرجوعی مشخص می‌شود.' })).filter((l) => l.amount).sort((a, b) => a.at.localeCompare(b.at)), paid, paidSum: paid.reduce((a, t) => a + t.sign * t.amount, 0) }
}

/** اعمال قیمت تازه روی کالا و ثبت در تاریخچهٔ قیمت */
export function applyPrice(x: DB, pid: string, price: number, by: string) {
  const p = x.products.find((q) => q.id === pid); if (!p) return
  p.price = price; p.priceNew = price
  x.priceLog.push({ pid, at: new Date().toISOString(), price, by })
}
export function applyDesc(x: DB, pid: string, v: { short?: string; long?: string; specs?: Record<string, string> }) {
  const p = x.products.find((q) => q.id === pid); if (!p) return
  if (v.short !== undefined) p.short = v.short
  if (v.long !== undefined) p.long = v.long
  if (v.specs !== undefined) p.specs = { ...v.specs }
}
/** تفاوت دو جدول مشخصات برای نمایش در صف تأیید */
export function specDiff(a: Record<string, string> = {}, b: Record<string, string> = {}) {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]
  return keys.map((k) => ({ k, from: a[k], to: b[k], kind: a[k] === undefined ? 'add' as const : b[k] === undefined ? 'del' as const : a[k] !== b[k] ? 'chg' as const : 'same' as const })).filter((r) => r.kind !== 'same')
}
