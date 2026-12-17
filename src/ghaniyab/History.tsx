// تاریخچهٔ غنی‌یاب: همهٔ جست‌وجوها، قیمت‌ها، خریدها، فروشنده‌های افزوده، ورود و خروج از فروشگاه و ارسال به پنل، به ترتیب زمان
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ban, Camera, Check, Clock, Coins, Download, LogIn, LogOut, NotebookPen, Plane, RotateCcw, Search, Send, Store, Wand2, type LucideIcon } from 'lucide-react'
import { Badge, Button, cx, Input } from '@/shared/ui/base'
import { csv, download, fa, jdate, jday } from '@/shared/lib/fa'
import type { GyEvent, GyEventKind } from '@/shared/data/ghaniyab'
import { Thumb, useGy } from './common'

const KINDS: Record<GyEventKind, { icon: LucideIcon; tone: string }> = {
  search: { icon: Search, tone: 'bg-brand-tint text-brand' },
  price: { icon: Coins, tone: 'bg-info-bg text-info' },
  buy: { icon: Check, tone: 'bg-success-bg text-success' },
  maybe: { icon: Clock, tone: 'bg-warning-bg text-warning' },
  skip: { icon: Ban, tone: 'bg-neutral-bg text-t2' },
  fix: { icon: Wand2, tone: 'bg-info-bg text-info' },
  note: { icon: NotebookPen, tone: 'bg-neutral-bg text-t2' },
  vendor: { icon: Store, tone: 'bg-brand-tint text-brand' },
  enter: { icon: LogIn, tone: 'bg-success-bg text-success' },
  leave: { icon: LogOut, tone: 'bg-neutral-bg text-t2' },
  send: { icon: Send, tone: 'bg-brand-solid text-on-brand' },
  trip: { icon: Plane, tone: 'bg-neutral-bg text-t1' },
}

const FILTERS: [string, string, GyEventKind[]][] = [
  ['all', 'همه', []],
  ['search', 'جست‌وجوها', ['search']],
  ['decide', 'خرید و تصمیم', ['buy', 'maybe', 'skip']],
  ['price', 'قیمت و یادداشت', ['price', 'fix', 'note']],
  ['shops', 'فروشنده و فروشگاه', ['vendor', 'enter', 'leave']],
  ['send', 'ارسال به پنل', ['send']],
  ['trip', 'سفر', ['trip']],
]

const dayKey = (iso: string) => new Date(iso).toDateString()
const dayLabel = (iso: string) => {
  const d = new Date(iso); const t = new Date(); const y = new Date(Date.now() - 864e5)
  return d.toDateString() === t.toDateString() ? 'امروز' : d.toDateString() === y.toDateString() ? 'دیروز' : jday(iso)
}
const hm = (iso: string) => new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

export function History() {
  const { g, trip } = useGy(); const nav = useNavigate()
  const [f, setF] = useState('all')
  const [tripId, setTripId] = useState(trip.id)
  const [q, setQ] = useState('')
  const all = g.events ?? []
  const list = useMemo(() => {
    const kinds = FILTERS.find((x) => x[0] === f)![2]
    const t = q.trim().toLowerCase()
    return all.filter((e) => (tripId === 'all' || e.tripId === tripId) && (!kinds.length || kinds.includes(e.kind))
      && (!t || [e.title, e.detail, e.query, g.vendors.find((v) => v.id === e.vendorId)?.name].some((s) => s?.toLowerCase().includes(t))))
  }, [all, f, tripId, q, g.vendors])
  const inTrip = all.filter((e) => tripId === 'all' || e.tripId === tripId)
  const stat = (k: GyEventKind[]) => inTrip.filter((e) => k.includes(e.kind)).length
  const days: [string, GyEvent[]][] = []
  list.forEach((e) => { const k = dayKey(e.at); const last = days[days.length - 1]; if (last?.[0] === k) last[1].push(e); else days.push([k, [e]]) })

  const exportCsv = () => download(`ghaniyab-history-${tripId}.csv`, csv([
    ['زمان', 'کار', 'شرح', 'فروشنده', 'متن جست‌وجو', 'کاربر', 'سفر'],
    ...list.map((e) => [jdate(e.at), e.title, e.detail ?? '', g.vendors.find((v) => v.id === e.vendorId)?.name ?? '', e.query ?? '', e.by, g.trips.find((t) => t.id === e.tripId)?.title ?? '']),
  ]))
  const again = (e: GyEvent) => nav(`/ghaniyab?q=${encodeURIComponent(e.query ?? e.detail ?? '')}`)

  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-line bg-surface p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div><h1 className="text-16 font-bold">تاریخچه</h1><p className="mt-0.5 text-12 text-t2">هر جست‌وجو، قیمت، خرید، فروشندهٔ تازه و ارسال به پنل اینجا می‌ماند.</p></div>
          <Button size="sm" icon={<Download size={14} />} onClick={exportCsv} disabled={!list.length}>خروجی CSV</Button>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
          {([['جست‌وجو', ['search']], ['خرید', ['buy']], ['فروشنده', ['vendor']], ['ارسال', ['send']]] as [string, GyEventKind[]][]).map(([l, k]) => (
            <div key={l} className="rounded-md bg-surface-2 py-2"><div className="tnum text-16 font-bold">{fa(stat(k))}</div><div className="text-11 text-t2">{l}</div></div>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <div className="relative flex-1"><Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-t3" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجو در تاریخچه: کالا، فروشنده، متن" className="h-10 w-full ps-9" /></div>
          <select value={tripId} onChange={(e) => setTripId(e.target.value)} aria-label="سفر" className="h-10 max-w-[44%] rounded-md border border-line bg-surface px-2 text-12">
            <option value="all">همهٔ سفرها</option>
            {g.trips.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
        </div>
        <div className="-mx-1 mt-2.5 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          {FILTERS.map(([k, l, kinds]) => { const n = kinds.length ? inTrip.filter((e) => kinds.includes(e.kind)).length : inTrip.length; return (
            <button key={k} onClick={() => setF(k)} aria-pressed={f === k} className={cx('flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-12', f === k ? 'border-brand bg-brand-tint font-bold text-brand' : 'border-line text-t2')}>{l}<span className="tnum text-11 opacity-70">{fa(n)}</span></button>) })}
        </div>
      </section>

      {days.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface p-6 text-center text-13 text-t2">{q ? 'چیزی با این متن در تاریخچه نیست.' : 'هنوز کاری در این بخش ثبت نشده.'}</p>
      ) : days.map(([k, evs]) => (
        <section key={k}>
          <h2 className="mb-1.5 px-1 text-12 font-bold text-t2">{dayLabel(evs[0].at)}<span className="tnum ms-1.5 font-normal text-t3">{fa(evs.length)} کار</span></h2>
          <ol className="space-y-1.5">
            {evs.map((e) => <Row key={e.id} e={e} onAgain={() => again(e)} />)}
          </ol>
        </section>
      ))}
    </div>
  )
}

