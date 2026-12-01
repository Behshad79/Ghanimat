// پیش‌خرید کالای در راه: روشن‌کردن پیش‌فروش برای هر قلم محموله (بیعانه، سقف، قیمت)، فهرست رزروها، تخصیص هنگام رسید انبار،
// پیامک تأخیر و انصراف با بازگشت کامل بیعانه. همهٔ کارها در لاگ ممیزی ثبت می‌شود.
import { useState } from 'react'
import { BellRing, PackageCheck, Undo2 } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Input, Progress, Toggle } from '@/shared/ui/base'
import { Modal, toast } from '@/shared/ui/overlay'
import { currentUser, mutate, useDB } from '@/shared/lib/store'
import { fa, rel, toman } from '@/shared/lib/fa'
import { stagesFor } from '@/shared/data/incoming'
import { PRE_STATUS, reservedQty, type PreSale } from '@/shared/data/preorder'

const me = () => currentUser()?.name ?? 'پنل'
const daysTo = (iso: string) => Math.ceil((+new Date(iso) - Date.now()) / 864e5)

export function PreordersTab() {
  const d = useDB(); const cfg = d.preCfg; const list = d.preorders ?? []; const [edit, setEdit] = useState<{ key: string; name: string; v: PreSale } | null>(null)
  const open = d.incoming.filter((b) => !b.receivedAt)
  const active = list.filter((p) => ['reserved', 'allocated'].includes(p.status))
  const depositSum = active.reduce((a, p) => a + p.deposit, 0)
  const log = (id: string, text: string) => mutate((x) => { const p = x.preorders.find((q) => q.id === id); if (p) p.log.push({ at: new Date().toISOString(), by: me(), text }) })
  const setStatus = (id: string, status: typeof list[number]['status'], text: string) => { mutate((x) => { const p = x.preorders.find((q) => q.id === id)!; p.status = status; if (status === 'refunded') p.refundAt = new Date().toISOString(); p.log.push({ at: new Date().toISOString(), by: me(), text }) }, { action: `پیش‌خرید: ${text}`, target: id }); toast(text) }
  const allocateBatch = (batchId: string) => { const n = list.filter((p) => p.batchId === batchId && p.status === 'reserved').length; mutate((x) => { x.preorders.filter((p) => p.batchId === batchId && p.status === 'reserved').forEach((p) => { p.status = 'allocated'; p.log.push({ at: new Date().toISOString(), by: me(), text: 'محموله رسید؛ کالا به این پیش‌خرید تخصیص داده شد و پیامک پرداخت باقی مبلغ رفت' }) }) }, { action: 'تخصیص پیش‌خریدها به محمولهٔ رسیده', target: `${batchId} · ${fa(n)} رزرو` }); toast(`${fa(n)} پیش‌خرید تخصیص داده شد و پیامک پرداخت باقی مبلغ ارسال شد.`) }
  const notifyDelay = (batchId: string) => { mutate((x) => { x.preorders.filter((p) => p.batchId === batchId && p.status === 'reserved').forEach((p) => { p.notifiedDelay = true; p.log.push({ at: new Date().toISOString(), by: me(), text: 'پیامک تأخیر با گزینهٔ انصراف و بازگشت کامل بیعانه' }) }) }, { action: 'پیامک تأخیر به پیش‌خریدها', target: batchId }); toast('پیامک تأخیر به همهٔ پیش‌خریدهای این محموله رفت.') }

  return <div className="space-y-4">
    <Card title="قانون‌های پیش‌خرید" hint="روی همهٔ کالاهای در راه اعمال می‌شود؛ برای هر قلم می‌توانید جدا تنظیم کنید.">
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="پیش‌خرید در سایت"><Toggle on={cfg.on} onChange={(v) => mutate((x) => { x.preCfg.on = v }, { action: v ? 'روشن‌کردن پیش‌خرید' : 'خاموش‌کردن پیش‌خرید', target: 'سایت' })} text={cfg.on ? 'روشن' : 'خاموش'} /></Field>
        <Field label="بیعانهٔ پیش‌فرض (٪)"><Input type="number" min={10} max={100} value={cfg.deposit} onChange={(e) => mutate((x) => { x.preCfg.deposit = Math.max(10, Math.min(100, +e.target.value || 30)) })} /></Field>
        <Field label="حق انصراف بعد از تأخیر (روز)" help="اگر محموله بیش از این دیرتر برسد، مشتری بدون هزینه انصراف می‌دهد"><Input type="number" min={1} value={cfg.maxDelay} onChange={(e) => mutate((x) => { x.preCfg.maxDelay = Math.max(1, +e.target.value || 7) })} /></Field>
        <Field label="کمترین فاصله تا رسیدن (روز)" help="کالایی که زودتر از این می‌رسد پیش‌فروش نمی‌شود"><Input type="number" min={0} value={cfg.minLead} onChange={(e) => mutate((x) => { x.preCfg.minLead = Math.max(0, +e.target.value || 0) })} /></Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-12"><Toggle on={cfg.autoRefund} onChange={(v) => mutate((x) => { x.preCfg.autoRefund = v })} text="بازگشت خودکار بیعانه به کیف پول در انصراف" /><Toggle on={cfg.delaySms} onChange={(v) => mutate((x) => { x.preCfg.delaySms = v })} text="پیامک خودکار تأخیر" /></div>
      <p className="mt-2 text-11 text-t2">متن صفحهٔ کالا: «{cfg.text.replace('{بیعانه}', fa(cfg.deposit)).replace('{تاریخ}', '۱۹ آذر').replace('{تأخیر}', fa(cfg.maxDelay))}»</p>
    </Card>

    <div className="grid gap-3 sm:grid-cols-3">
      <Card><p className="text-12 text-t2">پیش‌خرید فعال</p><p className="text-20 font-bold">{fa(active.length)}</p></Card>
      <Card><p className="text-12 text-t2">بیعانهٔ دریافتی (در امانت)</p><p className="text-20 font-bold">{toman(depositSum)}</p><p className="text-11 text-t2">تا تحویل کالا، بدهی به مشتری حساب می‌شود</p></Card>
      <Card><p className="text-12 text-t2">باقی مبلغ هنگام رسیدن</p><p className="text-20 font-bold">{toman(active.reduce((a, p) => a + p.price * p.qty - p.deposit, 0))}</p></Card>
    </div>

    {open.length === 0 && <Card><EmptyState title="محمولهٔ در راهی نیست." desc="پیش‌فروش فقط برای کالاهای محمولهٔ ثبت‌شده و نرسیده فعال می‌شود." /></Card>}
    {open.map((b) => { const dl = daysTo(b.eta); const late = dl < 0; const pre = list.filter((p) => p.batchId === b.id); const stage = stagesFor(b.route).indexOf(b.stage)
      return <Card key={b.id} title={`${b.title} · ${b.id}`} hint={`${b.route} · مرحله: ${b.stage} (${fa(stage + 1)} از ${fa(stagesFor(b.route).length)}) · رسیدن ${late ? `${fa(-dl)} روز دیرتر از برنامه` : `حدود ${fa(dl)} روز دیگر`}`}
        actions={<div className="flex flex-wrap gap-2">{late && cfg.delaySms && <Button size="sm" variant="secondary" icon={<BellRing size={14} />} onClick={() => notifyDelay(b.id)}>پیامک تأخیر</Button>}{b.stage === 'رسید به انبار' || b.receivedAt ? <Button size="sm" variant="primary" icon={<PackageCheck size={14} />} onClick={() => allocateBatch(b.id)}>تخصیص به پیش‌خریدها</Button> : null}</div>}>
        <div className="divide-y divide-line">
          {b.items.map((it) => { const key = `${b.id}:${it.id}`; const ps = d.preSale?.[key]; const sold = reservedQty(list, b.id, it.id); const tooSoon = dl < cfg.minLead
            return <div key={it.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1"><p className="truncate text-13 font-semibold">{it.name}</p><p className="text-11 text-t2">{fa(it.qty)} عدد در محموله{ps?.on ? ` · بیعانه ${fa(ps.deposit)}٪ · قیمت ${toman(ps.price)}` : ''}</p></div>
              {ps?.on && <div className="w-40"><Progress value={Math.round((sold / Math.max(1, ps.cap)) * 100)} /><p className="mt-1 text-11 text-t2">{fa(sold)} از {fa(ps.cap)} پیش‌فروش شده</p></div>}
              {tooSoon && !ps?.on ? <Badge tone="neutral">زودتر از {fa(cfg.minLead)} روز می‌رسد</Badge> : <Toggle on={!!ps?.on} onChange={(v) => v ? setEdit({ key, name: it.name, v: ps ?? { on: true, deposit: cfg.deposit, cap: Math.max(1, Math.floor(it.qty / 2)), price: it.sellPrice ?? 0 } }) : mutate((x) => { x.preSale[key] = { ...(x.preSale[key] ?? { deposit: cfg.deposit, cap: 1, price: 0 }), on: false } }, { action: 'توقف پیش‌فروش', target: `${b.id} · ${it.name}` })} text="پیش‌فروش" />}
              {ps?.on && <Button size="sm" variant="ghost" onClick={() => setEdit({ key, name: it.name, v: ps })}>تنظیم</Button>}
            </div> })}
        </div>
        {pre.length > 0 && <div className="mt-3 overflow-x-auto"><table className="w-full text-12"><thead><tr className="text-t2"><th className="p-2 text-right">پیش‌خرید</th><th className="p-2 text-right">مشتری</th><th className="p-2 text-right">کالا</th><th className="p-2 text-right">بیعانه</th><th className="p-2 text-right">وضعیت</th><th className="p-2" /></tr></thead>
          <tbody>{pre.map((p) => <tr key={p.id} className="border-t border-line"><td className="p-2 font-mono">{p.id}<p className="text-11 text-t2">{p.channel} · {rel(p.at)}</p></td><td className="p-2">{p.customer}<p className="ltr text-right text-11 text-t2">{p.phone}</p></td><td className="p-2">{p.name} × {fa(p.qty)}</td><td className="p-2">{toman(p.deposit)}<p className="text-11 text-t2">باقی {toman(p.price * p.qty - p.deposit)}</p></td><td className="p-2"><Badge tone={PRE_STATUS[p.status].tone}>{PRE_STATUS[p.status].label}</Badge>{p.notifiedDelay && <p className="mt-1 text-11 text-warning">پیامک تأخیر رفت</p>}</td>
            <td className="p-2 text-left">{['reserved', 'allocated'].includes(p.status) && <Button size="sm" variant="ghost" icon={<Undo2 size={14} />} onClick={() => { if (confirm(`انصراف ${p.id} و بازگشت کامل ${toman(p.deposit)} بیعانه به ${cfg.autoRefund ? 'کیف پول' : 'حساب'} مشتری؟`)) setStatus(p.id, 'refunded', `انصراف و بازگشت کامل بیعانه (${toman(p.deposit)})`) }}>انصراف</Button>}{p.status === 'allocated' && <Button size="sm" variant="secondary" onClick={() => setStatus(p.id, 'delivered', 'باقی مبلغ پرداخت شد و سفارش ارسال شد')}>ارسال شد</Button>}</td></tr>)}</tbody></table></div>}
      </Card> })}
    {edit && <Modal open onClose={() => setEdit(null)} title={`پیش‌فروش: ${edit.name}`} footer={<><Button variant="primary" disabled={!edit.v.price || edit.v.cap < 1} onClick={() => { mutate((x) => { x.preSale[edit.key] = { ...edit.v, on: true } }, { action: 'تنظیم پیش‌فروش', target: `${edit.key} · بیعانه ${edit.v.deposit}٪ · سقف ${edit.v.cap}` }); setEdit(null); toast('پیش‌فروش این کالا روشن شد و در صفحهٔ کالا نمایش داده می‌شود.') }}>ذخیره و روشن‌کردن</Button><Button variant="ghost" onClick={() => setEdit(null)}>انصراف</Button></>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="قیمت فروش هر عدد (تومان)" error={!edit.v.price ? 'قیمت لازم است' : undefined}><Input type="number" min={0} value={edit.v.price || ''} onChange={(e) => setEdit({ ...edit, v: { ...edit.v, price: +e.target.value || 0 } })} /></Field>
        <Field label="بیعانه (٪)"><Input type="number" min={10} max={100} value={edit.v.deposit} onChange={(e) => setEdit({ ...edit, v: { ...edit.v, deposit: Math.max(10, Math.min(100, +e.target.value || 30)) } })} /></Field>
        <Field label="سقف پیش‌فروش (عدد)" help="بخشی از محموله را برای خرید عادی نگه دارید"><Input type="number" min={1} value={edit.v.cap} onChange={(e) => setEdit({ ...edit, v: { ...edit.v, cap: Math.max(1, +e.target.value || 1) } })} /></Field>
      </div>
      <p className="mt-3 text-12 text-t2">بیعانهٔ هر عدد: {toman(Math.round((edit.v.price * edit.v.deposit) / 100))} · باقی هنگام رسیدن: {toman(edit.v.price - Math.round((edit.v.price * edit.v.deposit) / 100))}</p>
    </Modal>}
  </div>
}
