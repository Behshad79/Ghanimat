import { smsDest, smsMoney, smsName, smsNo, smsText } from '@/shared/lib/sms'
import { useState } from 'react'
import { BellRing, Check, CircleX, MapPinned, PackageX, Phone, RefreshCcw, Undo2, Wallet, X } from 'lucide-react'
import { Badge, Button, Card, cx, Field, Input, Select, Toggle } from '@/shared/ui/base'
import { Modal, toast } from '@/shared/ui/overlay'
import { askReason } from '@/shared/ui/reason'
import { currentUser, mutate, sendSms, useDB } from '@/shared/lib/store'
import { fa, rel, toman } from '@/shared/lib/fa'
import type { DB, Order } from '@/shared/data/seed'
import type { OrderEvent } from '@/shared/data/orderEvents'
import { StartDecision } from './Decision'
import { applyRestock, restockLabel, RestockChoice, type RestockMode } from './Restock'
import { createRefund, RefundDest, REFUND_LABEL } from './Refunds'
import { useNavigate } from 'react-router-dom'

const KIND: Record<OrderEvent['kind'], { label: string; icon: typeof BellRing; cls: string }> = {
  cancel: { label: 'درخواست لغو', icon: CircleX, cls: 'border-danger/40 bg-danger-bg/60' },
  stock: { label: 'کمبود موجودی', icon: PackageX, cls: 'border-warning/50 bg-warning-bg/60' },
  change: { label: 'تغییر از طرف مشتری', icon: MapPinned, cls: 'border-brand/40 bg-brand-tint/60' },
  payment: { label: 'مشکل پرداخت', icon: Wallet, cls: 'border-warning/50 bg-warning-bg/60' },
}
export const openEvents = (d: DB, orderId?: string) => d.orderEvents.filter((e) => e.status === 'open' && (!orderId || e.orderId === orderId))

/** قلم‌های سفارش برای لغو جزئی */
const lines = (o: Order) => o.shipments.flatMap((s) => s.items.map((it, i) => ({ key: `${s.id}|${i}`, s, it })))

