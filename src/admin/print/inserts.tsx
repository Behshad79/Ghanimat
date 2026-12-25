// اقلام چاپی داخل جعبه، اختصاصی برای هر سفارش: کارت تشکر، «این کالا برای شماست»، پیام هدیه، کارت اصالت،
// راهنمای مرجوعی، کارت خرید بعدی، کارت اقساط، فال یلدا، برچسب پلمب و کارت گارانتی.
// متن هر قلم از دادهٔ سفارش ساخته می‌شود، در پنل ویرایش می‌شود و با چاپگر رنگی یا سیاه‌وسفید خود فروشگاه چاپ می‌شود.
// اندازهٔ پیش‌فرض واقعی است (A6، کارت ۸۵٫۶×۵۴، برچسب گرد ۴۰) و برای هر قلم قابل تغییر است (آماده یا دلخواه)؛
// طرح با همان نسبت بزرگ یا کوچک می‌شود و کادرش تا لبهٔ اندازهٔ تازه کشیده می‌شود. در حالت A4 چند قلم با خط برش روی یک برگه چیده می‌شود.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Eye, Pencil, Printer, RotateCcw, Save } from 'lucide-react'
import { Badge, Button, Card, Field, Input, Segmented, Textarea, Toggle, cx } from '@/shared/ui/base'
import { Drawer, Modal, confirm, toast } from '@/shared/ui/overlay'
import { currentUser, getDB, mutate, useDB, useSession } from '@/shared/lib/store'
import { fa, rel, toman } from '@/shared/lib/fa'
import type { BoxInsertSel, Order, Unit } from '@/shared/data/seed'
import { CONDITION } from '@/shared/data/statuses'
import { Mascot, type MascotState } from '@/shared/ui/mascot/Mascot'
import { printPages, saveBlob, toPdf, type OutPage } from '@/shared/lib/printOut'
import { WarrantyCard, type DocOpts } from './docs'

/* ---------------- داده ---------------- */
type Item = { key: string; pid: string; title: string; short: string; unit?: Unit; code: string; serial: string; cond: string; months: number }
export type Ctx = { o: Order; name: string; first: string; items: Item[]; site: string; phone: string; brand: string; customerOrders: number }
type Pal = { color: boolean; ink: string; brand: string; sun: string; soft: string; line: string; mut: string; navy: string; green: string; red: string }
const PAL = (color: boolean): Pal => color
  ? { color, ink: '#10123D', brand: '#0000FF', sun: '#FFC24B', soft: '#EEF0FF', line: '#DFE2F1', mut: '#5B5F86', navy: '#10123D', green: '#14A35A', red: '#B3123E' }
  : { color, ink: '#000', brand: '#000', sun: '#000', soft: '#fff', line: '#999', mut: '#333', navy: '#000', green: '#000', red: '#000' }
type Size = 'A6' | 'card' | 'seal' | 'pair'
const DIM: Record<Size, [number, number]> = { A6: [105, 148], card: [85.6, 54], seal: [40, 40], pair: [177.2, 54] }
/** ابعاد پایهٔ طرح هر قلم؛ برای کارت گارانتی، اندازهٔ هر رو */
const baseOf = (s: Size): [number, number] => (s === 'pair' ? [85.6, 54] : DIM[s])
const CARDS: [string, number, number][] = [['کارت بانکی ۸۵٫۶×۵۴', 85.6, 54], ['کارت ویزیت ۹۰×۵۰', 90, 50], ['کارت ۹۰×۵۵', 90, 55], ['کارت بزرگ ۱۰۰×۷۰', 100, 70]]
/** ابعاد آماده برای هر نوع قلم (میلی‌متر) */
const PRESETS: Record<Size, [string, number, number][]> = {
  A6: [['A7 · ۷۴×۱۰۵', 74, 105], ['A6 · ۱۰۵×۱۴۸', 105, 148], ['کارت پستال ۱۰۰×۱۵۰', 100, 150], ['A5 · ۱۴۸×۲۱۰', 148, 210]],
  card: CARDS, pair: CARDS,
  seal: [['گرد ۳۰', 30, 30], ['گرد ۴۰', 40, 40], ['گرد ۵۰', 50, 50], ['گرد ۶۰', 60, 60]],
}
// حد ابعاد دلخواه: کوچک‌تر از ۲۰ میلی‌متر خوانا نیست و بزرگ‌تر از محدودهٔ چاپ A4 جا نمی‌شود
const LIM = { min: 20, w: 200, h: 287 }
const mm = (n: number) => fa(String(Math.round(n * 10) / 10))
const sizeOf = (sel: BoxInsertSel | undefined, df: Def): [number, number] => sel?.sz?.[df.id] ?? baseOf(df.size)
const sizeFa = (df: Def, t: [number, number]) => PRESETS[df.size].find(([, w, h]) => w === t[0] && h === t[1])?.[0] ?? (df.size === 'seal' ? `گرد ${mm(t[0])}` : `${mm(t[0])}×${mm(t[1])}`)
const SIZE_FA = (df: Def, t: [number, number], sel?: BoxInsertSel) => `${twoOf(df, sel) ? 'دورو · ' : ''}${sizeFa(df, t)}`
type V = Record<string, string>
type Def = {
  id: string; label: string; size: Size; /** both: برای چند کالا پیش‌فرض یک کارت مشترک، با گزینهٔ «هر کالا جدا» */ per: 'order' | 'item' | 'both'; note: string
  fields: [string, string, 'line' | 'text'][]
  def: (c: Ctx, it?: Item) => V
  /** دلیل پیشنهاد برای این سفارش؛ null یعنی به‌طور پیش‌فرض خاموش */
  suggest: (c: Ctx) => string | null
  only?: (c: Ctx, it: Item) => boolean
  render: (v: V, c: Ctx, p: Pal, it?: Item) => ReactNode
  /** پشت کارت؛ با آن قلم دورو چاپ می‌شود مگر «فقط رو» انتخاب شود */
  back?: (v: V, c: Ctx, p: Pal, it?: Item) => ReactNode
}
/** دورو: کارت گارانتی، یا کارتی که پشت دارد و «فقط رو» برایش انتخاب نشده */
const twoOf = (d: Def, sel?: BoxInsertSel) => d.size === 'pair' || (!!d.back && !sel?.single?.includes(d.id))

const jd = (d: Date | string, o: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' }) => new Intl.DateTimeFormat('fa-IR-u-ca-persian', o).format(new Date(d))

/** کارت خرید بعدی: شرایط پیش‌فرض کد و متن هم‌خوان با آن */
const NEXT0 = { pct: 5, cap: 500000, days: 60, uses: 1, only: true }
type NextF = typeof NEXT0
const amountFa = (n: number) => n >= 1e6 && n % 1e5 === 0 ? `${fa(n / 1e6)} میلیون تومان` : n >= 1000 && n % 1000 === 0 ? `${fa(n / 1000)} هزار تومان` : toman(n)
const offerFa = (pct: number, cap: number) => `${fa(pct)}٪ تخفیف${cap ? ` تا سقف ${amountFa(cap)}` : ''}`
const termsFa = (f: { uses: number; only: boolean }, name: string) => `${f.uses === 1 ? 'یک بار' : f.uses ? `${fa(f.uses)} بار` : 'در مدت اعتبار'} و ${f.only ? `فقط با حساب کاربری ${name}` : 'با هر حساب کاربری'} قابل استفاده است؛ قابل تبدیل به وجه نقد نیست.`
const toEn = (t: string) => t.replace(/[۰-۹]/g, (z) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(z)))
/** شرایط کد از متن روی کارت، برای ساخت سریع پیش از چاپ */
const fromOffer = (t: string): NextF => { const e = toEn(t).replace(/٫/g, '.'); const pct = +(e.match(/(\d+)\s*[٪%]/)?.[1] ?? NEXT0.pct); const m = e.match(/سقف\s*([\d.,٬]+)\s*(میلیون|هزار)?/); const cap = m ? Math.round(+m[1].replace(/[,٬]/g, '') * (m[2] === 'میلیون' ? 1e6 : m[2] === 'هزار' ? 1e3 : 1)) : 0; return { ...NEXT0, pct, cap } }
const codeOk = (s: string) => /^[A-Z0-9-]{3,}$/.test(s)
/** کد تخفیف واقعی در فهرست کدهای تخفیف؛ برای همین مشتری و با همان شرایطی که روی کارت چاپ می‌شود */
export function createNextCode(o: Order, code: string, f: NextF, on: string[]): boolean {
  if (!codeOk(code) || getDB().codes.some((x) => x.id === code)) return false
  const exp = new Date(Date.now() + f.days * 864e5); const offer = offerFa(f.pct, f.cap); const until = `تا ${jd(exp)}`
  mutate((db) => {
    db.codes.unshift({ id: code, title: `کارت خرید بعدی · ${o.id}`, type: 'درصدی', value: `${fa(f.pct)}٪${f.cap ? ` تا سقف ${toman(f.cap)}` : ''}`, used: 0, limit: f.uses, perUser: 1, cap: f.cap || undefined, expires: exp.toISOString(), audience: f.only ? 'one' : 'all', customerId: f.only ? o.customerId : undefined, active: true, cond: `کارت خرید بعدی سفارش ${o.id}` })
    db.boxInserts ??= {}; const cur = db.boxInserts[o.id] ??= {}; cur.on ??= [...on]; cur.f ??= {}; cur.f.next = { ...(cur.f.next ?? {}), code, offer, until, terms: termsFa(f, db.customers.find((x) => x.id === o.customerId)?.name ?? 'خودتان') }
  }, { action: 'ساخت کد تخفیف کارت خرید بعدی', target: code, after: `${o.id} · ${offer} · ${until}${f.only ? ' · فقط همین مشتری' : ''}` })
  return true
}
const isYalda = (d = new Date()) => { const p = new Intl.DateTimeFormat('en-US-u-ca-persian', { month: 'numeric', day: 'numeric' }).formatToParts(d); const m = +(p.find((x) => x.type === 'month')?.value ?? 0); const day = +(p.find((x) => x.type === 'day')?.value ?? 0); return (m === 9 && day >= 20) || (m === 10 && day <= 2) }
const HAFEZ: [string, string][] = [
  ['یوسف گم‌گشته بازآید به کنعان غم مخور', 'کلبهٔ احزان شود روزی گلستان غم مخور'],
  ['دوش وقت سحر از غصه نجاتم دادند', 'و اندر آن ظلمت شب آب حیاتم دادند'],
  ['سحر با باد می‌گفتم حدیث آرزومندی', 'خطاب آمد که واثق شو به الطاف خداوندی'],
  ['رسید مژده که ایام غم نخواهد ماند', 'چنان نماند و چنین نیز هم نخواهد ماند'],
]
/** شمارهٔ تلفن در متن راست‌به‌چپ با جداکنندهٔ چپ‌به‌راست تا «۰۲۱-۸۲۸۰۶۰۷۴» وارونه نشود */
const tel = (s: string) => `\u2066${fa(s)}\u2069`
const lines = (s?: string) => (s ?? '').split('\n').map((x) => x.trim()).filter(Boolean)

export function makeCtx(d: ReturnType<typeof useDB>, o: Order): Ctx {
  const c = d.customers.find((x) => x.id === o.customerId)
  const name = c?.name ?? 'مشتری گرامی'
  const items: Item[] = o.shipments.filter((s) => s.status !== 'ship.cancelled').flatMap((s) => s.items.filter((i) => !i.cancelled).flatMap((it, k) => {
    const p = d.products.find((x) => x.id === it.productId); const u = it.unitId ? d.units.find((x) => x.id === it.unitId) : undefined
    const en = (p?.en ?? '').split(' ').slice(1).join(' ')
    const short = p ? `${p.category ?? ''} ${en}`.trim() : 'کالا'
    return Array.from({ length: u ? 1 : Math.max(1, it.qty) }, (_, q) => ({ key: `${s.id}-${k}-${q}`, pid: it.productId, title: p?.title ?? 'کالا', short, unit: u, code: u?.code ?? u?.id ?? p?.code ?? '—', serial: u?.serial ?? '—', cond: u ? (CONDITION[u.condition] ?? u.condition) : 'اکبند - پلمپ', months: u?.warrantyMonths ?? p?.warrantyMonths ?? 6 }))
  }))
  return { o, name, first: name.split(' ')[0], items, site: d.seller.website || 'ghanimat.com', phone: d.seller.phone, brand: d.seller.brand || 'غنیمت', customerOrders: c?.orders ?? 1 }
}

