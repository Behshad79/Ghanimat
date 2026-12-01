// ورود بار و حواله: محمولهٔ خرید (یاسین از عراق، بهشاد از یوسف یا هر تأمین‌کننده) با تنوع، مالک، تقسیم بین انبارها، بها و قیمت پیشنهادی؛
// برچسب مالک‌دار از همان لحظهٔ ثبت؛ حوالهٔ بین انبارها با چک‌لیست اسکن؛ و ابزار تشخیص «این کالا باید دست چه کسی باشد».
import type { DB } from './seed'
import { labelCode, scanLookup, type StockDB } from './stock'
import type { Alloc, Fund, FundAdj, InBatch, InItem, InVariant } from './incoming'

export const CURRENCIES = ['دلار', 'درهم', 'دینار', 'یوان', 'یورو', 'لیر', 'تومان'] as const
export const BUY_SOURCES = ['آمازون', 'نون (Noon)', 'بازار اربیل', 'بازار سلیمانیه', 'علی‌بابا / ۱۶۸۸ (چین)', 'بازار گوانگژو', 'بازار ییوو', 'کارخانه در چین', 'فروشگاه رسمی', 'عمده‌فروش', 'یوسف', 'سایر'] as const

export type ManifestLine = {
  key: string; owner: string; code: string; title: string; vname?: string; qty: number; packed: number; received: number
  productId?: string; variationId?: string; batchId?: string; itemId?: string; variantId?: string
}
export type ManifestIssue = { at: string; by: string; code: string; kind: 'wrong' | 'extra' | 'unknown' | 'missing' | 'damaged' | 'short'; note?: string }
export type Manifest = {
  id: string; from: string; to: string; status: 'draft' | 'packing' | 'sent' | 'received' | 'partial' | 'cancelled'
  createdAt: string; by: string; batchId?: string; note?: string; reason?: string; carrier?: string; tracking?: string
  sentAt?: string; sentBy?: string; arrivedAt?: string; arrivedBy?: string; receivedAt?: string; receivedBy?: string
  lines: ManifestLine[]; issues: ManifestIssue[]; events: { at: string; by: string; text: string }[]
}
export const MANIFEST_STATUS: Record<Manifest['status'], { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'purple' }> = {
  draft: { label: 'پیش‌نویس', tone: 'neutral' }, packing: { label: 'در حال جمع‌آوری با اسکن', tone: 'info' }, sent: { label: 'ارسال شد، در راه', tone: 'purple' },
  received: { label: 'تحویل کامل', tone: 'success' }, partial: { label: 'تحویل با مغایرت', tone: 'warning' }, cancelled: { label: 'لغو شد', tone: 'danger' },
}

