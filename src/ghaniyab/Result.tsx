// نتیجهٔ یک استعلام: کالای دقیق، قیمت ایران و خارج، بهای تمام‌شده، سود، سابقهٔ غنیمت و تصمیم خرید
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, NotebookPen, Ban, Check, ChevronDown, Clock, ExternalLink, History, Minus, PackageCheck, Pencil, Plus, Search, ShieldCheck, Trash2, TriangleAlert, X } from 'lucide-react'
import { Badge, Button, cx, Input, Segmented, Textarea } from '@/shared/ui/base'
import { Modal, toast } from '@/shared/ui/overlay'
import { fa, jday, num, pct, rel } from '@/shared/lib/fa'
import { GY_COND, type GyCond, type GyAxis, type GyLine, type GyRef, type GyScan } from '@/shared/data/ghaniyab'
type SetScan = (p: Partial<GyScan>, a?: string) => void
import { analyze, axisHasData, buyLines, colorSpread, history, linesLabel, offerUrl, pricedKeys, queryOf, recognize, scanTotals, searchUrl, tripQuotes, variantDiff, variantMatrix, VERDICT, vLabel } from './lib'
import { gm, local, mToman, Sect, Thumb, useGy } from './common'
import { ManualItem } from './Invoice'
import { Evidence } from './Evidence'
import { Mascot } from '@/shared/ui/mascot/Mascot'

export function Result() {
  const { id } = useParams(); const { g, trip } = useGy(); const nav = useNavigate()
  const s = g.scans.find((x) => x.id === id)
  if (!s) return <div className="flex flex-col items-center gap-2 rounded-lg border border-line bg-surface p-6 text-center text-13"><div className="gh-mascot-in"><Mascot state="search" size={96} /></div><p>این استعلام پیدا نشد. <Link to="/ghaniyab" className="text-brand">استعلام تازه</Link></p></div>
  const ref = g.refs.find((r) => r.id === s.refId)
  const set = (p: Partial<GyScan>, action?: string) => gm((x) => { Object.assign(x.ghaniyab.scans.find((y) => y.id === s.id)!, p) }, action, ref?.title, (x) => { const y = x.ghaniyab.scans.find((z) => z.id === s.id)!; return { scanId: s.id, vendorId: y.vendorId, value: action === 'ثبت خرید' || action === 'ویرایش ریز خرید' ? linesLabel(buyLines(y)) : action === 'ثبت قیمت فروشنده' && y.price ? `${num(y.price)} ${trip.currency}` : undefined } })
  return (
    <div className="space-y-3">
      <button onClick={() => nav(s.group ? `/ghaniyab/g/${s.group}` : '/ghaniyab')} className="flex items-center gap-1 text-12 text-t2"><ArrowRight size={14} />{s.group ? 'تحلیل دسته‌جمعی' : 'استعلام تازه'}</button>
      {!ref ? <Unknown key={s.id} s={s} set={set} /> : <Known key={s.id} s={s} set={set} />}
    </div>
  )
}

