import { useMemo, useState } from 'react'
import { BarChart3, CalendarDays, FileSpreadsheet, Coins, Eye, Gauge, Package, Percent, ShoppingBag, Star, TrendingUp } from 'lucide-react'
import { Button, Card, EmptyState, Segmented } from '@/shared/ui/base'
import { toast } from '@/shared/ui/overlay'
import { jday } from '@/shared/lib/fa'
import { save } from './export'
import { Area, Bars } from '@/shared/ui/charts'
import { fa, num, toman } from '@/shared/lib/fa'
import type { DB } from '@/shared/data/seed'
import { dealOf, mySales, stockOf, supplierProducts } from '@/shared/data/portal'
import { ProductImg } from '../admin/pages/_shared'
import { dayNum, dk, Head, inDays, pctChange, Share, Stat, sum, units } from './ui'

const WD = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'] // ترتیب getDay
const WEEK = [6, 0, 1, 2, 3, 4, 5] // شروع هفته از شنبه

/** آمار فروش کالاهای خود شریک: مقایسه با بازهٔ قبل، روند روزانه، عملکرد هر کالا و روزهای پرفروش */
export function Stats({ d, party }: { d: DB; party: string }) {
  const all = useMemo(() => mySales(d, party).filter((r) => r.x.qty > 0), [d, party])
  const [n, setN] = useState<'7' | '30' | '90' | 'all'>('30')
  const [metric, setMetric] = useState<'gross' | 'units' | 'mine'>('gross')
  const deal = dealOf(d, party); const prods = supplierProducts(d, party)
  const firstAt = all.length ? Math.min(...all.map((r) => +new Date(r.x.at))) : Date.now()
  const days = n === 'all' ? Math.max(7, Math.ceil((Date.now() - firstAt) / 864e5) + 1) : +n
  const cur = n === 'all' ? all : inDays(all, days); const prev = n === 'all' ? [] : inDays(all, days, 1)
  const dl = (f: (L: typeof all) => number) => (n === 'all' ? null : pctChange(f(cur), f(prev)))
  const gross = (L: typeof all) => sum(L, (r) => r.gross); const mine = (L: typeof all) => sum(L, (r) => r.mine)
  const margin = (L: typeof all) => { const g = gross(L); return g ? (sum(L, (r) => r.profit) / g) * 100 : 0 }
  const series = Array.from({ length: days }, (_, i) => { const t = Date.now() - (days - 1 - i) * 864e5; const k = dk(t); const L = cur.filter((r) => dk(r.x.at) === k); return { label: dayNum.format(new Date(t)), v: metric === 'units' ? units(L) : metric === 'mine' ? mine(L) : gross(L) } })
  const perf = prods.map((p) => { const L = cur.filter((r) => r.x.productId === p.id); const l30 = inDays(all.filter((r) => r.x.productId === p.id), 30); const st = stockOf(d, party, p.id); const rate = units(l30) / 30
    return { p, u: units(L), g: gross(L), m: mine(L), st, cover: rate ? Math.round(st / rate) : null, conv: p.views ? (units(L) / p.views) * 100 : 0 } }).sort((a, b) => b.g - a.g)
  const maxG = Math.max(...perf.map((x) => x.g), 1)
  const wd = WEEK.map((w) => ({ label: WD[w], value: units(cur.filter((r) => new Date(r.x.at).getDay() === w)) }))
  const best = [...wd].sort((a, b) => b.value - a.value)[0]
  const label = n === 'all' ? 'از ابتدا' : `${fa(n)} روز اخیر`
  const exp = () => {
    const daily = Array.from({ length: days }, (_, i) => { const t = Date.now() - (days - 1 - i) * 864e5; const k = dk(t); const L = cur.filter((r) => dk(r.x.at) === k); return [i + 1, jday(t), units(L), gross(L), mine(L)] })
    save(`آمار-فروش-${label}`, [
      { name: 'عملکرد کالاها', meta: [`آمار فروش · ${label}`], head: ['ردیف', 'کالا', 'تعداد فروش', 'مبلغ فروش', 'سهم شما', 'بازدید', 'نرخ تبدیل ٪', 'امتیاز', 'موجودی', 'روزهای پوشش موجودی'], total: [2, 3, 4],
        rows: perf.map((x, i) => [i + 1, x.p.title, x.u, x.g, x.m, x.p.views, +x.conv.toFixed(2), x.p.rating, x.st, x.cover ?? '']) },
      { name: 'روند روزانه', meta: [`فروش روزانه · ${label}`], head: ['ردیف', 'تاریخ', 'تعداد', 'مبلغ فروش', 'سهم شما'], total: [2, 3, 4], rows: daily },
      { name: 'روز هفته', head: ['روز', 'تعداد فروش'], total: [1], rows: wd.map((w) => [w.label, w.value]) },
    ]); toast('فایل اکسل آمار آماده شد.')
  }
  const fmt = (v: number) => (metric === 'units' ? `${fa(v)} عدد` : toman(v))
  return <>
    <Head icon={<BarChart3 size={20} />} title="آمار فروش" sub="عملکرد کالاهای شما در غنیمت، با مقایسه نسبت به بازهٔ قبل" actions={<><Segmented size="sm" value={n} onChange={setN} options={[['7', '۷ روز'], ['30', '۳۰ روز'], ['90', '۹۰ روز'], ['all', 'از ابتدا']]} /><Button size="sm" icon={<FileSpreadsheet size={14} />} onClick={exp}>خروجی اکسل</Button></>} />
    <div className="stagger grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-5">
      <Stat tone="brand" icon={<ShoppingBag size={16} />} label="تعداد فروخته‌شده" value={`${fa(units(cur))} عدد`} delta={dl(units)} note={`${fa(cur.length)} فروش`} />
      <Stat icon={<Coins size={16} />} label="مبلغ فروش" value={toman(gross(cur))} delta={dl(gross)} />
      <Stat icon={<TrendingUp size={16} />} tone="success" label={`سهم سود شما (${fa(100 - deal.ourPct)}٪)`} value={toman(mine(cur))} delta={dl(mine)} />
      <Stat icon={<Percent size={16} />} label="حاشیهٔ سود" value={`${fa(margin(cur).toFixed(1))}٪`} note="سود قابل تقسیم ÷ مبلغ فروش" />
      <Stat icon={<Gauge size={16} />} label="میانگین قیمت هر عدد" value={toman(units(cur) ? Math.round(gross(cur) / units(cur)) : 0)} />
    </div>
    {n !== 'all' && <p className="-mt-1 text-11 text-t3">درصدها مقایسه با {fa(days)} روزِ پیش از این بازه است.</p>}
    <Card title={<span className="flex items-center gap-1.5"><TrendingUp size={15} className="text-brand" />روند روزانه</span>} actions={<Segmented size="sm" value={metric} onChange={setMetric} options={[['gross', 'مبلغ'], ['units', 'تعداد'], ['mine', 'سهم شما']]} />}>
      {cur.length ? <Area data={series.map((x) => x.v)} labels={series.map((x) => x.label)} h={170} fmt={fmt} /> : <EmptyState title="در این بازه فروشی ثبت نشده است." />}
    </Card>
    <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
      <Card title={<span className="flex items-center gap-1.5"><Package size={15} className="text-brand" />عملکرد هر کالا</span>} pad={false}>
        <ul className="divide-y divide-line">{perf.map((x) => <li key={x.p.id} className="grid grid-cols-[auto_1fr] gap-3 px-4 py-3">
          <ProductImg pid={x.p.id} size={48} rounded="rounded-xl" />
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2"><p className="truncate text-13 font-semibold">{x.p.title}</p><p className="tnum shrink-0 text-13 font-bold">{num(x.g)}</p></div>
            <Share v={x.g} max={maxG} />
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-11 text-t2">
              <span>{fa(x.u)} عدد</span><span>سهم شما {num(x.m)}</span>
              <span className="inline-flex items-center gap-0.5"><Eye size={11} />{fa(x.p.views)} بازدید · تبدیل {fa(x.conv.toFixed(1))}٪</span>
              <span className="inline-flex items-center gap-0.5"><Star size={11} className="text-warning" />{fa(x.p.rating)} ({fa(x.p.reviews)} نظر)</span>
              <span className={x.cover !== null && x.cover < 14 ? 'font-semibold text-warning' : ''}>{x.cover === null ? `موجودی ${fa(x.st)}` : `موجودی ${fa(x.st)} · حدود ${fa(x.cover)} روز فروش`}</span>
            </div>
          </div>
        </li>)}</ul>
      </Card>
      <Card title={<span className="flex items-center gap-1.5"><CalendarDays size={15} className="text-brand" />فروش بر اساس روز هفته</span>}>
        {cur.length ? <><Bars data={wd} onPick={() => {}} fmt={(v) => `${fa(v)} عدد`} />{best?.value > 0 && <p className="mt-3 rounded-xl bg-brand-tint px-3 py-2 text-12">پرفروش‌ترین روز: <b>{best.label}</b>؛ برای ارسال محمولهٔ تازه، دو روز پیش از آن را در نظر بگیرید.</p>}</> : <EmptyState title="داده‌ای نیست." />}
      </Card>
    </div>
  </>
}
