// درخواست قیمت و نمونه از تأمین‌کننده‌های چینی + ماشین‌حساب قیمت تمام‌شده (کرایه بر اساس کیلو یا CBM، گمرک، کارمزد)
import { useMemo, useState } from 'react'
import { Calculator, CheckCircle2, Package, Plus, Star } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Input, Select, Segmented, Textarea } from '@/shared/ui/base'
import { Modal, toast } from '@/shared/ui/overlay'
import { currentUser, mutate, useDB } from '@/shared/lib/store'
import { fa, rel, toman } from '@/shared/lib/fa'
import { CN_SHIP_MODES } from '@/shared/data/incoming'
import { SAMPLE_L, type Quote, type Rfq, type SampleState } from '@/shared/data/sourcing'

const me = () => currentUser()?.name ?? 'پنل'

export function RfqTab() {
  const d = useDB(); const list = d.rfqs ?? []; const [form, setForm] = useState<Rfq | null>(null); const [quote, setQuote] = useState<{ rfq: string; q: Quote } | null>(null)
  const rate = d.storeCfg.fx.rates['یوان'] ?? 8550
  const decide = (r: Rfq, q: Quote) => { mutate((x) => { const t = x.rfqs.find((y) => y.id === r.id)!; t.status = 'decided'; t.chosen = q.id }, { action: 'انتخاب تأمین‌کننده', target: `${r.id} · ${q.supplier} · ${fa(q.unitPrice)} یوان` }); toast(`${q.supplier} انتخاب شد. از «محموله‌های خرید» سفارش را ثبت کنید.`) }
  const setSample = (r: Rfq, q: Quote, s: SampleState) => mutate((x) => { x.rfqs.find((y) => y.id === r.id)!.quotes.find((z) => z.id === q.id)!.sample = s }, { action: `وضعیت نمونه: ${SAMPLE_L[s].label}`, target: `${r.id} · ${q.supplier}` })
  return <div className="space-y-4">
    <LandedCalc rate={rate} floor={Number(d.rules.find((x) => x.key === 'margin_floor')?.value ?? 12)} />
    <div className="flex items-center justify-between"><p className="text-13 font-semibold">درخواست‌های قیمت ({fa(list.length)})</p><Button variant="primary" icon={<Plus size={14} />} onClick={() => setForm({ id: `RFQ-${String(33 + list.length).padStart(3, '0')}`, title: '', spec: '', qty: 100, status: 'open', at: new Date().toISOString(), by: me(), quotes: [] })}>درخواست قیمت تازه</Button></div>
    {list.length === 0 && <Card><EmptyState title="درخواست قیمتی ثبت نشده است." desc="قبل از خرید از چین، از چند تأمین‌کننده قیمت و نمونه بگیرید و اینجا مقایسه کنید." /></Card>}
    {list.map((r) => { const best = [...r.quotes].filter((q) => q.sample !== 'rejected').sort((a, b) => a.unitPrice - b.unitPrice)[0]
      return <Card key={r.id} title={`${r.title} · ${r.id}`} hint={`${fa(r.qty)} عدد${r.targetToman ? ` · قیمت فروش هدف ${toman(r.targetToman)}` : ''} · ${rel(r.at)} · ${r.by}`}
        actions={<div className="flex gap-2">{r.status === 'decided' && <Badge tone="success">تصمیم گرفته شد</Badge>}{r.batchId && <Badge tone="info">محموله {r.batchId}</Badge>}<Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => setQuote({ rfq: r.id, q: { id: `q${Date.now().toString(36)}`, supplier: '', platform: 'علی‌بابا', unitPrice: 0, moq: 1, leadDays: 10, sample: 'none' } })}>افزودن پیشنهاد</Button></div>}>
        <p className="mb-3 text-12 text-t2">{r.spec}</p>
        <div className="overflow-x-auto"><table className="w-full text-12"><thead><tr className="text-t2"><th className="p-2 text-right">تأمین‌کننده</th><th className="p-2 text-right">قیمت واحد</th><th className="p-2 text-right">حداقل سفارش</th><th className="p-2 text-right">زمان آماده‌سازی</th><th className="p-2 text-right">نمونه</th><th className="p-2" /></tr></thead>
          <tbody>{r.quotes.map((q) => { const chosen = r.chosen === q.id; const moqOk = q.moq <= r.qty
            return <tr key={q.id} className={chosen ? 'border-t border-line bg-success-bg/40' : 'border-t border-line'}>
              <td className="p-2"><b>{q.supplier}</b>{chosen && <CheckCircle2 size={14} className="ms-1 inline text-success" />}<p className="text-11 text-t2">{q.platform}{q.tradeAssurance ? ' · پرداخت امن' : ''}{q.rating ? <> · <Star size={11} className="inline" /> {fa(q.rating)}</> : null}</p></td>
              <td className="p-2">{fa(q.unitPrice)} یوان<p className="text-11 text-t2">≈ {toman(q.unitPrice * rate)}{best?.id === q.id ? ' · ارزان‌ترین' : ''}</p></td>
              <td className={moqOk ? 'p-2' : 'p-2 text-danger'}>{fa(q.moq)} عدد{!moqOk && <p className="text-11">بیشتر از تعداد درخواستی</p>}</td>
              <td className="p-2">{fa(q.leadDays)} روز</td>
              <td className="p-2"><Badge tone={SAMPLE_L[q.sample].tone}>{SAMPLE_L[q.sample].label}</Badge>{q.sampleNote && <p className="mt-1 text-11 text-t2">{q.sampleNote}</p>}</td>
              <td className="p-2 text-left"><div className="flex flex-wrap justify-end gap-1">
                {q.sample === 'none' && <Button size="sm" variant="ghost" onClick={() => setSample(r, q, 'requested')}>درخواست نمونه</Button>}
                {q.sample === 'requested' && <Button size="sm" variant="ghost" onClick={() => setSample(r, q, 'received')}>نمونه رسید</Button>}
                {q.sample === 'received' && <><Button size="sm" variant="ghost" onClick={() => setSample(r, q, 'approved')}>تأیید نمونه</Button><Button size="sm" variant="ghost" onClick={() => setSample(r, q, 'rejected')}>رد</Button></>}
                {r.status === 'open' && <Button size="sm" variant="secondary" disabled={q.sample === 'rejected'} title={q.sample !== 'approved' ? 'پیشنهاد: اول نمونه را تأیید کنید' : undefined} onClick={() => { if (q.sample !== 'approved' && !confirm('نمونهٔ این تأمین‌کننده هنوز تأیید نشده است. باز هم انتخاب شود؟')) return; decide(r, q) }}>انتخاب</Button>}
              </div></td></tr> })}</tbody></table></div>
      </Card> })}
    {form && <Modal open onClose={() => setForm(null)} title="درخواست قیمت تازه" footer={<><Button variant="primary" disabled={!form.title.trim() || form.qty < 1} onClick={() => { mutate((x) => { x.rfqs.unshift(form) }, { action: 'ثبت درخواست قیمت', target: `${form.id} · ${form.title}` }); setForm(null); toast('درخواست ثبت شد. پیشنهاد هر تأمین‌کننده را جدا اضافه کنید.') }}>ثبت</Button><Button variant="ghost" onClick={() => setForm(null)}>انصراف</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2"><Field label="کالا" error={!form.title.trim() ? 'نام کالا لازم است' : undefined}><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field><Field label="تعداد"><Input type="number" min={1} value={form.qty} onChange={(e) => setForm({ ...form, qty: Math.max(1, +e.target.value || 1) })} /></Field>
        <div className="sm:col-span-2"><Field label="مشخصات لازم" help="هرچه دقیق‌تر، پیشنهادها قابل‌مقایسه‌تر"><Textarea rows={3} value={form.spec} onChange={(e) => setForm({ ...form, spec: e.target.value })} /></Field></div>
        <Field label="قیمت فروش هدف (تومان، اختیاری)"><Input type="number" min={0} value={form.targetToman ?? ''} onChange={(e) => setForm({ ...form, targetToman: +e.target.value || undefined })} /></Field></div>
    </Modal>}
    {quote && <Modal open onClose={() => setQuote(null)} title="پیشنهاد تأمین‌کننده" footer={<><Button variant="primary" disabled={!quote.q.supplier.trim() || !quote.q.unitPrice} onClick={() => { mutate((x) => { x.rfqs.find((y) => y.id === quote.rfq)!.quotes.push(quote.q) }, { action: 'افزودن پیشنهاد قیمت', target: `${quote.rfq} · ${quote.q.supplier}` }); setQuote(null) }}>افزودن</Button><Button variant="ghost" onClick={() => setQuote(null)}>انصراف</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2"><Field label="نام تأمین‌کننده"><Input value={quote.q.supplier} onChange={(e) => setQuote({ ...quote, q: { ...quote.q, supplier: e.target.value } })} /></Field><Field label="پلتفرم"><Select value={quote.q.platform} onChange={(v) => setQuote({ ...quote, q: { ...quote.q, platform: v } })} options={['علی‌بابا', '۱۶۸۸', 'AliExpress', 'کارخانه (مستقیم)', 'بازار گوانگژو', 'بازار ییوو']} /></Field>
        <Field label="قیمت هر عدد (یوان)"><Input type="number" min={0} value={quote.q.unitPrice || ''} onChange={(e) => setQuote({ ...quote, q: { ...quote.q, unitPrice: +e.target.value || 0 } })} /></Field><Field label="حداقل سفارش (MOQ)"><Input type="number" min={1} value={quote.q.moq} onChange={(e) => setQuote({ ...quote, q: { ...quote.q, moq: Math.max(1, +e.target.value || 1) } })} /></Field>
        <Field label="زمان آماده‌سازی (روز)"><Input type="number" min={0} value={quote.q.leadDays} onChange={(e) => setQuote({ ...quote, q: { ...quote.q, leadDays: +e.target.value || 0 } })} /></Field><Field label="پرداخت امن علی‌بابا"><Segmented value={quote.q.tradeAssurance ? 'y' : 'n'} onChange={(v) => setQuote({ ...quote, q: { ...quote.q, tradeAssurance: v === 'y' } })} options={[['y', 'دارد'], ['n', 'ندارد']]} /></Field></div>
    </Modal>}
  </div>
}

/** ماشین‌حساب قیمت تمام‌شدهٔ خرید از چین: قیمت یوانی + سهم کرایه (کیلو یا CBM) + بیمه و بازرسی + گمرک + کارمزد پرداخت */
function LandedCalc({ rate, floor }: { rate: number; floor: number }) {
  const [f, setF] = useState({ unit: 95, qty: 200, rate, mode: 'air', kgPer: 0.25, cbmTotal: 0.6, freightPerUnit: 7.5, insurance: 1, customs: 15, payFee: 2, other: 2500000, margin: 25 })
  const set = (k: keyof typeof f, v: number | string) => setF({ ...f, [k]: v })
  const r = useMemo(() => { const goods = f.unit * f.qty * f.rate; const freight = f.mode === 'sea' || f.mode === 'rail' ? f.cbmTotal * 1300000 : f.kgPer * f.qty * f.freightPerUnit * f.rate; const ins = goods * f.insurance / 100; const customs = (goods + freight) * f.customs / 100; const fee = goods * f.payFee / 100
    const total = goods + freight + ins + customs + fee + f.other; const per = total / Math.max(1, f.qty); const price = Math.ceil(per / (1 - f.margin / 100) / 10000) * 10000
    return { goods, freight, ins, customs, fee, total, per, price } }, [f])
  const mode = CN_SHIP_MODES.find((m) => m.v === f.mode)
  return <Card title={<span className="flex items-center gap-1.5"><Calculator size={15} />ماشین‌حساب قیمت تمام‌شدهٔ خرید از چین</span>} hint="قبل از سفارش ببینید هر عدد با کرایه، گمرک و کارمزد چند درمی‌آید و با چه قیمتی می‌شود فروخت.">
    <div className="grid gap-3 sm:grid-cols-4">
      <Field label="قیمت هر عدد (یوان)"><Input type="number" min={0} value={f.unit} onChange={(e) => set('unit', +e.target.value || 0)} /></Field>
      <Field label="تعداد"><Input type="number" min={1} value={f.qty} onChange={(e) => set('qty', Math.max(1, +e.target.value || 1))} /></Field>
      <Field label="نرخ یوان (تومان)"><Input type="number" min={1} value={f.rate} onChange={(e) => set('rate', +e.target.value || rate)} /></Field>
      <Field label="روش حمل" help={mode ? `${mode.days} · کرایه بر اساس ${mode.unit}` : undefined}><Select value={f.mode} onChange={(v) => set('mode', v)} options={CN_SHIP_MODES.map((m) => [m.v, m.l] as [string, string])} other={false} /></Field>
      {f.mode === 'sea' || f.mode === 'rail' ? <Field label="حجم کل (CBM)" help="کرایهٔ هر CBM حدود ۱٫۳ میلیون تومان در نظر گرفته شده"><Input type="number" min={0} step={0.1} value={f.cbmTotal} onChange={(e) => set('cbmTotal', +e.target.value || 0)} /></Field>
        : <><Field label="وزن هر عدد (کیلو)"><Input type="number" min={0} step={0.05} value={f.kgPer} onChange={(e) => set('kgPer', +e.target.value || 0)} /></Field><Field label="کرایهٔ هر کیلو (یوان)"><Input type="number" min={0} step={0.5} value={f.freightPerUnit} onChange={(e) => set('freightPerUnit', +e.target.value || 0)} /></Field></>}
      <Field label="حقوق گمرکی (٪)"><Input type="number" min={0} value={f.customs} onChange={(e) => set('customs', +e.target.value || 0)} /></Field>
      <Field label="بیمه و بازرسی (٪)"><Input type="number" min={0} step={0.5} value={f.insurance} onChange={(e) => set('insurance', +e.target.value || 0)} /></Field>
      <Field label="کارمزد پرداخت (٪)"><Input type="number" min={0} step={0.5} value={f.payFee} onChange={(e) => set('payFee', +e.target.value || 0)} /></Field>
      <Field label="سایر هزینه‌ها (تومان)"><Input type="number" min={0} value={f.other} onChange={(e) => set('other', +e.target.value || 0)} /></Field>
      <Field label="حاشیهٔ سود هدف (٪)" error={f.margin < floor ? `کمتر از کف حاشیه (${fa(floor)}٪)` : undefined}><Input type="number" min={0} max={90} value={f.margin} onChange={(e) => set('margin', +e.target.value || 0)} /></Field>
    </div>
    <div className="mt-4 grid gap-3 rounded-xl bg-surface-2 p-3 text-12 sm:grid-cols-4">
      {[['کالا', r.goods], ['کرایه', r.freight], ['گمرک', r.customs], ['بیمه، کارمزد و سایر', r.ins + r.fee + f.other]].map(([k, v]) => <div key={k as string}><p className="text-t2">{k}</p><p className="font-semibold">{toman(Math.round(v as number))}</p></div>)}
      <div className="sm:col-span-2"><p className="text-t2"><Package size={12} className="inline" /> قیمت تمام‌شدهٔ هر عدد</p><p className="text-18 font-bold">{toman(Math.round(r.per))}</p></div>
      <div className="sm:col-span-2"><p className="text-t2">قیمت فروش پیشنهادی با {fa(f.margin)}٪ حاشیه</p><p className="text-18 font-bold text-brand">{toman(r.price)}</p></div>
    </div>
  </Card>
}