/* ---------------- اجزای مشترک طرح ---------------- */
const FONT = "'PeydaNoEn', 'Vazirmatn', sans-serif"
const Mark = ({ h, p, white }: { h: number; p: Pal; white?: boolean }) => <img src="./brand/logo-mark.png" alt="" style={{ height: `${h}mm`, display: 'block', filter: white ? 'brightness(0) invert(1)' : p.color ? undefined : 'grayscale(1) brightness(0)' }} />
const Word = ({ h, p }: { h: number; p: Pal }) => <img src="./brand/logo-full.png" alt="غنیمت" style={{ height: `${h}mm`, display: 'block', filter: p.color ? undefined : 'grayscale(1) brightness(0)' }} />
const Ghani = ({ s, mm, p }: { s: MascotState; mm: number; p: Pal }) => <span style={{ display: 'block', width: `${mm}mm`, filter: p.color ? undefined : 'grayscale(1) brightness(1.35) contrast(1.05)' }}><Mascot state={s} size={mm * 3.78} animate={false} stage={false} /></span>
// ابعاد محتوای قلمی که همین الان ساخته می‌شود (پس از تغییر اندازه، کادر طرح تا لبهٔ اندازهٔ تازه کشیده می‌شود)
let CUR: [number, number] | null = null
const box = (size: Size, p: Pal, extra?: CSSProperties): CSSProperties => ({ width: `${(CUR ?? DIM[size])[0]}mm`, height: `${(CUR ?? DIM[size])[1]}mm`, boxSizing: 'border-box', position: 'relative', overflow: 'hidden', background: '#fff', color: p.ink, fontFamily: FONT, direction: 'rtl', lineHeight: 1.6, ...extra })
const Foot = ({ c, p, left }: { c: Ctx; p: Pal; left?: ReactNode }) => <div style={{ position: 'absolute', insetInline: '7mm', bottom: '6mm', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '3mm' }}>
  <b style={{ fontSize: '8.5pt', color: p.brand, fontWeight: 900 }}>این خرید، غنیمته.</b>{left ?? <span style={{ fontSize: '7pt', color: p.mut, direction: 'ltr' }}>{c.site}</span>}</div>

