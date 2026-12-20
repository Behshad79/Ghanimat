// رسید تحویل مرسوله به پیک: چاپ با مشخصات پیک یا خالی برای پر کردن با دست، سپس ثبت رسید امضاشده (عکس اختیاری) در پروندهٔ سفارش
import { useEffect, useRef, useState } from 'react'
import { Camera, Download, FileSignature, Printer, Trash2, ZoomIn } from 'lucide-react'
import { Badge, Button, Field, Input, Segmented, Toggle, cx } from '@/shared/ui/base'
import { Modal, toast } from '@/shared/ui/overlay'
import { currentUser, mutate, snapshot, useDB, useSession } from '@/shared/lib/store'
import { fileToImage } from '@/shared/lib/image'
import { fa, rel } from '@/shared/lib/fa'
import { PAPERS, paperKey, printPages, saveBlob, toPdf } from '@/shared/lib/printOut'
import type { Handover, Order, Shipment } from '@/shared/data/seed'
import { CourierHandover, digits, handoverNo, type DocOpts, type HandoverFields } from '../print/docs'
import { Plate, rollShipped } from './Progress'

const DEF: DocOpts = { font: 1, margin: 8, footer: '', seal: true, hide: [] }
const VEHICLES = ['موتور', 'سواری', 'وانت']
const COMPANIES = ['اسنپ‌باکس', 'الوپیک', 'تپسی‌باکس', 'پیک اختصاصی غنیمت']
/** مرسوله‌ای که با پیک می‌رود (نه پست و نه تحویل حضوری) */
export const isCourierShip = (s: Shipment) => !/پست|تیپاکس|باربری|حضوری/.test(s.method)

type F = { name: string; nid: string; phone: string; company: string; vehicle: string; plate: string; parcels: string; weight: string; note: string }
/** مقدارهای اولیه: آخرین رسید این مرسوله، وگرنه پیک ثبت‌شده، وگرنه خالی */
const initial = (s: Shipment): F => {
  const h = s.handover; const c = s.courier
  return { name: h?.name || c?.name || '', nid: h?.nid || c?.nid || '', phone: h?.phone || c?.phone || '', company: h?.company || c?.company || (/اسنپ/.test(s.method) ? 'اسنپ‌باکس' : ''), vehicle: h?.vehicle || c?.vehicle || 'موتور', plate: h?.plate || c?.plate || '', parcels: String(h?.parcels ?? 1), weight: h?.weight ? String(h.weight) : '', note: h?.note ?? '' }
}
const decimal = (x: string) => { const n = parseFloat(x.replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٫/]/, '.')); return Number.isFinite(n) && n > 0 ? n : undefined }
const toFields = (f: F): HandoverFields => ({ name: f.name.trim(), nid: digits(f.nid), phone: digits(f.phone), company: f.company.trim(), vehicle: f.vehicle, plate: f.plate.trim(), parcels: Math.max(1, +digits(f.parcels) || 1), weight: decimal(f.weight), note: f.note.trim() })
const who = () => currentUser()?.name ?? 'کارشناس'

