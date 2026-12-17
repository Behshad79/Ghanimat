import type { ReactNode } from 'react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { cx } from '@/shared/ui/base'
import { fa, num } from '@/shared/lib/fa'
import type { MySale } from '@/shared/data/portal'

export type Tab = 'home' | 'stats' | 'products' | 'sales' | 'money' | 'reqs'
const pad = (n: number) => String(n).padStart(2, '0')
/** کلید روز محلی (YYYY-MM-DD)، هم‌قالب با انتخاب‌گر تاریخ شمسی */
export const dk = (t: string | number) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
export const dayNum = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric' })
export const CYCLE: Record<string, string> = { weekly: 'هفتگی', biweekly: 'دوهفتگی', monthly: 'ماهانه' }
export const DUE: Record<string, string> = { payable: 'قابل پرداخت', waiting_money: 'منتظر رسیدن پول', waiting_return: 'در مهلت مرجوعی', waiting_delivery: 'منتظر تحویل به مشتری' }
export const units = (L: MySale[]) => L.reduce((a, r) => a + r.x.qty, 0)
export const sum = (L: MySale[], f: (r: MySale) => number) => L.reduce((a, r) => a + f(r), 0)
/** فروش‌های بازهٔ n روز اخیر یا n روزِ پیش از آن (برای مقایسه) */
export const inDays = (L: MySale[], n: number, back = 0) => { const now = Date.now(); return L.filter((r) => { const age = now - +new Date(r.x.at); return age >= back * n * 864e5 && age < (back + 1) * n * 864e5 }) }
export const T = (n: number) => <>{num(n)} <span className="text-12 font-normal opacity-70">تومان</span></>
export const pctChange = (cur: number, prev: number) => (prev ? ((cur - prev) / Math.abs(prev)) * 100 : cur ? 100 : 0)

/** کارت عدد کلیدی با آیکون، و در صورت وجود، تغییر نسبت به بازهٔ قبل */
export function Stat({ label, value, note, tone, icon, delta }: { label: string; value: ReactNode; note?: ReactNode; tone?: 'brand' | 'success' | 'warning'; icon?: ReactNode; delta?: number | null }) {
  const brand = tone === 'brand'
  return <div className={cx('lift relative min-w-0 overflow-hidden rounded-2xl border p-3 sm:p-4', brand ? 'border-transparent text-white shadow-float' : 'border-line bg-surface')} style={{ ...(brand ? { background: 'linear-gradient(135deg, var(--brand-solid), color-mix(in srgb, var(--brand-solid) 70%, #10123d))' } : {}) }}>
    {brand && <span aria-hidden className="pointer-events-none absolute -left-8 -top-10 size-32 rounded-full bg-white/10" />}
    <div className="flex items-start justify-between gap-2">
      <p className={cx('text-12', brand ? 'text-white/85' : 'text-t2')}>{label}</p>
      {icon && <span className={cx('grid size-8 shrink-0 place-items-center rounded-xl', brand ? 'bg-white/15 text-white' : tone === 'success' ? 'bg-success-bg text-success' : tone === 'warning' ? 'bg-warning-bg text-warning' : 'bg-brand-tint text-brand')}>{icon}</span>}
    </div>
    <p className="tnum mt-1 truncate text-18 font-bold sm:text-20">{value}</p>
    <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
      {delta != null && <span className={cx('inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 text-11 font-semibold', brand ? 'bg-white/20 text-white' : delta >= 0 ? 'bg-success-bg text-success' : 'bg-danger-bg text-danger')}>{delta >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}{fa(Math.abs(Math.round(delta)))}٪</span>}
      {note && <p className={cx('truncate text-11', brand ? 'text-white/75' : 'text-t3')}>{note}</p>}
    </div>
  </div>
}

/** عنوان بخش با آیکون */
export const Head = ({ icon, title, sub, actions }: { icon: ReactNode; title: string; sub?: string; actions?: ReactNode }) => (
  <div className="anim-fade flex flex-wrap items-end justify-between gap-2">
    <div className="flex items-center gap-2.5"><span className="grid size-10 place-items-center rounded-2xl bg-brand-tint text-brand">{icon}</span><div><h1 className="text-20 font-bold leading-7">{title}</h1>{sub && <p className="text-12 text-t2">{sub}</p>}</div></div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
)

/** نوار سهم افقی ساده */
export const Share = ({ v, max, color = 'var(--brand-solid)' }: { v: number; max: number; color?: string }) => <span className="block h-1.5 w-full overflow-hidden rounded-full bg-neutral-bg"><span className="bar-grow-x block h-full rounded-full" style={{ width: `${max ? Math.max(3, (v / max) * 100) : 0}%`, background: color }} /></span>
