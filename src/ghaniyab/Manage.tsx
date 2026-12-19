// خریدهای سفر و ارسال به پنل، فروشندگان (با تماس و ورود و خروج از مغازه) و تنظیمات سفر
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpLeft, Check, DoorOpen, LogIn, MessageCircle, Phone, Plus, ReceiptText, RefreshCw, Send, ShieldCheck, Store, Wallet } from 'lucide-react'
import { Badge, Button, cx, Field, Input, Textarea, Toggle } from '@/shared/ui/base'
import { Modal, confirm, toast } from '@/shared/ui/overlay'
import { fa, jday, num, pct, rel } from '@/shared/lib/fa'
import { getDB } from '@/shared/lib/store'
import { GY_SOURCES, type GyScan, type GyTrip, type GyVendor } from '@/shared/data/ghaniyab'
import { analyze, buyLines, commitTrip, linesLabel, manualLines, pendingLines, scanTotals, VERDICT, vLabel } from './lib'
import { gm, local, me, mToman, Sect, Thumb, uid, useGy } from './common'
import { ScanRow } from './Ghaniyab'
import { ManualItem } from './Invoice'
import { shotCount } from './Evidence'

export function Cart() {
  const { d, g, trip } = useGy()
  const mine = g.scans.filter((s) => s.tripId === trip.id)
  const bought = mine.filter((s) => s.decision === 'buy')
  const maybe = mine.filter((s) => s.decision === 'maybe')
  const pend = pendingLines(d, trip.id); const pendM = manualLines(d, trip.id); const nPend = pend.length + pendM.length
  const sent = bought.filter((s) => s.sent)
  const manual = bought.filter((s) => !g.refs.some((r) => r.id === s.refId))
  const [man, setMan] = useState<GyScan | 'new' | null>(null)
  const calc = bought.filter((s) => g.refs.some((r) => r.id === s.refId)).map((s) => { const ref = g.refs.find((r) => r.id === s.refId)!; const t = scanTotals(trip, ref, s); const an = analyze(trip, ref, s); return { s, ref, q: t.qty, t, an } })
  const spentLocal = calc.reduce((a, x) => a + x.t.local, 0) + manual.reduce((a, s) => a + (s.price ?? 0) * (s.boughtQty ?? s.qty), 0)
  const landed = calc.reduce((a, x) => a + x.t.landed, 0)
  const profit = calc.reduce((a, x) => a + x.t.profit, 0)
  const weight = calc.reduce((a, x) => a + x.t.weight, 0)
  const byVendor = new Map<string, typeof calc>()
  calc.forEach((x) => { const k = x.s.vendorId ?? ''; byVendor.set(k, [...(byVendor.get(k) ?? []), x]) })
  const [done, setDone] = useState<ReturnType<typeof commitTrip>>(null)
  const send = async () => {
    if (!(await confirm({ title: `ارسال ${fa(nPend)} قلم به پنل غنیمت`, body: `یک محمولهٔ «خرید شد» در «تأمین و ورود بار» ساخته یا به‌روز می‌شود. کالایی که در غنیمت داریم به همان کد وصل می‌شود و کالای تازه کد می‌گیرد تا وقتی رسید فقط منتشرش کنید.${pendM.length ? ` ${fa(pendM.length)} قلم دستی هم با کد تازه می‌رود؛ مشخصات و قیمت فروششان را در پنل تکمیل کنید.` : ''}`, confirm: 'ارسال به پنل' }))) return
    let res: ReturnType<typeof commitTrip> = null
    gm((x) => { res = commitTrip(x, trip.id, me()) }, 'ارسال خرید سفر به پنل', trip.title, (x) => ({ batchId: (res as { batchId?: string } | null)?.batchId, scanIds: x.ghaniyab.scans.filter((y) => y.sent?.batchId === (res as { batchId?: string } | null)?.batchId).map((y) => y.id) }))
    setDone(res); if (res) toast(`محمولهٔ ${(res as { batchId: string }).batchId} در پنل به‌روز شد`)
  }
  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-line bg-surface p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2"><h1 className="text-16 font-bold">خریدهای {trip.title}</h1>
          <div className="flex gap-1.5"><Button size="sm" icon={<Plus size={14} />} onClick={() => setMan('new')}>قلم دستی</Button><Link to="/ghaniyab/invoice" className="inline-flex h-8 items-center gap-1 rounded-md bg-brand-tint px-2.5 text-12 font-bold text-brand"><ReceiptText size={14} />فاکتور و اکسل</Link></div></div>
        <div className="mt-2.5 grid grid-cols-2 gap-2 text-12">
          <div className="rounded-md bg-surface-2 p-2"><span className="text-t2">پرداخت به فروشنده‌ها</span><b className="tnum block text-14">{local(spentLocal, trip)}</b></div>
          <div className="rounded-md bg-surface-2 p-2"><span className="text-t2">بهای تمام‌شده تا انبار</span><b className="tnum block text-14">{mToman(landed)} تومان</b></div>
          <div className="rounded-md bg-success-bg p-2 text-success"><span>سود پیش‌بینی‌شده</span><b className="tnum block text-14">{mToman(profit)} تومان</b></div>
          <div className="rounded-md bg-surface-2 p-2"><span className="text-t2">وزن بار</span><b className="tnum block text-14">{fa(weight.toFixed(1))} کیلو، حمل {mToman(weight * trip.freightPerKg)}</b></div>
        </div>
        {trip.budget ? <Budget trip={trip} spentLocal={spentLocal} /> : null}
        {bought.length > 0 && (() => { const full = bought.filter((x) => shotCount(x) === 3).length; const sus = bought.filter((x) => x.suspect).length; return (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-surface-2 px-2.5 py-2 text-12"><span className="flex items-center gap-1 font-bold"><ShieldCheck size={14} className="text-brand" />دادهٔ اصالت</span>
            <span className="tnum text-t2">{fa(full)} از {fa(bought.length)} خرید با سه عکس استاندارد</span>{sus > 0 && <Badge tone="danger" dot={false}>{fa(sus)} مشکوک به تقلبی</Badge>}</div>) })()}
      </section>

      {nPend > 0 && (
        <section className="rounded-xl border-2 border-brand bg-brand-tint p-3.5">
          <h2 className="text-14 font-bold">آمادهٔ ارسال به پنل: {fa(nPend)} قلم</h2>
          <ul className="mt-2 space-y-1.5 text-12">{pend.map((L, i) => { const p = L.ref.ghanimatId ? d.products.find((x) => x.id === L.ref.ghanimatId) : undefined; return (
            <li key={i} className="flex items-center justify-between gap-2"><span className="min-w-0"><span className="block truncate">{L.ref.title}{vLabel(L.variants.length > 1 ? L.v : L.full) && `، ${vLabel(L.variants.length > 1 ? L.v : L.full)}`}{L.cond !== 'آکبند' && ` (${L.cond})`}</span>{L.variants.length > 1 && <span className="block truncate text-11 text-t2">{L.variants.map((y) => `${fa(y.qty)} ${y.label}`).join('، ')}</span>}</span><span className="shrink-0">{fa(L.qty)} عدد، {p && L.cond === 'آکبند' ? <Badge tone="info" dot={false}>به {p.code} اضافه می‌شود</Badge> : <Badge tone="brand" dot={false}>کد تازه</Badge>}</span></li>) })}
            {pendM.map((M) => <li key={M.name + M.cond} className="flex items-center justify-between gap-2"><span className="min-w-0 truncate">{M.name}{M.cond !== 'آکبند' && ` (${M.cond})`}</span><span className="shrink-0">{fa(M.qty)} عدد، <Badge tone="warning" dot={false}>دستی، کد تازه</Badge></span></li>)}</ul>
          <Button variant="primary" size="lg" className="mt-3 w-full" icon={<Send size={16} />} onClick={send}>ارسال به پنل غنیمت</Button>
          <p className="mt-1.5 text-11 text-t2">قیمت فروش پیشنهادی، مشخصات، وزن و عکس‌ها هم همراه هر قلم می‌رود.</p>
        </section>
      )}
      {done && (
        <section className="rounded-xl border border-success/40 bg-success-bg p-3.5 text-13">
          <div className="flex items-center gap-1.5 font-bold text-success"><Check size={16} />در پنل ثبت شد: {done.batchId}</div>
          <ul className="mt-1.5 space-y-1 text-12">{done.made.map((m) => <li key={m.code} className="flex justify-between gap-2"><span className="min-w-0"><span className="block truncate">{m.name}</span>{m.variants && <span className="block truncate text-11 text-t2">تنوع‌ها: {m.variants}</span>}</span><span className="ltr shrink-0 font-mono">{m.code}{m.linked ? ' ✓' : ' +'}</span></li>)}</ul>
          <Link to="/admin/inbound" className="mt-2 inline-flex items-center gap-1 text-12 font-bold text-brand">دیدن محموله در «تأمین و ورود بار»<ArrowUpLeft size={13} /></Link>
        </section>
      )}

      {bought.length === 0 ? <p className="rounded-lg border border-line bg-surface p-5 text-center text-12 text-t2">هنوز خریدی ثبت نشده. در صفحهٔ نتیجهٔ هر استعلام، «خریدم» را بزنید.</p> : (
        [...byVendor.entries()].map(([vid, list]) => { const v = g.vendors.find((x) => x.id === vid); return (
          <Sect key={vid || 'none'} title={v?.name ?? 'بدون فروشنده'} hint={v ? [v.place, v.phone].filter(Boolean).join('، ') : 'فروشنده را از صفحهٔ هر خرید انتخاب کنید'} right={<span className="tnum text-12 font-bold">{local(list.reduce((a, x) => a + x.t.local, 0), trip)}</span>}>
            <ul className="space-y-2">{list.map(({ s, ref, q, an, t }) => (
              <li key={s.id}><Link to={`/ghaniyab/s/${s.id}`} className="flex items-center gap-2.5">
                <Thumb scan={s} ref={ref} size={42} />
                <div className="min-w-0 flex-1"><div className="truncate text-13 font-bold">{ref.title}</div><div className="text-11 text-t2">{s.lines && s.lines.length > 1 ? linesLabel(buyLines(s)) : vLabel(s.v)}، {s.cond}، {fa(q)} × {local(s.price ?? 0, trip)}{buyLines(s).some((l) => l.price !== s.price) ? ' (قیمت‌ها فرق دارد)' : ''}</div></div>
                <div className="shrink-0 text-end">{s.sent ? <Badge tone="info" dot={false}>در پنل</Badge> : <Badge tone={VERDICT[an.verdict].tone}>{VERDICT[an.verdict].label}</Badge>}<div className="tnum text-11 font-bold text-success">+{mToman(t.profit)}</div></div>
              </Link></li>))}</ul>
          </Sect>) })
      )}
      {manual.length > 0 && <Sect title={`قلم‌های دستی، ${fa(manual.length)}`} hint="غنی‌یاب اطلاعاتی پیدا نکرد؛ در فاکتور و اکسل می‌آیند و با کد تازه به پنل می‌روند تا مشخصات و قیمت فروششان آنجا تکمیل شود">
        <ul className="space-y-2">{manual.map((s) => { const v = g.vendors.find((x) => x.id === s.vendorId); const q = s.boughtQty ?? s.qty; return (
          <li key={s.id}><button type="button" onClick={() => setMan(s)} className="flex w-full items-center gap-2.5 text-start">
            <Thumb scan={s} size={42} />
            <div className="min-w-0 flex-1"><div className="truncate text-13 font-bold">{s.manual?.name ?? s.text ?? 'کالای بی‌نام'}</div><div className="text-11 text-t2">{v?.name ?? 'بدون فروشنده'}، {fa(q)} × {s.price ? local(s.price, trip) : 'بی‌قیمت'}</div></div>
            {s.sent ? <Badge tone="info" dot={false}>در پنل</Badge> : <Badge tone="warning" dot={false}>دستی</Badge>}
          </button></li>) })}</ul>
      </Sect>}
      {man && <ManualItem scan={man === 'new' ? undefined : man} onClose={() => setMan(null)} />}
      {maybe.length > 0 && <Sect title={`شاید بعداً، ${fa(maybe.length)}`} hint="کالاهایی که هنوز تصمیم نگرفته‌اید"><ul className="space-y-2">{maybe.map((s) => <ScanRow key={s.id} s={s} />)}</ul></Sect>}
      {sent.length > 0 && trip.batchId && <p className="text-center text-11 text-t3">{fa(sent.length)} خرید پیش‌تر در محمولهٔ {trip.batchId} ثبت شده است.</p>}
    </div>
  )
}