function Row({ e, onAgain }: { e: GyEvent; onAgain: () => void }) {
  const { g } = useGy()
  const K = KINDS[e.kind] ?? KINDS.note
  const scan = g.scans.find((s) => s.id === (e.scanId ?? (e.scanIds?.length === 1 ? e.scanIds[0] : undefined)))
  const ref = g.refs.find((r) => r.id === scan?.refId)
  const vendor = g.vendors.find((v) => v.id === e.vendorId)
  const groupId = e.scanIds && e.scanIds.length > 1 ? g.scans.find((s) => s.id === e.scanIds![0])?.group : undefined
  const to = scan ? `/ghaniyab/s/${scan.id}` : groupId ? `/ghaniyab/g/${groupId}` : e.kind === 'send' ? '/admin/inbound' : ['vendor', 'enter', 'leave'].includes(e.kind) ? '/ghaniyab/vendors' : e.kind === 'trip' ? '/ghaniyab/trip' : undefined
  const body = (
    <>
      <span className={cx('grid size-[30px] shrink-0 place-items-center rounded-full', K.tone)}><K.icon size={15} /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-13"><b className="font-bold">{e.title}</b>{e.kind === 'search' && (e.photos ?? 0) > 0 && <span className="flex items-center gap-0.5 text-11 text-t3"><Camera size={12} />{(e.photos ?? 0) > 1 ? `${fa(e.photos!)} عکس` : 'عکس'}</span>}</span>
        {e.detail && <span className="mt-0.5 block truncate text-12 text-t1">{e.detail}</span>}
        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-11 text-t3">
          <span className="tnum">{hm(e.at)}</span>
          {vendor && !['vendor', 'enter', 'leave'].includes(e.kind) && <span>، {vendor.name}</span>}
          {e.query && <span className="ltr rounded-sm bg-surface-2 px-1 font-mono">{e.query}</span>}
          {e.value && <span className="tnum rounded-sm bg-surface-2 px-1 font-bold text-t1">{e.value}</span>}
          {e.batchId && <Badge tone="info" dot={false}>{e.batchId}</Badge>}
          <span>، {e.by}</span>
        </span>
      </span>
      {scan && <Thumb scan={scan} ref={ref} size={40} />}
    </>
  )
  const redo = e.kind === 'search' && !!(e.query || e.detail)
  const cls = cx('flex min-w-0 items-center gap-2.5 rounded-lg border border-line bg-surface p-2', redo && 'pe-12')
  return (
    <li className="relative">
      {to ? <Link to={to} className={cx(cls, 'active:bg-surface-2 hover:border-brand/50')}>{body}</Link> : <div className={cls}>{body}</div>}
      {redo && <button onClick={onAgain} title="دوباره بگرد" aria-label={`دوباره بگرد: ${e.query ?? e.detail}`} className="absolute end-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-md text-t2 hover:bg-brand-tint hover:text-brand"><RotateCcw size={16} /></button>}
    </li>
  )
}
