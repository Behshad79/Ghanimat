// منطق غنی‌یاب: تشخیص کالا، پیدا کردن قیمت تنوع دقیق، بهای تمام‌شده تا انبار ایران، سود، سابقهٔ غنیمت و ارسال خرید به پنل
import type { DB } from '@/shared/data/seed'
import type { InItem } from '@/shared/data/incoming'
import { COND_FACTOR, GY_SAMPLES, type FxOffer, type GyCond, type GyLine, type GyRef, type GyScan, type GyTrip, type IrOffer } from '@/shared/data/ghaniyab'
import type { InVariant } from '@/shared/data/incoming'

const FA_D = '۰۱۲۳۴۵۶۷۸۹'; const AR_D = '٠١٢٣٤٥٦٧٨٩'
/** یکسان‌سازی متن برای جست‌وجو: ارقام فارسی، حروف کوچک، بی‌فاصله */
export const norm = (s: string) => s.toLowerCase().replace(/[۰-۹]/g, (c) => String(FA_D.indexOf(c))).replace(/[٠-٩]/g, (c) => String(AR_D.indexOf(c)))
  .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\-_‌.،,/()]+/g, '')

/** واژه‌های هم‌معنای مقدارهای تنوع، تا «2tb» یا «black» هم به «۲ ترابایت» و «مشکی» برسد */
const SYN: Record<string, string[]> = {
  'مشکی': ['black', 'blk', 'مشکی', 'سیاه'], 'نقره‌ای': ['silver', 'نقره', 'platinum'], 'سرمه‌ای': ['blue', 'midnightblue', 'سرمه'], 'آبی': ['blue', 'آبی'], 'قرمز': ['red', 'قرمز'], 'خاکی': ['camo', 'خاکی'],
  'گرافیتی': ['graphite', 'گرافیت', 'grey', 'gray'], 'طوسی روشن': ['palegray', 'palegrey', 'طوسی'], 'بژ': ['beige', 'بژ'], 'نیمه‌شب': ['midnight', 'نیمه شب'], 'بنفش': ['purple', 'بنفش'], 'نارنجی': ['orange', 'نارنجی'], 'استارلایت': ['starlight'],
  '۱ ترابایت': ['1tb', '1ترابایت', '1ترا'], '۲ ترابایت': ['2tb', '2ترابایت', '2ترا'], '۴ ترابایت': ['4tb', '4ترابایت', '4ترا'], '۱۶ گیگابایت': ['16gb', '16گیگ'], '۳۲ گیگابایت': ['32gb', '32گیگ'], '۵۱۲ گیگابایت': ['512gb', '512گیگ', '512'],
  'با تبلیغ': ['withads', 'باتبلیغ'], 'بدون تبلیغ': ['noads', 'adfree', 'بدونتبلیغ'], 'قهوه‌ای': ['brown', 'قهوه'], 'RGB': ['rgb'], 'سفید': ['white', 'سفید'], 'استاندارد': ['standard'], 'کریتور': ['creator'],
}
const valueHit = (value: string, t: string) => [value, ...(SYN[value] ?? [])].some((w) => t.includes(norm(w)))

