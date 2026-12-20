// فاکتور خریدها: همهٔ خریدهای همهٔ سفرها با فیلتر سفر، شهر، فروشگاه، بازهٔ تاریخ و نوع ثبت،
// و خروجی اکسل برای تطبیق بار وقتی به ایران رسید. قلم دستی برای کالاهایی است که غنی‌یاب اطلاعاتی از آن‌ها پیدا نکرد؛
// با ارسال خریدها، قلم دستی هم با کد تازه به «تأمین و ورود بار» می‌رود و مشخصات و قیمت فروشش در پنل تکمیل می‌شود.
import { shotCount } from './Evidence'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileSpreadsheet, NotebookPen, Pencil, Plus, ReceiptText, Search, Store, Trash2 } from 'lucide-react'
import { Badge, Button, cx, EmptyState, Field, Input, Segmented, Select, Textarea } from '@/shared/ui/base'
import { Modal, confirm, toast } from '@/shared/ui/overlay'
import { JDateInput } from '@/shared/ui/jdate'
import { fa, jdate, jday, num } from '@/shared/lib/fa'
import { downloadXlsx, type Sheet } from '@/shared/lib/xlsx'
import { GY_COND, type GyCond, type GyScan } from '@/shared/data/ghaniyab'
import { buyLines, vLabel } from './lib'
import { gm, me, mToman, Thumb, uid, useGy } from './common'

const pad = (n: number) => String(n).padStart(2, '0')
const dk = (t: string | number) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

/** همهٔ ردیف‌های خرید (هر تنوع یک ردیف) با سفر، فروشنده و مبلغ تومانی */
export function useBuyRows() {
  const { g } = useGy()
  return useMemo(() => g.scans.filter((s) => s.decision === 'buy').flatMap((s) => {
    const trip = g.trips.find((t) => t.id === s.tripId) ?? g.trips[0]; const ref = g.refs.find((r) => r.id === s.refId); const vendor = g.vendors.find((v) => v.id === s.vendorId)
    const name = ref?.title ?? s.manual?.name ?? s.text ?? 'کالای بی‌نام'; const rate = trip.rates[trip.currency]
    return buyLines(s).filter((l) => l.qty > 0).map((l, i) => ({ key: `${s.id}-${i}`, s, l, trip, ref, vendor, name, brand: ref?.brand ?? s.manual?.brand ?? '', model: ref?.model ?? s.manual?.model ?? '',
      at: s.boughtAt ?? s.at, city: vendor?.city ?? trip.city, price: l.price ?? 0, local: (l.price ?? 0) * l.qty, rate, toman: (l.price ?? 0) * l.qty * rate }))
  }).sort((a, b) => b.at.localeCompare(a.at)), [g])
}
type Row = ReturnType<typeof useBuyRows>[number]