function Budget({ trip, spentLocal }: { trip: GyTrip; spentLocal: number }) {
  const b = trip.budget ?? 0; const p = b ? Math.min(100, (spentLocal / b) * 100) : 0
  return (
    <div className="mt-2.5">
      <div className="flex justify-between text-12"><span className="flex items-center gap-1"><Wallet size={13} />بودجهٔ سفر</span><span className="tnum">{local(spentLocal, trip)} از {local(b, trip)}</span></div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-neutral-bg"><div className={cx('h-full rounded-full', p > 90 ? 'bg-danger' : p > 70 ? 'bg-warning' : 'bg-brand')} style={{ width: `${p}%` }} /></div>
      <p className="mt-1 text-11 text-t2">باقی‌مانده {local(Math.max(0, b - spentLocal), trip)}</p>
    </div>
  )
}

export function Vendors() {
  const { g, trip } = useGy()
  const [edit, setEdit] = useState<GyVendor | null>(null)
  const list = g.vendors.filter((v) => v.city === trip.city)
  const enter = (v: GyVendor) => gm((x) => { const t = x.ghaniyab.trips.find((y) => y.id === trip.id)!; const now = new Date().toISOString(); t.visits.filter((y) => !y.out).forEach((y) => { y.out = now }); t.activeVendor = v.id; t.visits.push({ vendorId: v.id, in: now }) }, 'ورود به فروشگاه', v.name, { vendorId: v.id })
  const leave = () => gm((x) => { const t = x.ghaniyab.trips.find((y) => y.id === trip.id)!; t.visits.filter((y) => !y.out).forEach((y) => { y.out = new Date().toISOString() }); t.activeVendor = undefined }, 'خروج از فروشگاه', g.vendors.find((y) => y.id === trip.activeVendor)?.name, { vendorId: trip.activeVendor })
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h1 className="text-16 font-bold">فروشندگان {trip.city}</h1><Button variant="primary" icon={<Plus size={15} />} onClick={() => setEdit({ id: '', name: '', city: trip.city, at: '', by: '' })}>فروشندهٔ تازه</Button></div>
      <p className="text-12 text-t2">وقتی وارد مغازه‌ای می‌شوید «ورود» را بزنید؛ تا «خروج» همهٔ قیمت‌ها و خریدها خودکار به همین فروشنده وصل می‌شود.</p>
      {list.length === 0 && <p className="rounded-lg border border-line bg-surface p-5 text-center text-12 text-t2">هنوز فروشنده‌ای برای {trip.city} ثبت نشده.</p>}
      <ul className="space-y-2">{list.map((v) => {
        const active = trip.activeVendor === v.id
        const sc = g.scans.filter((s) => s.vendorId === v.id && s.tripId === trip.id)
        const buys = sc.filter((s) => s.decision === 'buy')
        const lastVisit = [...trip.visits].reverse().find((x) => x.vendorId === v.id)
        const wa = (v.whatsapp ?? '').replace(/\D/g, '')
        return (
          <li key={v.id} className={cx('rounded-lg border bg-surface p-3', active ? 'border-brand ring-2 ring-brand/20' : 'border-line')}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="flex items-center gap-1.5 text-14 font-bold"><Store size={15} className="text-brand" />{v.name}{active && <Badge tone="brand">الان اینجایید</Badge>}</div>
                <div className="mt-0.5 text-12 text-t2">{[v.place, v.contact].filter(Boolean).join('، ')}</div>
                {v.note && <p className="mt-1 text-12">{v.note}</p>}
                <div className="mt-1 text-11 text-t3">{fa(sc.length)} استعلام، {fa(buys.reduce((a, s) => a + (s.boughtQty ?? s.qty), 0))} عدد خرید{lastVisit && `، آخرین بار ${rel(lastVisit.in)}`}</div>
              </div>
              <button onClick={() => setEdit(v)} className="shrink-0 text-12 text-brand">ویرایش</button>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {v.phone ? <a href={`tel:${v.phone.replace(/\s/g, '')}`} className="flex h-10 items-center justify-center gap-1 rounded-md border border-line text-12"><Phone size={14} />تماس</a> : <span className="flex h-10 items-center justify-center rounded-md border border-dashed border-line text-11 text-t3">بی‌شماره</span>}
              {wa ? <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="flex h-10 items-center justify-center gap-1 rounded-md border border-line text-12"><MessageCircle size={14} />واتس‌اپ</a> : <span />}
              {active ? <Button onClick={leave} icon={<DoorOpen size={14} />}>خروج</Button> : <Button variant="primary" onClick={() => enter(v)} icon={<LogIn size={14} />}>ورود</Button>}
            </div>
            {v.phone && <p className="ltr mt-1.5 text-start font-mono text-11 text-t2">{v.phone}</p>}
          </li>) })}</ul>
      {trip.visits.length > 0 && <Sect title="مسیر امروز" hint="ورود و خروج از فروشگاه‌ها"><ol className="space-y-1 text-12">{[...trip.visits].reverse().map((x, i) => <li key={i} className="flex justify-between gap-2"><span>{g.vendors.find((v) => v.id === x.vendorId)?.name}</span><span className="text-t2">{jday(x.in)}، {new Date(x.in).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}{x.out ? ` تا ${new Date(x.out).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}` : ' تا الان'}</span></li>)}</ol></Sect>}
      {edit && <VendorForm v={edit} onClose={() => setEdit(null)} enterAfter={!edit.id} />}
    </div>
  )
}