function Known({ s, set }: { s: GyScan; set: SetScan }) {
  const { d, g, trip } = useGy(); const nav = useNavigate()
  const ref = g.refs.find((r) => r.id === s.refId)!
  const pk = pricedKeys(ref)
  const missing = ref.axes.filter((a) => a.priced && !s.v[a.key])
  const an = analyze(trip, ref, s)
  const vd = VERDICT[an.verdict]
  const h = history(d, ref, trip)
  const quotes = tripQuotes(g.scans, s, ref)
  const matrix = variantMatrix(trip, ref)
  const spread = colorSpread(ref, s.v)
  const [fix, setFix] = useState(false)
  const [sheet, setSheet] = useState(false)
  return (
    <>
      <section className="rounded-xl border border-line bg-surface p-3.5 shadow-sm">
        <div className="flex gap-3">
          <Thumb scan={s} ref={ref} size={76} />
          <div className="min-w-0 flex-1">
            <h1 className="text-16 font-bold leading-6">{ref.title}</h1>
            <p className="ltr text-start text-12 text-t2">{ref.en}</p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              <Badge tone={(s.confidence ?? 0) >= 0.85 ? 'success' : 'warning'}>تشخیص {pct((s.confidence ?? 0) * 100)}</Badge>
              <Badge tone="neutral" dot={false}>{ref.category}</Badge>
              {s.sent && <Badge tone="info">در پنل: {s.sent.batchId}</Badge>}
            </div>
          </div>
        </div>
        <button onClick={() => setFix(!fix)} className="mt-2 text-12 text-brand">کالا اشتباه تشخیص داده شده؟</button>
        {fix && <Rechoose s={s} set={set} onDone={() => setFix(false)} />}
        <div className="mt-3 space-y-2.5 border-t border-line pt-3">
          <Axes ref_={ref} s={s} set={set} />
          <div>
            <div className="mb-1 text-12 font-medium text-t2">وضعیت کالا در مغازه</div>
            <div className="flex flex-wrap gap-1.5">{GY_COND.map((c) => <button key={c} onClick={() => set({ cond: c as GyCond })} aria-pressed={s.cond === c} className={cx('min-h-9 rounded-md border px-3 text-13', s.cond === c ? 'border-brand bg-brand-tint font-bold text-brand' : 'border-line')}>{c}</button>)}</div>
          </div>
        </div>
        {missing.length > 0 && <p className="mt-2.5 flex items-start gap-1.5 rounded-md bg-warning-bg p-2 text-12 text-warning"><TriangleAlert size={14} className="mt-0.5 shrink-0" />{missing.map((m) => m.label).join(' و ')} را مشخص کنید؛ این ویژگی قیمت را عوض می‌کند و تا آن موقع قیمت همهٔ تنوع‌ها با هم مقایسه می‌شود.</p>}
      </section>

      <Seller s={s} set={set} />
      <Evidence s={s} set={set} />

      <section className={cx('rounded-xl p-3.5 text-white shadow-sm', an.verdict === 'buy' ? 'bg-[#0b6b45]' : an.verdict === 'careful' ? 'bg-[#8a4a05]' : an.verdict === 'skip' ? 'bg-[#9b2525]' : 'bg-[#3a3f5c]')} aria-live="polite">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-md bg-white/15 px-2 py-0.5 text-13 font-bold">{vd.label}</span>
          <span className="text-12 text-white/80">{vd.note}{an.verdict !== 'unknown' && `، هدف ${pct(trip.targetPct)}`}</span>
        </div>
        {s.price ? <>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div><div className="text-11 text-white/70">سود هر عدد</div><div className="tnum text-22 font-black">{mToman(an.profit)}</div></div>
            <div><div className="text-11 text-white/70">حاشیهٔ سود</div><div className="tnum text-22 font-black">{pct(an.margin, 1)}</div></div>
            <div><div className="text-11 text-white/70">بهای تمام‌شده تا انبار</div><div className="tnum text-14 font-bold">{mToman(an.landed)} تومان</div></div>
            <div><div className="text-11 text-white/70">فروش پیشنهادی ما</div><div className="tnum text-14 font-bold">{an.sale ? `${mToman(an.sale)} تومان` : '—'}</div></div>
          </div>
          {s.qty > 1 && <p className="mt-2 border-t border-white/15 pt-2 text-12">برای {fa(s.qty)} عدد: خرید {mToman(an.totalLanded)}، سود {mToman(an.totalProfit)} تومان</p>}
        </> : <p className="mt-2 text-13">قیمت فروشنده را بنویسید تا سود حساب شود.</p>}
        {an.sale > 0 && <p className="mt-2 rounded-md bg-black/15 p-2 text-12">برای سود {pct(trip.targetPct)}، حداکثر <b className="tnum">{local(an.maxLocal, trip)}</b> بپردازید{s.price && s.price > an.maxLocal ? ` (الان ${local(s.price - an.maxLocal, trip)} بیشتر است؛ چانه بزنید)` : ''}.</p>}
        {an.estimated && <p className="mt-2 text-11 text-white/80">قیمت فروش تخمینی است؛ این تنوع در فروشگاه‌های ایرانی پیدا نشد.</p>}
      </section>

      <Breakdown an={an} />

      {matrix.length > 1 && (
        <Sect title="قیمت به تفکیک تنوع" hint={`${Object.keys(matrix[0].v).join(' و ')} قیمت را عوض می‌کند. روی هر ردیف بزنید تا محاسبه با همان تنوع انجام شود.`}>
          <ul className="divide-y divide-line">{matrix.map((m) => { const on = Object.keys(m.v).every((k) => s.v[k] === m.v[k]); return (
            <li key={m.label} className="flex items-center gap-2 py-2 text-13">
              <button onClick={() => set({ v: { ...s.v, ...m.v } })} aria-pressed={on} className={cx('flex min-w-0 flex-1 items-center gap-2 text-start', on && 'font-bold text-brand')}><span className={cx('size-2.5 shrink-0 rounded-full', on ? 'bg-brand-solid' : 'bg-line')} />{m.label}</button>
              {m.irLow ? (
                <span className="tnum shrink-0 text-end"><b>{mToman(m.irLow)}</b><span className="block text-11 text-t3">{fa(m.irCount)} آگهی ایران{m.fxLow ? `، خارج $${fa(Math.round(m.fxLow))}` : ''}</span></span>
              ) : (
                <span className="shrink-0 text-end text-11"><span className="block text-warning">قیمت ایرانی پیدا نشد{m.fxLow ? `؛ خارج $${fa(Math.round(m.fxLow))}` : ''}</span><Links ref_={ref} v={m.v} srcs={['ترب', 'گوگل', 'آمازون']} /></span>
              )}
            </li>) })}</ul>
        </Sect>
      )}

      <Sect title="قیمت روز ایران، ترب و ایمالز" hint={`${pk.length ? `فقط همین ${pk.map((k) => s.v[k]).filter(Boolean).join('، ') || 'تنوع'}` : 'همهٔ تنوع‌ها'}${ref.axes.some((a) => !a.priced && a.values.length > 1) ? '، با همهٔ رنگ‌ها' : ''}، از ارزان به گران`} right={<Links ref_={ref} v={s.v} srcs={['ترب', 'ایمالز']} />}>
        {spread.map((sp) => (
          <div key={sp.axis.key} className="-mx-1 mb-2.5 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
            {sp.items.map((it) => <span key={it.value} className={cx('shrink-0 rounded-md border px-2 py-1 text-11', s.v[sp.axis.key] === it.value ? 'border-brand bg-brand-tint text-brand' : 'border-line text-t2')}>{it.value} <b className="tnum">{it.low ? mToman(it.low) : '—'}</b>{it.count > 0 && <span className="text-t3"> ({fa(it.count)})</span>}</span>)}
          </div>
        ))}
        {an.irMain.length === 0 ? <NotFound ref_={ref} v={s.v} srcs={['ترب', 'ایمالز']} /> : <Offers ref_={ref} rows={an.irMain.slice(0, 5)} best={an.low} />}
      </Sect>
      <Sect title="سایر سایت‌های ایرانی" hint="از جست‌وجوی گوگل؛ سایت‌هایی که در ترب و ایمالز نیستند" right={<Links ref_={ref} v={s.v} srcs={['گوگل']} />}>
        {an.irGoogle.length === 0 ? <NotFound ref_={ref} v={s.v} srcs={['گوگل']} /> : <Offers ref_={ref} rows={an.irGoogle} best={an.low} site />}
        {an.irUsed.length > 0 && <div className="mt-3 border-t border-line pt-2.5"><div className="mb-1 text-12 font-bold">آگهی‌های کارکرده (برای کالای استوک)</div><Offers ref_={ref} rows={an.irUsed} best={0} /></div>}
      </Sect>
      <Sect title="قیمت خارج" hint={`تبدیل با دلار ${num(trip.rates['دلار'])} و درهم ${num(trip.rates['درهم'])} تومان`} right={<Links ref_={ref} v={s.v} srcs={['آمازون', 'علی‌اکسپرس', 'گوگل شاپینگ']} />}>
        {an.fxExact.length === 0 ? <NotFound ref_={ref} v={s.v} srcs={['آمازون', 'علی‌اکسپرس', 'ای‌بی', 'گوگل شاپینگ']} /> : (
          <ul className="divide-y divide-line">{an.fxExact.map((o, i) => (
            <li key={i}><a href={offerUrl(ref, o)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-2 py-2 text-13 hover:text-brand">
              <span className="min-w-0"><b>{o.src}</b> <span className="text-t2">، {o.seller}</span>{o.alt && <span className="ms-1 rounded-sm bg-surface-2 px-1 text-11 text-t2">{o.alt}</span>}{!o.inStock && <Badge tone="neutral" dot={false}>ناموجود</Badge>}</span>
              <span className="shrink-0 text-end"><span className="ltr tnum block font-bold">{o.cur === 'دلار' ? `$${o.price}` : `${fa(o.price)} ${o.cur}`}<ExternalLink size={11} className="ms-1 inline text-t3" /></span><span className="tnum block text-11 text-t2">{mToman(o.toman)} تومان</span></span>
            </a></li>))}</ul>
        )}
      </Sect>
      {(an.excluded.length + an.fxExcluded.length) > 0 && <Excluded rows={[...an.excluded.map((o) => ({ who: `${o.src}، ${o.shop}`, price: `${mToman(o.price)} تومان`, diff: o.diff! })), ...an.fxExcluded.map((o) => ({ who: `${o.src}، ${o.seller}`, price: o.cur === 'دلار' ? `$${o.price}` : `${fa(o.price)} ${o.cur}`, diff: o.diff! }))]} />}

      <Sect title="در غنیمت" hint={h.p ? `${h.p.title}، ${h.p.code ?? ''}` : 'این کالا تا امروز در غنیمت نبوده؛ با خرید، کد تازه می‌گیرد'} right={<History size={18} className="text-t3" />}>
        {h.p ? (
          <div className="space-y-2 text-13">
            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat k="فروخته‌ایم" v={`${fa(h.sold)} عدد`} sub={h.days ? `در ${fa(h.days)} روز` : 'هنوز فروشی نبوده'} />
              <Stat k="سرعت فروش" v={h.sold ? `${fa(h.perMonth.toFixed(1))} در ماه` : '—'} sub={h.lastAt ? `آخرین: ${rel(h.lastAt)}` : ''} />
              <Stat k="موجودی الان" v={`${fa(h.stock)} عدد`} sub={h.stock ? 'پیش از خرید ببینید' : 'تمام شده'} />
            </div>
            <p className="rounded-md bg-surface-2 p-2 text-12 leading-6">میانگین قیمت فروش ما {mToman(h.avgPrice)} تومان بوده؛ با دلار آن زمان ({num(h.pastUsd)}) یعنی امروز حدود <b>{mToman(h.avgToday)} تومان</b>.{h.cost ? ` بهای تمام‌شدهٔ قبلی ${mToman(h.cost)} (امروز حدود ${mToman(h.costToday)}).` : ''}</p>
            {h.buys.length > 0 && <div><div className="mb-1 text-12 font-bold">خریدهای قبلی</div><ul className="space-y-1">{h.buys.map((b, i) => <li key={i} className="flex justify-between gap-2 text-12"><span className="truncate">{b.title}، {jday(b.at)}</span><span className="tnum shrink-0">{fa(b.qty)} × {num(b.unitCost)} {b.cur} ≈ ${fa(Math.round(b.usd))}</span></li>)}</ul></div>}
          </div>
        ) : h.buys.length > 0 ? <ul className="space-y-1">{h.buys.map((b, i) => <li key={i} className="flex justify-between gap-2 text-12"><span className="truncate">در محمولهٔ {b.title}</span><span className="tnum shrink-0">{fa(b.qty)} × {num(b.unitCost)} {b.cur}</span></li>)}</ul> : <p className="text-12 text-t2">نه فروشی ثبت شده، نه خریدی.</p>}
      </Sect>

      <Sect title="قیمت فروشنده‌های همین سفر" hint="همین کالا و همین تنوع، در مغازه‌هایی که سر زده‌اید">
        {quotes.length <= 1 ? <p className="text-12 text-t2">فقط همین یک قیمت را دارید. در مغازهٔ بعدی دوباره استعلام بگیرید تا مقایسه شود.</p> : (
          <ul className="divide-y divide-line">{quotes.map((q, i) => { const v = g.vendors.find((x) => x.id === q.vendorId); return (
            <li key={q.id} className={cx('flex items-center justify-between gap-2 py-2 text-13', q.id === s.id && 'font-bold')}>
              <span className="flex items-center gap-1.5">{i === 0 && <Badge tone="success">ارزان‌ترین</Badge>}{v?.name}{q.id === s.id && <span className="text-11 text-t3">(همین)</span>}</span>
              <span className="tnum">{local(q.price!, trip)}{q.decision === 'buy' && <Check size={13} className="ms-1 inline text-success" />}</span>
            </li>) })}</ul>
        )}
      </Sect>

      <Sect title="یادداشت">
        <Textarea defaultValue={s.note ?? ''} onBlur={(e) => e.target.value !== (s.note ?? '') && set({ note: e.target.value }, 'ثبت یادداشت')} placeholder="مثلاً: کارتن کمی ضربه دارد؛ فروشنده گفت تا فردا ۵ عدد دیگر می‌آورد" className="w-full" />
      </Sect>

      <div className="sticky bottom-16 z-20 -mx-1 rounded-xl border border-line bg-surface/95 p-2.5 shadow-[var(--shadow-float)] backdrop-blur lg:bottom-3">
        {s.decision === 'buy' ? (
          <div className="flex items-center justify-between gap-2 text-13">
            <span className="flex min-w-0 items-start gap-1.5 text-success"><PackageCheck size={18} className="shrink-0" /><span className="min-w-0"><b>{fa(s.boughtQty ?? s.qty)} عدد خریداری شد</b><span className="block truncate text-12 text-t2">{linesLabel(buyLines(s))}{s.sent ? '؛ در پنل است' : '؛ منتظر ارسال به پنل'}</span></span></span>
            {!s.sent && <span className="flex shrink-0 gap-1"><Button size="sm" icon={<Pencil size={13} />} onClick={() => setSheet(true)}>ریز خرید</Button><Button size="sm" variant="ghost" onClick={() => set({ decision: 'pending', boughtQty: undefined, boughtAt: undefined, lines: undefined }, 'لغو ثبت خرید')}>لغو</Button></span>}
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="grid grid-cols-[1fr_auto_auto] gap-2">
              <Button variant="primary" size="lg" icon={<Check size={18} />} disabled={!s.price} onClick={() => setSheet(true)}>خریدم</Button>
              <Button size="lg" icon={<Clock size={16} />} onClick={() => { set({ decision: 'maybe' }, 'شاید بعداً'); toast('در فهرست «شاید» ماند') }}>شاید</Button>
              <Button size="lg" variant="ghost" icon={<Ban size={16} />} onClick={() => { set({ decision: 'skip' }, 'نخریدیم'); nav('/ghaniyab') }}>نه</Button>
            </div>
            <p className="text-11 text-t3">{!s.price ? 'برای ثبت خرید، قیمت فروشنده لازم است.' : `در مرحلهٔ بعد تعداد هر ${ref.axes.map((x) => x.label).join(' / ') || 'تنوع'} را جدا می‌نویسید.`}{!s.vendorId && <span className="text-warning"> فروشنده انتخاب نشده.</span>}</p>
          </div>
        )}
      </div>
      {sheet && <BuySheet s={s} set={set} onClose={() => setSheet(false)} />}
    </>
  )
}

function Seller({ s, set }: { s: GyScan; set: SetScan }) {
  const { g, trip } = useGy()
  const vendors = g.vendors.filter((v) => v.city === trip.city)
  const ref = g.refs.find((r) => r.id === s.refId)
  return (
    <Sect title="قیمت فروشنده" hint={`به ${trip.currency}؛ نرخ ${num(trip.rates[trip.currency])} تومان`}>
      <div className="space-y-2.5">
        <select value={s.vendorId ?? ''} onChange={(e) => set({ vendorId: e.target.value || undefined })} className="h-11 w-full rounded-md border border-line bg-surface px-3 text-14" aria-label="فروشنده">
          <option value="">بدون فروشنده</option>
          {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}{v.place ? `، ${v.place}` : ''}</option>)}
        </select>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <label className="block">
            <span className="sr-only">قیمت هر عدد</span>
            <Input inputMode="numeric" className="tnum h-12 w-full text-18 font-bold" placeholder={`قیمت هر عدد (${trip.currency})`} defaultValue={s.price ? String(s.price) : ''} key={s.id + (s.price ?? '')}
              onBlur={(e) => { const n = Number(e.target.value.replace(/[^\d۰-۹]/g, '').replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))); if (n !== (s.price ?? 0)) set({ price: n || undefined }, 'ثبت قیمت فروشنده') }}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
          </label>
          <label className="block w-24"><span className="sr-only">وزن هر عدد</span><Input inputMode="decimal" className="tnum h-12 w-full text-center" defaultValue={String(s.weightKg ?? ref?.weightKg ?? '')} key={'w' + s.id} onBlur={(e) => { const n = Number(e.target.value.replace(/[^\d.]/g, '')); if (n && n !== (s.weightKg ?? ref?.weightKg)) set({ weightKg: n }) }} /><span className="mt-0.5 block text-center text-[10px] text-t3">کیلو هر عدد</span></label>
        </div>
        {s.price ? <p className="tnum text-12 text-t2">{local(s.price, trip)} = {mToman(s.price * trip.rates[trip.currency])} تومان</p> : null}
        <div className="flex flex-wrap gap-1.5">{[50000, 100000, 150000, 250000].map((n) => <button key={n} onClick={() => set({ price: n }, 'ثبت قیمت فروشنده')} className="rounded-sm bg-surface-2 px-2 py-1 text-11 text-t2 ring-1 ring-line">{num(n)}</button>)}</div>
      </div>
    </Sect>
  )
}