/** مرحلهٔ دیداری حواله برای رنگ کارت: در مبدأ، در راه، رسیده و منتظر اسکن نهایی، تمام‌شده، با مغایرت، لغو */
export type ManifestPhase = 'origin' | 'transit' | 'arrived' | 'done' | 'issue' | 'cancel'
export function manifestPhase(m: Manifest): ManifestPhase {
  if (m.status === 'cancelled') return 'cancel'; if (m.status === 'received') return 'done'; if (m.status === 'partial') return 'issue'
  if (m.status === 'sent') return m.arrivedAt || m.lines.some((l) => l.received > 0) ? 'arrived' : 'transit'
  return 'origin'
}
export const PHASE: Record<ManifestPhase, { label: string; cls: string }> = {
  origin: { label: 'در مبدأ · جمع‌آوری', cls: 'ph-origin' }, transit: { label: 'در راه', cls: 'ph-transit' }, arrived: { label: 'رسیده · منتظر اسکن نهایی', cls: 'ph-arrived' },
  done: { label: 'تحویل کامل', cls: 'ph-done' }, issue: { label: 'تحویل با مغایرت', cls: 'ph-issue' }, cancel: { label: 'لغو شد', cls: 'ph-cancel' },
}
/** پسوند تنوع روی برچسب: V1، V2 … (بعد از ساخت صفحه، همین پسوند روی تنوع کالا می‌نشیند تا برچسب‌ها عوض نشوند) */
export const varSuffix = (i: number) => `V${i + 1}`
/** کد برچسب یک قلم یا تنوع محموله، پیش از آنکه صفحهٔ کالا ساخته شده باشد */
export function itemLabel(s: StockDB, it: InItem, v?: InVariant | null, owner?: string) {
  return labelCode(s, owner ?? it.owner ?? allocOf(it, v)[0]?.owner ?? 'gh', { id: it.id, code: it.code }, v ? { suffix: v.suffix } : null)
}
/** سهم مالک‌ها و انبارهای یک تنوع (یا کالای بی‌تنوع). برای داده‌های قدیمی از «تقسیم انبار + مالک کالا» ساخته می‌شود */
export function allocOf(it: InItem, v?: InVariant | null): Alloc[] {
  const A = v ? v.alloc : it.alloc; if (A?.length) return A.filter((a) => a.qty > 0)
  const sp = (v ? v.split : it.split) ?? {}; const own = it.owner ?? 'gh'
  const L = Object.entries(sp).filter(([, q]) => q > 0).map(([wh, qty]) => ({ owner: own, wh, qty }))
  const total = v ? v.qty : it.qty; const placed = L.reduce((a, x) => a + x.qty, 0)
  return placed ? L : total ? [{ owner: own, wh: '', qty: total }] : []
}
export const allocQty = (A: Alloc[]) => A.reduce((a, x) => a + (x.qty || 0), 0)
/** مالک‌های یک تنوع یا کل کالا */
export const ownersOf = (it: InItem, v?: InVariant | null) => [...new Set((v !== undefined ? allocOf(it, v) : (it.variants?.length ? it.variants.flatMap((x) => allocOf(it, x)) : allocOf(it))).map((a) => a.owner))]
/** تعداد کل و تقسیم انبار هر قلم (با تنوع یا بدون تنوع) */
export const itemQty = (it: InItem) => (it.variants?.length ? it.variants.reduce((a, v) => a + allocQty(allocOf(it, v)), 0) : allocQty(allocOf(it)) || it.qty)
export function itemSplit(it: InItem, owner?: string): Record<string, number> {
  const out: Record<string, number> = {}
  ;(it.variants?.length ? it.variants.flatMap((v) => allocOf(it, v)) : allocOf(it)).filter((a) => a.wh && (!owner || a.owner === owner)).forEach((a) => { out[a.wh] = (out[a.wh] ?? 0) + a.qty })
  return out
}
/** خط‌های برچسب یک قلم: هر تنوع × هر مالک یک کد جدا دارد (پیشوند کد، مالک را نشان می‌دهد) */
export function labelLines(s: StockDB, it: InItem) {
  return (it.variants?.length ? it.variants : [null]).flatMap((v) => { const A = allocOf(it, v); return [...new Set(A.map((a) => a.owner))].map((owner) => { const mine = A.filter((a) => a.owner === owner); const split: Record<string, number> = {}; mine.forEach((a) => { if (a.wh) split[a.wh] = (split[a.wh] ?? 0) + a.qty })
    return { v, owner, code: itemLabel(s, it, v, owner), qty: allocQty(mine), split } }) })
}
/** بهای تومانی هر عدد: بهای ارزی × نرخ + سهم هزینهٔ حمل، گمرک و سایر به نسبت ارزش */
export function landed(b: InBatch, it: InItem) {
  const rate = b.currency === 'تومان' ? 1 : b.rate || 0
  const base = (it.unitCost ?? 0) * rate
  const total = b.items.reduce((a, x) => a + (x.unitCost ?? 0) * rate * itemQty(x), 0)
  const extra = (b.freight ?? 0) + (b.customs ?? 0) + (b.other ?? 0)
  const share = total > 0 ? (base / total) * extra : 0
  return { base: Math.round(base), unit: Math.round(base + share), share: Math.round(share) }
}

/** هر کدی که اسکن شود: کالای ساخته‌شده (با برچسب مالک‌دار) یا قلم محموله‌ای که هنوز صفحه ندارد */
export type Resolved = { owner: string; code: string; title: string; vname?: string; productId?: string; variationId?: string; batchId?: string; itemId?: string; variantId?: string; split?: Record<string, number>; image?: string }
export function resolveCode(d: DB, raw: string): Resolved | null {
  const code = raw.trim().toUpperCase(); if (!code) return null
  for (const b of d.incoming) for (const it of b.items) for (const ln of labelLines(d.stock, it)) if (ln.code.toUpperCase() === code) {
    const p = it.productId ? d.products.find((x) => x.id === it.productId) : undefined
    const vid = ln.v ? p?.variations?.find((x) => x.suffix === ln.v!.suffix)?.id : undefined
    return { owner: ln.owner, code, title: p?.title ?? it.name, vname: ln.v?.label, productId: p?.id, variationId: vid, batchId: b.id, itemId: it.id, variantId: ln.v?.id, split: ln.split, image: p?.image || it.photos?.[0] }
  }
  const r = scanLookup(d.stock, d.products, code)
  if (r) { const p = d.products.find((x) => x.id === r.productId); const v = p?.variations?.find((x) => x.id === r.variationId); return { owner: r.owner, code, title: p?.title ?? r.productId, vname: v ? Object.values(v.opts).join(' · ') : undefined, productId: r.productId, variationId: r.variationId, image: p?.image } }
  return null
}