function VendorForm({ v, onClose, enterAfter }: { v: GyVendor; onClose: () => void; enterAfter: boolean }) {
  const { trip } = useGy()
  const [f, setF] = useState(v); const [here, setHere] = useState(enterAfter)
  const set = (p: Partial<GyVendor>) => setF({ ...f, ...p })
  const save = () => {
    if (!f.name.trim()) { toast('نام فروشنده لازم است', { tone: 'err' }); return }
    const id = f.id || uid('gv')
    gm((x) => {
      const g = x.ghaniyab; const now = new Date().toISOString()
      if (f.id) Object.assign(g.vendors.find((y) => y.id === f.id)!, f)
      else g.vendors.unshift({ ...f, id, at: now, by: me() })
      if (here) { const t = g.trips.find((y) => y.id === trip.id)!; t.visits.filter((y) => !y.out).forEach((y) => { y.out = now }); t.activeVendor = id; t.visits.push({ vendorId: id, in: now }) }
    }, f.id ? 'ویرایش فروشنده' : 'ثبت فروشندهٔ تازه', f.name, { vendorId: id })
    toast(f.id ? 'فروشنده ذخیره شد' : here ? `فروشنده ثبت شد؛ الان در ${f.name} هستید` : 'فروشنده ثبت شد'); onClose()
  }
  return (
    <Modal open onClose={onClose} title={v.id ? `ویرایش ${v.name}` : 'فروشندهٔ تازه'} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" onClick={save}>ذخیره</Button></>}>
      <div className="space-y-3">
        <Field label="نام فروشگاه یا فروشنده"><Input autoFocus value={f.name} onChange={(e) => set({ name: e.target.value })} className="w-full" placeholder="مثلاً الرافدین الکترونیک" /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="شهر"><Input value={f.city} onChange={(e) => set({ city: e.target.value })} className="w-full" /></Field>
          <Field label="مکان"><Input value={f.place ?? ''} onChange={(e) => set({ place: e.target.value })} className="w-full" placeholder="مجیدی‌مال، طبقهٔ ۲" /></Field>
        </div>
        <Field label="شمارهٔ تماس"><Input inputMode="tel" dir="ltr" value={f.phone ?? ''} onChange={(e) => set({ phone: e.target.value })} className="w-full text-left" placeholder="+964 750 000 0000" /></Field>
        <Field label="واتس‌اپ" help="اگر با شمارهٔ تماس یکی است، همان را بنویسید"><Input inputMode="tel" dir="ltr" value={f.whatsapp ?? ''} onChange={(e) => set({ whatsapp: e.target.value })} className="w-full text-left" /></Field>
        <Field label="نام فرد"><Input value={f.contact ?? ''} onChange={(e) => set({ contact: e.target.value })} className="w-full" /></Field>
        <Field label="یادداشت"><Textarea value={f.note ?? ''} onChange={(e) => set({ note: e.target.value })} className="w-full" placeholder="تخفیف عمده، فاکتور می‌دهد، ساعت کاری…" /></Field>
        {!v.id && <Toggle on={here} onChange={setHere} text="الان داخل همین فروشگاهم" />}
      </div>
    </Modal>
  )
}

