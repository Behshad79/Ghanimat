// تحلیل دسته‌جمعی: چند کالا کنار هم (مثلاً یک قفسه)، با قیمت هر کدام در همین صفحه و مرتب‌شده بر اساس سود
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, ChevronLeft } from 'lucide-react'
import { Badge, cx, Input } from '@/shared/ui/base'
import { fa, num, pct } from '@/shared/lib/fa'
import { analyze, VERDICT, vLabel } from './lib'
import { gm, local, mToman, Thumb, useGy } from './common'

export function Group() {
  const { group } = useParams(); const { g, trip } = useGy()
  const scans = g.scans.filter((s) => s.group === group)
  const rows = scans.map((s) => { const ref = g.refs.find((r) => r.id === s.refId); return { s, ref, an: ref ? analyze(trip, ref, s) : null } })
    .sort((a, b) => (b.s.price && b.an ? b.an.margin : -999) - (a.s.price && a.an ? a.an.margin : -999))
  const priced = rows.filter((r) => r.s.price && r.an)
  const good = priced.filter((r) => r.an!.verdict === 'buy')
  const setPrice = (id: string, raw: string) => { const n = Number(raw.replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/\D/g, '')); if (n === (scans.find((y) => y.id === id)?.price ?? 0)) return; gm((x) => { const s = x.ghaniyab.scans.find((y) => y.id === id)!; s.price = n || undefined }, 'ثبت قیمت در تحلیل دسته‌جمعی', rows.find((r) => r.s.id === id)?.ref?.title, { scanId: id, value: n ? `${num(n)} ${trip.currency}` : 'حذف قیمت' }) }
  return (
    <div className="space-y-3">
      <Link to="/ghaniyab" className="flex items-center gap-1 text-12 text-t2"><ArrowRight size={14} />استعلام تازه</Link>
      <section className="rounded-xl border border-line bg-surface p-3.5">
        <h1 className="text-16 font-bold">تحلیل دسته‌جمعی ({fa(scans.length)} کالا)</h1>
        <p className="mt-0.5 text-12 text-t2">قیمت هر کالا را همین‌جا بنویسید؛ فهرست بر اساس حاشیهٔ سود مرتب می‌شود.</p>
        {priced.length > 0 && <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-12">
          <div className="rounded-md bg-success-bg p-2 text-success"><b className="tnum block text-16">{fa(good.length)}</b>ارزش خرید دارد</div>
          <div className="rounded-md bg-surface-2 p-2"><b className="tnum block text-16">{fa(priced.length)}</b>قیمت‌دار</div>
          <div className="rounded-md bg-surface-2 p-2"><b className="tnum block text-16">{mToman(good.reduce((a, r) => a + r.an!.profit, 0))}</b>سود هر عدد از خوب‌ها</div>
        </div>}
      </section>
      <ul className="space-y-2">
        {rows.map(({ s, ref, an }) => { const vd = an && s.price ? VERDICT[an.verdict] : null; return (
          <li key={s.id} className={cx('rounded-lg border bg-surface p-2.5', vd?.tone === 'success' ? 'border-success/40' : 'border-line')}>
            <div className="flex items-center gap-2.5">
              <Thumb scan={s} ref={ref} size={52} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-13 font-bold">{ref?.title ?? 'شناخته نشد؛ برای انتخاب باز کنید'}</div>
                <div className="truncate text-11 text-t2">{vLabel(s.v) || 'تنوع مشخص نیست'}، {s.cond}</div>
                {an && <div className="mt-0.5 text-11 text-t2">ارزان‌ترین ایران: <b className="tnum">{an.low ? mToman(an.low) : 'پیدا نشد'}</b>{an.sale > 0 && <>، حداکثر خرید: <b className="tnum">{local(an.maxLocal, trip)}</b></>}</div>}
              </div>
              <Link to={`/ghaniyab/s/${s.id}`} aria-label="جزئیات" className="grid size-9 shrink-0 place-items-center rounded-md text-t2 hover:bg-surface-2"><ChevronLeft size={18} /></Link>
            </div>
            {ref && <div className="mt-2 flex items-center gap-2">
              <Input inputMode="numeric" className="tnum h-10 flex-1" placeholder={`قیمت (${trip.currency})`} defaultValue={s.price ? String(s.price) : ''} onBlur={(e) => setPrice(s.id, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
              {vd && an ? <div className="w-28 shrink-0 text-end"><Badge tone={vd.tone}>{vd.label}</Badge><div className={cx('tnum mt-0.5 text-12 font-bold', an.profit >= 0 ? 'text-success' : 'text-danger')}>{mToman(an.profit)}، {pct(an.margin)}</div></div> : <span className="w-28 shrink-0 text-end text-11 text-t3">منتظر قیمت</span>}
            </div>}
          </li>) })}
      </ul>
    </div>
  )
}