function Breakdown({ an }: { an: ReturnType<typeof analyze> }) {
  const { trip } = useGy()
  const [open, setOpen] = useState(false)
  const rows: [string, number, string?][] = [
    ['قیمت خرید', an.base, `${num(an.rate)} تومان برای هر ${trip.currency}`],
    ['حمل تا ایران', an.freight, `${fa(an.w)} کیلو × ${mToman(trip.freightPerKg)}`],
    ...(an.clearance ? [['ترخیص و عوارض قانونی', an.clearance, `${pct(trip.clearancePct, 1)} ارزش خرید`] as [string, number, string]] : []),
    ['سایر (کارمزد صرافی، بسته‌بندی)', an.other, `${pct(trip.otherPct, 1)}`],
  ]
  return (
    <section className="rounded-lg border border-line bg-surface">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between p-3.5 text-14 font-bold">ریز محاسبه<ChevronDown size={16} className={cx('transition', open && 'rotate-180')} /></button>
      {open && (
        <div className="space-y-1.5 border-t border-line p-3.5 text-13">
          {rows.map(([k, v, h]) => <div key={k} className="flex justify-between gap-2"><span>{k}{h && <span className="block text-11 text-t3">{h}</span>}</span><span className="tnum">{mToman(v)}</span></div>)}
          <div className="flex justify-between border-t border-line pt-1.5 font-bold"><span>بهای تمام‌شدهٔ هر عدد</span><span className="tnum">{mToman(an.landed)}</span></div>
          <div className="flex justify-between gap-2"><span>فروش پیشنهادی<span className="block text-11 text-t3">{an.saleBasis || '—'}</span></span><span className="tnum">{mToman(an.sale)}</span></div>
          <div className="flex justify-between"><span>کارمزد درگاه ({pct(trip.feePct, 1)})</span><span className="tnum">−{mToman(an.fee)}</span></div>
          <div className={cx('flex justify-between border-t border-line pt-1.5 font-bold', an.profit >= 0 ? 'text-success' : 'text-danger')}><span>سود هر عدد</span><span className="tnum">{mToman(an.profit)}</span></div>
          <p className="text-11 text-t3">بازده سرمایه {pct(an.roi, 1)}. هزینه‌ها از «سفر» قابل تغییرند.</p>
        </div>
      )}
    </section>
  )
}