export function TripPage() {
  const { g, trip } = useGy()
  const set = (p: Partial<GyTrip>, a = 'تغییر تنظیمات سفر') => gm((x) => { Object.assign(x.ghaniyab.trips.find((y) => y.id === trip.id)!, p) }, a, trip.title)
  const numIn = (v: number | undefined, on: (n: number) => void, step = 'any') => <Input inputMode="decimal" step={step} defaultValue={v ?? ''} key={String(v)} className="tnum w-full" onBlur={(e) => { const n = Number(e.target.value.replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[^\d.]/g, '')); if (!Number.isNaN(n) && n !== v) on(n) }} />
  const fromPanel = () => { const r = getDB().storeCfg.fx.rates; set({ rates: { ...trip.rates, ...r } }, 'خواندن نرخ ارز از پنل'); toast('نرخ‌ها از «تنظیمات ← نرخ روز ارز» پنل خوانده شد') }
  const [newOpen, setNewOpen] = useState(false)
  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-line bg-surface p-3.5">
        <div className="flex items-start justify-between gap-2"><div><h1 className="text-16 font-bold">{trip.title}</h1><p className="text-12 text-t2">از {jday(trip.startedAt)}، خریدار {trip.buyer}{trip.batchId && `، محمولهٔ ${trip.batchId}`}</p></div><Button size="sm" onClick={() => setNewOpen(true)} icon={<Plus size={14} />}>سفر تازه</Button></div>
        {g.trips.length > 1 && <div className="mt-2.5 flex gap-1.5 overflow-x-auto">{g.trips.map((t) => <button key={t.id} onClick={() => gm((x) => { x.ghaniyab.activeTrip = t.id })} className={cx('shrink-0 rounded-md border px-2.5 py-1 text-12', t.id === trip.id ? 'border-brand bg-brand-tint text-brand' : 'border-line')}>{t.title}</button>)}</div>}
      </section>

      <Sect title="ارز و نرخ روز" hint="نرخ تومانی هر واحد ارز؛ همهٔ محاسبه‌ها با همین عددهاست" right={<Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={fromPanel}>از پنل</Button>}>
        <div className="mb-2.5 flex flex-wrap gap-1.5">{(['دینار', 'دلار', 'درهم', 'یوان'] as const).map((c) => <button key={c} onClick={() => set({ currency: c })} className={cx('rounded-md border px-3 py-1.5 text-13', trip.currency === c ? 'border-brand bg-brand-tint font-bold text-brand' : 'border-line')}>{c}</button>)}</div>
        <div className="grid grid-cols-2 gap-2">{(['دینار', 'دلار', 'درهم', 'یوان'] as const).map((c) => <Field key={c} label={`${c} (تومان)`}>{numIn(trip.rates[c], (n) => set({ rates: { ...trip.rates, [c]: n } }, `تغییر نرخ ${c}`))}</Field>)}</div>
        <p className="mt-1.5 text-11 text-t3">مثال: ۱۰۰٬۰۰۰ دینار با نرخ {num(trip.rates['دینار'])} یعنی {mToman(100000 * trip.rates['دینار'])} تومان.</p>
      </Sect>

      <Sect title="هزینه‌ها و هدف سود">
        <div className="grid grid-cols-2 gap-2">
          <Field label="حمل تا ایران، هر کیلو (تومان)">{numIn(trip.freightPerKg, (n) => set({ freightPerKg: n }))}</Field>
          <Field label="ترخیص و عوارض قانونی (٪)">{numIn(trip.clearancePct, (n) => set({ clearancePct: n }))}</Field>
          <Field label="سایر: صرافی، بسته‌بندی (٪)">{numIn(trip.otherPct, (n) => set({ otherPct: n }))}</Field>
          <Field label="کارمزد درگاه فروش (٪)">{numIn(trip.feePct, (n) => set({ feePct: n }))}</Field>
          <Field label="هدف حاشیهٔ سود (٪)">{numIn(trip.targetPct, (n) => set({ targetPct: n }))}</Field>
          <Field label="فروش زیر ارزان‌ترین رقیب (٪)">{numIn(trip.undercutPct, (n) => set({ undercutPct: n }))}</Field>
          <Field label={`بودجهٔ سفر (${trip.currency})`}>{numIn(trip.budget, (n) => set({ budget: n || undefined }))}</Field>
        </div>
        <p className="mt-2 text-11 text-t3">حکم «بخرید» یعنی حاشیهٔ سود دست‌کم {pct(trip.targetPct)}؛ «با احتیاط» از {pct(trip.targetPct / 2)} تا {pct(trip.targetPct)}.</p>
      </Sect>

      <Sect title="منابع جست‌وجو" hint="در نسخهٔ نمایشی از دادهٔ نمونه خوانده می‌شوند؛ در نسخهٔ نهایی هر کدام سرویس سمت سرور است">
        <ul className="divide-y divide-line">{GY_SOURCES.map((s) => (
          <li key={s.key} className="flex items-center justify-between gap-2 py-2"><span className="min-w-0"><span className="text-13 font-medium">{s.label}</span> <Badge tone={s.kind === 'ir' ? 'brand' : s.kind === 'fx' ? 'purple' : 'info'} dot={false}>{s.kind === 'ir' ? 'ایران' : s.kind === 'fx' ? 'خارج' : 'هوش مصنوعی'}</Badge><span className="block text-11 text-t2">{s.note}</span></span><Toggle on={g.sources[s.key] !== false} onChange={(on) => gm((x) => { x.ghaniyab.sources[s.key] = on }, `${on ? 'روشن' : 'خاموش'} کردن منبع ${s.label}`)} label={s.label} /></li>))}</ul>
      </Sect>

      {newOpen && <NewTrip onClose={() => setNewOpen(false)} />}
      <Sect title="نشانی غنی‌یاب"><p className="text-12 leading-6 text-t2">غنی‌یاب روی زیردامنهٔ <b className="ltr font-mono">ghaniyab.ghanimat.com</b> باز می‌شود و با همان حساب پنل وارد می‌شوید. روی گوشی، از منوی مرورگر «افزودن به صفحهٔ اصلی» را بزنید تا مثل یک اپ باز شود.</p></Sect>
    </div>
  )
}

