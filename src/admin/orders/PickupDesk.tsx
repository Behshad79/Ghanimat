import { useRef, useState } from 'react'
import { OtherUpload } from '@/shared/ui/upload'
import { useNavigate } from 'react-router-dom'
import { Camera, CheckCircle2, FileSignature, KeyRound, MessageSquareText, Printer, Store } from 'lucide-react'
import { Badge, Button, Card, cx, Field, Input, Select } from '@/shared/ui/base'
import { KPI } from '@/shared/ui/page'
import { DataTable } from '@/shared/ui/table'
import { Modal, toast } from '@/shared/ui/overlay'
import { QuickText } from '@/shared/ui/quickview'
import { askReason } from '@/shared/ui/reason'
import { currentUser, mutate, sendSms, useDB } from '@/shared/lib/store'
import { DateFilter, inRange, useDateRange } from '@/shared/ui/datefilter'
import { fileToImage } from '@/shared/lib/image'
import { fa, rel } from '@/shared/lib/fa'
import type { Pickup } from '@/shared/data/pickups'
import { ProductImg, CustLink } from '../pages/_shared'
import { RemoteFor } from '@/shared/ui/remoteUpload'
import { shipBlocked } from './PayHold'
import { PickupHandoverForm } from '../print/docs'
import { printPages, saveBlob, toPdf } from '@/shared/lib/printOut'

/** رقم فارسی و عربی به لاتین، فاصله‌ها حذف */
const toEn = (t: string) => t.replace(/[۰-۹]/g, (z) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(z))).replace(/[٠-٩]/g, (z) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(z))).replace(/\s/g, '')

const COL: [Pickup['status'], string, string][] = [['preparing', 'در حال آماده‌سازی', 'bg-info-bg text-info'], ['ready', 'آماده تحویل (پیامک ارسال شد)', 'bg-warning-bg text-warning'], ['handed', 'تحویل‌شده با رسید', 'bg-success-bg text-success'], ['expired', 'مهلت تمام‌شده', 'bg-danger-bg text-danger']]