/** هشدار فوری در صفحهٔ سفارش: هر رویداد تازه با توضیح و اقدام مستقیم (تأیید، رد با دلیل، اعمال تغییر، جایگزینی) */
export function OrderAlerts({ o }: { o: Order }) {
  const d = useDB(); const E = d.orderEvents.filter((e) => e.orderId === o.id); const [cancel, setCancel] = useState<OrderEvent | 'admin' | null>(null); const [askEv, setAskEv] = useState<OrderEvent | null>(null); const [showDone, setShowDone] = useState(false)
  const c = d.customers.find((x) => x.id === o.customerId)
  const close = (e: OrderEvent, status: 'done' | 'rejected', result: string) => mutate((x) => { const y = x.orderEvents.find((z) => z.id === e.id)!; y.status = status; y.result = `${result} · ${currentUser()?.name ?? 'شما'}`; const cr = e.payload?.cr && (x.entities.cancelRequests ?? []).find((r) => r.id === e.payload!.cr); if (cr) cr.status = status === 'done' ? 'تأییدشده' : 'ردشده' }, { action: `رویداد سفارش: ${result}`, target: `${o.id} · ${e.title}` })
  const reject = async (e: OrderEvent) => { const why = await askReason({ kind: 'order', ref: o.id, status: `رد «${e.title}»`, title: 'دلیل رد درخواست (برای مشتری)' }); if (!why) return; close(e, 'rejected', `رد شد: ${why}`); if (c) sendSms(c.mobile, `غنیمت: درخواست شما برای سفارش ${o.id} پذیرفته نشد. دلیل: ${why}`, 'وضعیت سفارش', o.id, c.id); toast('درخواست رد شد و دلیل برای مشتری پیامک شد.') }
  const applyAddress = (e: OrderEvent) => { mutate((x) => { x.orders.find((y) => y.id === o.id)!.shipTo = e.payload?.address }); close(e, 'done', 'نشانی تازه اعمال شد'); if (c) sendSms(c.mobile, `غنیمت: نشانی تحویل سفارش ${o.id} به‌روز شد.`, 'وضعیت سفارش', o.id, c.id); toast('نشانی تازه روی سفارش و برچسب‌ها اعمال شد.') }
  const moveWh = (e: OrderEvent) => { mutate((x) => { const oo = x.orders.find((y) => y.id === o.id)!; oo.shipments.forEach((s) => { if (s.warehouse === 'tehran' && s.status !== 'ship.delivered') { s.warehouse = 'mahabad'; s.method = 'پست پیشتاز'; s.allocReason = 'موجودی تهران تمام شد؛ از انبار مهاباد تأمین شد.' } }) }); close(e, 'done', 'از انبار مهاباد با پست تأمین شد'); if (c) sendSms(c.mobile, `غنیمت: سفارش ${o.id} از انبار دیگر و با پست پیشتاز ارسال می‌شود؛ زمان تحویل ۲ تا ۴ روز کاری.`, 'وضعیت سفارش', o.id, c.id); toast('مرسوله به انبار مهاباد منتقل شد و مشتری خبردار شد.') }
  const offer = (e: OrderEvent) => { if (c) sendSms(c.mobile, smsText('item-unavailable', { شماره: smsNo(o.id) }), 'نیازمند تصمیم', o.id, c.id); mutate((x) => { x.orders.find((y) => y.id === o.id)!.status = 'order.needs_decision' }, { action: 'ارسال گزینه‌های جایگزین به مشتری', target: o.id }); close(e, 'done', 'گزینه‌ها برای تصمیم مشتری ارسال شد'); toast('سه گزینه برای مشتری پیامک شد و سفارش «نیازمند تصمیم مشتری» شد.') }
  const open = E.filter((e) => e.status === 'open'); const done = E.filter((e) => e.status !== 'open')
  const dead = ['order.cancelled', 'order.delivered', 'order.returned'].includes(o.status)
  return (
    <>
      {open.length > 0 && <div className="space-y-2" role="alert" aria-live="polite">{open.map((e) => { const K = KIND[e.kind]; return (
        <div key={e.id} className={cx('relative overflow-hidden rounded-2xl border p-4', K.cls)}>
          <span className="absolute top-4 left-4 flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-danger opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-danger" /></span>
          <p className="mb-1 flex flex-wrap items-center gap-2 text-14 font-semibold"><K.icon size={17} />{e.title}<Badge dot={false}>{K.label}</Badge><span className="text-11 font-normal text-t2">{rel(e.at)} · {e.by}</span></p>
          <p className="mb-3 text-13 leading-6 text-t1">{e.body}</p>
          <div className="flex flex-wrap gap-2">
            {e.kind === 'cancel' && <><Button size="sm" variant="danger" icon={<Check size={13} />} onClick={() => setCancel(e)}>{e.payload?.scope === 'کل سفارش' ? 'تأیید لغو و بازگشت وجه' : 'لغو همان قلم و بازگشت وجه'}</Button><Button size="sm" icon={<X size={13} />} onClick={() => void reject(e)}>رد با ذکر دلیل</Button></>}
            {e.kind === 'stock' && <><Button size="sm" variant="primary" icon={<RefreshCcw size={13} />} onClick={() => moveWh(e)}>تأمین از انبار مهاباد (پست)</Button><Button size="sm" onClick={() => setAskEv(e)}>اعلام به مشتری برای تصمیم</Button><Button size="sm" variant="danger" onClick={() => setCancel(e)}>لغو قلم و بازگشت وجه</Button></>}
            {e.kind === 'change' && <><Button size="sm" variant="primary" icon={<Check size={13} />} onClick={() => applyAddress(e)}>اعمال تغییر</Button><Button size="sm" icon={<X size={13} />} onClick={() => void reject(e)}>رد با ذکر دلیل</Button></>}
            {c && <Button size="sm" variant="ghost" icon={<Phone size={13} />} onClick={() => { window.location.href = `tel:${c.mobile}` }}>تماس با مشتری</Button>}
          </div>
        </div>) })}</div>}
      {done.length > 0 && <div className="text-12"><button type="button" onClick={() => setShowDone(!showDone)} className="text-t2 hover:text-brand">{showDone ? 'پنهان کردن' : 'نمایش'} {fa(done.length)} رویداد رسیدگی‌شده</button>{showDone && <ul className="mt-2 space-y-1">{done.map((e) => <li key={e.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-neutral-bg px-3 py-1.5"><Badge tone={e.status === 'done' ? 'success' : 'neutral'}>{e.status === 'done' ? 'انجام شد' : 'رد شد'}</Badge><b>{e.title}</b><span className="text-t2">{e.result}</span></li>)}</ul>}</div>}
      {!dead && <div className="flex justify-end"><Button size="sm" variant="ghost" icon={<Undo2 size={13} />} onClick={() => setCancel('admin')}>لغو سفارش یا یک قلم توسط ما</Button></div>}
      {askEv && <StartDecision key={askEv.id} o={o} open onClose={() => setAskEv(null)} onDone={(txt) => close(askEv, 'done', txt)}
        preset={{ kind: /مهاباد|انبار دیگر/.test(askEv.body) ? 'other_warehouse' : 'out_of_stock', source: 'انبار هنگام جمع‌آوری', note: askEv.body,
          items: lines(o).filter((l) => !l.it.cancelled && askEv.body.includes((d.products.find((p) => p.id === l.it.productId)?.title ?? '###').split(' ').slice(-1)[0])).map((l) => l.key) }} />}
      <CancelModal key={cancel === 'admin' ? 'admin' : cancel?.id ?? 'none'} o={o} ev={cancel} onClose={() => setCancel(null)} onDone={(e, res) => e && close(e, 'done', res)} />
    </>
  )
}

/** لغو کل سفارش یا یک قلم، با انتخاب مقصد بازگشت وجه و دلیل؛ هم برای درخواست مشتری و هم تصمیم خود ما (مثلا ناموجودی) */
function CancelModal({ o, ev, onClose, onDone }: { o: Order; ev: OrderEvent | 'admin' | null; onClose: () => void; onDone: (e: OrderEvent | null, res: string) => void }) {
  const d = useDB(); const c = d.customers.find((x) => x.id === o.customerId); const L = lines(o).filter((l) => !['ship.delivered', 'ship.cancelled'].includes(l.s.status))
  const e = ev && ev !== 'admin' ? ev : null
  const [scope, setScope] = useState<string>(e?.payload?.scope === 'کل سفارش' ? 'all' : L[0]?.key ?? 'all'); const [to, setTo] = useState(e?.payload?.refundTo === 'کیف پول' || !e?.payload?.refundTo ? 'کیف پول' : 'بازگشت به حساب مبدأ')
  const [restock, setRestock] = useState<RestockMode>('site'); const [acct, setAcct] = useState('')
  const byUs = !e; const [apology, setApology] = useState('متأسفیم؛ این کالا در انبار به دستمان نرسید و مجبور شدیم سفارش را لغو کنیم.'); const [giveCode, setGiveCode] = useState(true); const [codeAmt, setCodeAmt] = useState('500000'); const [codeDays, setCodeDays] = useState('14'); const [notifyMe, setNotifyMe] = useState(true)
  const amount = scope === 'all' ? L.reduce((a, l) => a + l.it.price * l.it.qty, 0) : (L.find((l) => l.key === scope)?.it.price ?? 0) * (L.find((l) => l.key === scope)?.it.qty ?? 1)
  const go = async () => {
    const why = e ? e.body.slice(0, 80) : await askReason({ kind: 'order', ref: o.id, status: scope === 'all' ? 'لغو سفارش' : 'لغو یک قلم', title: 'دلیل لغو (برای مشتری و سوابق)' }); if (!why) return
    mutate((x) => {
      const oo = x.orders.find((y) => y.id === o.id)!
      const back = oo.shipments.flatMap((s) => s.status === 'ship.delivered' ? [] : s.items.map((it, i) => ({ it, warehouse: s.warehouse, key: `${s.id}|${i}` }))).filter((r) => !r.it.cancelled && (scope === 'all' || r.key === scope))
      applyRestock(x, back, restock)
      if (scope === 'all') { oo.status = 'order.cancelled'; oo.shipments.forEach((s) => { if (s.status !== 'ship.delivered') s.status = 'ship.cancelled' }) }
      else { const [sid, idx] = scope.split('|'); const sh = oo.shipments.find((s) => s.id === sid)!; const it = sh.items[Number(idx)]; it.cancelled = true; it.cancelBy = byUs ? 'غنیمت' : 'مشتری'; if (sh.items.every((i) => i.cancelled)) sh.status = 'ship.cancelled'; oo.total -= amount; if (oo.shipments.every((s) => s.status === 'ship.cancelled')) oo.status = 'order.cancelled' }
      const code = byUs && giveCode ? { code: `GH${o.id.slice(-4)}${Math.random().toString(36).slice(2, 5).toUpperCase()}`, amount: Number(codeAmt) || 0, until: new Date(Date.now() + (Number(codeDays) || 14) * 864e5).toISOString() } : undefined
      oo.cancelInfo = { by: byUs ? 'غنیمت' : 'مشتری', reason: why, at: new Date().toISOString(), amount, to, refund: 'در جریان', refundAt: undefined, apology: byUs ? apology : undefined, code, notify: byUs && notifyMe, partial: scope !== 'all' }
      createRefund(x, { orderId: o.id, customerId: o.customerId, amount, source: scope === 'all' ? 'لغو سفارش' : 'لغو یک قلم', dest: to, account: acct.trim() || undefined })
    }, { action: scope === 'all' ? 'لغو سفارش' : 'لغو یک قلم سفارش', target: o.id, after: `${toman(amount)} به ${to} · ${why} · ${restockLabel(restock)}` })
    if (c) sendSms(c.mobile, scope === 'all' && !byUs ? smsText('order-cancelled', { سفارش: o.id, مقصد: smsDest(to) }) : `غنیمت: ${byUs ? `${apology} ` : ''}${scope === 'all' ? `سفارش ${o.id} لغو شد` : `یک قلم از سفارش ${o.id} لغو شد`} و ${toman(amount)} به ${to} برمی‌گردد.${byUs && giveCode ? ` کد تخفیف ${toman(Number(codeAmt) || 0)} برای خرید بعدی در پنل شماست.` : ''}`, 'وضعیت سفارش', o.id, c.id)
    onDone(e, scope === 'all' ? `سفارش لغو شد؛ ${toman(amount)} به ${to}` : `قلم لغو شد؛ ${toman(amount)} به ${to}`)
    toast(`${scope === 'all' ? 'سفارش' : 'قلم'} لغو شد. پروندهٔ بازگشت ${toman(amount)} به ${to} باز شد؛ از کارت «بازگشت وجه» تأیید و اعمال کنید.`); onClose()
  }
  return (
    <Modal open={!!ev} onClose={onClose} title={e ? `رسیدگی به «${e.title}»` : `لغو در سفارش ${o.id}`} footer={<><Button variant="danger" onClick={() => void go()}>تأیید لغو و بازگشت {toman(amount)}</Button><Button variant="ghost" onClick={onClose}>انصراف</Button></>}>
      <div className="space-y-3">
        <Field label="چه چیزی لغو شود؟"><Select value={scope} onChange={setScope} options={[['all', `کل سفارش (${fa(L.length)} قلم)`], ...L.map((l) => [l.key, `${d.products.find((p) => p.id === l.it.productId)?.title ?? l.it.productId} · ${toman(l.it.price)} · ${l.s.id}`] as [string, string])]} /></Field>
        <RestockChoice value={restock} onChange={setRestock} />
        <RefundDest dest={to} setDest={setTo} account={acct} setAccount={setAcct} amount={amount} customer={c ? { name: c.name, mobile: c.mobile } : undefined} />
        {!e && <div className="space-y-2 rounded-xl border border-line p-3"><p className="text-12 font-semibold">لغو از طرف غنیمت (مشتری در «سفارش‌های لغوشده» می‌بیند)</p>
          <Field label="پیام عذرخواهی برای مشتری"><Input value={apology} onChange={(ev2) => setApology(ev2.target.value)} /></Field>
          <div className="flex flex-wrap items-end gap-3"><Toggle on={giveCode} onChange={setGiveCode} text="کد تخفیف جبرانی" />{giveCode && <><Field label="مبلغ (تومان)"><Input className="ltr w-32" inputMode="numeric" value={codeAmt} onChange={(ev2) => setCodeAmt(ev2.target.value.replace(/\D/g, ''))} /></Field><Field label="مهلت (روز)"><Input className="ltr w-20" inputMode="numeric" value={codeDays} onChange={(ev2) => setCodeDays(ev2.target.value.replace(/\D/g, ''))} /></Field></>}</div>
          <Toggle on={notifyMe} onChange={setNotifyMe} text="«موجود شد، خبرم کن» برای همین کالا خودکار فعال شود" /></div>}
        <p className="rounded-xl bg-neutral-bg px-3 py-2 text-12 text-t2">مبلغ بازگشتی: <b className="text-t1">{toman(amount)}</b>. پروندهٔ بازگشت وجه باز می‌شود و تا تأیید و اعمال شما باز می‌ماند.</p>
      </div>
    </Modal>
  )
}

/** خلاصهٔ لغو و پیگیری بازگشت وجه؛ همان چیزی که مشتری در «سفارش‌های لغوشده» می‌بیند */
export function CancelSummary({ o }: { o: Order }) {
  const d = useDB(); const nav = useNavigate(); const ci = o.cancelInfo; const [ref, setRef] = useState('')
  if (!ci) return null
  const rf = (d.refunds ?? []).find((r) => r.orderId === o.id && r.status !== 'done') ?? (d.refunds ?? []).find((r) => r.orderId === o.id)
  const c = d.customers.find((x) => x.id === o.customerId)
  const set = (fn: (x: NonNullable<Order['cancelInfo']>) => void, action: string, sms?: string) => { mutate((x) => { fn(x.orders.find((y) => y.id === o.id)!.cancelInfo!) }, { action, target: o.id }); if (sms && c) sendSms(c.mobile, `غنیمت: ${sms}`, 'وضعیت سفارش', o.id, c.id) }
  return <Card title={<span className="flex flex-wrap items-center gap-2">{ci.partial ? 'لغو بخشی از سفارش' : 'سفارش لغو شد'}<Badge tone={ci.refund === 'بازگشت داده شد' ? 'success' : ci.refund === 'ناموفق' ? 'danger' : 'warning'}>{ci.refund === 'در جریان' ? 'بازگشت وجه در جریان' : ci.refund === 'ناموفق' ? 'بازگشت وجه ناموفق' : 'وجه بازگشت داده شد'}</Badge></span>}>
    <div className="grid gap-x-6 gap-y-1 text-13 sm:grid-cols-2">
      <p><span className="text-t3">لغو توسط: </span>{ci.by === 'غنیمت' ? 'غنیمت' : 'مشتری (درخواست لغو)'}</p><p><span className="text-t3">تاریخ لغو: </span>{new Date(ci.at).toLocaleDateString('fa-IR')}</p>
      <p><span className="text-t3">دلیل: </span>{ci.reason}</p><p><span className="text-t3">مبلغ: </span>{toman(ci.amount)} به {ci.to}{ci.ref && ` · پیگیری ${ci.ref}`}</p>
      {ci.apology && <p className="sm:col-span-2"><span className="text-t3">پیام به مشتری: </span>«{ci.apology}»</p>}
      {ci.code && <p><span className="text-t3">کد جبرانی: </span><span className="ltr font-mono">{ci.code.code}</span> · {toman(ci.code.amount)} تا {new Date(ci.code.until).toLocaleDateString('fa-IR')}</p>}
      {ci.notify && <p><span className="text-t3">خبرم کن: </span>برای کالای لغوشده فعال است</p>}
      {ci.failWhy && <p className="text-danger sm:col-span-2">علت ناموفق: {ci.failWhy}</p>}
    </div>
    {rf && <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-brand-tint/50 px-3 py-2 text-12"><span className="flex-1 text-brand">بازگشت {toman(rf.amount)} به {rf.dest}: <b>{REFUND_LABEL[rf.status][0]}</b></span><Button size="sm" variant="primary" onClick={() => document.getElementById('order-refunds')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>پیگیری بازگشت وجه</Button><Button size="sm" variant="ghost" onClick={() => nav(`/admin/finance?tab=refunds&rf=${rf.id}`)}>در صف مالی</Button>{c && <Button size="sm" variant="ghost" icon={<Phone size={13} />} onClick={() => { window.location.href = `tel:${c.mobile}` }}>تماس با مشتری</Button>}</div>}
    {ci.refund !== 'بازگشت داده شد' && !(d.refunds ?? []).some((r) => r.orderId === o.id) && <div className="mt-3 flex flex-wrap items-end gap-2">
      {ci.refund === 'در جریان' && <><Input className="ltr w-48" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="شمارهٔ پیگیری" aria-label="شمارهٔ پیگیری بازگشت وجه" />
        <Button size="sm" variant="primary" disabled={ref.trim().length < 4} onClick={() => { set((x) => { x.refund = 'بازگشت داده شد'; x.ref = ref.trim(); x.refundAt = new Date().toISOString() }, 'ثبت بازگشت وجه لغو', `مبلغ ${toman(ci.amount)} سفارش ${o.id} به ${ci.to} واریز شد. شمارهٔ پیگیری: ${ref.trim()}`); toast('بازگشت وجه ثبت شد.') }}>ثبت واریز</Button>
        <Button size="sm" variant="ghost" onClick={async () => { const w = await askReason({ kind: 'cancel', ref: o.id, status: 'بازگشت وجه ناموفق', title: 'علت ناموفق بودن واریز' }); if (w) set((x) => { x.refund = 'ناموفق'; x.failWhy = w }, 'بازگشت وجه ناموفق', `واریز مبلغ سفارش ${o.id} به ${ci.to} انجام نشد. از پنل مقصد دیگری انتخاب کنید یا تیکت ثبت کنید.`) }}>ثبت ناموفق</Button></>}
      {ci.refund === 'ناموفق' && <Button size="sm" variant="primary" onClick={() => { mutate((x) => { const y = x.orders.find((z) => z.id === o.id)!.cancelInfo!; y.to = 'کیف پول'; y.refund = 'بازگشت داده شد'; y.refundAt = new Date().toISOString(); x.journey.walletTx.unshift({ id: `WT-${600 + x.journey.walletTx.length}`, customerId: o.customerId, type: 'بازگشت وجه', amount: ci.amount, at: new Date().toISOString(), ref: o.id, status: 'انجام شد', note: 'تغییر مقصد پس از واریز ناموفق' }) }, { action: 'تغییر مقصد بازگشت وجه به کیف پول', target: o.id }); if (c) sendSms(c.mobile, smsText('refund', { نام: smsName(c.name), مبلغ: smsMoney(ci.amount), مقصد: 'کیف پول', سفارش: o.id }), 'وضعیت سفارش', o.id, c.id); toast('به کیف پول واریز شد.') }}>تغییر مقصد به کیف پول و واریز</Button>}
    </div>}
  </Card>
}