/** فرم مشخصات پیک؛ مشترک میان چاپ و ثبت امضا */
function CourierForm({ f, set, off }: { f: F; set: (p: Partial<F>) => void; off?: boolean }) {
  const nidBad = !!f.nid && digits(f.nid).length !== 10; const phoneBad = !!f.phone && !/^09\d{9}$/.test(digits(f.phone))
  return (
    <fieldset disabled={off} className={cx('grid gap-3 sm:grid-cols-2', off && 'opacity-50')}>
      <Field label="نام و نام خانوادگی پیک"><Input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="مثلاً رضا احمدی" /></Field>
      <Field label="شرکت یا سرویس پیک"><Input list="ho-companies" value={f.company} onChange={(e) => set({ company: e.target.value })} placeholder="اسنپ‌باکس، الوپیک، پیک آزاد…" /><datalist id="ho-companies">{COMPANIES.map((c) => <option key={c} value={c} />)}</datalist></Field>
      <Field label="کد ملی" error={nidBad ? 'کد ملی ۱۰ رقم است.' : undefined}><Input inputMode="numeric" className="ltr" value={f.nid} onChange={(e) => set({ nid: e.target.value })} placeholder="۱۰ رقم" /></Field>
      <Field label="شمارهٔ همراه" error={phoneBad ? 'شماره باید ۱۱ رقم و با ۰۹ شروع شود.' : undefined}><Input inputMode="tel" className="ltr" value={f.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="09xxxxxxxxx" /></Field>
      <Field label="نوع وسیله"><Segmented size="sm" value={f.vehicle} onChange={(v) => set({ vehicle: v })} options={VEHICLES.map((v) => [v, v] as [string, string])} /></Field>
      <Field label="شمارهٔ پلاک" help="مثل «۱۲ ب ۳۴۵ ایران ۶۷» یا «موتور ۱۲۳-۴۵۶۷۸»؛ خالی بماند تا با دست نوشته شود."><Input value={f.plate} onChange={(e) => { const v = e.target.value; set({ plate: v, ...(/^\s*موتور/.test(v) ? { vehicle: 'موتور' } : /ایران/.test(v) && f.vehicle === 'موتور' ? { vehicle: 'سواری' } : {}) }) }} /></Field>
    </fieldset>
  )
}

/** پنجرهٔ چاپ رسید: مشخصات پیک یا خالی، پیش‌نمایش اندازهٔ واقعی، چاپ و PDF */
export function HandoverDesk({ open, onClose, o, s }: { open: boolean; onClose: () => void; o: Order; s: Shipment }) {
  const d = useDB(); const s0 = useSession(); const area = useRef<HTMLDivElement>(null); const box = useRef<HTMLDivElement>(null)
  const [f, setF] = useState<F>(() => initial(s)); const [blank, setBlank] = useState(() => s.handover ? s.handover.blank : !s.courier); const [zoom, setZoom] = useState(0.6); const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) { setF(initial(s)); setBlank(s.handover ? s.handover.blank : !s.courier) } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!open) return; const fit = () => { const sh = box.current?.querySelector<HTMLElement>('.doc-sheet'); const W = (box.current?.clientWidth ?? 0) - 32; if (sh && W > 0) setZoom(Math.min(0.75, W / sh.offsetWidth)) }; const t = setTimeout(fit, 30); window.addEventListener('resize', fit); return () => { clearTimeout(t); window.removeEventListener('resize', fit) } }, [open])
  const set = (p: Partial<F>) => setF((x) => ({ ...x, ...p }))
  const opts: DocOpts = { ...DEF, ...(d.docSettings.handover ?? {}), hide: d.docSettings.handover?.hide ?? [] }
  const fields = toFields(f)
  const sheet = <CourierHandover o={o} s={s} opts={opts} f={fields} blank={blank} />
  const copies = d.printLog.filter((y) => y.doc === 'handover' && y.ref === s.id).length
  const cancelled = s.status === 'ship.cancelled'
  const record = () => mutate((x) => {
    const t = x.orders.find((y) => y.id === o.id)!.shipments.find((y) => y.id === s.id)!
    const prev = t.handover
    t.handover = { ...(prev ?? {}), no: handoverNo(s.id), blank, name: blank ? (prev?.name ?? '') : fields.name ?? '', nid: blank ? prev?.nid : fields.nid, phone: blank ? prev?.phone : fields.phone, company: blank ? prev?.company : fields.company, vehicle: blank ? prev?.vehicle : fields.vehicle, plate: blank ? prev?.plate : fields.plate, parcels: fields.parcels ?? 1, weight: fields.weight, sealed: prev?.sealed ?? false, note: fields.note, printedAt: new Date().toISOString(), printedBy: who(), prints: (prev?.prints ?? 0) + 1 } as Handover
    x.printLog.unshift({ id: `PL-${Date.now().toString(36).slice(-5).toUpperCase()}`, doc: 'handover', label: 'رسید تحویل مرسوله به پیک', ref: s.id, by: who(), at: new Date().toISOString(), copy: copies + 1, paper: 'A5' })
  }, { action: 'چاپ رسید تحویل به پیک', target: `${handoverNo(s.id)} · ${s.id}`, after: blank ? 'خالی برای پر کردن دستی' : fields.name || '—' })
  const sheets = () => [...(area.current?.querySelectorAll<HTMLElement>('.doc-sheet') ?? [])].map((el) => ({ el, paper: paperKey('A5') }))
  const guard = () => { if (cancelled) { toast('این مرسوله لغو شده است و رسید تحویل برای آن چاپ نمی‌شود.', { tone: 'err' }); return false } if (!blank && !fields.name) { toast('نام پیک را بنویسید یا حالت «خالی» را بزنید تا با دست پر شود.', { tone: 'err' }); return false } return true }
  const print = () => {
    if (!guard()) return
    if (s0.simulate === 'fail') return toast('چاپگر در دسترس نیست. اتصال چاپگر را بررسی کنید یا «دانلود PDF» را بزنید.', { tone: 'err' })
    record(); printPages(sheets()).then((ok) => { if (!ok) toast('مرورگر پنجرهٔ چاپ را باز نکرد. «دانلود PDF» را بزنید و فایل را چاپ کنید.', { tone: 'err' }) })
  }
  const pdf = async () => {
    if (!guard()) return
    setBusy(true); try { saveBlob(await toPdf(sheets()), `ghanimat-handover-${s.id}.pdf`); record(); toast(`PDF رسید در اندازهٔ ${PAPERS.A5?.label ?? 'A5'} ساخته شد.`) } catch (e) { toast(`ساخت PDF ناموفق بود: ${(e as Error).message}`, { tone: 'err' }) } finally { setBusy(false) }
  }
  return (
    <Modal open={open} onClose={onClose} xl title={<span className="flex items-center gap-1.5"><FileSignature size={16} />رسید تحویل مرسوله به پیک · <span className="ltr font-mono">{handoverNo(s.id)}</span></span>}
      footer={<div className="flex w-full flex-wrap items-center gap-2"><span className="text-11 text-t3">{copies ? `${fa(copies)} بار چاپ شده` : 'هنوز چاپ نشده'} · کاغذ A5</span><span className="mr-auto flex gap-2"><Button icon={<Download size={14} />} loading={busy} onClick={() => void pdf()}>دانلود PDF</Button><Button variant="primary" icon={<Printer size={14} />} onClick={print}>چاپ رسید</Button></span></div>}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <Segmented value={blank ? 'blank' : 'filled'} onChange={(v) => setBlank(v === 'blank')} options={[['filled', 'با مشخصات پیک'], ['blank', 'خالی، با دست پر می‌شود']]} />
          <p className="rounded-lg bg-neutral-bg px-3 py-2 text-12 leading-6 text-t2">{blank ? 'رسید بدون نام و پلاک چاپ می‌شود تا هنگام آمدن پیک، مشخصاتش با دست نوشته شود. بعد از امضا، «ثبت تحویل امضاشده» را بزنید تا مشخصات و عکس رسید در سفارش بماند.' : 'مشخصات پیک روی رسید چاپ می‌شود و پیک فقط امضا می‌کند. هر فیلدی خالی بماند، روی کاغذ جای خالی برای نوشتن دارد.'}</p>
          <CourierForm f={f} set={set} off={blank} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="تعداد بسته"><Input inputMode="numeric" value={f.parcels} onChange={(e) => set({ parcels: e.target.value })} /></Field>
            <Field label="وزن تقریبی (کیلوگرم)"><Input inputMode="decimal" value={f.weight} onChange={(e) => set({ weight: e.target.value })} placeholder="اختیاری" /></Field>
            <Field label="توضیح روی رسید"><Input value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="اختیاری" /></Field>
          </div>
        </div>
        <div ref={box} className="grid max-h-[64vh] place-items-start justify-center overflow-auto rounded-xl border border-line bg-neutral-bg p-4">
          <div aria-hidden className="pointer-events-none" style={{ zoom }}>{sheet}</div>
        </div>
      </div>
      <div ref={area} aria-hidden className="pointer-events-none fixed top-0 -left-[9999px] opacity-0">{sheet}</div>
    </Modal>
  )
}