/** میز دریافت حضوری: آماده‌سازی، پیامک، ثبت تحویل‌گیرنده و بایگانی رسید امضاشده */
export function PickupDesk() {
  const d = useDB(); const nav = useNavigate(); const P = d.pickups; const [dr, setDr] = useDateRange()
  const [hand, setHand] = useState<Pickup | null>(null); const [f, setF] = useState({ code: '', noCode: false, receiver: '', receiverId: '', relation: 'خود مشتری', receipt: '', extra: [] as { title: string; src: string }[] }); const [view, setView] = useState<string | null>(null)
  const pk = hand; const needCode = !!d.delivery.pickup.showCode && !!hand && /^\d{4,6}$/.test(hand.code)
  const name = (id: string) => d.customers.find((c) => c.id === id)?.name ?? id
  const set = (id: string, patch: Partial<Pickup>, action: string) => mutate((x) => { Object.assign(x.pickups.find((p) => p.id === id)!, patch) }, { action, target: id })
  const ready = (p: Pickup) => { if (shipBlocked(p.orderId)) return; mutate((x) => { const o = x.orders.find((y) => y.id === p.orderId); if (o) { o.status = 'order.pickup_ready'; o.shipments.forEach((sh) => { if (/حضوری/.test(sh.method)) sh.status = 'ship.pickup_ready' }) } }); set(p.id, { status: 'ready', readyAt: new Date().toISOString() }, 'آماده شدن سفارش حضوری'); const c = d.customers.find((x) => x.id === p.customerId); if (c) sendSms(c.mobile, d.delivery.templates.pickupReady.replace('{سفارش}', p.orderId).replace('{شعبه}', p.branch).replace('{زمان}', p.window).replace(/\s*کد تحویل: \{کد\}[^.]*\.?/, d.delivery.pickup.showCode ? ` کد تحویل: ${p.code}؛ این کد را فقط در شعبه اعلام کنید.` : '').replace('{کد}', p.code), 'دریافت حضوری', p.orderId, c.id); toast('سفارش آمادهٔ تحویل شد و پیامک برای مشتری ارسال شد.') }
  const done = () => { if (!hand) return; if (shipBlocked(hand.orderId)) return; if (!f.receiver.trim()) return toast('نام تحویل‌گیرنده را بنویسید.', { tone: 'err' }); if (needCode && !f.noCode && toEn(f.code) !== hand.code) return toast(f.code ? 'کد تحویل درست نیست.' : 'کد تحویلی را که مشتری نشان می‌دهد وارد کنید.', { tone: 'err' }); if (needCode && f.noCode && toEn(f.receiverId).length !== 10) return toast('بدون کد، کد ملی ۱۰ رقمی تحویل‌گیرنده را وارد کنید.', { tone: 'err' }); if (!f.receipt) return toast('عکس رسید امضاشده را بگیرید تا بایگانی شود.', { tone: 'err' })
    set(hand.id, { status: 'handed', receiver: f.receiver, receiverId: f.receiverId, relation: f.relation, receipt: f.receipt, handedAt: new Date().toISOString(), by: currentUser()?.name ?? 'شما' }, 'تحویل حضوری با رسید'); mutate((x) => { const o = x.orders.find((y) => y.id === hand.orderId); if (o) { o.status = 'order.delivered'; o.deliveredAt = new Date().toISOString(); o.shipments.forEach((sh) => { if (/حضوری/.test(sh.method)) sh.status = 'ship.delivered' }) } }); setHand(null); toast('تحویل ثبت شد؛ رسید امضاشده بایگانی شد و سفارش «تحویل‌شده» شد.') }
  const viewP = P.find((p) => p.id === view)
  return (
    <div className="space-y-4">
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KPI featured icon={<Store size={17} />} label="آماده تحویل در شعبه" value={fa(P.filter((p) => p.status === 'ready').length)} />
        <KPI label="در حال آماده‌سازی" value={fa(P.filter((p) => p.status === 'preparing').length)} />
        <KPI label="تحویل با رسید (بایگانی)" value={fa(P.filter((p) => p.status === 'handed').length)} />
        <KPI label="مهلت تمام‌شده" value={fa(P.filter((p) => p.status === 'expired').length)} goodDown />
      </div>
      <div className="grid gap-3 overflow-x-auto lg:grid-cols-4">{COL.map(([st, label, tone]) => { const list = P.filter((p) => p.status === st); return <div key={st} className="min-w-56 rounded-2xl bg-neutral-bg/60 p-2"><p className="mb-2 flex items-center justify-between px-1 text-13 font-semibold">{label}<span className={cx('rounded-full px-2 text-11', tone)}>{fa(list.length)}</span></p>
        <div className="space-y-2">{list.map((p) => <div key={p.id} className="rounded-xl border border-line bg-surface p-2.5 text-12">
          <div className="flex items-center justify-between"><QuickText v={p.orderId} /><span className="text-11 text-t2">{p.branch}</span></div>
          <p className="mt-1"><QuickText v={name(p.customerId)} /></p>
          <div className="mt-1 flex -space-x-1.5 space-x-reverse">{p.items.map((i) => <ProductImg key={i} pid={i} size={26} rounded="rounded-full" />)}</div>
          <p className="mt-1 text-11 text-t2">زمان مراجعه: {p.window}</p>
          {(st === 'ready' || st === 'preparing') && d.delivery.pickup.showCode && /^\d{4,6}$/.test(p.code) && <p className="mt-1 text-11 text-t2">کد تحویل: <b className="ltr font-mono tracking-widest text-t1">{fa(p.code)}</b></p>}
          {st === 'handed' && <p className="mt-1 text-11">تحویل به <b>{p.receiver}</b> ({p.relation}) · {rel(p.handedAt!)} · توسط {p.by}</p>}
          {st === 'expired' && p.note && <p className="mt-1 text-11 text-danger">{p.note}</p>}
          <div className="mt-2 flex flex-wrap gap-1">
            {st === 'preparing' && <Button size="sm" variant="primary" icon={<MessageSquareText size={12} />} onClick={() => ready(p)}>آماده شد، پیامک بده</Button>}
            {st === 'ready' && <><Button size="sm" variant="primary" icon={<CheckCircle2 size={12} />} onClick={() => { setHand(p); setF({ code: '', noCode: false, receiver: name(p.customerId), receiverId: '', relation: 'خود مشتری', receipt: '', extra: [] }) }}>تحویل به مشتری</Button><Button size="sm" variant="ghost" onClick={async () => { const why = await askReason({ kind: 'order', ref: p.orderId, status: 'پایان مهلت دریافت حضوری', title: 'دلیل لغو دریافت حضوری' }); if (why) set(p.id, { status: 'expired', note: why }, 'پایان مهلت دریافت حضوری') }}>پایان مهلت</Button></>}
            {st === 'handed' && <Button size="sm" icon={<FileSignature size={12} />} onClick={() => setView(p.id)}>مشاهدهٔ رسید</Button>}
            <Button size="sm" variant="ghost" icon={<Printer size={12} />} onClick={() => nav(`/admin/print?doc=pickup&orders=${p.orderId}`)}>رسید چاپی</Button>
          </div></div>)}{list.length === 0 && <p className="py-4 text-center text-11 text-t3">خالی</p>}</div></div> })}</div>
      <h3 className="mb-2 mt-6 text-14 font-semibold">بایگانی رسیدهای تحویل حضوری</h3>
      <DateFilter r={dr} set={setDr} count={P.filter((p) => p.status === 'handed' && inRange(p.handedAt!, dr)).length} total={P.filter((p) => p.status === 'handed').length} noun="تحویل" />
      <DataTable name="بایگانی رسیدهای تحویل حضوری" noDate rows={P.filter((p) => p.status === 'handed' && inRange(p.handedAt!, dr))} rowKey={(p) => p.id} onRow={(p) => setView(p.id)} empty={{ title: 'هنوز تحویل حضوری ثبت نشده است.' }} search={(p) => `${p.orderId} ${name(p.customerId)} ${p.receiver} ${p.receiverId}`}
        cols={[{ key: 'o', title: 'سفارش', render: (p) => <QuickText v={p.orderId} /> }, { key: 'c', title: 'مشتری', render: (p) => <CustLink v={name(p.customerId)} id={p.customerId} /> }, { key: 'r', title: 'تحویل‌گیرنده', render: (p) => `${p.receiver} · ${p.relation}` }, { key: 'id', title: 'کد ملی', render: (p) => <span className="ltr">{p.receiverId || '—'}</span> }, { key: 'b', title: 'شعبه', render: (p) => p.branch }, { key: 'by', title: 'تحویل‌دهنده', render: (p) => p.by ?? '—' }, { key: 'at', title: 'زمان تحویل', render: (p) => <span className="text-12 text-t2">{rel(p.handedAt!)}</span>, sort: (p) => p.handedAt ?? '' }, { key: 'rc', title: 'رسید', render: (p) => (p.receipt ? <Badge tone="success">عکس امضا</Badge> : <Badge>رسید کاغذی (بدون عکس)</Badge>) }]} />
      <Modal open={!!hand} onClose={() => setHand(null)} title={hand ? `تحویل حضوری سفارش ${hand.orderId}` : ''} footer={<Button variant="primary" icon={<CheckCircle2 size={14} />} onClick={done}>ثبت تحویل و بایگانی رسید</Button>}>
        {hand && <div className="space-y-3">
          
          {needCode && <div className="rounded-xl border border-brand/30 bg-brand-tint/50 p-3">
          <p className="mb-2 flex flex-wrap items-center gap-2 text-12">کد تحویل این سفارش (فقط برای کارمند شعبه): <b className="ltr rounded-md bg-surface px-2 py-0.5 font-mono text-15 tracking-[0.3em] text-t1">{fa(pk!.code)}</b><span className="text-t2">کد را از مشتری بپرسید و با همین عدد تطبیق دهید.</span></p>
          <Field label="کدی که مشتری اعلام می‌کند" help="مشتری این کد را در پیامک آماده‌شدن و در پنل خود، صفحهٔ همین سفارش، می‌بیند."><Input className="ltr max-w-40 text-center font-mono text-16 tracking-[0.3em]" inputMode="numeric" maxLength={6} placeholder="••••" disabled={f.noCode} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>
          {f.code && !f.noCode && <p className={cx('mt-1 text-12', toEn(f.code) === pk!.code ? 'text-success' : 'text-danger')}>{toEn(f.code) === pk!.code ? 'کد درست است.' : toEn(f.code).length >= pk!.code.length ? 'کد با این سفارش نمی‌خواند.' : ''}</p>}
          <label className="mt-2 flex items-center gap-2 text-12 text-t2"><input type="checkbox" checked={f.noCode} onChange={(e) => setF({ ...f, noCode: e.target.checked, code: '' })} />مشتری کد را ندارد؛ هویت با کارت ملی تطبیق داده شد (کد ملی الزامی می‌شود)</label>
        </div>}
        <div className="grid gap-2 sm:grid-cols-2"><Field label="نام تحویل‌گیرنده"><Input value={f.receiver} onChange={(e) => setF({ ...f, receiver: e.target.value })} /></Field><Field label="کد ملی تحویل‌گیرنده"><Input className="ltr text-left" value={f.receiverId} onChange={(e) => setF({ ...f, receiverId: e.target.value })} /></Field></div>
          <Field label="نسبت با مشتری"><Select value={f.relation} onChange={(v) => setF({ ...f, relation: v })} options={['خود مشتری', 'تحویل‌گیرندهٔ معرفی‌شده در سفارش', 'نمایندهٔ شرکت (معرفی‌نامه)', 'سایر (با هماهنگی تلفنی)']} /></Field>
          <div className="rounded-xl border border-dashed border-line p-3"><p className="mb-2 flex items-center gap-1 text-12 font-semibold"><Camera size={13} />عکس رسید امضاشده (اجباری)</p>{f.receipt && <img src={f.receipt} alt="رسید" className="mb-2 max-h-48 rounded-lg" />}<input type="file" accept="image/*" capture="environment" aria-label="عکس رسید" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setF({ ...f, receipt: await fileToImage(file, 1000, 0.8) }) }} className="text-12" /><p className="mt-1 text-11 text-t2">اول «رسید چاپی» را بدهید مشتری امضا کند، بعد از آن عکس بگیرید.</p>{f.extra.length > 0 && <ul className="mt-2 space-y-1 text-12">{f.extra.map((x) => <li key={x.title} className="flex items-center gap-2"><img src={x.src} alt="" className="size-8 rounded object-cover" />{x.title}</li>)}</ul>}<div className="mt-2"><OtherUpload label="مدرک دیگر (مثلاً کارت ملی تحویل‌گیرنده)" accept="image/*" onFile={async (fl, t) => setF({ ...f, extra: [...f.extra, { title: t, src: await fileToImage(fl, 1000, 0.8) }] })} /></div></div>
        </div>}
      </Modal>
      <Modal open={!!viewP} onClose={() => setView(null)} title={viewP ? `رسید تحویل ${viewP.orderId}` : ''}>
        {viewP && <div className="space-y-2 text-13"><p>تحویل‌گیرنده: <b>{viewP.receiver}</b> ({viewP.relation}) · کد ملی <span className="ltr">{viewP.receiverId || '—'}</span></p><p>شعبه: {viewP.branch} · تحویل‌دهنده: {viewP.by} · {rel(viewP.handedAt!)}</p>{viewP.receipt ? <img src={viewP.receipt} alt="رسید امضاشده" className="w-full rounded-xl" /> : <p className="rounded-xl bg-neutral-bg px-3 py-6 text-center text-12 text-t2">برای این تحویل فقط رسید کاغذی ثبت شده و عکسی بایگانی نشده است.</p>}</div>}
      </Modal>
    </div>
  )
}