function Rechoose({ s, set, onDone }: { s: GyScan; set: SetScan; onDone: () => void }) {
  const { g } = useGy()
  const [q, setQ] = useState('')
  const r = q.trim().length >= 2 ? recognize(g.refs, { text: q }) : null
  const list = r ? [r.refId, ...r.guesses].filter(Boolean) as string[] : s.guesses ?? []
  return (
    <div className="mt-2 space-y-2 rounded-md bg-surface-2 p-2.5">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="نام یا مدل درست را بنویسید" className="h-10 w-full" />
      <div className="flex flex-wrap gap-1.5">{(list.length ? list : g.refs.map((x) => x.id)).slice(0, 6).map((rid) => { const x = g.refs.find((y) => y.id === rid)!; return (
        <button key={rid} onClick={() => { set({ refId: rid, confidence: 1, v: r?.refId === rid ? r.v : {} }, 'اصلاح تشخیص کالا'); onDone() }} className="rounded-md border border-line bg-surface px-2.5 py-1.5 text-12">{x.title}</button>) })}</div>
    </div>
  )
}

function Unknown({ s, set }: { s: GyScan; set: SetScan }) {
  const { g, trip } = useGy()
  const [q, setQ] = useState(s.text ?? ''); const [man, setMan] = useState(false)
  if (s.manual) { const v = g.vendors.find((x) => x.id === s.vendorId); const n = s.boughtQty ?? s.qty; return (
    <section className="rounded-xl border border-line bg-surface p-3.5">
      <div className="flex gap-3"><Thumb scan={s} size={76} /><div className="min-w-0"><Badge tone="warning" dot={false}>قلم دستی</Badge>{s.sent && <Badge tone="info" dot={false}>در پنل</Badge>}<h1 className="mt-1 text-16 font-bold">{s.manual.name}</h1><p className="mt-0.5 text-12 text-t2">{[s.manual.brand, s.manual.model].filter(Boolean).join('، ')}</p></div></div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-12">{([['تعداد', `${fa(n)} عدد`], ['قیمت هر عدد', s.price ? local(s.price, trip) : 'بی‌قیمت'], ['فروشگاه', v?.name ?? '—']] as [string, string][]).map(([k, x]) => <div key={k} className="rounded-md bg-surface-2 p-2"><dt className="text-t2">{k}</dt><dd className="tnum mt-0.5 truncate font-bold">{x}</dd></div>)}</dl>
      {s.note && <p className="mt-2 text-12 text-t2">{s.note}</p>}
      <div className="mt-3 flex gap-2"><Button size="sm" icon={<Pencil size={14} />} onClick={() => setMan(true)}>ویرایش</Button><Link to="/ghaniyab/invoice" className="inline-flex h-8 items-center rounded-md px-2.5 text-12 font-bold text-brand">دیدن در فاکتور</Link></div>
      {man && <ManualItem scan={s} onClose={() => setMan(false)} />}
      <div className="mt-3"><Evidence s={s} set={set} /></div>
    </section>) }
  const r = q.trim().length >= 2 ? recognize(g.refs, { text: q }) : null
  const ids = (r ? [r.refId, ...r.guesses] : s.guesses ?? []).filter(Boolean) as string[]
  return (
    <section className="rounded-xl border border-line bg-surface p-3.5">
      <div className="flex gap-3"><Thumb scan={s} size={76} /><div><h1 className="text-16 font-bold">کالا با اطمینان شناخته نشد</h1><p className="mt-1 text-12 text-t2">یکی از حدس‌ها را انتخاب کنید یا مدل را از روی جعبه بنویسید.</p></div></div>
      <div className="relative mt-3"><Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-t3" /><Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="مثلاً Anker 737 یا T7 Shield 2TB" className="h-11 w-full ps-9 text-14" /></div>
      <ul className="mt-2 space-y-1.5">{ids.slice(0, 4).map((rid) => { const x = g.refs.find((y) => y.id === rid)!; return (
        <li key={rid}><button onClick={() => set({ refId: rid, confidence: r?.refId === rid ? r.confidence : 0.7, v: r?.refId === rid ? r.v : {}, text: q || s.text }, 'انتخاب کالا برای عکس')} className="flex w-full items-center gap-2 rounded-md border border-line p-2 text-start active:bg-surface-2"><Thumb ref={x} size={40} /><span className="text-13">{x.title}</span><ShieldCheck size={15} className="ms-auto text-t3" /></button></li>) })}</ul>
      {ids.length === 0 && <p className="mt-2 text-12 text-t2">در فهرست مرجع پیدا نشد. در نسخهٔ نهایی، همین متن مستقیم در ترب، ایمالز، گوگل و آمازون جست‌وجو می‌شود.</p>}
      <div className="mt-3 flex items-center justify-between gap-2 rounded-md border border-dashed border-line p-2.5"><span className="text-12 text-t2">اطلاعاتی پیدا نشد ولی خریدید؟ نام و تعداد را ثبت کنید؛ در فاکتور می‌آید و با کد تازه به پنل می‌رود.</span><Button size="sm" icon={<NotebookPen size={14} />} onClick={() => setMan(true)}>ثبت قلم دستی</Button></div>
      {man && <ManualItem scan={s} name={q || s.text} onClose={() => setMan(false)} />}
    </section>
  )
}