/** خلاصهٔ پیش‌فرض اقساط هر سرویس */
export type Bnpl = { provider: string; count: number; schedule: { due: string; amount: number; paid?: boolean }[]; model: 'after_delivery' | 'after_purchase' | 'per_installment'; fee: number; settleDays: number; note?: string; edited?: { at: string; by: string } }
export const BNPL_MODEL: Record<Bnpl['model'], string> = {
  after_delivery: 'تسویهٔ یک‌جا با ما بعد از تأیید تحویل (منهای کارمزد)',
  after_purchase: 'تسویهٔ یک‌جا با ما بعد از خرید (منهای کارمزد)',
  per_installment: 'واریز به ما هم‌زمان با پرداخت هر قسط مشتری',
}

/** دلیل‌های آماده برای اختلاف پول و کالا. «بدهی» یعنی خریدار باید این مبلغ را به صاحب پول برگرداند */
export const ADJ_KINDS: { k: string; debt?: boolean; refund?: boolean }[] = [
  { k: 'خرج سفر و اقامت' }, { k: 'کرایه و باربری در مبدأ' }, { k: 'کارمزد خرید یا صرافی' }, { k: 'پول برگشتی نقد', refund: true },
  { k: 'برداشت شخصی خریدار (بدهی)', debt: true }, { k: 'کالای خراب یا گم‌شده در مسیر' }, { k: 'سایر' },
]
export const isDebt = (a: FundAdj) => !!ADJ_KINDS.find((x) => x.k === a.kind)?.debt
/** ارزش کالای هر مالک در یک محموله: به ارز خرید و به تومان (با سهم حمل و گمرک) */
export function ownerValues(b: InBatch) {
  const out: Record<string, { qty: number; cur: number; toman: number; extra: number }> = {}
  b.items.forEach((it) => { const L = landed(b, it); (it.variants?.length ? it.variants : [null]).forEach((v) => allocOf(it, v).forEach((a) => {
    const o = (out[a.owner] ??= { qty: 0, cur: 0, toman: 0, extra: 0 }); o.qty += a.qty; o.cur += (it.unitCost ?? 0) * a.qty; o.toman += L.unit * a.qty; o.extra += L.share * a.qty })) })
  return out
}
/** مبلغ یک ردیف پول به ارز محموله: اگر ارزش فرق دارد، اول به تومان و بعد به ارز محموله تبدیل می‌شود */
export function fundIn(f: Fund, b: InBatch) { const bc = b.currency ?? 'تومان'; const fc = f.cur ?? bc; if (fc === bc) return f.amount
  const toman = f.amount * (fc === 'تومان' ? 1 : f.rate || 0); const br = bc === 'تومان' ? 1 : b.rate || 0; return br ? Math.round((toman / br) * 100) / 100 : 0 }
/** تطبیق پول و کالا برای هر نفر: پولی که داده − ارزش کالایی که مالکش است − هزینه‌ها و برگشتی‌های توضیح‌داده‌شده = مانده */
export type ReconRow = { party: string; paid: number; goods: number; explained: number; debt: number; diff: number; qty: number; toman: number; extra: number; ok: boolean }
export function fundRecon(b: InBatch): { rows: ReconRow[]; paid: number; goods: number; diff: number; ok: boolean; hasFunding: boolean } {
  const ov = ownerValues(b); const F = b.funding ?? []; const A = b.adjusts ?? []
  const ids = [...new Set([...Object.keys(ov), ...F.map((f) => f.party), ...A.map((a) => a.party)])]
  const rows = ids.map((party) => { const paid = F.filter((f) => f.party === party).reduce((x, f) => x + fundIn(f, b), 0); const goods = ov[party]?.cur ?? 0
    const explained = A.filter((a) => a.party === party).reduce((x, a) => x + a.amount, 0); const debt = A.filter((a) => a.party === party && isDebt(a)).reduce((x, a) => x + a.amount, 0)
    const diff = Math.round((paid - goods - explained) * 100) / 100; const tol = Math.max(1, paid * 0.002)
    return { party, paid, goods, explained, debt, diff, qty: ov[party]?.qty ?? 0, toman: ov[party]?.toman ?? 0, extra: ov[party]?.extra ?? 0, ok: Math.abs(diff) <= tol } })
  const paid = rows.reduce((x, r) => x + r.paid, 0); const goods = rows.reduce((x, r) => x + r.goods, 0)
  return { rows, paid, goods, diff: rows.reduce((x, r) => x + r.diff, 0), ok: rows.every((r) => r.ok), hasFunding: F.length > 0 }
}