/** رسید تحویل حضوری داخل صفحهٔ سفارش: عکس رسید امضاشده، مشخصات تحویل‌گیرنده، بارگذاری یا جایگزینی عکس */
export function PickupReceipt({ orderId, customerId, items }: { orderId: string; customerId: string; items: string[] }) {
  const d = useDB(); const nav = useNavigate(); const p = d.pickups.find((x) => x.orderId === orderId); const [big, setBig] = useState(false)
  const upload = async (file: File) => {
    const img = await fileToImage(file, 1000, 0.8)
    if (p?.receipt) { const why = await askReason({ kind: 'order', ref: orderId, status: 'جایگزینی عکس رسید تحویل', title: 'دلیل جایگزینی عکس رسید' }); if (!why) return }
    mutate((x) => {
      const q = x.pickups.find((y) => y.orderId === orderId)
      if (q) { q.receipt = img; if (q.status !== 'handed') { q.status = 'handed'; q.handedAt = new Date().toISOString(); q.by = currentUser()?.name ?? 'شما'; q.receiver = q.receiver || x.customers.find((c) => c.id === customerId)?.name } }
      else x.pickups.unshift({ id: `PU-${1300 + x.pickups.length}`, orderId, customerId, branch: 'شعبهٔ تهران', status: 'handed', window: '—', code: '—', deadline: new Date().toISOString(), receiver: x.customers.find((c) => c.id === customerId)?.name, relation: 'خود مشتری', handedAt: new Date().toISOString(), by: currentUser()?.name ?? 'شما', receipt: img, items })
    }, { action: p?.receipt ? 'جایگزینی عکس رسید تحویل حضوری' : 'بارگذاری عکس رسید تحویل حضوری', target: orderId })
    toast('عکس رسید امضاشده بایگانی شد.')
  }
  // گزینه‌های «از گوشی / از فضای ابری» بیرون از دکمه‌اند تا در ستون باریک روی دکمه نیفتند
  const picker = (label: string, primary?: boolean) => <span className="inline-flex flex-wrap items-center gap-2"><label className={cx('inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-12 font-medium', primary ? 'bg-brand-solid text-white' : 'border border-line bg-surface text-t1 hover:bg-neutral-bg')}><Camera size={13} />{label}<input type="file" accept="image/*" capture="environment" className="sr-only" aria-label={label} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = '' }} /></label><RemoteFor label="عکس رسید" compact /></span>
  return (
    <div className="mb-3 rounded-lg border border-line p-3">
      <p className="mb-2 flex flex-wrap items-center justify-between gap-2 text-12 font-semibold"><span className="flex items-center gap-1.5"><FileSignature size={14} />رسید تحویل حضوری (امضای مشتری)</span>{p?.receipt ? <Badge tone="success">عکس رسید امضاشده بایگانی شد</Badge> : p?.status === 'handed' ? <Badge tone="warning">رسید کاغذی، عکس بارگذاری نشده</Badge> : <Badge tone="warning">هنوز تحویل نشده</Badge>}</p>
      {p?.status === 'handed' ? (
        <div className="flex flex-wrap gap-3">
          {p.receipt ? <button type="button" onClick={() => setBig(true)} aria-label="نمایش بزرگ رسید امضاشده" className="lift w-28 shrink-0 overflow-hidden rounded-lg border border-line"><img src={p.receipt} alt={`رسید امضاشدهٔ سفارش ${orderId}`} className="aspect-[3/4] w-full object-cover" /></button> : <div className="grid w-28 shrink-0 place-items-center rounded-lg border border-dashed border-line bg-neutral-bg px-2 text-center text-11 text-t2">بدون عکس</div>}
          <dl className="grid min-w-0 flex-1 grid-cols-[auto_1fr] content-start gap-x-3 gap-y-1 text-12">
            <dt className="text-t2">تحویل‌گیرنده</dt><dd className="font-medium">{p.receiver} <span className="text-t2">({p.relation})</span></dd>
            <dt className="text-t2">کد ملی</dt><dd className="ltr text-right">{p.receiverId || '—'}</dd>
            <dt className="text-t2">زمان تحویل</dt><dd>{rel(p.handedAt!)}</dd>
            <dt className="text-t2">شعبه و کارمند</dt><dd>{p.branch} · {p.by}</dd>
          </dl>
        </div>
      ) : p && (p.status === 'ready' || p.status === 'preparing') ? <PickupWaiting p={p} /> : <p className="text-12 text-t2">{p ? `وضعیت در میز دریافت حضوری: ${COL.find((c) => c[0] === p.status)?.[1]}.` : 'برای این سفارش هنوز رکورد دریافت حضوری ساخته نشده. اگر تحویل داده‌اید، عکس رسید امضاشده را بارگذاری کنید.'}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {p?.status === 'handed' && p.receipt && <Button size="sm" variant="ghost" onClick={() => setBig(true)}>نمایش بزرگ</Button>}
        {p?.status === 'handed' ? picker(p.receipt ? 'جایگزینی عکس رسید' : 'بارگذاری عکس رسید', !p.receipt) : !p && picker('بارگذاری عکس رسید', true)}
        {p && p.status === 'expired' && <Button size="sm" onClick={() => nav('/admin/orders?tab=pickup')}>رفتن به میز دریافت حضوری</Button>}
        <Button size="sm" icon={<Printer size={13} />} onClick={() => nav(`/admin/print?doc=pickup&orders=${orderId}`)}>چاپ رسید برای امضا</Button>
      </div>
      <Modal open={big} onClose={() => setBig(false)} title={<span className="flex items-center gap-2">رسید امضاشدهٔ سفارش <span className="ltr font-mono">{orderId}</span></span>}>{p?.receipt && <img src={p.receipt} alt="رسید امضاشده" className="w-full rounded-xl" />}</Modal>
    </div>
  )
}