type OfferRow = { src: string; shop: string; site?: string; url?: string; price: number; inStock: boolean; cond?: string; v: Record<string, string>; alt?: string | null }
function Offers({ ref_, rows, best, site }: { ref_: GyRef; rows: OfferRow[]; best: number; site?: boolean }) {
  return (
    <ol className="divide-y divide-line">{rows.map((o, i) => (
      <li key={i}><a href={offerUrl(ref_, o)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-2 py-2 text-13 hover:text-brand">
        <span className="flex min-w-0 flex-wrap items-center gap-1.5"><span className="tnum w-4 text-11 text-t3">{fa(i + 1)}</span><Badge tone={o.src === 'ترب' ? 'brand' : o.src === 'ایمالز' ? 'purple' : 'neutral'} dot={false}>{o.src}</Badge><span className="truncate">{o.shop}</span>{site && o.site && <span className="ltr hidden truncate text-11 text-t3 sm:inline">{o.site}</span>}{o.alt && <span className="rounded-sm bg-surface-2 px-1 text-11 text-t2">{o.alt}</span>}{!o.inStock && <Badge tone="neutral" dot={false}>ناموجود</Badge>}</span>
        <span className={cx('tnum shrink-0 font-bold', best > 0 && o.price === best && 'text-success')}>{mToman(o.price)}<ExternalLink size={11} className="ms-1 inline text-t3" /></span>
      </a></li>))}</ol>
  )
}

/** پیوند جست‌وجوی همین کالا و تنوع در هر منبع */
/** ویژگی‌های کالا؛ خریدار می‌تواند مقدار یا ویژگی تازه (پردازنده، گارانتی، نسخهٔ منطقه…) بیفزاید */
const AXIS_IDEAS = ['پردازنده', 'گارانتی', 'نسخهٔ منطقه', 'کارت گرافیک', 'اندازه', 'سال ساخت', 'نوع دوشاخه']
function Axes({ ref_, s, set }: { ref_: GyRef; s: GyScan; set: SetScan }) {
  const [adding, setAdding] = useState<string | null>(null)   // کلید ویژگی‌ای که مقدار تازه می‌گیرد
  const [val, setVal] = useState('')
  const [form, setForm] = useState<{ name: string; values: string; priced: 'yes' | 'no' } | null>(null)
  const edit = (fn: (r: GyRef) => void, action: string, value: string, v?: Record<string, string>) =>
    gm((x) => { const r = x.ghaniyab.refs.find((y) => y.id === ref_.id)!; fn(r); if (v) x.ghaniyab.scans.find((y) => y.id === s.id)!.v = v }, action, ref_.title, { scanId: s.id, value })
  const split = (t: string) => [...new Set(t.split(/[،,؛;\n]+/).map((x) => x.trim()).filter(Boolean))]
  const addValue = (ax: GyAxis) => {
    const xs = split(val).filter((x) => !ax.values.includes(x))
    if (!xs.length) { toast(val.trim() ? 'این مقدار از قبل هست' : 'مقدار را بنویسید', { tone: 'err' }); return }
    edit((r) => { const a = r.axes.find((y) => y.key === ax.key)!; a.values.push(...xs); a.added = [...(a.added ?? []), ...xs] }, 'افزودن مقدار ویژگی', `${ax.label}: ${xs.join('، ')}`, { ...s.v, [ax.key]: xs[0] })
    setVal(''); setAdding(null)
  }
  const dropValue = (ax: GyAxis, x: string) => {
    const v = { ...s.v }; if (v[ax.key] === x) delete v[ax.key]
    edit((r) => { const a = r.axes.find((y) => y.key === ax.key)!; a.values = a.values.filter((y) => y !== x); a.added = a.added?.filter((y) => y !== x) }, 'حذف مقدار ویژگی', `${ax.label}: ${x}`, v)
  }
  const dropAxis = (ax: GyAxis) => {
    const v = { ...s.v }; delete v[ax.key]
    edit((r) => { r.axes = r.axes.filter((y) => y.key !== ax.key) }, 'حذف ویژگی کالا', ax.label, v)
    const i = ref_.axes.findIndex((y) => y.key === ax.key); const old = s.v
    toast(`ویژگی «${ax.label}» حذف شد`, { undo: () => edit((r) => { r.axes.splice(i, 0, ax) }, 'افزودن ویژگی کالا', `${ax.label} (بازگردانی)`, old) })
  }
  const addAxis = () => {
    if (!form) return
    const name = form.name.trim(); const values = split(form.values)
    if (!name) { toast('نام ویژگی را بنویسید', { tone: 'err' }); return }
    if (ref_.axes.some((a) => a.key === name || a.label === name)) { toast(`ویژگی «${name}» از قبل هست؛ مقدار تازه را کنار همان بیفزایید`, { tone: 'err' }); return }
    if (!values.length) { toast('دست‌کم یک مقدار بنویسید', { tone: 'err' }); return }
    edit((r) => { r.axes.push({ key: name, label: name, values, priced: form.priced === 'yes', custom: true }) }, 'افزودن ویژگی کالا', `${name}: ${values.join('، ')}${form.priced === 'yes' ? ' (مؤثر بر قیمت)' : ''}`, { ...s.v, [name]: values[0] })
    setForm(null)
  }
  return (
    <>
      {ref_.axes.map((ax) => (
        <div key={ax.key}>
          <div className="mb-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-12 font-medium text-t2">
            {ax.label}
            {ax.custom && <Badge tone="neutral" dot={false}>افزودهٔ شما</Badge>}
            {ax.priced ? <Badge tone="warning" dot={false}>روی قیمت اثر دارد</Badge> : ax.values.length > 1 && <span className="text-11 font-normal text-t3">روی قیمت اثر ندارد؛ آگهی همهٔ {ax.label}‌ها می‌آید</span>}
            {ax.priced && !s.v[ax.key] && <span className="text-danger">انتخاب کنید</span>}
            {ax.custom && <button onClick={() => dropAxis(ax)} aria-label={`حذف ویژگی ${ax.label}`} className="ms-auto grid size-7 place-items-center rounded-md text-t3 hover:bg-danger-bg hover:text-danger"><Trash2 size={14} /></button>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ax.values.map((x) => { const mine = ax.custom || ax.added?.includes(x); const on = s.v[ax.key] === x; return (
              <span key={x} className={cx('inline-flex min-h-9 items-stretch overflow-hidden rounded-md border text-13', on ? 'border-brand bg-brand-tint font-bold text-brand' : 'border-line text-t1', mine && !on && 'border-dashed')}>
                <button onClick={() => set({ v: { ...s.v, [ax.key]: x } })} aria-pressed={on} className="px-3">{x}</button>
                {mine && ax.values.length > 1 && <button onClick={() => dropValue(ax, x)} aria-label={`حذف ${x}`} className="grid w-7 place-items-center border-s border-line text-t3 hover:text-danger"><X size={12} /></button>}
              </span>) })}
            {adding === ax.key ? (
              <span className="flex items-center gap-1">
                <Input autoFocus value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addValue(ax); if (e.key === 'Escape') setAdding(null) }} placeholder={`${ax.label} تازه`} aria-label={`مقدار تازهٔ ${ax.label}`} className="!h-9 w-32" />
                <Button size="sm" variant="primary" onClick={() => addValue(ax)}>افزودن</Button>
                <button onClick={() => setAdding(null)} aria-label="انصراف" className="grid size-9 place-items-center text-t3"><X size={14} /></button>
              </span>
            ) : (
              <button onClick={() => { setAdding(ax.key); setVal('') }} className="inline-flex min-h-9 items-center gap-1 rounded-md border border-dashed border-line px-2.5 text-12 text-t2 hover:border-brand hover:text-brand"><Plus size={13} />{ax.label} دیگر</button>
            )}
          </div>
          {ax.custom && ax.priced && !axisHasData(ref_, ax.key) && (
            <p className="mt-1.5 rounded-md bg-surface-2 p-2 text-11 leading-5 text-t2">آگهی‌های پیداشده {ax.label} را مشخص نکرده‌اند، پس قیمت‌های پایین هنوز همهٔ {ax.label}‌ها را با هم نشان می‌دهند. برای «{s.v[ax.key] ?? ax.values[0]}» خودتان هم بگردید: <Links ref_={ref_} v={s.v} srcs={['ترب', 'گوگل', 'آمازون']} /></p>
          )}
        </div>
      ))}
      {form ? (
        <div className="space-y-2.5 rounded-lg border border-brand/40 bg-brand-tint/40 p-3">
          <div className="text-13 font-bold">ویژگی تازه برای این کالا</div>
          <label className="block text-12 text-t2">نام ویژگی
            <Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثلاً پردازنده" className="mt-1" />
          </label>
          <div className="flex flex-wrap gap-1">{AXIS_IDEAS.filter((x) => !ref_.axes.some((a) => a.label === x)).map((x) => <button key={x} onClick={() => setForm({ ...form, name: x })} className={cx('rounded-full border px-2.5 py-1 text-11', form.name === x ? 'border-brand text-brand' : 'border-line text-t2')}>{x}</button>)}</div>
          <label className="block text-12 text-t2">مقدارها
            <Input value={form.values} onChange={(e) => setForm({ ...form, values: e.target.value })} placeholder="با ویرگول جدا کنید؛ مثلاً Core i5، Core i7" className="mt-1" />
          </label>
          <div className="text-12 text-t2">
            <div className="mb-1">روی قیمت اثر دارد؟</div>
            <Segmented value={form.priced} onChange={(p) => setForm({ ...form, priced: p })} options={[['yes', 'بله، قیمت جدا'], ['no', 'نه، مثل رنگ']]} />
            <p className="mt-1 text-11 text-t3">{form.priced === 'yes' ? 'هر مقدار قیمت و کد کالای جدا می‌گیرد؛ مثل رم ۱۶ و ۳۲.' : 'آگهی همهٔ مقدارها در قیمت می‌آید و در پنل تنوع همان کد می‌شود.'}</p>
          </div>
          <div className="flex gap-2"><Button variant="primary" size="sm" icon={<Check size={14} />} onClick={addAxis}>افزودن ویژگی</Button><Button size="sm" onClick={() => setForm(null)}>انصراف</Button></div>
          <p className="text-11 text-t3">ویژگی روی همین کالا ذخیره می‌شود و در استعلام‌های بعدی هم هست.</p>
        </div>
      ) : (
        <button onClick={() => setForm({ name: '', values: '', priced: 'yes' })} className="flex min-h-9 items-center gap-1.5 text-12 font-medium text-brand"><Plus size={14} />افزودن ویژگی دیگر (پردازنده، گارانتی، نسخه…)</button>
      )}
    </>
  )
}