export function Invoice() {
  const { g, trip } = useGy(); const all = useBuyRows()
  const [tripId, setTripId] = useState('all'); const [city, setCity] = useState(''); const [vid, setVid] = useState('')
  const [range, setRange] = useState(false); const [from, setFrom] = useState(dk(Date.now() - 90 * 864e5)); const [to, setTo] = useState(dk(Date.now()))
  const [kind, setKind] = useState<'all' | 'ref' | 'manual'>('all'); const [sent, setSent] = useState<'all' | 'sent' | 'unsent'>('all'); const [q, setQ] = useState('')
  const [edit, setEdit] = useState<GyScan | 'new' | null>(null)
  const cities = [...new Set([...g.trips.map((t) => t.city), ...g.vendors.map((v) => v.city)])]
  const vendors = g.vendors.filter((v) => !city || v.city === city)
  const t = q.trim().toLowerCase()
  const L = all.filter((r) => (tripId === 'all' || r.trip.id === tripId) && (!city || r.city === city) && (!vid || r.vendor?.id === vid)
    && (!range || (dk(r.at) >= from && dk(r.at) <= to)) && (kind === 'all' || (kind === 'manual') === !!r.s.manual) && (sent === 'all' || (sent === 'sent') === !!r.s.sent)
    && (!t || [r.name, r.brand, r.model, r.vendor?.name, r.s.note].some((x) => x?.toLowerCase().includes(t))))
  const units = L.reduce((a, r) => a + r.l.qty, 0); const toman = L.reduce((a, r) => a + r.toman, 0)
  const byCur = new Map<string, number>(); L.forEach((r) => byCur.set(r.trip.currency, (byCur.get(r.trip.currency) ?? 0) + r.local))
  const byVendor = new Map<string, Row[]>(); L.forEach((r) => { const k = r.vendor?.id ?? ''; byVendor.set(k, [...(byVendor.get(k) ?? []), r]) })
  const filters = [tripId !== 'all' ? `سفر: ${g.trips.find((x) => x.id === tripId)?.title}` : 'همهٔ سفرها', city && `شهر: ${city}`, vid && `فروشگاه: ${g.vendors.find((v) => v.id === vid)?.name}`, range && `از ${jday(from)} تا ${jday(to)}`, kind !== 'all' && (kind === 'manual' ? 'فقط قلم‌های دستی' : 'فقط کالاهای شناخته‌شده'), sent !== 'all' && (sent === 'sent' ? 'فقط ارسال‌شده به پنل' : 'فقط ارسال‌نشده'), t && `جست‌وجو: ${q.trim()}`].filter(Boolean) as string[]
  const dirty = tripId !== 'all' || city || vid || range || kind !== 'all' || sent !== 'all' || t
  const reset = () => { setTripId('all'); setCity(''); setVid(''); setRange(false); setKind('all'); setSent('all'); setQ('') }
  const exp = () => { downloadXlsx(`فاکتور-خرید-غنی‌یاب-${jday(Date.now()).replace(/\//g, '-')}`, invoiceSheets(L, filters)); toast('فایل اکسل فاکتور آماده شد.') }
  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-line bg-surface p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5"><span className="grid size-10 place-items-center rounded-xl bg-brand-tint text-brand"><ReceiptText size={19} /></span><div><h1 className="text-16 font-bold">فاکتور خریدها</h1><p className="mt-0.5 text-12 text-t2">چه چیزی، از کجا، به چه قیمت و چند عدد؛ برای چک کردن بار در ایران.</p></div></div>
          <div className="flex gap-1.5"><Button size="sm" icon={<Plus size={14} />} onClick={() => setEdit('new')}>قلم دستی</Button><Button size="sm" variant="primary" icon={<FileSpreadsheet size={14} />} disabled={!L.length} onClick={exp}>خروجی اکسل</Button></div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Box l="قلم" v={fa(L.length)} /><Box l="تعداد کالا" v={fa(units)} />
          <Box l="جمع به ارز" v={[...byCur.entries()].map(([c, n]) => `${num(n)} ${c}`).join(' + ') || '—'} /><Box l="جمع به تومان" v={mToman(toman)} hi />
        </div>
        <div className="mt-3 space-y-2">
          <div className="relative"><Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-t3" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجوی کالا، برند، فروشگاه یا یادداشت" className="h-10 w-full ps-9" /></div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Select value={tripId} onChange={setTripId} options={[['all', 'همهٔ سفرها'], ...g.trips.map((x) => [x.id, x.title] as [string, string])]} />
            <Select value={city} onChange={(v) => { setCity(v); setVid('') }} options={[['', 'همهٔ شهرها'], ...cities.map((c) => [c, c] as [string, string])]} />
            <div className="col-span-2 sm:col-span-1"><Select value={vid} onChange={setVid} options={[['', 'همهٔ فروشگاه‌ها'], ...vendors.map((v) => [v.id, `${v.name} (${v.city})`] as [string, string])]} /></div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={range} onClick={() => setRange(!range)} className={cx('h-8 rounded-full border px-3 text-12', range ? 'border-brand bg-brand-tint font-bold text-brand' : 'border-line text-t2')}>بازهٔ تاریخ</button>
            {range && <div className="flex items-center gap-1.5 text-12"><div className="w-36"><JDateInput aria-label="از تاریخ" value={from} onChange={(e) => setFrom(e.target.value || from)} /></div>تا<div className="w-36"><JDateInput aria-label="تا تاریخ" value={to} onChange={(e) => setTo(e.target.value || to)} /></div></div>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Segmented size="sm" value={kind} onChange={setKind} options={[['all', 'همهٔ اقلام'], ['ref', 'شناخته‌شده'], ['manual', 'قلم دستی']]} />
            <Segmented size="sm" value={sent} onChange={setSent} options={[['all', 'همه'], ['sent', 'در پنل'], ['unsent', 'ارسال‌نشده']]} />
            {dirty && <Button size="sm" variant="ghost" onClick={reset}>پاک کردن فیلترها</Button>}
          </div>
        </div>
      </section>

      {L.length === 0 ? <div className="rounded-xl border border-line bg-surface"><EmptyState mascot="search" mascotSize={88} title="خریدی با این فیلترها نیست." desc="فیلترها را تغییر دهید یا قلم دستی ثبت کنید." /></div>
        : [...byVendor.entries()].map(([k, rows]) => { const v = g.vendors.find((x) => x.id === k); const sumT = rows.reduce((a, r) => a + r.toman, 0); return (
          <section key={k || 'none'} className="rounded-xl border border-line bg-surface p-3">
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0"><p className="flex items-center gap-1.5 text-14 font-bold"><Store size={15} className="text-brand" />{v?.name ?? 'بدون فروشنده'}</p><p className="text-11 text-t2">{[v?.city, v?.place, v?.phone].filter(Boolean).join('، ')}</p></div>
              <div className="shrink-0 text-end"><p className="tnum text-13 font-bold">{mToman(sumT)} تومان</p><p className="text-11 text-t2">{fa(rows.reduce((a, r) => a + r.l.qty, 0))} عدد در {fa(rows.length)} ردیف</p></div>
            </div>
            <ul className="divide-y divide-line">{rows.map((r) => (
              <li key={r.key} className="flex items-center gap-2.5 py-2">
                <Thumb scan={r.s} ref={r.ref} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-13"><span className="truncate font-bold">{r.name}</span>{r.s.manual && <Badge tone="warning" dot={false}>دستی</Badge>}{r.s.sent && <Badge tone="info" dot={false}>در پنل</Badge>}</p>
                  <p className="text-11 text-t2">{[vLabel(r.l.v), r.s.cond !== 'آکبند' && r.s.cond, jdate(r.at), r.trip.id !== trip.id && r.trip.title].filter(Boolean).join('، ')}</p>
                </div>
                <div className="shrink-0 text-end"><p className="tnum text-13 font-bold">{fa(r.l.qty)} × {r.price ? num(r.price) : '—'}</p><p className="tnum text-11 text-t2">{r.price ? `${num(r.local)} ${r.trip.currency}` : 'بی‌قیمت'}</p></div>
                {r.s.manual ? <button type="button" aria-label={`ویرایش ${r.name}`} onClick={() => setEdit(r.s)} className="grid size-8 shrink-0 place-items-center rounded-md text-t2 hover:bg-surface-2"><Pencil size={14} /></button>
                  : <Link to={`/ghaniyab/s/${r.s.id}`} aria-label={`باز کردن ${r.name}`} className="grid size-8 shrink-0 place-items-center rounded-md text-t2 hover:bg-surface-2"><Pencil size={14} /></Link>}
              </li>))}</ul>
          </section>) })}
      {edit && <ManualItem scan={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

const Box = ({ l, v, hi }: { l: string; v: string; hi?: boolean }) => <div className={cx('min-w-0 rounded-md p-2', hi ? 'bg-brand-tint' : 'bg-surface-2')}><span className="text-11 text-t2">{l}</span><b className="tnum block truncate text-14">{v}</b></div>

/** سه برگه: فاکتور ردیف‌به‌ردیف، جمع هر فروشگاه و چک‌لیست رسید بار */
function invoiceSheets(L: Row[], filters: string[]): Sheet[] {
  const one = new Set(L.map((r) => r.trip.currency)).size === 1
  const vs = new Map<string, Row[]>(); L.forEach((r) => { const k = r.vendor?.id ?? ''; vs.set(k, [...(vs.get(k) ?? []), r]) })
  const meta = ['فاکتور خریدهای غنی‌یاب', `فیلترها: ${filters.join(' · ')}`, `تاریخ گزارش: ${jday(Date.now())}`]
  return [
    { name: 'فاکتور خرید', meta, total: [11, 16, ...(one ? [14] : [])],
      head: ['ردیف', 'تاریخ خرید', 'سفر', 'شهر', 'فروشگاه', 'کالا', 'برند', 'مدل', 'تنوع', 'وضعیت کالا', 'نوع ثبت', 'تعداد', 'قیمت هر عدد', 'ارز', 'جمع به ارز', 'نرخ تبدیل (تومان)', 'جمع به تومان', 'ارسال به پنل', 'عکس استاندارد', 'اصالت', 'یادداشت'],
      rows: L.map((r, i) => [i + 1, jdate(r.at), r.trip.title, r.city, r.vendor?.name ?? '', r.name, r.brand, r.model, vLabel(r.l.v), r.s.cond, r.s.manual ? 'دستی (فقط فاکتور)' : 'غنی‌یاب', r.l.qty, r.price || null, r.trip.currency, r.local || null, r.rate, r.toman || null, r.s.sent ? r.s.sent.batchId : 'ارسال نشده', `${shotCount(r.s)} از ۳`, r.s.suspect ? `مشکوک${r.s.suspect.reasons.length ? `: ${r.s.suspect.reasons.join('، ')}` : ''}${r.s.suspect.note ? ` (${r.s.suspect.note})` : ''}` : '', r.s.note ?? '']) },
    { name: 'جمع فروشگاه‌ها', meta: meta.slice(0, 2), total: [4, 5, 8],
      head: ['ردیف', 'فروشگاه', 'شهر', 'تلفن', 'تعداد ردیف', 'تعداد کالا', 'جمع به ارز', 'ارز', 'جمع به تومان'],
      rows: [...vs.values()].map((R, i) => [i + 1, R[0].vendor?.name ?? 'بدون فروشنده', R[0].city, R[0].vendor?.phone ?? '', R.length, R.reduce((a, r) => a + r.l.qty, 0), R.reduce((a, r) => a + r.local, 0), [...new Set(R.map((r) => r.trip.currency))].join('، '), R.reduce((a, r) => a + r.toman, 0)]) },
    { name: 'چک‌لیست رسید', meta: ['چک‌لیست رسید بار در ایران: ستون «رسیده» و «خراب» را هنگام باز کردن بار پر کنید', ...meta.slice(1, 2)], total: [5, 6, 7, 8],
      head: ['ردیف', 'فروشگاه', 'کالا', 'تنوع', 'وضعیت کالا', 'تعداد خریداری', 'تعداد رسیده', 'خراب یا ایراددار', 'کسری', 'توضیح'],
      rows: L.map((r, i) => [i + 1, r.vendor?.name ?? '', r.name, vLabel(r.l.v), r.s.cond, r.l.qty, null, null, { f: 'IF(G{r}="","",F{r}-G{r})' }, r.s.suspect ? 'مشکوک به تقلبی: پیش از انتشار کنترل اصالت شود' : '']) },
  ]
}

/** ثبت یا ویرایش قلم دستی؛ اگر scan از استعلامِ شناخته‌نشده باشد، همان استعلام به قلم دستی تبدیل می‌شود */
export function ManualItem({ scan, name: name0, onClose }: { scan?: GyScan; name?: string; onClose: () => void }) {
  const { g, trip: active } = useGy(); const trip = g.trips.find((t) => t.id === scan?.tripId) ?? active
  const [f, setF] = useState({ name: scan?.manual?.name ?? name0 ?? scan?.text ?? '', brand: scan?.manual?.brand ?? '', model: scan?.manual?.model ?? '', qty: scan?.boughtQty ?? scan?.qty ?? 1, price: scan?.price ?? 0, vendorId: scan?.vendorId ?? trip.activeVendor ?? '', cond: (scan?.cond ?? 'آکبند') as GyCond, note: scan?.note ?? '' })
  const vendors = g.vendors.filter((v) => v.city === trip.city || v.id === f.vendorId)
  const err = f.name.trim().length < 2 ? 'نام کالا را بنویسید.' : !(f.qty >= 1) ? 'تعداد دست‌کم ۱ باشد.' : ''
  const isManual = !!scan?.manual
  const save = () => {
    const at = new Date().toISOString(); const manual = { name: f.name.trim(), brand: f.brand.trim() || undefined, model: f.model.trim() || undefined }
    const patch: Partial<GyScan> = { manual, qty: f.qty, boughtQty: f.qty, price: f.price || undefined, vendorId: f.vendorId || undefined, cond: f.cond, note: f.note.trim() || undefined, decision: 'buy', lines: undefined, v: {} }
    const id = scan?.id ?? uid('gs')
    gm((x) => { const y = x.ghaniyab.scans.find((z) => z.id === id); if (y) Object.assign(y, patch, { boughtAt: y.boughtAt ?? at }); else x.ghaniyab.scans.unshift({ id, at, by: me(), tripId: trip.id, text: manual.name, ...patch, boughtAt: at } as GyScan) },
      isManual ? 'ویرایش ریز خرید' : 'ثبت خرید', manual.name, { scanId: id, vendorId: f.vendorId || undefined, value: `${fa(f.qty)} عدد${f.price ? ` × ${num(f.price)} ${trip.currency}` : ''} (قلم دستی)` })
    toast('قلم دستی در فاکتور ثبت شد.'); onClose()
  }
  const del = async () => {
    if (!scan || !(await confirm({ title: 'حذف این قلم از فاکتور؟', body: f.name, confirm: 'حذف', danger: true }))) return
    gm((x) => { x.ghaniyab.scans = x.ghaniyab.scans.filter((z) => z.id !== scan.id) }, 'لغو ثبت خرید', f.name, { scanId: scan.id }); toast('قلم حذف شد.'); onClose()
  }
  return <Modal open onClose={onClose} title={<span className="flex items-center gap-2"><NotebookPen size={16} className="text-brand" />{isManual ? 'ویرایش قلم دستی' : 'ثبت قلم دستی'}</span>}
    footer={<>{isManual && !scan?.sent && <Button variant="danger" icon={<Trash2 size={14} />} onClick={del}>حذف</Button>}<span className="flex-1" /><Button onClick={onClose}>{scan?.sent ? 'بستن' : 'انصراف'}</Button>{!scan?.sent && <Button variant="primary" disabled={!!err} onClick={save}>ثبت در فاکتور</Button>}</>}>
    <div className="space-y-3">
      {scan?.sent ? <p className="rounded-md bg-info-bg p-2.5 text-12 leading-6 text-info">این قلم در محمولهٔ {scan.sent.batchId} به پنل رفته است؛ تغییر بعدی را در «تأمین و ورود بار» انجام دهید.</p>
        : <p className="rounded-md bg-surface-2 p-2.5 text-12 leading-6 text-t2">برای کالایی که غنی‌یاب اطلاعاتش را پیدا نکرد. در فاکتور و خروجی اکسل می‌آید و با ارسال خریدها، با کد تازه به پنل می‌رود؛ تحلیل سود ندارد و دسته، مشخصات، وزن و قیمت فروشش در پنل تکمیل می‌شود.</p>}
      <Field label="نام کالا" error={f.name && err.startsWith('نام') ? err : ''}><Input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="مثلاً شارژر فندکی دوپورت" className="w-full" /></Field>
      <div className="grid grid-cols-2 gap-2"><Field label="برند (اختیاری)"><Input value={f.brand} onChange={(e) => setF({ ...f, brand: e.target.value })} className="w-full" /></Field><Field label="مدل (اختیاری)"><Input value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} className="ltr w-full text-left" /></Field></div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="تعداد"><Input type="number" inputMode="numeric" min={1} value={f.qty || ''} onChange={(e) => setF({ ...f, qty: Math.max(0, Math.round(+e.target.value)) })} className="tnum w-full" /></Field>
        <Field label={`قیمت هر عدد (${trip.currency}، اختیاری)`}><Input type="number" inputMode="numeric" min={0} value={f.price || ''} onChange={(e) => setF({ ...f, price: Math.max(0, +e.target.value) })} className="tnum w-full" /></Field>
      </div>
      {f.price > 0 && f.qty > 0 && <p className="text-12 text-t2">جمع: <b className="tnum">{num(f.price * f.qty)} {trip.currency}</b>، حدود <b className="tnum">{mToman(f.price * f.qty * trip.rates[trip.currency])}</b> تومان</p>}
      <Field label="فروشگاه"><Select value={f.vendorId} onChange={(v) => setF({ ...f, vendorId: v })} options={[['', 'بدون فروشنده'], ...vendors.map((v) => [v.id, v.name] as [string, string])]} /></Field>
      <Field label="وضعیت کالا"><Segmented size="sm" value={f.cond} onChange={(v) => setF({ ...f, cond: v })} options={GY_COND.map((c) => [c, c] as [GyCond, string])} /></Field>
      <Field label="یادداشت (اختیاری)"><Textarea rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="مثلاً رنگ مشکی، روی جعبه نوشتهٔ چینی" /></Field>
    </div>
  </Modal>
}