/** سفارش حضوری که هنوز تحویل نشده: آماده‌سازی یا آماده و منتظر مراجعه، با مهلت، کد، پیامک و اقدام‌ها */
function PickupWaiting({ p }: { p: Pickup }) {
  const d = useDB(); const nav = useNavigate(); const c = d.customers.find((x) => x.id === p.customerId)
  const left = Math.round((new Date(p.deadline).getTime() - Date.now()) / 36e5)
  const sms = d.smsLog.find((m) => m.ref === p.orderId && m.kind === 'دریافت حضوری')
  const ready = p.status === 'ready'; const [hand, setHand] = useState(false); const showCode = !!d.delivery.pickup.showCode && /^\d{4,6}$/.test(p.code)
  return (<>
    <div className={cx('rounded-xl border p-3', ready ? 'border-warning/40 bg-warning-bg/40' : 'border-info/30 bg-info-bg/40')}>
      <p className="mb-2 flex flex-wrap items-center gap-2 text-13 font-semibold"><Store size={15} />{ready ? 'آماده در شعبه؛ مشتری هنوز مراجعه نکرده' : 'در حال آماده‌سازی برای تحویل در شعبه'}<Badge tone={ready ? 'warning' : 'info'}>{ready ? `${fa(Math.max(0, left))} ساعت تا پایان مهلت` : 'هنوز پیامک آماده‌شدن نرفته'}</Badge></p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-12 sm:grid-cols-4">
        <div><dt className="text-t2">شعبه</dt><dd className="font-medium">{p.branch}</dd></div>
        <div><dt className="text-t2">زمان مراجعه</dt><dd className="font-medium">{p.window}</dd></div>
        
        {showCode && <div><dt className="text-t2">کد تحویل مشتری</dt><dd className="ltr text-right font-mono font-bold tracking-widest">{fa(p.code)}</dd></div>}
        <div><dt className="text-t2">پیامک آماده‌شدن</dt><dd className="font-medium">{ready ? (sms ? rel(sms.at) : p.readyAt ? rel(p.readyAt) : 'ارسال شد') : '—'}</dd></div>
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        {ready ? <Button size="sm" variant="primary" icon={<KeyRound size={13} />} onClick={() => setHand(true)}>مشتری آمد: تحویل با کد</Button> : <Button size="sm" variant="primary" onClick={() => nav('/admin/orders?tab=pickup')}>آماده شد؟ از میز تحویل پیامک بدهید</Button>}
        {ready && c && <Button size="sm" icon={<MessageSquareText size={13} />} onClick={() => { sendSms(c.mobile, d.delivery.templates.pickupReminder.replace('{سفارش}', p.orderId).replace('{مهلت}', new Date(p.deadline).toLocaleDateString('fa-IR', { weekday: 'long', day: 'numeric', month: 'long' })).replace('{شعبه}', p.branch), 'یادآوری دریافت حضوری', p.orderId, c.id); toast('پیامک یادآوری برای مشتری ارسال شد.') }}>یادآوری پیامکی</Button>}
      </div>
    </div>
      <PickupHandover orderId={p.orderId} customerId={p.customerId} items={p.items} open={hand} onClose={() => setHand(false)} />
  </>)
}