function Links({ ref_, v, srcs }: { ref_: GyRef; v: Record<string, string>; srcs: string[] }) {
  const q = queryOf(ref_, v)
  return <span className="flex shrink-0 flex-wrap justify-end gap-1">{srcs.map((x) => <a key={x} href={searchUrl(x, q)} target="_blank" rel="noopener noreferrer" title={`جست‌وجوی «${q}» در ${x}`} className="inline-flex items-center gap-0.5 rounded-sm px-1 py-0.5 text-11 font-medium text-brand hover:bg-brand-tint">{x}<ExternalLink size={10} /></a>)}</span>
}
function NotFound({ ref_, v, srcs }: { ref_: GyRef; v: Record<string, string>; srcs: string[] }) {
  return <div className="rounded-md bg-surface-2 p-2.5 text-12 text-t2">این تنوع اینجا پیدا نشد. خودتان هم بگردید: <Links ref_={ref_} v={v} srcs={srcs} /></div>
}

/** ثبت خرید با ریز: چند رنگ یا تنوع از یک کالا، هر ردیف با تعداد و در صورت فرق، قیمت خودش */
function BuySheet({ s, set, onClose }: { s: GyScan; set: SetScan; onClose: () => void }) {
  const { g, trip } = useGy()
  const ref = g.refs.find((r) => r.id === s.refId)!
  const pk = pricedKeys(ref)
  const parse = (t: string) => Number(t.replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/\D/g, ''))
  const [rows, setRows] = useState(() => buyLines(s).map((l) => ({ v: { ...l.v }, qty: l.qty || 1, price: l.price && l.price !== s.price ? String(l.price) : '' })))
  const lines: GyLine[] = rows.map((r) => ({ v: r.v, qty: r.qty, price: parse(r.price) || undefined }))
  const tot = scanTotals(trip, ref, { ...s, lines })
  const missingAxis = rows.some((r) => ref.axes.some((a) => !r.v[a.key]))
  const noPrice = !s.price && rows.some((r) => !parse(r.price))
  const dup = new Set(rows.map((r) => vLabel(r.v))).size !== rows.length
  const patch = (i: number, p: Partial<(typeof rows)[number]>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)))
  const add = () => {
    const last = rows[rows.length - 1]; const v = { ...last.v }
    const free = ref.axes.filter((a) => !a.priced && a.values.length > 1).concat(ref.axes.filter((a) => a.priced))
    for (const a of free) { const next = a.values.find((x) => !rows.some((r) => vLabel({ ...v, [a.key]: x }) === vLabel(r.v))); if (next) { v[a.key] = next; break } }
    setRows([...rows, { v, qty: 1, price: '' }])
  }
  const save = () => {
    const clean = lines.map((l) => ({ ...l, price: l.price && l.price !== s.price ? l.price : undefined }))
    set({ decision: 'buy', lines: clean, boughtQty: tot.qty, qty: tot.qty, price: s.price ?? clean[0].price, boughtAt: s.boughtAt ?? new Date().toISOString() }, s.decision === 'buy' ? 'ویرایش ریز خرید' : 'ثبت خرید')
    toast(`${linesLabel(clean)} از ${ref.title} به خریدها رفت`); onClose()
  }
  return (
    <Modal open onClose={onClose} title={`ثبت خرید ${ref.title}`} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" icon={<Check size={16} />} disabled={missingAxis || noPrice || dup || tot.qty < 1} onClick={save}>ثبت خرید {fa(tot.qty)} عدد</Button></>}>
      <p className="mb-2.5 text-12 text-t2">هر رنگ یا تنوعی که خریدید یک ردیف است. اگر تنوعی قیمت دیگری داشت (مثلاً رم بیشتر)، قیمتش را در همان ردیف بنویسید.</p>
      <ol className="space-y-2">{rows.map((r, i) => {
        const an = analyze(trip, ref, { ...s, v: r.v, price: parse(r.price) || s.price, qty: r.qty })
        const pricedChanged = pk.some((k) => r.v[k] && s.v[k] && r.v[k] !== s.v[k]) && !parse(r.price)
        return (
          <li key={i} className="rounded-lg border border-line p-2.5">
            <div className="mb-2 flex items-center justify-between"><span className="text-12 font-bold">ردیف {fa(i + 1)}</span>{rows.length > 1 && <button aria-label={`حذف ردیف ${fa(i + 1)}`} onClick={() => setRows(rows.filter((_, j) => j !== i))} className="grid size-8 place-items-center rounded-md text-t3 hover:bg-danger-bg hover:text-danger"><Trash2 size={15} /></button>}</div>
            <div className="grid grid-cols-2 gap-2">{ref.axes.map((a) => (
              <label key={a.key} className="block text-11 text-t2">{a.label}{a.priced && <span className="text-warning"> (اثر بر قیمت)</span>}
                <select value={r.v[a.key] ?? ''} onChange={(e) => patch(i, { v: { ...r.v, [a.key]: e.target.value } })} className={cx('mt-0.5 h-10 w-full rounded-md border bg-surface px-2 text-13 text-t1', r.v[a.key] ? 'border-line' : 'border-danger')}>
                  <option value="">انتخاب کنید</option>{a.values.map((x) => <option key={x} value={x}>{x}</option>)}
                </select></label>))}
            </div>
            <div className="mt-2 grid grid-cols-[auto_1fr] items-end gap-2">
              <div><span className="block text-11 text-t2">تعداد</span><div className="mt-0.5 flex items-center rounded-md border border-line"><button aria-label="کم کردن" className="grid size-10 place-items-center" onClick={() => patch(i, { qty: Math.max(1, r.qty - 1) })}><Minus size={15} /></button><span className="tnum w-8 text-center text-14 font-bold">{fa(r.qty)}</span><button aria-label="زیاد کردن" className="grid size-10 place-items-center" onClick={() => patch(i, { qty: r.qty + 1 })}><Plus size={15} /></button></div></div>
              <label className="block text-11 text-t2">قیمت هر عدد ({trip.currency})<Input inputMode="numeric" value={r.price} onChange={(e) => patch(i, { price: e.target.value })} placeholder={s.price ? `${num(s.price)} (همان قیمت)` : 'لازم است'} className="tnum mt-0.5 h-10 w-full" /></label>
            </div>
            {pricedChanged && <p className="mt-1.5 text-11 text-warning">این تنوع قیمت بازار دیگری دارد؛ اگر فروشنده هم قیمت دیگری داد، بنویسید.</p>}
            {an.sale > 0 && (r.price || s.price) ? <p className="tnum mt-1.5 text-11 text-t3">فروش پیشنهادی {mToman(an.sale)}، سود هر عدد <b className={an.profit >= 0 ? 'text-success' : 'text-danger'}>{mToman(an.profit)}</b></p> : null}
          </li>) })}
      </ol>
      <button onClick={add} className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-brand text-13 font-bold text-brand hover:bg-brand-tint"><Plus size={15} />افزودن رنگ یا تنوع دیگر</button>
      {dup && <p className="mt-1.5 text-11 text-danger">دو ردیف یک تنوع‌اند؛ تعدادشان را در یک ردیف جمع کنید.</p>}
      <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-lg bg-surface-2 p-2 text-center text-11">
        <div><span className="text-t2">جمع پرداخت</span><b className="tnum block text-13">{num(tot.local)}</b><span className="text-t3">{trip.currency}</span></div>
        <div><span className="text-t2">تا انبار</span><b className="tnum block text-13">{mToman(tot.landed)}</b><span className="text-t3">تومان</span></div>
        <div><span className="text-t2">سود پیش‌بینی</span><b className={cx('tnum block text-13', tot.profit >= 0 ? 'text-success' : 'text-danger')}>{mToman(tot.profit)}</b><span className="text-t3">تومان</span></div>
      </div>
    </Modal>
  )
}