export type Recog = { refId?: string; confidence: number; guesses: string[]; v: Record<string, string> }
/** تشخیص کالا از عکس، متن یا هر دو. نسخهٔ نمایشی: عکس نمونه دقیق شناخته می‌شود، متن با نام‌های مستعار تطبیق می‌خورد */
export function recognize(refs: GyRef[], input: { text?: string; sample?: string; photo?: string }): Recog {
  const t = norm(input.text ?? '')
  const scored = refs.map((r) => {
    let s = 0
    for (const a of [r.en, r.title, r.model, ...r.aliases]) { const n = norm(a); if (!n || !t) continue; if (t.includes(n)) s = Math.max(s, 0.62 + Math.min(n.length, 16) / 32); else if (n.includes(t) && t.length >= 3) s = Math.max(s, 0.45 + t.length / 60) }
    return { r, s }
  }).sort((a, b) => b.s - a.s)
  const sample = GY_SAMPLES.find((x) => x.key === input.sample)
  let ref: GyRef | undefined; let confidence = 0
  if (sample) { ref = refs.find((r) => r.id === sample.refId); confidence = t && scored[0]?.s > 0.5 && scored[0].r.id !== sample.refId ? 0.6 : 0.95 }
  else if (scored[0]?.s >= 0.5) { ref = scored[0].r; confidence = Math.min(0.98, scored[0].s + (input.photo ? 0.05 : 0)) }
  const guesses = (ref ? scored.filter((x) => x.r.id !== ref!.id && x.s > 0.2) : scored.filter((x) => x.s > 0)).slice(0, 3).map((x) => x.r.id)
  // عکس بدون متن و بدون تطبیق: مدل بینایی نسخهٔ نمایشی چند حدس می‌دهد و تأیید را از کاربر می‌خواهد
  if (!ref && input.photo) { const h = [...input.photo.slice(-64)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const ids = refs.map((r) => r.id); while (guesses.length < 3) { const id = ids[(h + guesses.length * 3) % ids.length]; if (!guesses.includes(id)) guesses.push(id); else break } }
  const v: Record<string, string> = {}
  if (ref) for (const ax of ref.axes) { const hit = ax.values.find((x) => t && valueHit(x, t)) ?? (sample?.refId === ref.id ? sample.v?.[ax.key] : undefined); if (hit) v[ax.key] = hit; else if (ax.values.length === 1) v[ax.key] = ax.values[0] }
  return { refId: ref?.id, confidence, guesses, v }
}

/** ویژگی‌هایی که قیمت را عوض می‌کنند (رم، حافظه، ظرفیت، نسخه…) */
export const pricedKeys = (ref?: GyRef) => (ref?.axes ?? []).filter((a) => a.priced).map((a) => a.key)
/** آیا آگهی‌ها این ویژگی را مشخص کرده‌اند؟ ویژگی تازه‌ای که خریدار افزوده تا جست‌وجوی بعدی در آگهی‌ها نیست */
export const axisHasData = (ref: GyRef, key: string) => ref.ir.some((o) => o.v[key]) || ref.fx.some((o) => o.v[key])
/** آیا آگهی همان تنوع انتخاب‌شده است؟ اگر نه، دلیل اختلاف. keys: فقط همین ویژگی‌ها مقایسه شوند */
export function variantDiff(sel: Record<string, string>, offer: Record<string, string>, keys?: string[]): string | null {
  const d = Object.entries(offer).filter(([k, x]) => (!keys || keys.includes(k)) && sel[k] && sel[k] !== x).map(([k, x]) => `${k} ${x} به‌جای ${sel[k]}`)
  return d.length ? d.join('، ') : null
}
/** اختلاف در ویژگی‌های بی‌اثر روی قیمت (مثلاً رنگ دیگر)؛ آگهی در محاسبه می‌ماند و فقط برچسب می‌خورد */
const altOf = (sel: Record<string, string>, offer: Record<string, string>, keys: string[]) => Object.entries(offer).filter(([k, x]) => !keys.includes(k) && sel[k] && sel[k] !== x).map(([k, x]) => `${k} ${x}`).join('، ') || null
export const vLabel = (v: Record<string, string>) => Object.values(v).filter(Boolean).join('، ')
const pick = (v: Record<string, string>, keys: string[]) => Object.fromEntries(Object.entries(v).filter(([k]) => keys.includes(k)))

/** متن جست‌وجو برای منابع: نام انگلیسی + ویژگی‌ها به انگلیسی (2tb، 16gb، black) */
const enTok = (val: string) => SYN[val]?.find((w) => /^[a-z0-9]+$/i.test(w)) ?? val
export const queryOf = (ref: GyRef, v: Record<string, string> = {}) => [ref.en, ...Object.values(v).filter(Boolean).map(enTok)].join(' ')
/** پیوند جست‌وجوی همان کالا و تنوع در هر منبع */
export function searchUrl(src: string, q: string, site?: string) {
  const e = encodeURIComponent
  switch (src) {
    case 'ترب': return `https://torob.com/search/?query=${e(q)}`
    case 'ایمالز': return `https://www.google.com/search?q=${e(`site:emalls.ir ${q}`)}`
    case 'گوگل': return `https://www.google.com/search?q=${e(site ? `site:${site} ${q}` : `${q} قیمت`)}`
    case 'آمازون': return `https://www.amazon.com/s?k=${e(q)}`
    case 'علی‌اکسپرس': return `https://www.aliexpress.com/wholesale?SearchText=${e(q)}`
    case 'ای‌بی': return `https://www.ebay.com/sch/i.html?_nkw=${e(q)}`
    case 'نون': return `https://www.noon.com/uae-en/search/?q=${e(q)}`
    case 'گوگل شاپینگ': return `https://www.google.com/search?tbm=shop&q=${e(q)}`
    default: return `https://www.google.com/search?q=${e(`${q} official store`)}`
  }
}
export const offerUrl = (ref: GyRef, o: { src: string; v: Record<string, string>; url?: string; site?: string }) => o.url ?? searchUrl(o.src, queryOf(ref, o.v), o.site)

/** قیمت هر ترکیب از ویژگی‌های مؤثر بر قیمت (مثلاً رم ۱۶/۳۲ × حافظه ۵۱۲/۱ترا)؛ ترکیبی که هیچ قیمتی ندارد هم می‌آید */
export function variantMatrix(trip: GyTrip, ref: GyRef) {
  const P = ref.axes.filter((a) => a.priced && axisHasData(ref, a.key)); if (!P.length) return []
  let combos: Record<string, string>[] = [{}]
  for (const a of P) combos = combos.flatMap((c) => a.values.map((x) => ({ ...c, [a.key]: x })))
  const hit = (o: { v: Record<string, string> }, c: Record<string, string>) => P.every((a) => o.v[a.key] === c[a.key])
  return combos.map((c) => {
    const ir = ref.ir.filter((o) => o.cond !== 'کارکرده' && hit(o, c)); const live = ir.filter((o) => o.inStock).map((o) => o.price)
    const fx = ref.fx.filter((o) => hit(o, c)).map((o) => (o.cur === 'دلار' ? o.price : (o.price * (trip.rates[o.cur] ?? 0)) / trip.rates['دلار']))
    return { v: c, label: Object.entries(c).map(([k, x]) => `${k} ${x}`).join('، '), irLow: live.length ? Math.min(...live) : 0, irCount: ir.length, fxLow: fx.length ? Math.min(...fx) : 0 }
  })
}
/** قیمت رنگ‌ها (و هر ویژگی بی‌اثر دیگر) برای همان ترکیب مؤثر انتخاب‌شده */
export function colorSpread(ref: GyRef, sel: Record<string, string>) {
  const pk = pricedKeys(ref)
  return ref.axes.filter((a) => !a.priced && a.values.length > 1).map((a) => ({ axis: a, items: a.values.map((x) => {
    const ir = ref.ir.filter((o) => o.cond !== 'کارکرده' && o.v[a.key] === x && !variantDiff(sel, o.v, pk)); const live = ir.filter((o) => o.inStock).map((o) => o.price)
    return { value: x, low: live.length ? Math.min(...live) : 0, count: ir.length }
  }) }))
}

/** ریز خرید یک استعلام؛ اگر ریز ثبت نشده، همان تنوع و تعداد استعلام */
export const buyLines = (s: Pick<GyScan, 'lines' | 'v' | 'qty' | 'boughtQty' | 'price'>): (GyLine & { price?: number })[] =>
  s.lines?.length ? s.lines.map((l) => ({ ...l, price: l.price ?? s.price })) : [{ v: s.v, qty: s.boughtQty ?? s.qty, price: s.price }]
/** خلاصهٔ ریز خرید: فقط ویژگی‌هایی که بین ردیف‌ها فرق دارند، مثل «۴ مشکی، ۲ آبی» */
export function linesLabel(lines: GyLine[], unit = 'عدد') {
  const keys = [...new Set(lines.flatMap((l) => Object.keys(l.v)))].filter((k) => new Set(lines.map((l) => l.v[k])).size > 1)
  const fa = (n: number) => String(n).replace(/\d/g, (c) => FA_D[+c])
  // مقدار عددی (رم ۱۶، حافظه ۱ ترا) با نام ویژگی می‌آید تا با تعداد قاطی نشود؛ رنگ‌ها کوتاه می‌مانند
  const part = (k: string, x?: string) => (x && /[0-9۰-۹]/.test(x) ? `${k} ${x}` : x ?? '')
  return lines.map((l) => { const p = keys.map((k) => part(k, l.v[k])).join('، '); return `${fa(l.qty)} ${!p ? unit : /[0-9۰-۹]/.test(p) ? `عدد ${p}` : p}` }).join('؛ ')
}
/** جمع خرید یک استعلام با همهٔ ردیف‌هایش */
export function scanTotals(trip: GyTrip, ref: GyRef, s: GyScan) {
  const rows = buyLines(s).map((l) => ({ l, an: analyze(trip, ref, { ...s, v: l.v, price: l.price, qty: l.qty }) }))
  return { rows, qty: rows.reduce((a, r) => a + r.l.qty, 0), local: rows.reduce((a, r) => a + (r.l.price ?? 0) * r.l.qty, 0), landed: rows.reduce((a, r) => a + r.an.landed * r.l.qty, 0), profit: rows.reduce((a, r) => a + r.an.profit * r.l.qty, 0), weight: rows.reduce((a, r) => a + r.an.w * r.l.qty, 0) }
}

export type Analysis = ReturnType<typeof analyze>
export const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const r1e4 = (n: number) => Math.round(n / 1e4) * 1e4

/** تحلیل کامل یک استعلام */
export function analyze(trip: GyTrip, ref: GyRef, scan: Pick<GyScan, 'v' | 'cond' | 'price' | 'qty' | 'weightKg'>) {
  const usedCond = scan.cond.startsWith('استوک')
  // ویژگی مؤثر بر قیمت باید یکی باشد؛ رنگ و ویژگی‌های بی‌اثر فقط برچسب می‌گیرند و آگهی می‌ماند
  const pk = pricedKeys(ref)
  const tag = (o: IrOffer) => ({ ...o, diff: variantDiff(scan.v, o.v, pk), alt: altOf(scan.v, o.v, pk) })
  const ir = ref.ir.map(tag)
  const exact = ir.filter((o) => !o.diff)
  const irNew = exact.filter((o) => o.cond !== 'کارکرده').sort((a, b) => a.price - b.price)
  const irUsed = exact.filter((o) => o.cond === 'کارکرده').sort((a, b) => a.price - b.price)
  const irMain = irNew.filter((o) => o.src !== 'گوگل')
  const irGoogle = irNew.filter((o) => o.src === 'گوگل')
  const excluded = ir.filter((o) => o.diff)
  const toToman = (o: FxOffer) => o.price * (trip.rates[o.cur] ?? 0)
  const fxAll = ref.fx.map((o) => ({ ...o, diff: variantDiff(scan.v, o.v, pk), alt: altOf(scan.v, o.v, pk), toman: toToman(o), usd: o.cur === 'دلار' ? o.price : toToman(o) / trip.rates['دلار'] }))
  const fxExact = fxAll.filter((o) => !o.diff).sort((a, b) => a.usd - b.usd)
  const fxExcluded = fxAll.filter((o) => o.diff)
  const inStockNew = irNew.filter((o) => o.inStock)
  const low = inStockNew[0]?.price ?? 0
  const mid = median(inStockNew.map((o) => o.price))
  // قیمت فروش پیشنهادی: کمی زیر ارزان‌ترین فروشندهٔ موجودِ همان تنوع؛ برای استوک، قیمت کارکردهٔ ایران یا ضریب وضعیت
  let sale = 0; let saleBasis = ''; let estimated = false
  if (usedCond && irUsed.length) { sale = r1e4(irUsed[0].price * (1 - trip.undercutPct / 100)); saleBasis = `کمی زیر ارزان‌ترین آگهی کارکردهٔ همین تنوع (${irUsed[0].shop})` }
  else if (low) { sale = r1e4(low * COND_FACTOR[scan.cond] * (1 - trip.undercutPct / 100)); saleBasis = scan.cond === 'آکبند' ? `${trip.undercutPct}٪ زیر ارزان‌ترین فروشندهٔ موجود (${inStockNew[0].shop})` : `قیمت نوی ایران × ضریب وضعیت «${scan.cond}»` }
  else if (fxExact[0]) { sale = r1e4(fxExact[0].usd * trip.rates['دلار'] * 1.3 * COND_FACTOR[scan.cond]); saleBasis = 'تخمینی: قیمت ایرانی همین تنوع پیدا نشد؛ ارزان‌ترین قیمت خارجی × ۱٫۳'; estimated = true }
  const rate = trip.rates[trip.currency] ?? 0
  const w = scan.weightKg ?? ref.weightKg
  const base = (scan.price ?? 0) * rate
  const freight = w * trip.freightPerKg
  const clearance = base * trip.clearancePct / 100
  const other = base * trip.otherPct / 100
  const landed = base + freight + clearance + other
  const fee = sale * trip.feePct / 100
  const profit = sale - landed - fee
  const margin = sale ? (profit / sale) * 100 : 0
  const roi = landed ? (profit / landed) * 100 : 0
  // بیشترین قیمتی که ارزش خرید دارد (برای چانه‌زنی): جایی که سود دقیقاً به هدف می‌رسد
  const k = 1 + (trip.clearancePct + trip.otherPct) / 100
  const maxBase = (sale * (1 - (trip.feePct + trip.targetPct) / 100) - freight) / k
  const maxLocal = rate ? Math.max(0, Math.floor(maxBase / rate / 1000) * 1000) : 0
  const verdict: 'buy' | 'careful' | 'skip' | 'unknown' = !sale ? 'unknown' : !scan.price ? 'unknown' : margin >= trip.targetPct ? 'buy' : margin >= trip.targetPct / 2 ? 'careful' : 'skip'
  return { ref, irMain, irGoogle, irUsed, excluded, fxExact, fxExcluded, low, mid, sale, saleBasis, estimated, rate, w, base, freight, clearance, other, landed, fee, profit, margin, roi, maxLocal, verdict, qty: scan.qty, totalProfit: profit * scan.qty, totalLanded: landed * scan.qty }
}
export const VERDICT = {
  buy: { label: 'بخرید', tone: 'success' as const, note: 'سود از هدف سفر بالاتر است' },
  careful: { label: 'با احتیاط', tone: 'warning' as const, note: 'سود هست، ولی کمتر از هدف' },
  skip: { label: 'نخرید', tone: 'danger' as const, note: 'سود کم یا منفی' },
  unknown: { label: 'قیمت لازم است', tone: 'neutral' as const, note: 'قیمت فروشنده را وارد کنید' },
}

/** سابقهٔ همین کالا در غنیمت: فروش، موجودی، خریدهای قبلی؛ مبلغ‌های قدیمی با دلار همان زمان به امروز برگردانده می‌شود */
export function history(d: DB, ref: GyRef, trip: GyTrip) {
  const nameHit = (s: string) => { const n = norm(s); return [ref.en, ref.model, ...ref.aliases.filter((a) => /[a-z]/i.test(a))].some((a) => norm(a).length >= 4 && n.includes(norm(a))) }
  const p = d.products.find((x) => x.id === ref.ghanimatId) ?? d.products.find((x) => nameHit(x.en))
  const pastUsd = d.storeCfg?.fx?.rates?.['دلار'] || 61500
  const lines = p ? d.orders.filter((o) => !['order.cancelled', 'order.awaiting_payment'].includes(o.status)).flatMap((o) => o.shipments.flatMap((s) => s.items.filter((i) => i.productId === p.id).map((i) => ({ at: o.createdAt, qty: i.qty, price: i.price, order: o.id })))) : []
  const sold = lines.reduce((a, l) => a + l.qty, 0)
  const revenue = lines.reduce((a, l) => a + l.qty * l.price, 0)
  const times = lines.map((l) => +new Date(l.at)).sort((a, b) => a - b)
  const days = times.length ? Math.max(1, Math.round((Date.now() - times[0]) / 864e5)) : 0
  const stock = p ? (p.qty ? p.qty.tehran + p.qty.mahabad : d.units.filter((u) => u.productId === p.id && ['unit.ready', 'unit.listed', 'unit.qc', 'unit.photo'].includes(u.status)).length) : 0
  const buys = d.incoming.flatMap((b) => b.items.filter((it) => (p && it.productId === p.id) || nameHit(it.name)).map((it) => {
    const rate = b.currency === 'تومان' ? 1 : b.rate || 0; const toman = (it.unitCost ?? 0) * rate
    const usd = b.currency === 'دلار' ? it.unitCost ?? 0 : toman / pastUsd
    return { batch: b.id, title: b.title, at: b.orderedAt, cur: b.currency ?? 'تومان', unitCost: it.unitCost ?? 0, toman, usd, today: usd * trip.rates['دلار'], qty: it.qty, supplier: b.supplier }
  }))
  const avgPrice = sold ? revenue / sold : p?.price ?? p?.priceNew ?? 0
  const toToday = (toman: number) => (toman / pastUsd) * trip.rates['دلار']
  return { p, sold, revenue, days, perMonth: days ? (sold / days) * 30 : 0, lastAt: times.length ? new Date(times[times.length - 1]).toISOString() : undefined, avgPrice, avgToday: toToday(avgPrice), stock, buys, pastUsd, cost: p?.cost, costToday: p?.cost ? toToday(p.cost) : 0 }
}

/** قیمت‌هایی که فروشنده‌های دیگرِ همین سفر برای همان کالا و همان تنوع داده‌اند */
export function tripQuotes(scans: GyScan[], scan: GyScan, ref?: GyRef) {
  const pk = ref ? pricedKeys(ref) : undefined
  return scans.filter((s) => s.tripId === scan.tripId && s.refId === scan.refId && !variantDiff(scan.v, s.v, pk) && s.price && s.vendorId).sort((a, b) => (a.price ?? 0) - (b.price ?? 0))
}

/** مسیر محموله در پنل بر اساس شهر سفر */
export const routeOf = (city: string) => /گوانگژو|ییوو|شنژن|چین/.test(city) ? 'چین → هوایی → فرودگاه امام' : /دبی|امارات/.test(city) ? 'دبی → بندر' : /سلیمانیه/.test(city) ? 'خرید مستقیم سلیمانیه' : 'خرید مستقیم اربیل'
export const sourceOf = (city: string) => /گوانگژو/.test(city) ? 'بازار گوانگژو' : /ییوو/.test(city) ? 'بازار ییوو' : /سلیمانیه/.test(city) ? 'بازار سلیمانیه' : /اربیل/.test(city) ? 'بازار اربیل' : 'سایر'

/** کد کالای تازه داخل mutate (همان قاعدهٔ takeCode: کد استفاده‌شده رد می‌شود) */
export function reserveCode(x: DB) {
  const f = x.codeFormat
  const used = new Set<string>([...x.products.map((p) => p.code), ...x.incoming.flatMap((b) => b.items.map((i) => i.code))].filter(Boolean).map((c) => String(c).replace(/\D/g, '').slice(-6)))
  let n = f.nextProduct; while (used.has(String(n).padStart(6, '0').slice(-6))) n++
  x.codeFormat.nextProduct = n + 1
  return `${f.product}${String(n).padStart(f.pDigits, '0')}`
}

/** خریدهای ارسال‌نشدهٔ یک سفر. هر قلم = کالا + ویژگی‌های مؤثر بر قیمت + وضعیت (کد جدا)؛
 *  رنگ‌ها و ویژگی‌های بی‌اثر، تنوع‌های همان قلم‌اند. یک قلم می‌تواند از چند فروشنده با قیمت‌های مختلف آمده باشد. */
export function pendingLines(x: DB, tripId: string) {
  const g = x.ghaniyab; const trip = g.trips.find((t) => t.id === tripId)!
  const bought = g.scans.filter((s) => s.tripId === tripId && s.decision === 'buy' && !s.sent && s.refId)
  const units = bought.flatMap((s) => buyLines(s).filter((l) => l.qty > 0).map((l) => ({ s, l })))
  const groups = new Map<string, typeof units>()
  units.forEach((u) => { const ref = g.refs.find((r) => r.id === u.s.refId); const k = `${u.s.refId}|${vLabel(pick(u.l.v, pricedKeys(ref)))}|${u.s.cond}`; groups.set(k, [...(groups.get(k) ?? []), u]) })
  return [...groups.values()].map((U) => {
    const ref = g.refs.find((r) => r.id === U[0].s.refId)!; const pk = pricedKeys(ref)
    const qty = U.reduce((a, u) => a + u.l.qty, 0)
    const unitCost = U.reduce((a, u) => a + (u.l.price ?? 0) * u.l.qty, 0) / qty
    const an = analyze(trip, ref, { ...U[0].s, v: U[0].l.v, price: unitCost, qty })
    const vars = new Map<string, number>()
    U.forEach((u) => { const k = vLabel(Object.fromEntries(Object.entries(u.l.v).filter(([key]) => !pk.includes(key)))); vars.set(k, (vars.get(k) ?? 0) + u.l.qty) })
    return { ref, units: U, scans: [...new Set(U.map((u) => u.s))], qty, unitCost, an, v: pick(U[0].l.v, pk), full: U[0].l.v, variants: [...vars.entries()].map(([label, q]) => ({ label, qty: q })).filter((y) => y.label), cond: U[0].s.cond as GyCond }
  })
}

/** قلم‌های دستی ارسال‌نشده (غنی‌یاب اطلاعاتی پیدا نکرد)؛ هم‌نام و هم‌وضعیت از چند فروشنده یک قلم می‌شوند */
export function manualLines(x: DB, tripId: string) {
  const g = x.ghaniyab
  const L = g.scans.filter((s) => s.tripId === tripId && s.decision === 'buy' && !s.sent && !g.refs.some((r) => r.id === s.refId))
  const groups = new Map<string, GyScan[]>()
  L.forEach((s) => { const name = (s.manual?.name ?? s.text ?? 'کالای بی‌نام').trim(); const k = `${name}|${s.manual?.model ?? ''}|${s.cond}`; groups.set(k, [...(groups.get(k) ?? []), s]) })
  return [...groups.values()].map((S) => {
    const qty = S.reduce((a, s) => a + (s.boughtQty ?? s.qty), 0); const priced = S.filter((s) => s.price)
    const pq = priced.reduce((a, s) => a + (s.boughtQty ?? s.qty), 0)
    return { scans: S, name: (S[0].manual?.name ?? S[0].text ?? 'کالای بی‌نام').trim(), brand: S[0].manual?.brand, model: S[0].manual?.model, cond: S[0].cond as GyCond, qty, unitCost: pq ? priced.reduce((a, s) => a + s.price! * (s.boughtQty ?? s.qty), 0) / pq : 0, unpriced: pq < qty }
  })
}

/** ارسال خریدهای سفر به «تأمین و ورود بار» پنل غنیمت: یک محموله برای هر سفر، کد کالا رزرو یا به کالای موجود وصل می‌شود */
export function commitTrip(x: DB, tripId: string, who: string) {
  const g = x.ghaniyab; const trip = g.trips.find((t) => t.id === tripId)!
  const lines = pendingLines(x, tripId); const manual = manualLines(x, tripId); if (!lines.length && !manual.length) return null
  const now = new Date().toISOString()
  let b = x.incoming.find((y) => y.id === trip.batchId)
  if (!b) {
    b = { id: `IN-GY-${trip.id.replace(/^GT-/, '')}`, title: `${trip.title}، غنی‌یاب`, buyer: 'gh', landing: 'tehran', by: trip.buyer, route: routeOf(trip.city), supplier: '', orderedAt: now, eta: new Date(Date.now() + 7 * 864e5).toISOString(), stage: 'خرید شد', currency: trip.currency, rate: trip.rates[trip.currency], freight: 0, customs: 0, other: 0, paid: 0, note: 'از غنی‌یاب ساخته شد؛ مشخصات، قیمت پیشنهادی و کد هر کالا از همان لحظهٔ خرید آماده است.', items: [] }
    x.incoming.unshift(b); trip.batchId = b.id
  }
  const vendorNames = new Set((b.supplier ?? '').split('، ').filter(Boolean))
  const made: { name: string; code: string; linked: boolean; variants: string }[] = []
  for (const L of lines) {
    const p = L.ref.ghanimatId ? x.products.find((q) => q.id === L.ref.ghanimatId) : undefined
    const linked = !!p && L.cond === 'آکبند'
    const code = linked ? p!.code ?? reserveCode(x) : reserveCode(x)
    const per = L.units.map((u) => { const nonP = vLabel(Object.fromEntries(Object.entries(u.l.v).filter(([k]) => !L.v[k]))); return `${g.vendors.find((v) => v.id === u.s.vendorId)?.name ?? 'بی‌فروشنده'}: ${u.l.qty} عدد${nonP ? ` ${nonP}` : ''} × ${u.l.price} ${trip.currency}` })
    L.units.forEach((u) => { const vn = g.vendors.find((v) => v.id === u.s.vendorId)?.name; if (vn) vendorNames.add(vn) })
    const single = L.variants.length <= 1
    const label = vLabel(single ? L.full : L.v)
    const variants: InVariant[] | undefined = single ? undefined : L.variants.map((y, i) => ({ id: `v${i + 1}`, label: y.label, qty: y.qty, suffix: `V${i + 1}`, split: { tehran: y.qty } }))
    const it: InItem = {
      id: `gy${Date.now().toString(36)}${made.length}`, name: `${L.ref.title}${label ? `، ${label}` : ''}${L.cond !== 'آکبند' ? ` (${L.cond})` : ''}`, qty: L.qty, unitCost: Math.round(L.unitCost),
      owner: 'gh', code, productId: linked ? p!.id : undefined, brand: L.ref.brand, category: L.ref.category, source: sourceOf(trip.city), sellPrice: L.an.sale || undefined,
      variants, attrs: single ? undefined : L.ref.axes.filter((a) => !L.v[a.key]).map((a) => ({ name: a.label, values: [...new Set(L.units.map((u) => u.l.v[a.key]).filter(Boolean))] })),
      specs: [...L.ref.specs, label, `وضعیت: ${L.cond}`, `وزن تقریبی: ${L.an.w} کیلو`].filter(Boolean).join('، '),
      photos: L.scans.map((s) => s.photo).filter((y): y is string => !!y).slice(0, 4),
      note: `غنی‌یاب، ${per.join(' | ')}${linked ? '، به کالای موجود غنیمت وصل شد' : '، کالای تازه: صفحهٔ کالا از همین مشخصات ساخته می‌شود'}`,
      alloc: [{ owner: 'gh', wh: 'tehran', qty: L.qty }], by: who, at: now,
    }
    b.items.push(it)
    b.freight = (b.freight ?? 0) + Math.round(L.an.freight * L.qty)
    b.customs = (b.customs ?? 0) + Math.round(L.an.clearance * L.qty)
    b.other = (b.other ?? 0) + Math.round(L.an.other * L.qty)
    L.scans.forEach((s) => { s.sent = { batchId: b!.id, itemId: it.id, at: now } })
    made.push({ name: it.name, code, linked, variants: single ? '' : L.variants.map((y) => `${y.qty} ${y.label}`).join('، ') })
  }
  // قلم دستی: کد تازه می‌گیرد؛ مشخصات، دسته، وزن و قیمت فروش در پنل تکمیل می‌شود
  for (const M of manual) {
    const code = reserveCode(x)
    const per = M.scans.map((s) => `${g.vendors.find((v) => v.id === s.vendorId)?.name ?? 'بی‌فروشنده'}: ${s.boughtQty ?? s.qty} عدد${s.price ? ` × ${s.price} ${trip.currency}` : '، بی‌قیمت'}`)
    M.scans.forEach((s) => { const vn = g.vendors.find((v) => v.id === s.vendorId)?.name; if (vn) vendorNames.add(vn) })
    const it: InItem = {
      id: `gy${Date.now().toString(36)}${made.length}`, name: `${M.name}${M.cond !== 'آکبند' ? ` (${M.cond})` : ''}`, qty: M.qty, unitCost: M.unitCost ? Math.round(M.unitCost) : undefined,
      owner: 'gh', code, brand: M.brand, category: 'سایر', source: sourceOf(trip.city),
      specs: [M.model && `مدل: ${M.model}`, `وضعیت: ${M.cond}`].filter(Boolean).join('، '),
      photos: M.scans.map((s) => s.photo).filter((y): y is string => !!y).slice(0, 4),
      note: `غنی‌یاب، قلم دستی (اطلاعات کالا پیدا نشد): ${per.join(' | ')}. دسته، مشخصات، وزن و قیمت فروش را پیش از انتشار تکمیل کنید${M.unpriced ? '؛ قیمت خرید بخشی از آن ثبت نشده است' : ''}. هزینهٔ حمل این قلم در محموله حساب نشده است.`,
      alloc: [{ owner: 'gh', wh: 'tehran', qty: M.qty }], by: who, at: now,
    }
    b.items.push(it)
    M.scans.forEach((s) => { s.sent = { batchId: b!.id, itemId: it.id, at: now } })
    made.push({ name: it.name, code, linked: false, variants: '' })
  }
  b.supplier = [...vendorNames].join('، ')
  return { batchId: b.id, made }
}

/** کوچک کردن عکس دوربین پیش از ذخیره (حافظهٔ مرورگر محدود است) */
export function shrinkPhoto(file: File, max = 420): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader(); r.onerror = () => rej(new Error('خواندن عکس انجام نشد'))
    r.onload = () => { const img = new Image(); img.onerror = () => rej(new Error('این فایل عکس نیست'))
      img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.72)) }
      img.src = String(r.result) }
    r.readAsDataURL(file)
  })
}