function NewTrip({ onClose }: { onClose: () => void }) {
  const { trip } = useGy()
  const [city, setCity] = useState(''); const [title, setTitle] = useState('')
  const cur: GyTrip['currency'] = /گوانگژو|ییوو|شنژن|چین/.test(city) ? 'یوان' : /دبی|امارات/.test(city) ? 'درهم' : /اربیل|سلیمانیه|عراق/.test(city) ? 'دینار' : 'دلار'
  const start = () => {
    if (!city.trim()) { toast('شهر سفر را بنویسید', { tone: 'err' }); return }
    const id = `GT-${Date.now().toString(36).toUpperCase()}`
    gm((x) => { const g = x.ghaniyab; g.trips.unshift({ ...structuredClone(trip), id, title: title.trim() || `سفر خرید ${city.trim()}`, city: city.trim(), currency: cur, startedAt: new Date().toISOString(), endedAt: undefined, status: 'open', activeVendor: undefined, visits: [], batchId: undefined, buyer: me() }); g.activeTrip = id }, 'شروع سفر تازه', city)
    toast(`سفر ${city.trim()} شروع شد؛ ارز: ${cur}`); onClose()
  }
  return (
    <Modal open onClose={onClose} title="سفر خرید تازه" footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" onClick={start}>شروع سفر</Button></>}>
      <div className="space-y-3">
        <Field label="شهر" help={city ? `ارز پیشنهادی: ${cur}؛ بعداً قابل تغییر است` : 'اربیل، سلیمانیه، دبی، گوانگژو…'}><Input autoFocus value={city} onChange={(e) => setCity(e.target.value)} className="w-full" /></Field>
        <Field label="عنوان (اختیاری)"><Input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full" placeholder={city ? `سفر خرید ${city}` : ''} /></Field>
        <p className="text-11 text-t3">نرخ‌ها، هزینهٔ حمل و هدف سود از سفر فعلی کپی می‌شود.</p>
      </div>
    </Modal>
  )
}