/** تحویل حضوری از صفحهٔ سفارش: پیک ندارد؛ مشتری فرم تحویل را امضا می‌کند، عکس یا نسخهٔ کاغذی بایگانی می‌شود و سفارش «تحویل‌شده» می‌شود */
export function PickupHandover({ orderId, customerId, items, open, onClose }: { orderId: string; customerId: string; items: string[]; open: boolean; onClose: () => void }) {
  const d = useDB(); const cname = d.customers.find((c) => c.id === customerId)?.name ?? ''
  // کد تحویل: همان کدی که در پیامک آماده‌شدن و پنل مشتری نمایش داده می‌شود
  const pk = d.pickups.find((y) => y.orderId === orderId); const needCode = !!d.delivery.pickup.showCode && !!pk && /^\d{4,6}$/.test(pk.code)
  const blank = { receiver: cname, receiverId: '', relation: 'خود مشتری', receipt: '', paper: false, code: '', noCode: false }
  const [f, setF] = useState(blank); const close = () => { setF(blank); onClose() }
  const order = d.orders.find((o) => o.id === orderId); const formRef = useRef<HTMLDivElement>(null); const [busy, setBusy] = useState<'' | 'print' | 'pdf'>('')
  const formPages = () => [{ el: formRef.current!.firstElementChild as HTMLElement, paper: 'A5', name: `pickup-${orderId}` }]
  const pdfForm = async () => { if (!formRef.current) return; setBusy('pdf'); try { saveBlob(await toPdf(formPages()), `فرم-تحویل-${orderId}.pdf`); toast('PDF فرم تحویل دانلود شد.') } catch { toast('ساخت PDF انجام نشد؛ دوباره تلاش کنید.', { tone: 'err' }) } finally { setBusy('') } }
  const printForm = async () => {
    if (!formRef.current) return
    if (!f.receiver.trim()) toast('نام تحویل‌گیرنده خالی است؛ در فرم برای نوشتن با دست خالی می‌ماند.')
    setBusy('print'); try { if (!(await printPages(formPages()))) { toast('مرورگر پنجرهٔ چاپ را باز نکرد؛ PDF فرم دانلود می‌شود تا چاپش کنید.'); saveBlob(await toPdf(formPages()), `فرم-تحویل-${orderId}.pdf`) } } catch { toast('چاپ انجام نشد؛ «دانلود PDF فرم» را بزنید.', { tone: 'err' }) } finally { setBusy('') }
  }
  const done = () => {
    if (shipBlocked(orderId)) return
    if (!f.receiver.trim()) return toast('نام تحویل‌گیرنده را بنویسید.', { tone: 'err' })
    if (needCode && !f.noCode && toEn(f.code) !== pk!.code) return toast(f.code ? 'کد تحویل درست نیست. کد را از پیامک یا پنل مشتری دوباره بخوانید.' : 'کد تحویلی را که مشتری نشان می‌دهد وارد کنید.', { tone: 'err' })
    if (needCode && f.noCode && toEn(f.receiverId).length !== 10) return toast('بدون کد، کد ملی ۱۰ رقمی تحویل‌گیرنده را از روی کارت ملی وارد کنید.', { tone: 'err' })
    if (!f.receipt && !f.paper) return toast('از فرم امضاشده عکس بگیرید، یا تأیید کنید نسخهٔ کاغذی بایگانی شد.', { tone: 'err' })
    const at = new Date().toISOString(); const by = currentUser()?.name ?? 'شما'
    mutate((x) => {
      const patch = { status: 'handed' as const, receiver: f.receiver.trim(), receiverId: f.receiverId, relation: f.relation, receipt: f.receipt || undefined, handedAt: at, by }
      const q = x.pickups.find((y) => y.orderId === orderId)
      if (q) Object.assign(q, patch)
      else x.pickups.unshift({ id: `PU-${1300 + x.pickups.length}`, orderId, customerId, branch: 'شعبهٔ تهران', window: '—', code: '—', deadline: at, items, ...patch })
      const o = x.orders.find((y) => y.id === orderId)
      if (o) { o.status = 'order.delivered'; o.deliveredAt = at; o.shipments.forEach((sh) => { if (/حضوری/.test(sh.method) && sh.status !== 'ship.cancelled') sh.status = 'ship.delivered' }) }
    }, { action: 'تحویل حضوری با امضای فرم', target: orderId, after: `${f.receiver.trim()} · ${f.relation}${needCode ? (f.noCode ? ' · بدون کد، با کارت ملی' : ' · کد تحویل تطبیق داده شد') : ''}${f.receipt ? ' · عکس فرم بایگانی شد' : ' · فرم کاغذی بایگانی شد'}` })
    toast('تحویل حضوری ثبت شد و سفارش «تحویل‌شده» شد.'); close()
  }
  return (
    <Modal open={open} onClose={close} title={`تحویل حضوری سفارش ${orderId}`} footer={<><Button variant="primary" icon={<CheckCircle2 size={14} />} onClick={done}>ثبت تحویل به مشتری</Button><Button variant="ghost" onClick={close}>انصراف</Button></>}>
      <div className="space-y-3">
        <ol className="grid gap-2 text-12 sm:grid-cols-3">{['کد و مشخصات تحویل‌گیرنده را وارد و فرم را چاپ کنید.', 'مشتری کالا را می‌بیند و فرم را امضا می‌کند.', 'از فرم عکس بگیرید و تحویل را ثبت کنید.'].map((t, i) => <li key={i} className="flex gap-2 rounded-lg bg-neutral-bg px-3 py-2"><b className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-solid text-11 text-white">{fa(i + 1)}</b>{t}</li>)}</ol>
        {needCode && <div className="rounded-xl border border-brand/30 bg-brand-tint/50 p-3">
          <p className="mb-2 flex flex-wrap items-center gap-2 text-12">کد تحویل این سفارش (فقط برای کارمند شعبه): <b className="ltr rounded-md bg-surface px-2 py-0.5 font-mono text-15 tracking-[0.3em] text-t1">{fa(pk!.code)}</b><span className="text-t2">کد را از مشتری بپرسید و با همین عدد تطبیق دهید؛ آن را برای مشتری نخوانید.</span></p>
          <Field label="کدی که مشتری اعلام می‌کند" help="مشتری این کد را در پیامک آماده‌شدن و در پنل خود، صفحهٔ همین سفارش، می‌بیند."><Input className="ltr max-w-40 text-center font-mono text-16 tracking-[0.3em]" inputMode="numeric" maxLength={6} placeholder="••••" disabled={f.noCode} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>
          {f.code && !f.noCode && <p className={cx('mt-1 text-12', toEn(f.code) === pk!.code ? 'text-success' : 'text-danger')}>{toEn(f.code) === pk!.code ? 'کد درست است.' : toEn(f.code).length >= pk!.code.length ? 'کد با این سفارش نمی‌خواند.' : ''}</p>}
          <label className="mt-2 flex items-center gap-2 text-12 text-t2"><input type="checkbox" checked={f.noCode} onChange={(e) => setF({ ...f, noCode: e.target.checked, code: '' })} />مشتری کد را ندارد؛ هویت با کارت ملی تطبیق داده شد (کد ملی الزامی می‌شود)</label>
        </div>}
        <div className="grid gap-2 sm:grid-cols-2"><Field label="نام تحویل‌گیرنده"><Input value={f.receiver} onChange={(e) => setF({ ...f, receiver: e.target.value })} /></Field><Field label="کد ملی تحویل‌گیرنده" help="اختیاری؛ برای تحویل به شخص دیگر لازم است"><Input className="ltr text-left" inputMode="numeric" value={f.receiverId} onChange={(e) => setF({ ...f, receiverId: e.target.value })} /></Field></div>
        <Field label="نسبت با مشتری"><Select value={f.relation} onChange={(v) => setF({ ...f, relation: v })} options={['خود مشتری', 'تحویل‌گیرندهٔ معرفی‌شده در سفارش', 'نمایندهٔ شرکت (معرفی‌نامه)', 'سایر (با هماهنگی تلفنی)']} /></Field>
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-neutral-bg p-3">
          <span className="flex-1 text-12 text-t2">فرم تحویل با همین اطلاعات (تحویل‌گیرنده، کد ملی، نسبت و فهرست کالا) پر و در اندازهٔ A5 چاپ می‌شود.</span>
          <Button size="sm" variant="primary" icon={<Printer size={13} />} disabled={!!busy} onClick={printForm}>{busy === 'print' ? 'آماده‌سازی…' : 'چاپ فرم تحویل برای امضا'}</Button>
          <Button size="sm" variant="ghost" disabled={!!busy} onClick={pdfForm}>{busy === 'pdf' ? 'ساخت PDF…' : 'دانلود PDF فرم'}</Button>
        </div>
        {order && <div aria-hidden className="pointer-events-none fixed top-0 -left-[3000px]"><div ref={formRef}><PickupHandoverForm o={order} opts={{ font: 1, margin: 8, footer: '', seal: false, hide: [] }} f={{ receiver: f.receiver.trim(), receiverId: toEn(f.receiverId), relation: f.relation, verify: needCode ? (f.noCode ? 'با کارت ملی' : toEn(f.code) === pk!.code ? 'با کد تحویل' : '') : 'کارت ملی', branch: pk?.branch ?? 'شعبهٔ تهران', by: currentUser()?.name ?? '' }} /></div></div>}
        <div className="rounded-xl border border-dashed border-line p-3">
          <p className="mb-2 flex items-center gap-1 text-12 font-semibold"><Camera size={13} />عکس فرم امضاشده</p>
          {f.receipt && <img src={f.receipt} alt="فرم امضاشده" className="mb-2 max-h-48 rounded-lg" />}
          <input type="file" accept="image/*" capture="environment" aria-label="عکس فرم امضاشده" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setF({ ...f, receipt: await fileToImage(file, 1000, 0.8), paper: false }) }} className="text-12" />
          {!f.receipt && <label className="mt-2 flex items-center gap-2 text-12 text-t2"><input type="checkbox" checked={f.paper} onChange={(e) => setF({ ...f, paper: e.target.checked })} />عکس ندارم؛ فرم کاغذی امضا و بایگانی شد</label>}
        </div>
      </div>
    </Modal>
  )
}