// زینت‌ها: ستارهٔ چهارپر، هاله، نشان کم‌رنگ پس‌زمینه، روبان، سپر، ماه و دانه‌های انار؛ در سیاه‌وسفید فقط خط
const Spark = ({ s, c, style }: { s: number; c: string; style?: CSSProperties }) => <svg viewBox="0 0 24 24" style={{ position: 'absolute', width: `${s}mm`, height: `${s}mm`, ...style }}><path d="M12 0C13 7 17 11 24 12C17 13 13 17 12 24C11 17 7 13 0 12C7 11 11 7 12 0Z" fill={c} /></svg>
const Halo = ({ d, c, style }: { d: number; c: string; style?: CSSProperties }) => <div style={{ position: 'absolute', width: `${d}mm`, height: `${d}mm`, borderRadius: '50%', background: c, ...style }} />
const Water = ({ h, op, white, style }: { h: number; op: number; white?: boolean; style?: CSSProperties }) => <img src="./brand/logo-mark.png" alt="" style={{ position: 'absolute', height: `${h}mm`, opacity: op, filter: white ? 'brightness(0) invert(1)' : undefined, ...style }} />
/** نوار بالای کارت با پس‌زمینهٔ رنگی (در سیاه‌وسفید سفید با خط زیر) */
const Hero = ({ p, h, bg, light, children }: { p: Pal; h: number; bg: string; light?: boolean; children: ReactNode }) => <div style={{ position: 'relative', height: `${h}mm`, overflow: 'hidden', background: p.color ? bg : '#fff', borderBottom: p.color && !light ? 'none' : `0.3mm solid ${p.color ? 'transparent' : p.ink}`, borderRadius: p.color ? '0 0 9mm 9mm' : undefined }}>{children}</div>
const TopBar = ({ c, p, onDark }: { c: Ctx; p: Pal; onDark?: boolean }) => <div style={{ position: 'absolute', insetInline: '7mm', top: '6mm', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Mark h={7} p={p} white={onDark && p.color} /><span style={{ fontSize: '6.8pt', fontWeight: 800, direction: 'ltr', padding: '0.5mm 2.4mm', borderRadius: '9mm', color: onDark && p.color ? '#fff' : p.ink, background: onDark && p.color ? 'rgba(255,255,255,.16)' : 'transparent', border: onDark && p.color ? 'none' : `0.25mm solid ${p.line}` }}>{c.o.id}</span></div>
const Bar = ({ p }: { p: Pal }) => <div style={{ width: '13mm', height: '1.3mm', background: p.sun, borderRadius: '1mm', margin: '3mm 0' }} />
const Pill = ({ p, sun, children }: { p: Pal; sun?: boolean; children: ReactNode }) => <span style={{ display: 'inline-block', fontSize: '7.2pt', fontWeight: 900, color: p.color ? (sun ? p.navy : '#fff') : p.ink, background: p.color ? (sun ? p.sun : p.brand) : '#fff', border: p.color ? 'none' : `0.3mm solid ${p.ink}`, borderRadius: '9mm', padding: '0.5mm 3mm' }}>{children}</span>
const Check = ({ p }: { p: Pal }) => <svg viewBox="0 0 20 20" style={{ flex: 'none', width: '4mm', height: '4mm', marginTop: '0.4mm' }}><circle cx="10" cy="10" r="10" fill={p.color ? p.sun : '#fff'} stroke={p.color ? 'none' : p.ink} strokeWidth="1.4" /><path d="M5.6 10.4l3 3 5.8-6.6" fill="none" stroke={p.ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
/** پشت کارت‌های دورو: زمینهٔ روشن، تیتر با رنگ همان رو، فهرست کوتاه و نوار سفارش و پشتیبانی */
const Back = ({ c, p, ac, head, lines, aside, extra, foot }: { c: Ctx; p: Pal; ac: string; head: string; lines: string[]; aside?: ReactNode; extra?: ReactNode; foot?: ReactNode }) => <div style={box('card', p, { borderRadius: '3mm', border: `0.3mm solid ${p.color ? p.line : p.ink}`, display: 'flex', flexDirection: 'column', padding: '3.2mm 4mm 2.6mm' })}>
  {p.color && <><div style={{ position: 'absolute', insetInline: 0, top: 0, height: '1.4mm', background: ac }} /><Water h={34} op={0.05} style={{ left: '2mm', bottom: '5mm' }} /></>}
  <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b style={{ fontSize: '8pt', fontWeight: 900, color: p.color ? ac : p.ink }}>{head}</b><Mark h={4.2} p={p} /></div>
  <div style={{ position: 'relative', display: 'flex', gap: '2.4mm', marginTop: '1.6mm', flex: 1, minHeight: 0 }}>
    <div style={{ flex: 1, minWidth: 0 }}>{extra}{lines.filter(Boolean).map((t, i) => <div key={i} style={{ display: 'flex', gap: '1.5mm', marginBottom: '0.9mm', fontSize: '6.1pt', lineHeight: 1.5 }}><span style={{ flex: 'none', width: '3.6mm', height: '3.6mm', marginTop: '0.2mm', borderRadius: '50%', background: p.color ? ac : '#fff', border: p.color ? 'none' : `0.25mm solid ${p.ink}`, color: p.color ? '#fff' : p.ink, display: 'grid', placeItems: 'center', fontSize: '5.4pt', fontWeight: 900 }}>{fa(i + 1)}</span><span>{t}</span></div>)}{foot}</div>
    {aside && <div style={{ flex: 'none', alignSelf: 'flex-end' }}>{aside}</div>}
  </div>
  <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', gap: '2mm', marginTop: '0.6mm', paddingTop: '1mm', borderTop: `0.2mm dashed ${p.color ? p.line : p.ink}`, fontSize: '5.6pt', fontWeight: 800 }}><span>سفارش <span style={{ direction: 'ltr', display: 'inline-block' }}>{c.o.id}</span></span><span style={{ direction: 'ltr' }}>{c.site}</span><span>پشتیبانی {tel(c.phone)}</span></div>
</div>
const Shield = ({ mm, p }: { mm: number; p: Pal }) => <svg viewBox="0 0 24 24" style={{ width: `${mm}mm`, height: `${mm}mm` }}><path d="M12 1.5l8.5 3.2v6.2c0 5.3-3.6 9.6-8.5 11.6C7.1 20.5 3.5 16.2 3.5 10.9V4.7z" fill={p.color ? '#fff' : 'none'} stroke={p.color ? 'none' : p.ink} strokeWidth="1.3" /><path d="M7.8 12.2l3 3 5.6-6.4" fill="none" stroke={p.color ? p.green : p.ink} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
const Bow = ({ p, style }: { p: Pal; style?: CSSProperties }) => { const f = p.color ? p.sun : '#fff'; const st = p.color ? 'none' : p.ink
  return <svg viewBox="0 0 40 26" style={{ position: 'absolute', width: '20mm', height: '13mm', ...style }}><path d="M20 13C14 2 4 2 3 8s9 8 17 5z" fill={f} stroke={st} strokeWidth="1" /><path d="M20 13c6-11 16-11 17-5s-9 8-17 5z" fill={f} stroke={st} strokeWidth="1" /><path d="M20 13l-6 12M20 13l6 12" stroke={p.color ? p.sun : p.ink} strokeWidth="3" /><circle cx="20" cy="13" r="3.6" fill={p.color ? '#F2A900' : '#fff'} stroke={st} strokeWidth="1" /></svg> }
const Moon = ({ p, style }: { p: Pal; style?: CSSProperties }) => <svg viewBox="0 0 24 24" style={{ position: 'absolute', width: '11mm', height: '11mm', ...style }}><path d="M15 2a10 10 0 1 0 7 17A8 8 0 0 1 15 2z" fill={p.color ? p.sun : 'none'} stroke={p.color ? 'none' : p.ink} strokeWidth="1.2" /></svg>
const SEEDS: [number, number, number][] = [[14, 30, 2], [22, 50, 1.6], [84, 46, 2.2], [92, 22, 1.6], [70, 8, 1.4], [8, 54, 1.8], [40, 6, 1.4], [62, 56, 1.6]]

/* ---------------- تعریف اقلام ---------------- */
export const INSERTS: Def[] = [
  {
    id: 'thanks', label: 'کارت تشکر شخصی', size: 'A6', per: 'order', note: 'اولین چیزی که بعد از بازکردن درب دیده می‌شود.',
    fields: [['title', 'تیتر', 'line'], ['body', 'متن', 'text'], ['sign', 'امضا', 'line']],
    def: (c) => ({ title: `${c.first} عزیز، ممنون که غنیمت را انتخاب کردید.`, body: `${c.items.length > 1 ? `${fa(c.items.length)} قلم سفارشتان` : c.items[0]?.short ?? 'سفارشتان'} حالا مال شماست. پیش از ارسال، کالا یک‌به‌یک بررسی و با دقت بسته‌بندی شده تا همان چیزی به دستتان برسد که انتظارش را داشتید.`, sign: 'تیم غنیمت' }),
    suggest: () => 'همهٔ سفارش‌ها',
    render: (v, c, p) => <div style={box('A6', p)}>
      <Hero p={p} h={66} bg={p.brand}>
        <Halo d={54} c={p.color ? 'rgba(255,255,255,.10)' : '#fff'} style={{ left: '50%', top: '9mm', transform: 'translateX(-50%)' }} />
        <Halo d={44} c={p.color ? '#fff' : '#fff'} style={{ left: '50%', top: '14mm', transform: 'translateX(-50%)', border: p.color ? 'none' : `0.3mm solid ${p.line}` }} />
        <Spark s={4.2} c={p.sun} style={{ right: '22mm', top: '19mm' }} /><Spark s={2.6} c={p.sun} style={{ left: '22mm', top: '45mm' }} /><Spark s={2} c="#fff" style={{ left: '28mm', top: '17mm', opacity: 0.8 }} />
        <TopBar c={c} p={p} onDark />
        <div style={{ position: 'absolute', left: '50%', top: '16mm', transform: 'translateX(-50%)' }}><Ghani s="hello" mm={38} p={p} /></div>
      </Hero>
      <div style={{ padding: '6mm 7mm 0' }}>
        <h2 style={{ margin: 0, fontSize: '15pt', fontWeight: 900, lineHeight: 1.38 }}>{v.title}</h2>
        <Bar p={p} />
        <p style={{ margin: 0, fontSize: '8.2pt', color: p.mut, lineHeight: 1.85 }}>{v.body}</p>
        <p style={{ margin: '2.4mm 0 0', fontSize: '9pt', fontWeight: 900, color: p.brand }}>{v.sign}</p>
      </div>
      <Foot c={c} p={p} />
    </div>,
  },
  {
    id: 'yours', label: '«این کالا برای شماست»', size: 'A6', per: 'both', note: 'وضعیت، کد، گارانتی و چند توصیهٔ کوتاه. برای چند کالا، پیش‌فرض یک کارت برای همه است.',
    fields: [['head', 'تیتر', 'line'], ['sub', 'زیرتیتر', 'line'], ['tips', 'توصیه‌ها (هر خط یک مورد)', 'text']],
    def: (c, it) => { const many = !it && c.items.length > 1
      return { head: many ? `این ${fa(c.items.length)} کالا برای شماست.` : `این ${(it ?? c.items[0])?.short ?? 'کالا'} برای شماست.`, sub: `${c.first} عزیز، از امروز مال شماست.`, tips: `جعبه، متعلقات و برچسب‌ها را تا پایان مهلت انصراف نگه دارید.\nکارت گارانتی را کنار فاکتور نگه دارید.\nهر پرسشی داشتید، پشتیبانی غنیمت پاسخ می‌دهد: ${tel(c.phone)}` } },
    suggest: () => 'همهٔ سفارش‌ها',
    render: (v, c, p, it) => { const list = it ? [it] : c.items; const many = list.length > 1
      return <div style={box('A6', p)}>
        <Hero p={p} h={many ? 50 : 60} bg={p.soft} light>
          {p.color && <Halo d={78} c={p.brand} style={{ left: '-30mm', top: '-30mm' }} />}
          {p.color && <Water h={30} op={0.16} white style={{ left: '4mm', top: '3mm' }} />}
          <Spark s={3.4} c={p.sun} style={{ left: '40mm', top: '9mm' }} /><Spark s={2.2} c={p.brand} style={{ left: '7mm', bottom: '6mm', opacity: 0.5 }} />
          <div style={{ position: 'absolute', left: '5mm', top: many ? '12mm' : '15mm' }}><Ghani s="box" mm={many ? 30 : 36} p={p} /></div>
          <div style={{ position: 'absolute', right: '7mm', top: '7mm', width: many ? '56mm' : '54mm' }}>
            <Pill p={p}>برای شما</Pill>
            <h2 style={{ margin: '2.4mm 0 0', fontSize: many ? '15pt' : '15.5pt', fontWeight: 900, lineHeight: 1.32 }}>{v.head}</h2>
            <p style={{ margin: '1.4mm 0 0', fontSize: '8.4pt', color: p.mut }}>{v.sub}</p>
          </div>
        </Hero>
        <div style={{ padding: '4mm 6mm 0' }}>
          {many ? <div style={{ display: 'grid', gap: '1.6mm' }}>{list.slice(0, 6).map((x, i) => <div key={x.key} style={{ display: 'flex', alignItems: 'center', gap: '2.4mm', padding: '1.6mm 2.4mm', borderRadius: '2.4mm', background: p.color ? p.soft : '#fff', border: p.color ? 'none' : `0.25mm solid ${p.line}` }}>
              <span style={{ flex: 'none', width: '5mm', height: '5mm', borderRadius: '50%', background: p.color ? p.brand : '#fff', border: p.color ? 'none' : `0.3mm solid ${p.ink}`, color: p.color ? '#fff' : p.ink, display: 'grid', placeItems: 'center', fontSize: '6.8pt', fontWeight: 900 }}>{fa(i + 1)}</span>
              <div style={{ minWidth: 0, flex: 1 }}><b style={{ display: 'block', fontSize: '8pt', fontWeight: 900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.short}</b><span style={{ fontSize: '6.4pt', color: p.mut }}>{x.cond} · {fa(x.months)} ماه گارانتی</span></div>
              <b style={{ flex: 'none', fontSize: '6.6pt', fontWeight: 800, direction: 'ltr' }}>{x.code}</b>
            </div>)}{list.length > 6 && <span style={{ fontSize: '6.6pt', color: p.mut }}>و {fa(list.length - 6)} کالای دیگر</span>}</div>
            : <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1.6mm' }}>{[['وضعیت', list[0]?.cond ?? '—'], ['کد کالا', list[0]?.code ?? '—'], ['گارانتی', `${fa(list[0]?.months ?? 6)} ماه`]].map(([k, x]) => <div key={k} style={{ padding: '1.8mm 2mm', borderRadius: '2.4mm', background: p.color ? p.soft : '#fff', border: p.color ? 'none' : `0.25mm solid ${p.line}` }}><span style={{ display: 'block', fontSize: '6.2pt', color: p.mut }}>{k}</span><b style={{ display: 'block', fontSize: '7.6pt', fontWeight: 900, direction: k === 'کد کالا' ? 'ltr' : undefined, textAlign: 'right', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x}</b></div>)}</div>}
          <div style={{ marginTop: '3.4mm', display: 'grid', gap: '1.6mm' }}>{lines(v.tips).slice(0, many ? 3 : 4).map((t, i) => <div key={i} style={{ display: 'flex', gap: '2mm', fontSize: '7.4pt', lineHeight: 1.6 }}><Check p={p} /><span>{t}</span></div>)}</div>
        </div>
        <Foot c={c} p={p} />
      </div> },
  },
  {
    id: 'gift', label: 'کارت پیام هدیه', size: 'A6', per: 'order', note: 'برای سفارش هدیه؛ بدون قیمت.',
    fields: [['to', 'برای', 'line'], ['message', 'پیام', 'text'], ['from', 'از طرف', 'line']],
    def: (c) => ({ to: c.o.gift?.to ?? c.o.receiver?.name ?? '', message: c.o.gift?.message ?? 'با آرزوی روزهای خوب؛ امیدوارم از این هدیه لذت ببری.', from: c.o.gift?.from || c.name }),
    suggest: (c) => (c.o.gift || c.o.receiver ? 'سفارش هدیه است' : null),
    render: (v, _c, p) => <div style={box('A6', p, { background: p.color ? p.brand : '#fff', border: p.color ? 'none' : `0.4mm solid ${p.ink}` })}>
      {p.color && <Water h={60} op={0.07} white style={{ right: '-12mm', top: '-4mm' }} />}
      {/* روبان هدیه */}
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: '24mm', width: '7mm', background: p.color ? p.sun : '#fff', borderInline: p.color ? 'none' : `0.3mm solid ${p.ink}` }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: '40mm', height: '7mm', background: p.color ? p.sun : '#fff', borderBlock: p.color ? 'none' : `0.3mm solid ${p.ink}` }} />
      <Bow p={p} style={{ left: '17.5mm', top: '31mm' }} />
      <Spark s={3.6} c={p.color ? '#fff' : p.ink} style={{ right: '9mm', top: '30mm', opacity: 0.9 }} /><Spark s={2.2} c={p.sun} style={{ right: '45mm', top: '9mm' }} />
      <div style={{ position: 'absolute', right: '8mm', top: '8mm', color: p.color ? '#fff' : p.ink }}>
        <span style={{ fontSize: '8pt', fontWeight: 700, opacity: 0.85 }}>یک هدیه برای</span>
        <h2 style={{ margin: '0.6mm 0 0', fontSize: '22pt', fontWeight: 900, lineHeight: 1.15 }}>{v.to || '.............'}</h2>
      </div>
      <div style={{ position: 'absolute', left: '4mm', top: '5mm', width: '23mm', height: '23mm', borderRadius: '50%', background: '#fff', border: p.color ? 'none' : `0.3mm solid ${p.ink}`, display: 'grid', placeItems: 'center' }}><Ghani s="party" mm={18} p={p} /></div>
      <div style={{ position: 'absolute', insetInline: '6mm', top: '53mm', bottom: '6mm', background: '#fff', borderRadius: '4mm', padding: '5mm 5.5mm', display: 'flex', flexDirection: 'column', border: p.color ? 'none' : `0.3mm solid ${p.ink}`, color: p.ink }}>
        <p style={{ margin: 0, fontSize: '10.5pt', lineHeight: '7.6mm', backgroundImage: `repeating-linear-gradient(transparent 0 7.3mm, ${p.line} 7.3mm 7.6mm)`, minHeight: '53mm', whiteSpace: 'pre-wrap' }}>{v.message}</p>
        <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}><b style={{ fontSize: '9.5pt', fontWeight: 900, color: p.brand }}>{v.from ? `از طرف ${v.from}` : ''}</b><Mark h={6} p={p} /></div>
      </div>
    </div>,
  },
  {
    id: 'auth', label: 'کارت اصالت', size: 'card', per: 'item', note: 'کد کالا با جای مهر و امضای کنترل کیفیت. ادعای بررسی آنلاین ندارد.',
    fields: [['title', 'عنوان', 'line'], ['line', 'جملهٔ اصلی', 'line'], ['qc', 'تاریخ کنترل کیفیت', 'line'], ['bhead', 'پشت کارت · تیتر', 'line'], ['btips', 'پشت کارت · نکته‌ها (هر خط یک نکته)', 'text']],
    def: (c) => ({ title: 'کارت اصالت کالا', line: 'این کالا پیش از ارسال در غنیمت کنترل کیفیت شده است.', qc: jd(c.o.createdAt), bhead: 'این کارت را نگه دارید', btips: 'کد این کارت با کد کالا در فاکتور و کارت گارانتی یکی است.\nبرای خدمات پس از فروش، کارت را همراه کالا ارائه کنید.\nکارت بدون مهر و امضا یا با خط‌خوردگی معتبر نیست.' }),
    suggest: (c) => (c.items.some((i) => i.unit) ? 'کالای کددار' : null),
    only: (_c, it) => !!it.unit,
    render: (v, _c, p, it) => <div style={box('card', p, { borderRadius: '3mm', border: p.color ? `0.3mm solid ${p.line}` : `0.3mm solid ${p.ink}`, display: 'flex' })}>
      <div style={{ flex: 'none', width: '23mm', background: p.color ? `linear-gradient(160deg, ${p.green}, #0E7A3F)` : '#fff', borderInlineEnd: p.color ? 'none' : `0.3mm solid ${p.ink}`, color: p.color ? '#fff' : p.ink, position: 'relative', display: 'grid', placeItems: 'center', alignContent: 'center', gap: '1.4mm', textAlign: 'center', overflow: 'hidden' }}>
        {p.color && <Halo d={30} c="rgba(255,255,255,.10)" style={{ left: '-8mm', top: '-8mm' }} />}
        <Spark s={2.4} c={p.color ? p.sun : p.ink} style={{ right: '3mm', top: '4mm' }} />
        <Shield mm={13} p={p} />
        <b style={{ fontSize: '6.6pt', fontWeight: 900, lineHeight: 1.35 }}>کنترل کیفیت<br />شده</b>
      </div>
      <div style={{ flex: 1, minWidth: 0, padding: '3.4mm 4mm 3mm', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b style={{ fontSize: '8.6pt', fontWeight: 900, color: p.color ? p.green : p.ink }}>{v.title}</b><Mark h={4.6} p={p} /></div>
        <p style={{ margin: '1mm 0 0', fontSize: '7.4pt', fontWeight: 900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it?.short}</p>
        <div style={{ display: 'flex', gap: '2.4mm', marginTop: '1mm', alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: 0, fontSize: '6.2pt', lineHeight: 1.6 }}>{[['کد', it?.code], ['سریال', it?.serial], ['کنترل', v.qc]].map(([k, x]) => <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: '1.6mm', borderBottom: `0.2mm dashed ${p.line}` }}><span style={{ color: p.mut }}>{k}</span><b style={{ direction: k === 'کنترل' ? 'rtl' : 'ltr', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x}</b></div>)}</div>
          <div style={{ width: '15mm', height: '15mm', borderRadius: '50%', border: `0.35mm dashed ${p.color ? p.green : p.ink}`, display: 'grid', placeItems: 'center', textAlign: 'center', fontSize: '4.8pt', color: p.mut, lineHeight: 1.35, flex: 'none' }}>مهر و امضای<br />کنترل کیفیت</div>
        </div>
        <p style={{ margin: 'auto 0 0', fontSize: '5.2pt', color: p.mut, lineHeight: 1.45 }}>{v.line} بدون مهر و امضا معتبر نیست.</p>
      </div>
    </div>,
    back: (v, c, p, it) => <Back c={c} p={p} ac={p.green} head={v.bhead} lines={lines(v.btips)} aside={<div style={{ textAlign: 'center' }}><Ghani s="verified" mm={13} p={p} /></div>} extra={<p style={{ margin: '0 0 1mm', fontSize: '6pt', color: p.mut }}>کد کالا <b style={{ direction: 'ltr', display: 'inline-block', color: p.ink, fontWeight: 900 }}>{it?.code}</b></p>} />,
  },
  {
    id: 'warranty', label: 'کارت گارانتی', size: 'pair', per: 'item', note: 'همان کارت گارانتی ثبت‌شدهٔ هر واحد، رو و پشت.',
    fields: [], def: () => ({}),
    suggest: (c) => (c.items.some((i) => i.unit) ? 'کالای کددار' : null),
    only: (_c, it) => !!it.unit,
    render: (_v, _c, p, it) => <WarrantyCard unitId={it?.unit?.id ?? ''} opts={{ font: 1, margin: 0, footer: '', seal: true, hide: [] } as DocOpts} bw={!p.color} />,
  },
  {
    id: 'return', label: 'راهنمای مرجوعی', size: 'A6', per: 'order', note: 'فقط در صورت نیاز؛ به‌طور پیش‌فرض داخل جعبه نمی‌رود تا بعد از تحویل، برگشت کالا یادآوری نشود.',
    fields: [['title', 'تیتر', 'line'], ['window', 'شرایط', 'line'], ['steps', 'مراحل (هر خط یک مرحله)', 'text']],
    def: () => ({ title: 'راهنمای بازگرداندن کالا', window: 'شرایط کامل در صفحهٔ «شرایط و رویه‌های مرجوعی» سایت آمده است.', steps: 'از «سفارش‌های من» در سایت، درخواست مرجوعی ثبت کنید.\nکالا را با جعبه و همهٔ متعلقات، در همین کارتن بگذارید.\nبسته طبق روشی که انتخاب می‌کنید، از شما تحویل گرفته می‌شود.\nپس از بررسی، نتیجه با پیامک اعلام می‌شود.' }),
    suggest: () => null,
    render: (v, c, p) => { const st = lines(v.steps).slice(0, 5); return <div style={box('A6', p)}>
      <Hero p={p} h={56} bg={p.soft} light>
        {p.color && <Halo d={40} c="#fff" style={{ left: '4mm', top: '9mm' }} />}
        <Spark s={3.4} c={p.sun} style={{ left: '40mm', top: '12mm' }} /><Spark s={2.2} c={p.brand} style={{ left: '8mm', top: '9mm', opacity: 0.5 }} />
        <div style={{ position: 'absolute', left: '6mm', top: '10mm' }}><Ghani s="box" mm={36} p={p} /></div>
        <div style={{ position: 'absolute', right: '7mm', top: '7mm' }}><Mark h={6.5} p={p} /></div>
        <h2 style={{ position: 'absolute', right: '7mm', top: '17mm', width: '50mm', margin: 0, fontSize: '15pt', fontWeight: 900, lineHeight: 1.35 }}>{v.title}</h2>
      </Hero>
      <div style={{ padding: '4mm 7mm 0' }}>
        <div style={{ padding: '2.2mm 3mm', borderRadius: '2.4mm', background: p.color ? p.sun : '#fff', border: p.color ? 'none' : `0.3mm solid ${p.ink}`, fontSize: '8.2pt', fontWeight: 900, color: p.ink }}>{v.window}</div>
        <div style={{ position: 'relative', marginTop: '3.6mm' }}>
          <div style={{ position: 'absolute', right: '2.45mm', top: '3mm', bottom: '4mm', width: '0.4mm', background: p.color ? p.line : p.ink }} />
          {st.map((t, i) => <div key={i} style={{ position: 'relative', display: 'flex', gap: '2.6mm', marginBottom: '2mm', fontSize: '7.6pt', lineHeight: 1.6 }}><span style={{ flex: 'none', width: '5.2mm', height: '5.2mm', borderRadius: '50%', background: p.color ? p.brand : '#fff', border: p.color ? 'none' : `0.3mm solid ${p.ink}`, color: p.color ? '#fff' : p.ink, display: 'grid', placeItems: 'center', fontSize: '7pt', fontWeight: 900 }}>{fa(i + 1)}</span><span style={{ paddingTop: '0.3mm' }}>{t}</span></div>)}
        </div>
      </div>
      <div style={{ position: 'absolute', insetInline: '7mm', bottom: '14mm', display: 'flex', justifyContent: 'space-between', gap: '2mm', fontSize: '7.2pt', padding: '1.8mm 2.6mm', borderRadius: '2.4mm', background: p.color ? p.soft : '#fff', border: p.color ? 'none' : `0.25mm solid ${p.line}` }}><span>سفارش <b style={{ direction: 'ltr', display: 'inline-block', fontWeight: 900 }}>{c.o.id}</b></span><span>پشتیبانی <b style={{ fontWeight: 900 }}>{tel(c.phone)}</b></span></div>
      <Foot c={c} p={p} />
    </div> },
  },
  {
    id: 'next', label: 'کارت خرید بعدی', size: 'card', per: 'order', note: 'کد همین‌جا ساخته و برای همین مشتری فعال می‌شود و در «کدهای تخفیف» ثبت می‌شود؛ متن کارت با شرایط کد هم‌خوان می‌ماند.',
    fields: [['head', 'تیتر', 'line'], ['code', 'کد تخفیف', 'line'], ['offer', 'پیشنهاد', 'line'], ['until', 'اعتبار', 'line'], ['bhead', 'پشت کارت · تیتر', 'line'], ['steps', 'پشت کارت · مراحل (هر خط یک مرحله)', 'text'], ['terms', 'پشت کارت · شرایط', 'line']],
    def: (c) => ({ head: 'خرید بعدی شما', code: `NEXT-${c.o.id.replace(/\D/g, '').slice(-4)}`, offer: offerFa(NEXT0.pct, NEXT0.cap), until: `تا ${jd(new Date(Date.now() + NEXT0.days * 864e5))}`, bhead: 'استفاده از کد در سه قدم', steps: 'وارد حساب کاربری خود در سایت غنیمت شوید.\nکالای دلخواه را به سبد خرید اضافه کنید.\nدر مرحلهٔ پرداخت، کد روی کارت را وارد کنید.', terms: termsFa(NEXT0, c.name) }),
    suggest: (c) => (c.customerOrders >= 2 ? 'مشتری تکراری' : null),
    render: (v, _c, p) => { const m = v.offer.match(/([۰-۹0-9]+)\s*[٪%]/); const on = p.color ? '#fff' : p.ink
      return <div style={box('card', p, { borderRadius: '3mm', background: p.color ? p.brand : '#fff', border: p.color ? 'none' : `0.3mm solid ${p.ink}`, color: on, display: 'flex' })}>
        {p.color && <Water h={44} op={0.1} white style={{ right: '20mm', top: '4mm' }} />}
        <div style={{ flex: 1, minWidth: 0, position: 'relative', padding: '3.6mm 4mm 3.2mm', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.6mm' }}><Mark h={4.6} p={p} white={p.color} /><b style={{ fontSize: '8.6pt', fontWeight: 900 }}>{v.head}</b></div>
          <div style={{ marginTop: '2.4mm', padding: '1.4mm 2mm', border: `0.35mm dashed ${p.color ? 'rgba(255,255,255,.7)' : p.ink}`, borderRadius: '1.6mm', fontSize: '12pt', fontWeight: 900, letterSpacing: '0.5mm', direction: 'ltr', textAlign: 'center', fontFamily: `ui-monospace, Menlo, ${FONT}` }}>{v.code}</div>
          <p style={{ margin: '1.6mm 0 0', fontSize: '6.8pt', fontWeight: 800 }}>{v.offer}</p>
          <p style={{ margin: 'auto 0 0', display: 'flex', justifyContent: 'space-between', gap: '1mm', fontSize: '5.6pt', opacity: 0.85 }}><span>{v.until}</span><span>فقط با حساب کاربری خودتان</span></p>
        </div>
        <div style={{ flex: 'none', width: '27mm', background: p.color ? p.sun : '#fff', borderInlineStart: p.color ? 'none' : `0.3mm dashed ${p.ink}`, color: p.ink, display: 'grid', placeItems: 'center', alignContent: 'center', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
          <Spark s={3} c={p.color ? '#fff' : p.ink} style={{ left: '3mm', top: '4mm' }} /><Spark s={1.8} c={p.color ? p.brand : p.ink} style={{ right: '4mm', bottom: '6mm', opacity: 0.6 }} />
          {m ? <><b style={{ fontSize: '23pt', fontWeight: 900, lineHeight: 1 }}>{fa(m[1])}٪</b><span style={{ fontSize: '7pt', fontWeight: 800, marginTop: '1mm' }}>تخفیف</span></> : <Ghani s="party" mm={18} p={p} />}
        </div>
      </div> },
    back: (v, c, p) => <Back c={c} p={p} ac={p.brand} head={v.bhead} lines={lines(v.steps)} aside={<Ghani s="party" mm={14} p={p} />} foot={v.terms ? <p style={{ margin: '0.4mm 0 0', fontSize: '5.2pt', color: p.mut, lineHeight: 1.45 }}>{v.terms}</p> : null} />,
  },
  {
    id: 'inst', label: 'کارت خرید اقساطی', size: 'card', per: 'order', note: 'تعداد اقساط را سرویس اقساط تعیین می‌کند. اگر سرویس اطلاعات طرح را برگرداند، سه قسط بعدی با تاریخ و مبلغ چاپ می‌شود؛ وگرنه متن عمومی.',
    fields: [['head', 'تیتر', 'line'], ['note', 'یادداشت', 'line'], ['bhead', 'پشت کارت · تیتر', 'line'], ['btips', 'پشت کارت · نکته‌ها (هر خط یک نکته)', 'text']],
    def: (c) => ({ head: `خرید اقساطی${c.o.bnpl?.provider ? ` · ${c.o.bnpl.provider}` : ''}`, note: 'سررسیدها را در اپلیکیشن ارائه‌دهندهٔ اقساط هم می‌بینید.', bhead: 'یادآور اقساط', btips: `هر قسط را پیش از سررسید در ${c.o.bnpl?.provider ? `اپلیکیشن ${c.o.bnpl.provider}` : 'اپلیکیشن ارائه‌دهندهٔ اقساط'} پرداخت کنید.\nبرای پرسش دربارهٔ کالا یا سفارش، با پشتیبانی غنیمت تماس بگیرید.` }),
    suggest: (c) => (c.o.bnpl ? 'سفارش اقساطی' : null),
    render: (v, c, p) => { const all = c.o.bnpl?.schedule ?? []; const s = all.filter((x) => !x.paid).slice(0, 3); const on = p.color ? '#fff' : p.ink; const app = c.o.bnpl?.provider ? `اپلیکیشن ${c.o.bnpl.provider}` : 'اپلیکیشن سرویس اقساط'
      return <div style={box('card', p, { padding: '3.6mm 4.2mm', borderRadius: '3mm', background: p.color ? p.navy : '#fff', border: p.color ? 'none' : `0.3mm solid ${p.ink}`, color: on, display: 'flex', flexDirection: 'column' })}>
        {p.color && <><Halo d={46} c="rgba(255,255,255,.05)" style={{ left: '-18mm', bottom: '-24mm' }} /><Halo d={30} c="rgba(255,255,255,.05)" style={{ left: '-10mm', bottom: '-16mm' }} /><Water h={30} op={0.08} white style={{ left: '4mm', bottom: '4mm' }} /></>}
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Pill p={p} sun>{v.head}</Pill><Mark h={4.6} p={p} white={p.color} /></div>
        <div style={{ position: 'relative', marginTop: '2mm', fontSize: '6.8pt' }}>{s.length ? s.map((x, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `0.2mm dashed ${p.color ? 'rgba(255,255,255,.25)' : p.line}`, padding: '0.7mm 0' }}><span><b style={{ fontWeight: 900, color: p.color ? p.sun : p.ink }}>قسط {fa(i + 1)}</b> · {jd(x.due)}</span><b style={{ fontWeight: 900 }}>{toman(x.amount)}</b></div>) : <p style={{ margin: 0, opacity: 0.85, lineHeight: 1.7 }}>{all.length ? 'همهٔ اقساط پرداخت شده است.' : `تعداد، مبلغ و سررسید اقساط را در ${app} ببینید.`}</p>}</div>
        <p style={{ position: 'relative', margin: 'auto 0 0', fontSize: '5.4pt', opacity: 0.8 }}>{all.length && c.o.bnpl?.count ? `${fa(c.o.bnpl.count)} قسط · ` : ''}{v.note}</p>
      </div> },
    back: (v, c, p) => { const sc = c.o.bnpl?.schedule ?? []; const paid = sc.filter((x) => x.paid).length; const left = sc.filter((x) => !x.paid).reduce((a, x) => a + x.amount, 0)
      return <Back c={c} p={p} ac={p.color ? p.navy : p.ink} head={v.bhead} lines={lines(v.btips)} aside={<Ghani s="think" mm={13} p={p} />} extra={!sc.length ? undefined : <div style={{ display: 'flex', gap: '1.4mm', marginBottom: '1.4mm' }}>{[['پرداخت‌شده', `${fa(paid)} از ${fa(sc.length || c.o.bnpl?.count || 0)}`], ['مانده', left ? toman(left) : '—']].map(([k, x]) => <div key={k} style={{ flex: 1, padding: '0.9mm 1.6mm', borderRadius: '1.4mm', background: p.color ? p.soft : '#fff', border: p.color ? 'none' : `0.25mm solid ${p.ink}` }}><span style={{ display: 'block', fontSize: '5pt', color: p.mut }}>{k}</span><b style={{ fontSize: '6.8pt', fontWeight: 900 }}>{x}</b></div>)}</div>} />
    },
  },
  {
    id: 'yalda', label: 'کارت فال حافظ یلدا', size: 'A6', per: 'order', note: 'از ۲۰ آذر تا ۲ دی خودکار پیشنهاد می‌شود.',
    fields: [['head', 'تیتر', 'line'], ['b1', 'مصراع اول', 'line'], ['b2', 'مصراع دوم', 'line'], ['wish', 'آرزو', 'line']],
    def: (c) => { const h = HAFEZ[+c.o.id.replace(/\D/g, '') % HAFEZ.length]; return { head: 'شب یلدا مبارک', b1: h[0], b2: h[1], wish: `${c.first} عزیز، بلندترین شب سال به خوشی.` } },
    suggest: () => (isYalda() ? 'شب یلدا' : null),
    render: (v, c, p) => <div style={box('A6', p, { textAlign: 'center' })}>
      <Hero p={p} h={64} bg={p.color ? `linear-gradient(170deg, #4A0620, ${p.red})` : '#fff'}>
        {p.color && SEEDS.map(([x, y, s], i) => <span key={i} style={{ position: 'absolute', left: `${x}mm`, top: `${y}mm`, width: `${s}mm`, height: `${s * 1.25}mm`, borderRadius: '50% 50% 45% 45%', background: '#E8325A', opacity: 0.55, transform: `rotate(${i * 37}deg)` }} />)}
        <Moon p={p} style={{ left: '9mm', top: '8mm' }} />
        <Spark s={3} c={p.sun} style={{ right: '16mm', top: '12mm' }} /><Spark s={2} c="#fff" style={{ right: '28mm', top: '26mm', opacity: 0.8 }} /><Spark s={2.4} c={p.sun} style={{ left: '24mm', top: '40mm' }} />
        <div style={{ position: 'absolute', right: '7mm', top: '7mm' }}><Mark h={6.5} p={p} white={p.color} /></div>
        <div style={{ position: 'absolute', left: '50%', top: '18mm', transform: 'translateX(-50%)' }}><Ghani s="yalda" mm={40} p={p} /></div>
      </Hero>
      <div style={{ padding: '5mm 7mm 0' }}>
        <h2 style={{ margin: 0, fontSize: '17pt', fontWeight: 900, color: p.color ? p.red : p.ink }}>{v.head}</h2>
        <p style={{ margin: '0.6mm 0 0', fontSize: '7.6pt', color: p.mut }}>فال حافظ شما</p>
        <div style={{ position: 'relative', margin: '3.4mm 0 0', padding: '4mm 3mm', borderRadius: '3mm', background: p.color ? '#FFF1F4' : '#fff', border: p.color ? 'none' : `0.3mm solid ${p.ink}`, fontSize: '10pt', fontWeight: 800, lineHeight: 2, color: p.color ? '#5A0A24' : p.ink }}>
          <span style={{ position: 'absolute', right: '2mm', top: '-1mm', fontSize: '22pt', lineHeight: 1, color: p.color ? p.red : p.ink, opacity: 0.35 }}>«</span>
          <p style={{ margin: 0 }}>{v.b1}</p><p style={{ margin: 0 }}>{v.b2}</p>
        </div>
        <p style={{ margin: '3.4mm 0 0', fontSize: '8.4pt', fontWeight: 700 }}>{v.wish}</p>
      </div>
      <Foot c={c} p={p} />
    </div>,
  },
  {
    id: 'seal', label: 'برچسب پلمب دورپیچ', size: 'seal', per: 'order', note: 'روی درز کاغذ دورپیچ؛ روی برگهٔ برچسب A4 چاپ می‌شود.',
    fields: [['text', 'متن', 'line']],
    def: () => ({ text: 'پلمب غنیمت' }),
    suggest: (c) => (c.o.gift ? 'بستهٔ هدیه' : null),
    render: (v, c, p) => <div style={box('seal', p, { borderRadius: '50%', background: p.color ? `radial-gradient(circle at 35% 30%, #3A3AFF, ${p.brand} 60%, #0000B8)` : '#fff', border: p.color ? 'none' : `0.4mm solid ${p.ink}`, color: p.color ? '#fff' : p.ink, display: 'grid', placeItems: 'center', textAlign: 'center' })}>
      <div style={{ position: 'absolute', inset: '1.2mm', borderRadius: '50%', border: `0.5mm solid ${p.color ? p.sun : p.ink}` }} />
      <div style={{ position: 'absolute', inset: '2.6mm', borderRadius: '50%', border: `0.25mm dashed ${p.color ? 'rgba(255,255,255,.6)' : p.ink}` }} />
      <Spark s={2.4} c={p.sun} style={{ left: '7mm', top: '9mm' }} /><Spark s={1.6} c={p.color ? '#fff' : p.ink} style={{ right: '8mm', bottom: '10mm' }} />
      <div style={{ display: 'grid', placeItems: 'center', gap: '0.6mm' }}><Mark h={10} p={p} white={p.color} /><b style={{ fontSize: '7pt', fontWeight: 900 }}>{v.text}</b><span style={{ fontSize: '5pt', direction: 'ltr', opacity: 0.85 }}>{c.o.id}</span></div>
    </div>,
  },
]

/* ---------------- نمونه‌ها و صفحه‌بندی ---------------- */
type Inst = { key: string; def: Def; it?: Item }
/** برای چند کالا، قلم «both» یک کارت مشترک است مگر «هر کالا جدا» انتخاب شده باشد */
const merged = (c: Ctx, d: Def, sel?: BoxInsertSel) => d.per === 'both' && c.items.length > 1 && !sel?.each?.includes(d.id)
export const instancesOf = (c: Ctx, on: string[], sel?: BoxInsertSel): Inst[] => INSERTS.filter((d) => on.includes(d.id)).flatMap((d) => d.per === 'order' || merged(c, d, sel) ? [{ key: d.id, def: d }] : c.items.filter((it) => !d.only || d.only(c, it)).map((it) => ({ key: `${d.id}:${it.key}`, def: d, it })))
export const defaultOn = (c: Ctx) => INSERTS.filter((d) => d.suggest(c) && (d.per !== 'item' || c.items.some((it) => !d.only || d.only(c, it)))).map((d) => d.id)
const valuesOf = (sel: BoxInsertSel | undefined, c: Ctx, x: Inst): V => ({ ...x.def.def(c, x.it), ...(sel?.f?.[x.key] ?? {}) })

/** یک قلم با اندازهٔ واقعی؛ اگر برای آن نسخهٔ ویرایش آزاد ذخیره شده باشد، همان نشان داده می‌شود */
/** طرح با ابعاد پایه ساخته و با یک ضریب به اندازهٔ چاپ برده می‌شود؛ نسبت متفاوت، کادر طرح را کمی پهن‌تر یا بلندتر می‌کند نه کج */
function Scaled({ t, base, round, children }: { t: [number, number]; base: [number, number]; round?: boolean; children: (cd: [number, number]) => ReactNode }) {
  const k = Math.min(t[0] / base[0], t[1] / base[1]); const cd: [number, number] = [t[0] / k, t[1] / k]
  return <div style={{ width: `${t[0]}mm`, height: `${t[1]}mm`, position: 'relative', overflow: 'hidden', borderRadius: round ? '50%' : undefined, flex: 'none' }}>
    <div data-ins-content style={{ position: 'absolute', top: 0, right: 0, width: `${cd[0]}mm`, height: `${cd[1]}mm`, transform: Math.abs(k - 1) > 0.001 ? `scale(${k})` : undefined, transformOrigin: 'top right' }}>{children(cd)}</div>
  </div>
}
const WOPTS = { font: 1, margin: 0, footer: '', seal: true, hide: [] } as DocOpts
function Piece({ x, c, p, sel, ov, face }: { x: Inst; c: Ctx; p: Pal; sel?: BoxInsertSel; ov?: string; face?: 0 | 1 }) {
  const t = sizeOf(sel, x.def); const base = baseOf(x.def.size)
  if (x.def.size === 'pair') {
    const one = (f: 0 | 1) => <Scaled key={f} t={t} base={base}>{(cd) => <WarrantyCard unitId={x.it?.unit?.id ?? ''} opts={WOPTS} bw={!p.color} face={f} dim={cd} />}</Scaled>
    return face !== undefined ? one(face) : <div style={{ display: 'flex', gap: `${GAP}mm` }}>{one(0)}{one(1)}</div>
  }
  const side = (f: 0 | 1) => <Scaled key={f} t={t} base={base} round={x.def.size === 'seal'}>{(cd) => {
    if (ov && f === 0) return <div dangerouslySetInnerHTML={{ __html: ov }} />
    CUR = cd; try { return (f === 1 && x.def.back ? x.def.back : x.def.render)(valuesOf(sel, c, x), c, p, x.it) } finally { CUR = null }
  }}</Scaled>
  if (!twoOf(x.def, sel)) return side(0)
  return face !== undefined ? side(face) : <div style={{ display: 'flex', gap: `${GAP}mm` }}>{side(0)}<div contentEditable={false} style={{ display: 'contents' }}>{side(1)}</div></div>
}
const ovKey = (o: Order, key: string) => `ins:${o.id}:${key}`

// A4: محدودهٔ چاپ ۲۰۰×۲۸۷ با ۵ میلی‌متر حاشیه، تا چیزی کوچک یا بزرگ نشود. A6 با ۹۴٪ اندازه، دو در دو.
const A4W = 200, A4H = 287, GAP = 2.5
/** ضریب روی A4: اندازهٔ A6 پیش‌فرض ۹۴٪ تا چهار عدد جا شود؛ هر اندازهٔ دیگر واقعی، مگر از محدودهٔ چاپ بزرگ‌تر باشد */
const kA4 = (x: Inst, sel?: BoxInsertSel) => { const t = sizeOf(sel, x.def); const w = twoOf(x.def, sel) ? t[0] * 2 + GAP : t[0]
  return Math.min(x.def.size === 'A6' && t[0] === 105 && t[1] === 148 ? 0.94 : 1, A4W / w, A4H / t[1]) }
const cellOf = (x: Inst, sel?: BoxInsertSel): [number, number] => { const t = sizeOf(sel, x.def); const k = kA4(x, sel); return twoOf(x.def, sel) ? [t[0] * 2 * k + GAP, t[1] * k] : [t[0] * k, t[1] * k] }
function paginate(xs: Inst[], sel?: BoxInsertSel): Inst[][] {
  const order: Size[] = ['A6', 'pair', 'card', 'seal']
  const rank = (x: Inst) => order.indexOf(twoOf(x.def, sel) ? 'pair' : x.def.size); const sorted = [...xs].sort((a, b) => rank(a) - rank(b))
  const pages: Inst[][] = []; let cur: Inst[] = []; let rowW = 0, rowH = 0, usedH = 0
  for (const x of sorted) {
    const [w, h] = cellOf(x, sel)
    if (rowW && rowW + GAP + w > A4W) { usedH += rowH + GAP; rowW = 0; rowH = 0 }
    if (usedH + h > A4H) { pages.push(cur); cur = []; usedH = 0; rowW = 0; rowH = 0 }
    cur.push(x); rowW += (rowW ? GAP : 0) + w; rowH = Math.max(rowH, h)
  }
  if (cur.length) pages.push(cur)
  return pages
}

/** همهٔ برگه‌های چاپی: data-paper و data-pad روی هر برگه، برای چاپ و PDF با اندازهٔ دقیق */
function Sheets({ xs, c, p, sel, layout, ovs }: { xs: Inst[]; c: Ctx; p: Pal; sel?: BoxInsertSel; layout: 'a4' | 'own'; ovs: Record<string, { html: string } | undefined> }) {
  const cutBox = (x: Inst) => { const t = sizeOf(sel, x.def); const k = kA4(x, sel); const ov = ovs[ovKey(c.o, x.key)]?.html
    return <div key={x.key} style={{ display: 'flex', gap: `${GAP}mm`, flex: 'none' }}>{(twoOf(x.def, sel) ? [0, 1] as const : [undefined]).map((f, i) => <div key={i} style={{ width: `${t[0] * k}mm`, height: `${t[1] * k}mm`, outline: '0.2mm dashed #bbb', outlineOffset: '0.6mm', borderRadius: x.def.size === 'seal' ? '50%' : undefined }}><div style={{ transform: k !== 1 ? `scale(${k})` : undefined, transformOrigin: 'top right', width: `${t[0]}mm`, height: `${t[1]}mm` }}><Piece x={x} c={c} p={p} sel={sel} ov={x.def.size === 'seal' ? undefined : ov} face={f} /></div></div>)}</div> }
  const a4 = (pg: Inst[], i: number | string) => <div key={i} data-paper="A4" data-pad="5" className="ins-page" style={{ width: `${A4W}mm`, height: `${A4H}mm`, background: '#fff', display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start', gap: `${GAP}mm`, direction: 'rtl', boxSizing: 'border-box', position: 'relative' }}>{pg.map(cutBox)}</div>
  if (layout === 'a4') return <>{paginate(xs, sel).map(a4)}</>
  // هر قلم روی کاغذی هم‌اندازهٔ خودش؛ برچسب‌های گرد همیشه روی برگهٔ A4 برچسب
  const seals = xs.filter((x) => x.def.size === 'seal'); const rest = xs.filter((x) => x.def.size !== 'seal')
  return <>
    {rest.flatMap((x) => { const t = sizeOf(sel, x.def); return (twoOf(x.def, sel) ? [0, 1] as const : [undefined]).map((f) => <div key={`${x.key}-${f ?? ''}`} data-paper={`${t[0]}×${t[1]}`} data-w={t[0]} data-h={t[1]} data-pad="0" data-face={f} className="ins-page" style={{ background: '#fff', width: `${t[0]}mm`, height: `${t[1]}mm`, overflow: 'hidden' }}><Piece x={x} c={c} p={p} sel={sel} ov={ovs[ovKey(c.o, x.key)]?.html} face={f} /></div>) })}
    {seals.length > 0 && paginate(seals.flatMap((x) => Array.from({ length: 4 }, (_, i) => ({ ...x, key: `${x.key}-${i}` }))), sel).map((pg, i) => a4(pg, `s${i}`))}
  </>
}
const pagesIn = (root: HTMLElement | null): OutPage[] => [...(root?.querySelectorAll<HTMLElement>('.ins-page') ?? [])].map((el) => ({ el, paper: el.dataset.paper ?? 'A4', pad: Number(el.dataset.pad ?? 4), size: el.dataset.w ? { w: +el.dataset.w, h: +(el.dataset.h ?? 0) } : undefined, exact: true }))

/* ---------------- پنل اقلام داخل جعبهٔ سفارش ---------------- */
export function OrderInserts({ o, embedded }: { o: Order; embedded?: boolean }) {
  const d = useDB(); const s0 = useSession(); const nav = useNavigate()
  const c = useMemo(() => makeCtx(d, o), [d, o])
  const sel = d.boxInserts?.[o.id]
  const on = sel?.on ?? defaultOn(c); const color = sel?.color ?? true; const layout = sel?.layout ?? 'a4'
  const p = PAL(color)
  const xs = instancesOf(c, on, sel)
  const set = (fn: (x: BoxInsertSel) => void, audit?: { action: string; after?: string }) => mutate((db) => { db.boxInserts ??= {}; const cur = db.boxInserts[o.id] ??= {}; cur.on ??= [...on]; fn(cur) }, audit ? { action: audit.action, target: o.id, after: audit.after } : undefined)
  const [edit, setEdit] = useState<string | null>(null); const [preview, setPreview] = useState(false); const [busy, setBusy] = useState(false)
  const area = useRef<HTMLDivElement>(null)
  const last = sel?.prints?.[0]
  const cancelled = o.status === 'order.cancelled'
  const log = (how: string) => { const by = currentUser()?.name ?? 'کارشناس'; const names = [...new Set(xs.map((x) => x.def.label))]
    mutate((db) => { db.boxInserts ??= {}; const cur = db.boxInserts[o.id] ??= {}; cur.on ??= [...on]; (cur.prints ??= []).unshift({ at: new Date().toISOString(), by, items: names, layout, color }); const n = db.printLog.filter((y) => y.doc === 'inserts' && y.ref === o.id).length; db.printLog.unshift({ id: `PL-${Date.now().toString(36).slice(-5).toUpperCase()}I`, doc: 'inserts', label: 'اقلام داخل جعبه', ref: o.id, by, at: new Date().toISOString(), copy: n + 1, paper: layout === 'a4' ? 'A4' : 'اندازهٔ هر قلم' }) }, { action: 'چاپ اقلام داخل جعبه', target: o.id, after: `${how} · ${names.join('، ')} · ${color ? 'رنگی' : 'سیاه‌وسفید'}` }) }
  const print = async () => {
    if (!xs.length) return toast('هیچ قلمی انتخاب نشده است.', { tone: 'err' })
    if (nMissing) { if (await guardNext()) toast('کد ساخته شد. برای چاپ، دوباره «چاپ» را بزنید.'); return }
    if (s0.simulate === 'fail') return toast('چاپگر در دسترس نیست. اتصال چاپگر را بررسی کنید یا «دانلود PDF» را بزنید.', { tone: 'err' })
    log('چاپ'); printPages(pagesIn(area.current)).then((ok) => { if (!ok) toast('مرورگر پنجرهٔ چاپ را باز نکرد. «دانلود PDF» را بزنید و فایل را چاپ کنید.', { tone: 'err' }) })
  }
  const pdf = async () => { if (!xs.length) return toast('هیچ قلمی انتخاب نشده است.', { tone: 'err' }); if (!(await guardNext())) return; if (nMissing) await new Promise((r) => setTimeout(r, 120)); setBusy(true); try { saveBlob(await toPdf(pagesIn(area.current)), `ghanimat-inserts-${o.id}.pdf`); log('PDF'); toast('PDF اقلام داخل جعبه ساخته شد. هنگام چاپ، مقیاس را «اندازهٔ واقعی» یا ۱۰۰٪ بگذارید.') } catch (e) { toast(`ساخت PDF ناموفق بود: ${(e as Error).message}`, { tone: 'err' }) } finally { setBusy(false) } }
  const nx = on.includes('next') ? valuesOf(sel, c, { key: 'next', def: INSERTS.find((y) => y.id === 'next')! }) : null
  const nCode = (nx?.code ?? '').trim().toUpperCase(); const nRec = nx ? d.codes.find((y) => y.id === nCode) : undefined; const nMissing = !!nx && !nRec
  const quickNext = () => { const f = fromOffer(nx?.offer ?? ''); if (createNextCode(o, nCode, f, on)) { toast(`کد ${nCode} ساخته و برای ${f.only ? c.name : 'همهٔ مشتریان'} فعال شد.`); return true } toast('کد روی کارت معتبر نیست؛ از «ویرایش متن و ابعاد» کد را اصلاح کنید.', { tone: 'err' }); setEdit('next'); return false }
  const guardNext = async () => { if (!nMissing) return true; return (await confirm({ title: `کد ${nCode || 'کارت خرید بعدی'} هنوز ساخته نشده است`, body: `این کد روی کارت خرید بعدی چاپ می‌شود اما در سیستم وجود ندارد و مشتری هنگام پرداخت پیام «کد نامعتبر» می‌گیرد. با شرایط همین کارت (${nx?.offer}، ${fa(NEXT0.days)} روز، فقط برای ${c.name}) ساخته و فعال شود؟`, confirm: 'ساخت کد و ادامه' })) && quickNext() }
  const pages = layout === 'a4' ? paginate(xs, sel).length : xs.reduce((a, x) => a + (twoOf(x.def, sel) ? 2 : x.def.size === 'seal' ? 0 : 1), 0) + (xs.some((x) => x.def.size === 'seal') ? 1 : 0)
  const ovs = d.docOverrides as Record<string, { html: string } | undefined>

  if (sel?.skip) return <Card title="اقلام داخل جعبه" id="ins-card" actions={<Button size="sm" onClick={() => set((x) => { x.skip = false }, { action: 'اقلام داخل جعبه دوباره فعال شد' })}>فعال‌کردن دوباره</Button>}><p className="text-13 text-t2">برای این سفارش اقلام چاپی داخل جعبه گذاشته نمی‌شود.</p></Card>

  const body = <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      <Segmented value={color ? 'c' : 'bw'} onChange={(v) => set((x) => { x.color = v === 'c' })} options={[['c', 'چاپگر رنگی'], ['bw', 'سیاه‌وسفید']]} />
      <Segmented value={layout} onChange={(v) => set((x) => { x.layout = v as 'a4' | 'own' })} options={[['a4', 'چیدن روی A4 با خط برش'], ['own', 'هر قلم روی کاغذ خودش']]} />
      <span className="mr-auto text-11 text-t3">{fa(xs.length)} قلم · {fa(pages)} برگه{layout === 'a4' ? ' A4' : ''}</span>
    </div>
    <ul className="divide-y divide-line rounded-xl border border-line">
      {INSERTS.map((df) => { const n = df.per === 'order' || merged(c, df, sel) ? 1 : c.items.filter((it) => !df.only || df.only(c, it)).length; const mg = merged(c, df, sel); if (!n) return null; const why = df.suggest(c); const active = on.includes(df.id); const first = instancesOf(c, [df.id], sel)[0]
        return <li key={df.id} className={cx('grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-3 py-2.5 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto]', !active && 'opacity-60')}>
          <Toggle on={active} label={df.label} onChange={(v) => set((x) => { x.on = v ? [...new Set([...(x.on ?? on), df.id])] : (x.on ?? on).filter((y) => y !== df.id) })} />
          <button type="button" onClick={() => setEdit(df.id)} className="grid h-14 w-12 shrink-0 place-items-center overflow-hidden rounded-md border border-line bg-white" aria-label={`پیش‌نمایش ${df.label}`}>{first && <div aria-hidden className="pointer-events-none" style={{ zoom: fitZoom(df, sizeOf(sel, df), 44, 52, 1, sel) }}><Piece x={first} c={c} p={p} sel={sel} ov={ovs[ovKey(o, first.key)]?.html} /></div>}</button>
          <div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-1.5 text-13 font-semibold">{df.label}{n > 1 && <Badge dot={false}>{fa(n)} عدد</Badge>}{mg && <Badge tone="success" dot={false}>یک کارت برای {fa(c.items.length)} کالا</Badge>}<button type="button" onClick={() => setEdit(df.id)} className="rounded-full focus-visible:outline-2 focus-visible:outline-brand" title="تغییر ابعاد چاپ"><Badge tone={sel?.sz?.[df.id] ? 'info' : 'neutral'} dot={false}>{SIZE_FA(df, sizeOf(sel, df), sel)}</Badge></button>{why && <Badge tone="brand" dot={false}>پیشنهاد: {why}</Badge>}{df.id === 'next' && active && (nRec ? <Badge tone={nRec.active ? 'success' : 'neutral'}>{nRec.active ? 'کد در سیستم فعال است' : 'کد غیرفعال است'}</Badge> : <Badge tone="warning">کد هنوز ساخته نشده</Badge>)}</p><p className="text-11 text-t3">{df.note}</p></div>
          <Button size="sm" variant="ghost" className="col-span-3 justify-self-end sm:col-span-1" icon={<Pencil size={13} />} onClick={() => setEdit(df.id)}>{df.fields.length ? 'ویرایش متن و ابعاد' : 'ابعاد و پیش‌نمایش'}</Button>
        </li> })}
    </ul>
    {nMissing && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-warning/40 bg-warning-bg px-3 py-2 text-12 text-warning"><span className="min-w-0 flex-1">کد <b className="ltr inline-block font-mono">{nCode || '—'}</b> روی کارت خرید بعدی چاپ می‌شود ولی هنوز در کدهای تخفیف ساخته نشده است.</span><Button size="sm" variant="primary" onClick={quickNext}>ساخت و فعال‌سازی با شرایط کارت</Button><Button size="sm" variant="ghost" onClick={() => setEdit('next')}>تنظیم شرایط</Button></div>}
    <div className="flex flex-wrap items-center gap-2">
      <Button icon={<Eye size={14} />} onClick={() => setPreview(true)} disabled={!xs.length}>پیش‌نمایش برگه‌ها</Button>
      <Button icon={<Download size={14} />} loading={busy} onClick={() => void pdf()} disabled={!xs.length}>دانلود PDF</Button>
      <Button variant="primary" icon={<Printer size={14} />} onClick={print} disabled={!xs.length || cancelled}>چاپ {fa(xs.length)} قلم</Button>
      <span className="mr-auto flex items-center gap-2 text-11 text-t3">{last ? <Badge tone="success">چاپ شد · {rel(last.at)} · {last.by}</Badge> : <Badge tone="warning">هنوز چاپ نشده</Badge>}
        <button className="underline hover:text-brand" onClick={async () => { if (await confirm({ title: 'این سفارش اقلام چاپی نداشته باشد؟', body: 'هر وقت خواستید، از همین کارت دوباره فعالش کنید.', confirm: 'بدون اقلام چاپی' })) set((x) => { x.skip = true }, { action: 'اقلام داخل جعبه برای این سفارش گذاشته نمی‌شود' }) }}>این سفارش بدون اقلام چاپی</button></span>
    </div>
    {!embedded && <p className="text-11 text-t3">برای دقیق‌ترین اندازه، در پنجرهٔ چاپ مقیاس را «اندازهٔ واقعی» بگذارید. کاغذ پیشنهادی: گلاسه یا تحریر ۱۶۰ تا ۲۵۰ گرمی برای کارت‌ها، برگهٔ برچسب A4 برای پلمب. <button className="underline hover:text-brand" onClick={() => nav(`/admin/print?doc=inserts&orders=${o.id}`)}>باز کردن در مرکز چاپ</button></p>}
    {/* نسخهٔ اندازهٔ واقعی برای چاپ و PDF، بیرون از دید */}
    <div ref={area} aria-hidden className="pointer-events-none fixed top-0 -left-[9999px] opacity-0"><Sheets xs={xs} c={c} p={p} sel={sel} layout={layout} ovs={ovs} /></div>
    <PreviewModal open={preview} onClose={() => setPreview(false)} xs={xs} c={c} p={p} sel={sel} layout={layout} ovs={ovs} onPrint={print} onPdf={() => void pdf()} busy={busy} />
    {edit && <EditDrawer o={o} c={c} p={p} sel={sel} def={INSERTS.find((x) => x.id === edit)!} onClose={() => setEdit(null)} set={set} />}
  </div>
  return embedded ? body : <Card id="ins-card" defaultOpen={false} summary={<span className="flex flex-wrap items-center gap-2 text-t2">{fa(xs.length)} قلم آماده · {color ? 'رنگی' : 'سیاه‌وسفید'} · {layout === 'a4' ? 'روی A4' : 'هر قلم روی کاغذ خودش'}{last ? <Badge tone="success">چاپ شد · {rel(last.at)}</Badge> : <Badge tone="warning">هنوز چاپ نشده</Badge>}</span>} title={<>اقلام داخل جعبه<span className="mr-2 text-11 font-normal text-t3">اختصاصی همین سفارش، با چاپگر خودتان</span></>}>{body}</Card>
}

function PreviewModal({ open, onClose, xs, c, p, sel, layout, ovs, onPrint, onPdf, busy }: { open: boolean; onClose: () => void; xs: Inst[]; c: Ctx; p: Pal; sel?: BoxInsertSel; layout: 'a4' | 'own'; ovs: Record<string, { html: string } | undefined>; onPrint: () => void; onPdf: () => void; busy: boolean }) {
  return <Modal open={open} onClose={onClose} wide title={`پیش‌نمایش اقلام داخل جعبه · ${c.o.id}`} footer={<div className="flex w-full justify-end gap-2"><Button icon={<Download size={14} />} loading={busy} onClick={onPdf}>دانلود PDF</Button><Button variant="primary" icon={<Printer size={14} />} onClick={onPrint}>چاپ</Button></div>}>
    <div className="max-h-[64vh] overflow-auto rounded-xl border border-line bg-neutral-bg p-4"><div className="flex flex-wrap items-start justify-center gap-4 [&_.ins-page]:shadow-float" style={{ zoom: layout === 'a4' ? 0.55 : 0.75 }}><Sheets xs={xs} c={c} p={p} sel={sel} layout={layout} ovs={ovs} /></div></div>
  </Modal>
}

function EditDrawer({ o, c, p, sel, def, onClose, set }: { o: Order; c: Ctx; p: Pal; sel?: BoxInsertSel; def: Def; onClose: () => void; set: (fn: (x: BoxInsertSel) => void, a?: { action: string; after?: string }) => void }) {
  const d = useDB(); const xs = instancesOf(c, [def.id], sel); const [i, setI] = useState(0); const x = xs[Math.min(i, xs.length - 1)]
  const v = x ? valuesOf(sel, c, x) : {}; const ov = x ? (d.docOverrides as Record<string, { html: string; at: string } | undefined>)[ovKey(o, x.key)] : undefined
  const [free, setFree] = useState(false); const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { setFree(false) }, [i])
  const put = (k: string, val: string) => x && set((s) => { (s.f ??= {})[x.key] = { ...(s.f[x.key] ?? {}), [k]: val } })
  if (!x) return null
  return <Drawer open onClose={onClose} width={720} title={`${def.label}${xs.length > 1 ? ` · ${x.it?.short ?? ''}` : ''}`}
    footer={<><Button variant="primary" onClick={onClose}>تمام</Button><Button variant="ghost" icon={<RotateCcw size={14} />} onClick={async () => { if (!(await confirm({ title: 'متن خودکار برگردد؟', body: 'متن‌های ویرایش‌شده و نسخهٔ ویرایش آزاد همین قلم پاک می‌شوند و متن از دادهٔ سفارش ساخته می‌شود.', confirm: 'بازگشت به متن خودکار' }))) return; set((s) => { if (s.f) delete s.f[x.key] }, { action: 'بازگشت متن قلم داخل جعبه', after: def.label }); mutate((db) => { delete db.docOverrides[ovKey(o, x.key)] }) }}>بازگشت به متن خودکار</Button></>}>
    <div className="space-y-4">
      {def.per === 'both' && c.items.length > 1 && <div className="flex flex-wrap items-center gap-2"><Segmented value={merged(c, def, sel) ? 'one' : 'each'} onChange={(k) => { setI(0); set((s) => { const e = new Set(s.each ?? []); if (k === 'each') e.add(def.id); else e.delete(def.id); s.each = [...e] }, { action: 'تغییر شیوهٔ چاپ قلم داخل جعبه', after: `${def.label} · ${k === 'each' ? 'هر کالا جدا' : 'یک کارت برای همه'}` }) }} options={[['one', `یک کارت برای هر ${fa(c.items.length)} کالا`], ['each', 'برای هر کالا یک کارت']]} /><span className="text-11 text-t3">{merged(c, def, sel) ? 'یک برگه؛ همهٔ کالاها با کد و گارانتی فهرست می‌شوند.' : `${fa(c.items.length)} کارت جدا، برای وقتی کالاها در جعبه‌های جدا می‌روند.`}</span></div>}
      {def.back && <div className="flex flex-wrap items-center gap-2"><Segmented value={twoOf(def, sel) ? 'two' : 'one'} onChange={(k) => set((s) => { const e = new Set(s.single ?? []); if (k === 'one') e.add(def.id); else e.delete(def.id); s.single = [...e] }, { action: 'تغییر رو و پشت قلم داخل جعبه', after: `${def.label} · ${k === 'one' ? 'فقط رو' : 'دورو'}` })} options={[['two', 'دورو: رو و پشت'], ['one', 'فقط رو']]} /><span className="text-11 text-t3">{twoOf(def, sel) ? 'روی A4 رو و پشت کنار هم چاپ می‌شوند؛ از خط وسط تا و چسبانده شود. در «هر قلم روی کاغذ خودش» برای چاپگر دورو، رو و پشت دو صفحهٔ پشت‌سرهم‌اند.' : 'فقط روی کارت چاپ می‌شود.'}</span></div>}
      {xs.length > 1 && <Segmented value={String(i)} onChange={(k) => setI(+k)} options={xs.map((y, k) => [String(k), y.it?.short ?? `#${k + 1}`] as [string, string])} />}
      <div className="grid place-items-center rounded-xl border border-line bg-neutral-bg p-4">
        <div ref={ref} contentEditable={free} suppressContentEditableWarning className={free ? 'rounded outline-2 outline-dashed outline-offset-4 outline-[#0000ff]' : ''} style={{ zoom: fitZoom(def, sizeOf(sel, def), 620, 560, 2.4, sel) }}>
          <Piece x={x} c={c} p={p} sel={sel} ov={ov?.html} />
        </div>
      </div>
      {def.size !== 'pair' && <div className="flex flex-wrap items-center gap-2 text-12">
        {!free ? <Button size="sm" icon={<Pencil size={13} />} onClick={() => setFree(true)}>{twoOf(def, sel) ? 'ویرایش آزاد روی کارت (رو)' : 'ویرایش آزاد روی خود کارت'}</Button>
          : <><Button size="sm" variant="primary" icon={<Save size={13} />} onClick={() => { const html = ref.current?.querySelector('[data-ins-content]')?.innerHTML ?? ''; mutate((db) => { db.docOverrides[ovKey(o, x.key)] = { html, at: new Date().toISOString() } }, { action: 'ویرایش آزاد قلم داخل جعبه', target: o.id, after: def.label }); setFree(false); toast('این نسخه ذخیره شد و همین چاپ می‌شود.') }}>ذخیرهٔ این نسخه</Button><Button size="sm" variant="ghost" onClick={() => setFree(false)}>انصراف</Button><span className="text-t2">روی هر متن کارت بزنید و بنویسید.</span></>}
        {ov && !free && <Badge tone="warning">نسخهٔ ویرایش آزاد · {rel(ov.at)}</Badge>}
      </div>}
      {def.fields.length > 0 && !ov && <div className="grid gap-3 sm:grid-cols-2">{def.fields.map(([k, l, t]) => <div key={k} className={t === 'text' ? 'sm:col-span-2' : undefined}><Field label={l}>{t === 'text' ? <Textarea rows={4} value={v[k] ?? ''} onChange={(e) => put(k, e.target.value)} /> : <Input value={v[k] ?? ''} onChange={(e) => put(k, e.target.value)} />}</Field></div>)}</div>}
      {ov && <p className="rounded-md bg-warning-bg px-3 py-2 text-12 text-warning">این قلم با ویرایش آزاد ذخیره شده است؛ برای استفاده دوباره از فرم، «بازگشت به متن خودکار» را بزنید.</p>}
      {def.size === 'pair' && <p className="rounded-md bg-neutral-bg px-3 py-2 text-12 text-t2">متن کارت گارانتی از پروندهٔ گارانتی همان واحد می‌آید و از بخش «گارانتی» ویرایش می‌شود.</p>}
      {def.id === 'next' && <NextCodePanel o={o} c={c} code={v.code ?? ''} v={v} put={put} />}
      <SizePicker def={def} sel={sel} set={set} />
      <p className="text-11 text-t3">{def.note}</p>
    </div>
  </Drawer>
}

/** کد تخفیف کارت خرید بعدی در پایگاه‌داده: ساخت، وضعیت، فعال/غیرفعال و هم‌خوانی متن کارت */
function NextCodePanel({ o, c, code, v, put }: { o: Order; c: Ctx; code: string; v: V; put: (k: string, val: string) => void }) {
  const d = useDB(); const nav = useNavigate(); const sel = d.boxInserts?.[o.id]
  const k = code.trim().toUpperCase(); const cd = d.codes.find((x) => x.id === k)
  const [f, setF] = useState<NextF>(NEXT0); const setP = (x: Partial<NextF>) => setF((y) => ({ ...y, ...x }))
  const n = (t: string) => +toEn(t).replace(/[^\d]/g, '') || 0
  const mine = cd && (cd.cond.includes(o.id) || cd.customerId === o.customerId)
  const err = !k ? 'کد خالی است.' : !codeOk(k) ? 'فقط حروف بزرگ انگلیسی، عدد و خط تیره؛ دست‌کم ۳ نویسه.' : f.pct < 1 || f.pct > 50 ? 'درصد بین ۱ تا ۵۰' : f.days < 1 ? 'مدت اعتبار را وارد کنید.' : ''
  const fresh = () => { const b = `NEXT-${o.id.replace(/\D/g, '').slice(-4)}`; let t = b, i = 2; while (d.codes.some((x) => x.id === t)) t = `${b}-${i++}`; put('code', t) }
  if (cd) {
    const exp = cd.expires ? new Date(cd.expires) : null; const dead = exp && exp.getTime() < Date.now(); const full = cd.limit > 0 && cd.used >= cd.limit
    const want = { offer: offerFa(+toEn(cd.value.match(/[۰-۹\d]+/)?.[0] ?? '0'), cd.cap ?? 0), until: exp ? `تا ${jd(exp)}` : (v.until ?? '') }
    const off = v.offer !== want.offer || v.until !== want.until
    const who = cd.customerId ? d.customers.find((x) => x.id === cd.customerId)?.name ?? 'یک مشتری' : 'همهٔ مشتریان'
    return <div className={cx('rounded-xl border p-3 text-12', mine ? 'border-success/40 bg-success-bg/40' : 'border-warning/50 bg-warning-bg')}>
      <div className="flex flex-wrap items-center gap-2"><b className="text-13">کد تخفیف در سیستم</b><span className="ltr font-mono font-bold">{cd.id}</span>
        {!mine ? <Badge tone="warning">متعلق به سفارش یا مشتری دیگر</Badge> : !cd.active ? <Badge tone="neutral">غیرفعال</Badge> : dead ? <Badge tone="danger">منقضی</Badge> : full ? <Badge tone="neutral">استفاده شده</Badge> : <Badge tone="success">فعال و قابل استفاده</Badge>}
        {mine && <span className="mr-auto"><Toggle on={cd.active} label="فعال" text={cd.active ? 'فعال' : 'غیرفعال'} onChange={(a) => mutate((db) => { const z = db.codes.find((x) => x.id === cd.id); if (z) z.active = a }, { action: a ? 'فعال‌کردن کد تخفیف' : 'غیرفعال‌کردن کد تخفیف', target: cd.id, after: `کارت خرید بعدی · ${o.id}` })} /></span>}</div>
      {mine ? <>
        <ul className="mt-2 grid gap-x-4 gap-y-1 text-t2 sm:grid-cols-2"><li>تخفیف: <b className="text-t1">{cd.value}</b></li><li>برای: <b className="text-t1">{who}</b></li><li>اعتبار: <b className="text-t1">{exp ? jd(exp) : 'بدون تاریخ'}</b></li><li>استفاده: <b className="text-t1">{fa(cd.used)} از {cd.limit ? fa(cd.limit) : 'نامحدود'}</b></li></ul>
        {off && <p className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-warning-bg px-2.5 py-1.5 text-warning">متن کارت با شرایط کد یکی نیست.<Button size="sm" variant="ghost" onClick={() => { put('offer', want.offer); put('until', want.until) }}>هم‌خوان کردن متن کارت</Button></p>}
        <p className="mt-2 flex flex-wrap items-center gap-3 text-11 text-t3">مشتری کد را هنگام پرداخت وارد می‌کند و تخفیف روی سبدش اعمال می‌شود.<button type="button" className="underline hover:text-brand" onClick={() => nav('/admin/pricing?tab=codes')}>مشاهده در کدهای تخفیف</button></p>
      </> : <p className="mt-2 flex flex-wrap items-center gap-2 text-warning">این کد پیش‌تر برای «{cd.cond || cd.title || 'کاربرد دیگری'}» ساخته شده است. برای این سفارش کد تازه بگذارید.<Button size="sm" onClick={fresh}>کد تازه</Button></p>}
    </div>
  }
  return <div className="rounded-xl border border-dashed border-brand/50 bg-brand-tint/40 p-3 text-12">
    <div className="flex flex-wrap items-center gap-2"><b className="text-13">کد تخفیف در سیستم</b><span className="ltr font-mono font-bold">{k || '—'}</span><Badge tone="warning">هنوز ساخته نشده</Badge></div>
    <p className="mt-1 text-t2">این کد روی کارت چاپ می‌شود؛ تا ساخته نشود، مشتری هنگام پرداخت پیام «کد نامعتبر» می‌گیرد.</p>
    <div className="mt-3 grid gap-3 sm:grid-cols-4">
      <Field label="درصد تخفیف"><Input className="ltr text-left" inputMode="numeric" value={f.pct ? String(f.pct) : ''} onChange={(e) => setP({ pct: n(e.target.value) })} /></Field>
      <Field label="سقف تخفیف (تومان)" help={f.cap ? amountFa(f.cap) : 'بدون سقف'}><Input className="ltr text-left" inputMode="numeric" value={f.cap ? String(f.cap) : ''} onChange={(e) => setP({ cap: n(e.target.value) })} /></Field>
      <Field label="اعتبار"><Segmented value={String(f.days)} onChange={(x) => setP({ days: +x })} options={[['30', '۳۰ روز'], ['60', '۶۰ روز'], ['90', '۹۰ روز']]} /></Field>
      <Field label="دفعات استفاده" help={f.uses ? undefined : 'نامحدود'}><Input className="ltr text-left" inputMode="numeric" value={String(f.uses)} onChange={(e) => setP({ uses: n(e.target.value) })} /></Field>
    </div>
    <div className="mt-2 flex flex-wrap items-center gap-3"><Toggle on={f.only} label="فقط برای همین مشتری" text={`فقط برای ${c.name}`} onChange={(x) => setP({ only: x })} />
      <span className="text-t3">روی کارت: «{offerFa(f.pct, f.cap)}» · تا {jd(new Date(Date.now() + f.days * 864e5))}</span></div>
    {err && k && <p className="mt-2 text-danger">{err}</p>}
    <div className="mt-3 flex flex-wrap items-center gap-2"><Button variant="primary" disabled={!!err} onClick={() => { if (k !== code) put('code', k); if (createNextCode(o, k, f, sel?.on ?? defaultOn(c))) toast(`کد ${k} ساخته و فعال شد؛ در «کدهای تخفیف» ثبت شد و متن کارت به‌روز شد.`); else toast('ساخت کد ممکن نشد؛ این کد پیش‌تر ساخته شده است.', { tone: 'err' }) }}>ساخت و فعال‌سازی کد</Button><span className="text-11 text-t3">ثبت در «کدهای تخفیف» با سابقهٔ تغییرات</span></div>
  </div>
}

/** ضریب نمایش برای جا شدن یک قلم در کادری به پیکسل */
const fitZoom = (df: Def, t: [number, number], w: number, h: number, max = 1, sel?: BoxInsertSel) => { const pw = twoOf(df, sel) ? t[0] * 2 + GAP : t[0]; return Math.min(max, w / (pw * 3.78), h / (t[1] * 3.78)) }

/** ابعاد چاپ هر قلم: اندازه‌های آماده یا دلخواه؛ برای همهٔ نمونه‌های همین قلم در این سفارش */
function SizePicker({ def, sel, set }: { def: Def; sel?: BoxInsertSel; set: (fn: (x: BoxInsertSel) => void, a?: { action: string; after?: string }) => void }) {
  const t = sizeOf(sel, def); const pre = PRESETS[def.size].find(([, w, h]) => w === t[0] && h === t[1]); const round = def.size === 'seal'
  const [custom, setCustom] = useState(!pre); const [w, setW] = useState(String(t[0])); const [h, setH] = useState(String(t[1]))
  const save = (nw: number, nh: number, label?: string) => set((s) => { const base = baseOf(def.size); if (nw === base[0] && nh === base[1]) { if (s.sz) delete s.sz[def.id] } else (s.sz ??= {})[def.id] = [nw, nh] }, { action: 'تغییر ابعاد چاپ قلم داخل جعبه', after: `${def.label} · ${label ?? `${mm(nw)}×${mm(nh)} میلی‌متر`}` })
  const apply = () => { const cl = (v: string, max: number) => Math.min(max, Math.max(LIM.min, Math.round((parseFloat(v.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace('٫', '.')) || 0) * 10) / 10))
    const nw = cl(w, round ? Math.min(LIM.w, LIM.h) : def.size === 'pair' ? (LIM.w - GAP) / 2 : LIM.w); const nh = round ? nw : cl(h, LIM.h)
    setW(String(nw)); setH(String(nh)); save(nw, nh) }
  const chip = (on: boolean) => cx('rounded-lg border px-2.5 py-1.5 text-12 transition-colors', on ? 'border-brand bg-brand-tint font-semibold text-brand' : 'border-line text-t2 hover:bg-surface-2')
  return <div className="space-y-2 rounded-xl border border-line p-3">
    <p className="flex items-center gap-2 text-13 font-semibold">ابعاد چاپ<span className="text-11 font-normal text-t3">{def.size === 'pair' ? 'اندازهٔ هر رو' : round ? 'قطر برچسب' : 'عرض × ارتفاع'} · برای همهٔ «{def.label}»های این سفارش</span></p>
    <div className="flex flex-wrap gap-1.5">
      {PRESETS[def.size].map(([l, pw, ph]) => <button key={l} type="button" className={chip(!custom && pw === t[0] && ph === t[1])} onClick={() => { setCustom(false); setW(String(pw)); setH(String(ph)); save(pw, ph, l) }}>{l}</button>)}
      <button type="button" className={chip(custom)} onClick={() => setCustom(true)}>اندازهٔ دلخواه</button>
    </div>
    {custom && <div className="flex flex-wrap items-end gap-2">
      <div className="w-28"><Field label={round ? 'قطر (میلی‌متر)' : 'عرض (میلی‌متر)'}><Input inputMode="decimal" dir="ltr" value={w} onChange={(e) => setW(e.target.value)} onBlur={apply} onKeyDown={(e) => { if (e.key === 'Enter') apply() }} /></Field></div>
      {!round && <div className="w-28"><Field label="ارتفاع (میلی‌متر)"><Input inputMode="decimal" dir="ltr" value={h} onChange={(e) => setH(e.target.value)} onBlur={apply} onKeyDown={(e) => { if (e.key === 'Enter') apply() }} /></Field></div>}
      <Button size="sm" onClick={apply}>اعمال</Button>
    </div>}
    <p className="text-11 text-t3">طرح با همان نسبت بزرگ یا کوچک می‌شود و کادرش تا لبهٔ اندازهٔ تازه کشیده می‌شود؛ متن‌ها نمی‌شکنند. حداقل {fa(LIM.min)} و حداکثر {fa(LIM.w)}×{fa(LIM.h)} میلی‌متر (محدودهٔ چاپ A4). در حالت «هر قلم روی کاغذ خودش»، کاغذ چاپ هم همین اندازه می‌شود.</p>
  </div>
}