/** ثبت رسید امضاشده: تأیید مشخصات پیک، عکس رسید (اختیاری) و در صورت نیاز ثبت تحویل مرسوله به پیک */
export function HandoverSign({ open, onClose, o, s }: { open: boolean; onClose: () => void; o: Order; s: Shipment }) {
  const [f, setF] = useState<F>(() => initial(s)); const [photo, setPhoto] = useState<string | undefined>(s.handover?.photo); const [sealed, setSealed] = useState(s.handover?.sealed ?? true)
  const canHand = ['ship.pending', 'ship.picking', 'ship.packed'].includes(s.status); const [hand, setHand] = useState(canHand)
  useEffect(() => { if (open) { setF(initial(s)); setPhoto(s.handover?.photo); setSealed(s.handover?.sealed ?? true); setHand(canHand) } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p: Partial<F>) => setF((x) => ({ ...x, ...p }))
  const pick = async (files: FileList | null) => { const file = files?.[0]; if (!file) return; try { setPhoto(await fileToImage(file, 1400, 0.82)) } catch (e) { toast((e as Error).message, { tone: 'err' }) } }
  const save = () => {
    const fl = toFields(f)
    if (!fl.name) return toast('نام پیک را بنویسید؛ همان نامی که روی رسید امضا شده است.', { tone: 'err' })
    if (fl.nid && fl.nid.length !== 10) return toast('کد ملی ۱۰ رقم است.', { tone: 'err' })
    const undo = snapshot(); const now = new Date().toISOString()
    mutate((x) => {
      const oo = x.orders.find((y) => y.id === o.id)!; const t = oo.shipments.find((y) => y.id === s.id)!; const prev = t.handover
      t.handover = { ...(prev ?? {}), no: handoverNo(s.id), blank: prev?.blank ?? false, name: fl.name!, nid: fl.nid || undefined, phone: fl.phone || undefined, company: fl.company || undefined, vehicle: fl.vehicle, plate: fl.plate || undefined, parcels: fl.parcels ?? 1, weight: fl.weight, sealed, note: fl.note || undefined, signedAt: now, signedBy: who(), photo } as Handover
      // پیک هنوز روی مرسوله ثبت نشده بود: از روی رسید ثبت می‌شود تا مشتری نام و پلاک را ببیند
      if (!t.courier) t.courier = { name: fl.name!, phone: fl.phone ?? '', plate: fl.plate ?? '', vehicle: fl.vehicle ?? 'موتور', eta: 45, code: '', cost: 0, company: fl.company, nid: fl.nid }
      else Object.assign(t.courier, { nid: t.courier.nid || fl.nid, plate: t.courier.plate || fl.plate, company: t.courier.company || fl.company })
      if (hand && canHand) { t.status = 'ship.handed'; rollShipped(oo) }
    }, { action: 'ثبت رسید امضاشدهٔ تحویل به پیک', target: `${handoverNo(s.id)} · ${s.id}`, after: `${fl.name}${photo ? ' · با عکس رسید' : ''}` })
    toast(`رسید تحویل به ${fl.name} ثبت شد${hand && canHand ? ' و مرسوله «تحویل پیک شد»' : ''}.`, { undo }); onClose()
  }
  return (
    <Modal open={open} onClose={onClose} wide title={<span className="flex items-center gap-1.5"><FileSignature size={16} />ثبت تحویل امضاشده · <span className="ltr font-mono">{handoverNo(s.id)}</span></span>}
      footer={<div className="flex w-full justify-end gap-2"><Button variant="ghost" onClick={onClose}>انصراف</Button><Button variant="primary" onClick={save}>ثبت در پروندهٔ سفارش</Button></div>}>
      <div className="space-y-4">
        <p className="text-12 leading-6 text-t2">مشخصات را مطابق رسیدی که پیک امضا کرده کامل کنید. اگر رسید خالی چاپ شده بود، همان چیزی را که پیک با دست نوشته وارد کنید.</p>
        <CourierForm f={f} set={set} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="تعداد بسته"><Input inputMode="numeric" value={f.parcels} onChange={(e) => set({ parcels: e.target.value })} /></Field>
          <Field label="توضیح"><Input value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="اختیاری" /></Field>
        </div>
        <div className="rounded-xl border border-line p-3">
          <p className="mb-2 flex items-center justify-between text-13 font-semibold">عکس رسید امضاشده<Badge tone="neutral" dot={false}>اختیاری</Badge></p>
          <div className="flex flex-wrap items-center gap-3">
            {photo ? <div className="group relative size-28 overflow-hidden rounded-lg border border-line"><img src={photo} alt="عکس رسید امضاشده" className="size-full object-cover" /><button aria-label="حذف عکس" onClick={() => setPhoto(undefined)} className="absolute top-1 left-1 grid size-7 place-items-center rounded-sm bg-white/95 text-danger shadow"><Trash2 size={13} /></button></div> : null}
            <label className="flex size-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-brand/50 bg-brand-tint/40 text-12 font-medium text-brand hover:border-brand"><Camera size={20} />{photo ? 'عکس دیگر' : 'گرفتن عکس'}<input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { void pick(e.target.files); e.target.value = '' }} /></label>
            <p className="max-w-64 text-11 leading-5 text-t3">از رسید کامل، با امضا و اثر انگشت پیک، عکس بگیرید. بدون عکس هم ثبت می‌شود و اصل کاغذ بایگانی می‌ماند.</p>
          </div>
        </div>
        <div className="space-y-2">
          <Toggle on={sealed} onChange={setSealed} text="بسته هنگام تحویل پلمب و سالم بود" />
          {canHand && <Toggle on={hand} onChange={setHand} text="وضعیت مرسوله «تحویل پیک شد» شود" />}
        </div>
      </div>
    </Modal>
  )
}

