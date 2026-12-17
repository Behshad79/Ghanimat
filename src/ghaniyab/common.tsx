// ابزارهای مشترک صفحه‌های غنی‌یاب
import type { ReactNode } from 'react'
import { ImageOff } from 'lucide-react'
import { currentUser, mutate, useDB } from '@/shared/lib/store'
import type { DB } from '@/shared/data/seed'
import { GY_SAMPLES, type GyEvent, type GyEventKind, type GyRef, type GyScan, type GyTrip } from '@/shared/data/ghaniyab'
import { cx } from '@/shared/ui/base'
import { num } from '@/shared/lib/fa'

export function useGy() {
  const d = useDB(); const g = d.ghaniyab
  const trip = g.trips.find((t) => t.id === g.activeTrip) ?? g.trips[0]
  return { d, g, trip }
}
export const me = () => currentUser()?.name ?? 'خریدار'
/** نوع رخداد تاریخچه از روی عنوان کار */
const KIND: Record<string, GyEventKind> = {
  'استعلام کالا': 'search', 'استعلام دسته‌جمعی': 'search', 'ثبت قیمت فروشنده': 'price', 'ثبت قیمت در تحلیل دسته‌جمعی': 'price', 'ثبت وزن': 'price',
  'ثبت خرید': 'buy', 'ویرایش ریز خرید': 'buy', 'لغو ثبت خرید': 'buy', 'شاید بعداً': 'maybe', 'نخریدیم': 'skip', 'اصلاح تشخیص کالا': 'fix', 'انتخاب کالا برای عکس': 'fix', 'ثبت یادداشت': 'note', 'افزودن ویژگی کالا': 'fix', 'افزودن مقدار ویژگی': 'fix', 'حذف ویژگی کالا': 'fix', 'حذف مقدار ویژگی': 'fix',
  'ثبت فروشندهٔ تازه': 'vendor', 'ویرایش فروشنده': 'vendor', 'ورود به فروشگاه': 'enter', 'خروج از فروشگاه': 'leave', 'ارسال خرید سفر به پنل': 'send',
}
export type GyCtx = Pick<GyEvent, 'scanId' | 'scanIds' | 'vendorId' | 'batchId' | 'query' | 'photos' | 'value'> & { kind?: GyEventKind }
/** تغییر دادهٔ غنی‌یاب: در لاگ ممیزی پنل و در تاریخچهٔ غنی‌یاب ثبت می‌شود */
export const gm = (fn: (x: DB) => void, action?: string, target = '', ctx: GyCtx | ((x: DB) => GyCtx) = {}) => mutate((x) => {
  fn(x)
  if (!action) return
  const c = typeof ctx === 'function' ? ctx(x) : ctx
  const { kind, ...rest } = c
  const g = x.ghaniyab; g.events ??= []
  g.events.unshift({ id: uid('ge'), at: new Date().toISOString(), by: me(), tripId: g.activeTrip, kind: kind ?? KIND[action] ?? (action.includes('سفر') ? 'trip' : 'note'), title: action, detail: target || undefined, ...rest })
  if (g.events.length > 800) g.events.length = 800
}, action ? { action: `غنی‌یاب: ${action}`, target } : undefined)
export const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
export const local = (n: number, t: GyTrip) => `${num(n)} ${t.currency}`
export const mToman = (n: number) => { const a = Math.abs(n); const s = a >= 1e9 ? `${(a / 1e9).toFixed(2).replace(/\.?0+$/, '')} میلیارد` : a >= 1e6 ? `${(a / 1e6).toFixed(1).replace(/\.0$/, '')} میلیون` : num(a); return `${n < 0 ? '−' : ''}${s.replace(/\d/g, (c) => '۰۱۲۳۴۵۶۷۸۹'[+c]).replace('.', '٫')}` }

/** تصویر کالا: عکس خریدار، عکس نمونه یا تصویر مرجع؛ اگر هیچ‌کدام نبود، کادر خالی با نام برند */
export function Thumb({ scan, ref, size = 56, className }: { scan?: GyScan; ref?: GyRef; size?: number; className?: string }) {
  const src = scan?.photo ?? GY_SAMPLES.find((s) => s.key === scan?.sample)?.image ?? ref?.image
  return (
    <div className={cx('grid shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-surface-2', className)} style={{ width: size, height: size }}>
      {src ? <img src={src} alt="" className="size-full object-cover" /> : ref ? <span className="px-1 text-center text-11 font-bold leading-4 text-t2">{ref.brand}</span> : <ImageOff size={18} className="text-t3" />}
    </div>
  )
}

export function Sect({ title, hint, children, right }: { title: ReactNode; hint?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface p-3.5">
      <div className="mb-2.5 flex items-start justify-between gap-2"><div><h2 className="text-14 font-bold">{title}</h2>{hint && <p className="mt-0.5 text-12 text-t2">{hint}</p>}</div>{right}</div>
      {children}
    </section>
  )
}