function Excluded({ rows }: { rows: { who: string; price: string; diff: string }[] }) {
  const [open, setOpen] = useState(false)
  return (
    <section className="rounded-lg border border-line bg-surface">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between p-3.5 text-start"><span><span className="text-14 font-bold">کنار گذاشته شد: {fa(rows.length)} آگهی تنوع دیگر</span><span className="block text-12 text-t2">در محاسبه نیامده تا قیمت اشتباه نشود</span></span><ChevronDown size={16} className={cx('shrink-0 transition', open && 'rotate-180')} /></button>
      {open && <ul className="divide-y divide-line border-t border-line px-3.5">{rows.map((r, i) => <li key={i} className="flex items-center justify-between gap-2 py-2 text-12"><span className="min-w-0"><span className="block truncate">{r.who}</span><span className="text-warning">{r.diff}</span></span><span className="tnum shrink-0 text-t2 line-through">{r.price}</span></li>)}</ul>}
    </section>
  )
}

const Stat = ({ k, v, sub }: { k: string; v: string; sub?: string }) => (
  <div className="rounded-md bg-surface-2 p-2"><div className="text-11 text-t2">{k}</div><div className="tnum text-14 font-bold">{v}</div>{sub && <div className="text-[10px] text-t3">{sub}</div>}</div>
)