/** کارت رسید تحویل به پیک در جزئیات مرسوله */
export function HandoverRecord({ o, s }: { o: Order; s: Shipment }) {
  const [desk, setDesk] = useState(false); const [sign, setSign] = useState(false); const [zoom, setZoom] = useState(false)
  const h = s.handover; const done = !!h?.signedAt
  const mid = h?.nid ? `${h.nid.slice(0, 3)}●●●●${h.nid.slice(-3)}` : ''
  const replacePhoto = async (files: FileList | null) => { const file = files?.[0]; if (!file) return; try { const src = await fileToImage(file, 1400, 0.82); mutate((x) => { x.orders.find((y) => y.id === o.id)!.shipments.find((y) => y.id === s.id)!.handover!.photo = src }, { action: 'ثبت عکس رسید تحویل به پیک', target: handoverNo(s.id) }); toast('عکس رسید بایگانی شد.') } catch (e) { toast((e as Error).message, { tone: 'err' }) } }
  return (
    <div className="rounded-lg border border-line">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-12"><FileSignature size={14} className="text-t2" /><b>رسید تحویل به پیک</b><span className="ltr font-mono text-11 text-t3">{handoverNo(s.id)}</span>
        <span className="mr-auto flex flex-wrap gap-1">{done ? <Badge tone="success">امضا ثبت شد</Badge> : h?.printedAt ? <Badge tone="info">چاپ شد · منتظر امضا</Badge> : <Badge tone="warning">چاپ نشده</Badge>}{done && !h?.photo && <Badge tone="neutral" dot={false}>بدون عکس</Badge>}</span>
      </div>
      {done && h && (
        <div className="flex gap-3 border-t border-line px-3 py-2.5 text-12">
          <div className="min-w-0 flex-1 space-y-1">
            <p><b>{h.name}</b>{h.company && <span className="text-t2"> · {h.company}</span>}{h.vehicle && <span className="text-t2"> · {h.vehicle}</span>}</p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-t2">{mid && <span>کد ملی <span className="ltr font-mono">{fa(mid)}</span></span>}{h.phone && <span className="ltr font-mono">{fa(h.phone)}</span>}{h.plate && <Plate v={h.plate} />}</p>
            <p className="text-11 text-t3">تحویل {rel(h.signedAt!)} · ثبت: {h.signedBy} · {fa(h.parcels)} بسته{h.sealed ? ' · پلمب سالم' : ' · پلمب تأیید نشد'}</p>
          </div>
          {h.photo ? <button onClick={() => setZoom(true)} className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-line" aria-label="بزرگ‌نمایی عکس رسید"><img src={h.photo} alt="عکس رسید" className="size-full object-cover" /><ZoomIn size={12} className="absolute bottom-1 left-1 text-white drop-shadow" /></button>
            : <label className="flex size-16 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-dashed border-line text-10 text-t2 hover:border-brand/50"><Camera size={14} />عکس رسید<input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { void replacePhoto(e.target.files); e.target.value = '' }} /></label>}
        </div>
      )}
      {!done && <p className="border-t border-line px-3 py-2 text-11 leading-5 text-t2">{h?.printedAt ? `${h.blank ? 'خالی' : `به نام ${h.name}`} چاپ شد (${rel(h.printedAt)}). پس از امضای پیک، تحویل را ثبت کنید.` : 'پیش از سپردن بسته، رسید را چاپ کنید تا پیک امضا کند. می‌توانید خالی چاپ کنید و مشخصات را با دست بنویسید.'}</p>}
      <div className="flex flex-wrap gap-2 border-t border-line px-3 py-2">
        <Button size="sm" icon={<Printer size={13} />} onClick={() => setDesk(true)}>{h?.printedAt ? 'چاپ دوبارهٔ رسید' : 'چاپ رسید'}</Button>
        <Button size="sm" variant={done ? 'ghost' : 'primary'} icon={<FileSignature size={13} />} onClick={() => setSign(true)}>{done ? 'ویرایش رسید ثبت‌شده' : 'ثبت تحویل امضاشده'}</Button>
      </div>
      <HandoverDesk open={desk} onClose={() => setDesk(false)} o={o} s={s} />
      <HandoverSign open={sign} onClose={() => setSign(false)} o={o} s={s} />
      <Modal open={zoom} onClose={() => setZoom(false)} wide title={<span className="flex items-center gap-1"><ZoomIn size={15} />رسید امضاشده · {handoverNo(s.id)}</span>}>{h?.photo && <img src={h.photo} alt="" className="mx-auto max-h-[70vh] rounded-lg" />}</Modal>
    </div>
  )
}
