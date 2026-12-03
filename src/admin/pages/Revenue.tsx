import { BrandLogo, WithLogo } from '@/shared/ui/brandLogo'
import { CouponForm } from '../pro/CouponForm'
import { PriceWatch, SocialChannelStats } from '../pro/PriceWatch'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { TrendingUp } from 'lucide-react'
import { AIButton, AITag, Badge, Button, Card, CopyId, EmptyState, Field, Input, Progress, Select, StatusBadge, Tabs, Toggle, cx } from '@/shared/ui/base'
import { KPI, Page } from '@/shared/ui/page'
import { DataTable } from '@/shared/ui/table'
import { Bars, Donut, LineChart, Waterfall } from '@/shared/ui/charts'
import { Hint, Modal, toast } from '@/shared/ui/overlay'
import { isChief, fakeCall, mutate, snapshot, useDB , canSecret } from '@/shared/lib/store'
import { compactToman, fa, pct, rel, toman } from '@/shared/lib/fa'
import { Cell, Money, useLookup, useTab } from './_shared'
import { MyProfit, PaySales, Receivables } from '../finance/Money'
import { counted, orderProfit, receivable } from '@/shared/lib/profit'
import { ReceiptText, RefreshCw } from 'lucide-react'
import { Providers } from './Ops'
import { RefundQueue } from '../orders/Refunds'

// ───────── قیمت‌گذاری و تخفیف‌ها ─────────
import { Competitors } from '../catalog/Competitors'
export function Pricing() {
  const { d, product, rule } = useLookup(); const [tab, setTab] = useTab('desk'); const [sp] = useSearchParams(); const [sim, setSim] = useState<string[] | null>(null); const [pctOff, setPctOff] = useState('4'); const [newCode, setNewCode] = useState(sp.get('new') === '1'); const [code, setCode] = useState('')
  const rows = d.units.filter((u) => ['unit.published', 'unit.ready'].includes(u.status))
  const market = (u: (typeof rows)[number]) => Math.round(product(u.productId).priceNew * (u.condition === 'sealed' ? 1 : u.condition === 'openbox' ? 0.93 : 0.88))
  const floor = rule('margin_floor')
  const apply = () => { const ids = sim!; const k = 1 - Number(pctOff) / 100; const below = rows.filter((u) => ids.includes(u.id) && ((u.price * k - u.cost) / (u.price * k)) * 100 < floor).length
    if (isChief()) { mutate((x) => { x.units.filter((u) => ids.includes(u.id)).forEach((u) => { u.price = Math.round((u.price * k) / 1e4) * 1e4 }) }, { action: 'تغییر قیمت گروهی (مدیر کل)', target: `${ids.length} واحد`, after: `−${pctOff}٪` }); setSim(null); return toast(`قیمت ${fa(ids.length)} واحد ${fa(pctOff)}٪ کم شد${below ? `؛ ${fa(below)} واحد زیر کف حاشیه است` : ''}.`) }
    mutate((x) => { x.approvals.unshift({ id: `AP-${730 + x.approvals.length}`, type: 'تغییر قیمت گروهی', title: `کاهش ${fa(pctOff)}٪ قیمت ${fa(ids.length)} واحد`, ref: 'قیمت‌گذاری', amount: 0, by: 'کاربر فعلی', byRole: 'x', status: 'approval.pending', at: new Date().toISOString() }) }, { action: 'درخواست تغییر قیمت گروهی', target: `${ids.length} واحد`, after: `−${pctOff}٪` })
    setSim(null); toast(`تغییر قیمت ${fa(ids.length)} واحد به صندوق تأییدها رفت${below ? `؛ ${fa(below)} واحد زیر کف حاشیه می‌رود` : ''}.`) }
  return (
    <Page title="قیمت‌گذاری و تخفیف‌ها" module="pricing" sub={`کف حاشیهٔ سود ${pct(floor)} · قیمت بازار از ${d.providers.find((p) => p.id === 'torob')?.name} و مراجع دیگر`}
      empty={{ title: 'هنوز واحدی برای قیمت‌گذاری نیست.', desc: 'واحدها بعد از QC و عکاسی به میز قیمت‌گذاری می‌آیند.' }}
      primary={<Button variant="primary" onClick={() => setNewCode(true)}>ساخت کد تخفیف</Button>}
      tabs={<Tabs value={tab} onChange={setTab} tabs={[{ id: 'desk', label: 'میز قیمت‌گذاری', count: rows.length }, { id: 'codes', label: 'کدهای تخفیف', count: d.codes.length }, { id: 'comp', label: 'رصد قیمت رقبا', count: d.compWatch.filter((w) => w.competitors.some((c) => c.inStock && w.ours > c.price * (1 + d.compCfg.alertPct / 100))).length || undefined }, { id: 'rules', label: 'قوانین و بودجه' }]} />}>
      {tab === 'comp' && <Competitors />}
      {tab === 'desk' && <>
        <div className="mb-3 flex items-center gap-2 rounded-md bg-warning-bg px-3 py-2 text-12 text-warning"><TrendingUp size={14} />نرخ دلار امروز ۱٫۸٪ بالا رفت. قیمت تمام‌شدهٔ ۴ واحد در راه تغییر می‌کند. واحدها را انتخاب و اثر را شبیه‌سازی کنید.</div>
        <DataTable name="میز قیمت‌گذاری" rows={rows} rowKey={(u) => u.id} search={(u) => `${u.id} ${product(u.productId).en}`} empty={{ title: 'واحدی نیست.' }}
          cols={[{ key: 'p', title: 'واحد', render: (u) => <Cell pid={u.productId} a={product(u.productId).en} b={<span className="ltr font-mono">{u.id}</span>} />, text: (u) => u.id }, { key: 'cost', title: <>قیمت تمام‌شده<Hint k="landed" /></>, align: 'left', hideMobile: true, render: (u) => <Money v={u.cost} compact />, sort: (u) => u.cost, text: (u) => u.cost }, { key: 'price', title: 'قیمت فعلی', align: 'left', render: (u) => <Money v={u.price} compact />, sort: (u) => u.price, text: (u) => u.price },
            { key: 'm', title: <>حاشیه<Hint k="margin" /></>, align: 'left', render: (u) => { const m = ((u.price - u.cost) / u.price) * 100; return <span className={m < floor ? 'text-danger' : ''}>{pct(m, 1)}</span> }, sort: (u) => (u.price - u.cost) / u.price }, { key: 'mk', title: 'قیمت بازار', align: 'left', hideMobile: true, render: (u) => <Money v={market(u)} compact />, sort: market },
            { key: 'gap', title: 'فاصله با بازار', render: (u) => { const g = ((u.price - market(u)) / market(u)) * 100; return <Badge tone={g > 0 ? 'danger' : 'success'}>{g > 0 ? `${pct(g, 1)} گران‌تر` : `${pct(-g, 1)} ارزان‌تر`}</Badge> }, sort: (u) => u.price - market(u) }, { key: 'age', title: 'سن', hideMobile: true, render: (u) => `${fa(Math.round((Date.now() - new Date(u.received).getTime()) / 864e5))} روز`, sort: (u) => u.received }]}
          bulk={(ids, clear) => <Button size="sm" variant="primary" onClick={() => { setSim(ids); clear() }}>شبیه‌سازی تغییر قیمت {fa(ids.length)} واحد</Button>} /></>}
      {tab === 'codes' && <CodeTester />}
      {tab === 'codes' && <DataTable name="کدهای تخفیف" rows={d.codes} rowKey={(c) => c.id} search={(c) => c.id} empty={{ title: 'هنوز کد تخفیفی ساخته نشده است.', action: <Button variant="primary" onClick={() => setNewCode(true)}>ساخت کد تخفیف</Button> }}
        cols={[{ key: 'id', title: 'کد', render: (c) => <CopyId v={c.id} /> }, { key: 't', title: 'نوع', render: (c) => c.type }, { key: 'v', title: 'مقدار', render: (c) => c.value }, { key: 'c', title: 'شرط', hideMobile: true, render: (c) => c.cond }, { key: 'ex', title: 'انقضا', hideMobile: true, render: (c) => c.expires ? new Date(c.expires).toLocaleDateString('fa-IR') : 'بدون انقضا' }, { key: 'pu', title: 'سقف هر مشتری', hideMobile: true, render: (c) => c.perUser ? `${fa(c.perUser)} بار` : '۱ بار' }, { key: 'u', title: 'مصرف', render: (c) => <span className="tnum">{fa(c.used)}{c.limit > 0 && ` از ${fa(c.limit)}`}</span>, sort: (c) => c.used },
          { key: 'on', title: 'فعال', render: (c) => <span onClick={(e) => e.stopPropagation()}><Toggle on={c.active} label={c.id} onChange={(v) => { const undo = snapshot(); mutate((x) => { x.codes.find((y) => y.id === c.id)!.active = v }, { action: v ? 'روشن‌کردن کد' : 'خاموش‌کردن کد', target: c.id }); toast(`کد ${c.id} ${v ? 'روشن' : 'خاموش'} شد.`, { undo }) }} /></span> }]} />}
      {tab === 'rules' && <div className="grid gap-4 md:grid-cols-2"><Card title="قوانین قیمت‌گذاری">{[['حاشیهٔ هدف', '۱۸٪'], ['کف حاشیه', pct(floor)], ['فاصلهٔ هدف با بازار', '۳٪ ارزان‌تر'], ['کاهش پلکانی موجودی راکد', '۲٪ هر ۱۰ روز پس از روز ۳۰'], ['واکنش به نرخ ارز', 'هشدار در تغییر بالای ۱٫۵٪']].map(([k, v]) => <div key={k} className="flex justify-between border-b border-line py-2 text-13 last:border-0"><span className="text-t2">{k}</span><b>{v}</b></div>)}</Card>
        <Card title="بودجهٔ تخفیف این ماه"><p className="tnum text-24 font-bold">{compactToman(184000000)}</p><p className="mb-2 text-12 text-t2">از سقف {compactToman(300000000)}</p><Progress value={61} /><p className="mt-3 text-12 text-t2">با همین روند، بودجه ۴ روز پیش از پایان ماه تمام می‌شود.</p></Card></div>}
      <Modal open={!!sim} onClose={() => setSim(null)} title="شبیه‌سازی تغییر قیمت گروهی" footer={<><Button variant="primary" onClick={apply}>ارسال برای تأیید دوم</Button><Button variant="ghost" onClick={() => setSim(null)}>انصراف</Button></>}>
        <Field label="درصد کاهش" hint={<Hint k="maker_checker" />} help="تغییر قیمت گروهی همیشه به تأیید نفر دوم نیاز دارد."><Input className="ltr text-left font-mono" inputMode="numeric" value={pctOff} onChange={(e) => setPctOff(e.target.value.replace(/\D/g, ''))} /></Field>
        <ul className="mt-3 divide-y divide-line text-12">{rows.filter((u) => sim?.includes(u.id)).map((u) => { const n = u.price * (1 - Number(pctOff) / 100); const m = ((n - u.cost) / n) * 100; return <li key={u.id} className="flex justify-between py-1.5"><span>{product(u.productId).en}</span><span className="tnum">{compactToman(u.price)} ← {compactToman(n)} · <b className={m < floor ? 'text-danger' : 'text-success'}>{pct(m, 1)}</b></span></li> })}</ul>
      </Modal>
      <CouponForm open={newCode} onClose={() => setNewCode(false)} onDone={() => setTab('codes')} />
    </Page>
  )
}

// ───────── مالی ─────────
export function Finance() {
  const { d } = useLookup(); const nav = useNavigate(); const [tab, setTab] = useTab('dash'); const [busy, setBusy] = useState('')
  const pays = d.providers.filter((p) => ['gateway', 'bnpl'].includes(p.family)); const unknown = d.txns.filter((t) => t.status === 'pay.unknown')
  const recv = d.orders.filter(counted).map((o) => receivable(d, o)).filter(Boolean) as NonNullable<ReturnType<typeof receivable>>[]
  const owed = recv.filter((r) => !r.paid).reduce((a, r) => a + r.net, 0); const late = recv.filter((r) => r.status === 'دیرکرد')
  const profit = d.orders.filter(counted).filter((o) => Date.now() - new Date(o.createdAt).getTime() < 30 * 864e5).reduce((a, o) => a + orderProfit(d, o).profit, 0)
  const inquire = async (id: string) => { setBusy(id); try { await fakeCall(true); const t = d.txns.find((x) => x.id === id)!; const ok = !!t.orderId
    mutate((x) => { const y = x.txns.find((z) => z.id === id)!; y.status = ok ? 'pay.success' : 'pay.refunded' }, { action: 'استعلام تراکنش', target: id, after: ok ? 'موفق' : 'بدون سفارش؛ برگشت' })
    toast(ok ? `تراکنش ${id} موفق بود. سفارش ${t.orderId} تأیید و مشتری خبردار شد.` : `تراکنش ${id} سفارشی نداشت. ${toman(t.amount)} به کارت مشتری برمی‌گردد.`) } catch { toast('درگاه پاسخ نداد. تراکنش در صف استعلام می‌ماند و خودکار دوباره تلاش می‌شود.', { tone: 'err' }) } setBusy('') }
  return (
    <Page title="مالی" module="finance" empty={{ title: 'هنوز تراکنشی ثبت نشده است.', desc: 'پرداخت‌ها، طلب از درگاه‌ها، بازگشت وجه‌ها و سود اینجا نمایش داده می‌شوند.' }}
      primary={unknown.length > 0 ? <Button variant="primary" onClick={() => nav(`/admin/finance?tab=txns&st=pay.unknown&fl=${encodeURIComponent('تراکنش‌های نامشخص')}`)}>رسیدگی به {fa(unknown.length)} تراکنش نامشخص</Button> : <Button variant="primary" onClick={() => setTab('receivables')}>طلب از سرویس‌ها</Button>}
      tabs={<Tabs value={tab} onChange={setTab} tabs={[{ id: 'dash', label: 'داشبورد' }, ...(canSecret() ? [{ id: 'profit', label: 'سود من' }] : []), { id: 'receivables', label: 'طلب از سرویس‌ها', count: late.length || undefined }, { id: 'paysales', label: 'فروش بر اساس روش پرداخت' }, { id: 'txns', label: 'تراکنش‌ها', count: unknown.length }, { id: 'refunds', label: 'بازگشت وجه و تأییدها', count: d.approvals.filter((a) => a.status === 'approval.pending' && a.amount > 0).length }, { id: 'gateways', label: 'درگاه‌ها و سرویس‌های اقساطی' }]} />}>
      {tab === 'dash' && <div className="space-y-4"><div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {canSecret() && <KPI label="سود خالص ۳۰ روز اخیر" value={compactToman(profit)} to="/admin/finance?tab=profit" delta={9.4} spark={[3, 4, 5, 5, 7, 8, 9]} />}
        <KPI label="طلب از درگاه‌ها و سرویس‌ها" hint="receivable" value={compactToman(owed)} note={late.length ? `${fa(late.length)} مورد دیرکرد` : 'بدون دیرکرد'} to="/admin/finance?tab=receivables" />
        <KPI label="بدهی کیف پول" value={compactToman(d.customers.reduce((a, c) => a + c.wallet, 0))} note="موجودی مشتریان نزد غنیمت" to="/admin/customers" />
        <KPI label="بازگشت وجه معوق" value={compactToman(d.returns.filter((r) => ['return.refunding', 'return.approved'].includes(r.status)).reduce((a, r) => a + r.amount, 0))} to="/admin/returns" /></div>
        <div className="grid gap-4 lg:grid-cols-2"><Card title="جریان نقدی ۱۴ روز آینده چطور است؟"><LineChart labels={['امروز', '۲', '۴', '۶', '۸', '۱۰', '۱۲', '۱۴']} series={[{ name: 'پیش‌بینی موجودی نقد', color: 'var(--brand)', data: [820, 760, 910, 880, 1040, 990, 1120, 1210] }]} /><p className="mt-2 text-11 text-t2">واحد: میلیون تومان · شامل سررسید طلب از سرویس‌ها · پیش‌بینی AI؛ اطمینان: متوسط</p></Card>
          <Card title="سهم روش‌های پرداخت از فروش" actions={<Button size="sm" variant="ghost" onClick={() => setTab('paysales')}>جزئیات</Button>}><Donut data={pays.filter((p) => p.share > 0).map((p, i) => ({ label: `${p.name}${p.family === 'bnpl' ? ' (اقساطی)' : ''}`, value: p.share, color: ['var(--brand)', 'var(--info)', 'var(--purple)', 'var(--warning)', 'var(--success)', 'var(--danger)'][i % 6] }))} center={<span>اقساطی<br />{pct(pays.filter((p) => p.family === 'bnpl').reduce((a, p) => a + p.share, 0))}</span>} /></Card></div></div>}
      {tab === 'profit' && !canSecret() && <Card><p className="p-4 text-13 text-t2">سود کل غنیمت جزو دادهٔ محرمانهٔ مدیر کل است.</p></Card>}
      {tab === 'profit' && canSecret() && <MyProfit />}
      {tab === 'receivables' && <Receivables />}
      {tab === 'paysales' && <PaySales />}
      {tab === 'txns' && <DataTable name="تراکنش‌ها" rows={d.txns} rowKey={(t) => t.id} search={(t) => `${t.id} ${t.ref} ${t.orderId} ${t.gateway}`} onRow={(t) => t.orderId && nav(`/admin/orders/${t.orderId}`)} empty={{ title: 'تراکنشی نیست.' }}
        cols={[{ key: 'ref', title: 'شمارهٔ پیگیری', render: (t) => <CopyId v={t.ref} /> }, { key: 'o', title: 'سفارش', render: (t) => t.orderId ? <span className="ltr font-mono text-12">{t.orderId}</span> : <Badge tone="warning">تراکنش بدون سفارش</Badge> }, { key: 'g', title: 'درگاه', hideMobile: true, render: (t) => { const p = d.providers.find((x) => x.name === t.gateway); return <span className="flex items-center gap-1.5"><BrandLogo name={t.gateway} size={18} fallback={false} />{t.gateway}{p?.family === 'bnpl' && <Badge tone="purple" dot={false}>اقساطی</Badge>}</span> }, sort: (t) => t.gateway }, { key: 'a', title: 'مبلغ', align: 'left', render: (t) => <Money v={t.amount} />, sort: (t) => t.amount, text: (t) => t.amount }, { key: 's', title: <>وضعیت<Hint k="unknown_txn" /></>, render: (t) => <StatusBadge s={t.status} />, sort: (t) => t.status }, { key: 'at', title: 'زمان', hideMobile: true, render: (t) => rel(t.at), sort: (t) => t.at }]}
        actions={(t) => [{ label: 'استعلام از درگاه', icon: <RefreshCw size={14} />, disabled: t.status !== 'pay.unknown' || busy === t.id, onClick: () => inquire(t.id) }, { label: 'مشاهدهٔ سفارش', icon: <ReceiptText size={14} />, disabled: !t.orderId, onClick: () => nav(`/admin/orders/${t.orderId}`) }]} />}
      {tab === 'refunds' && <RefundQueue />}
      {tab === 'refunds' && (d.approvals.length === 0 ? <Card><EmptyState title="بازگشت وجهی منتظر تأیید نیست." /></Card> : <Card title={<>صف تأیید دومرحله‌ای<Hint k="maker_checker" /></>} pad={false}><ul className="divide-y divide-line">{d.approvals.map((a) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"><div><p className="text-13 font-medium">{a.title}</p><p className="text-11 text-t2">{a.type} · درخواست از {a.by} · {rel(a.at)}</p></div><div className="flex items-center gap-2"><StatusBadge s={a.status} />{a.status === 'approval.pending' && <><Button size="sm" variant="primary" onClick={() => { mutate((x) => { x.approvals.find((y) => y.id === a.id)!.status = 'approval.approved' }, { action: 'تأیید درخواست', target: a.id }); toast('درخواست تأیید شد.') }}>تأیید</Button><Button size="sm" variant="danger" onClick={() => { mutate((x) => { x.approvals.find((y) => y.id === a.id)!.status = 'approval.rejected' }, { action: 'رد درخواست', target: a.id }); toast('درخواست رد شد.') }}>رد</Button></>}</div></li>)}</ul></Card>)}
      {tab === 'gateways' && <div className="space-y-6"><div><h2 className="mb-2 text-14 font-semibold">درگاه‌های نقدی</h2><Providers family="gateway" title="درگاه پرداخت" list={d.providers.filter((p) => p.family === 'gateway')} /></div><div><h2 className="mb-1 text-14 font-semibold">سرویس‌های اقساطی (مثل درگاه)</h2><p className="mb-2 text-12 text-t2">پرداخت موفق را اعلام می‌کنند و طبق دورهٔ قرارداد تسویه می‌کنند. کارمزد، دورهٔ تسویه، حساب مقصد و ترتیب نمایش هر سرویس اینجا تنظیم می‌شود.</p><Providers family="bnpl" title="سرویس اقساطی" list={d.providers.filter((p) => p.family === 'bnpl')} /></div></div>}
    </Page>
  )
}

// ───────── کانال‌های فروش ─────────
export function Channels() {
  const { d, product } = useLookup(); const nav = useNavigate(); const [tab, setTab] = useTab('overview')
  const ch = d.providers.filter((p) => p.family === 'channel').filter((p) => p.status !== 'prov.soon' || d.flags.showSoon); const tor = ch.find((c) => c.id === 'torob')!
  const errs = [['iPad Air 11 M2', 'تصویر اصلی ندارد', '/admin/catalog/p6'], ['Kindle Paperwhite', 'هنوز تأیید نشده است', '/admin/catalog?tab=partner']]
  const rank = d.units.filter((u) => u.status === 'unit.published').map((u, i) => ({ u, rank: [1, 2, 1, 4, 1, 3, 2][i % 7], cheapest: Math.round(u.price * [1, 0.985, 1, 0.94, 1, 0.97, 0.99][i % 7]) }))
  return (
    <Page title="کانال‌های فروش" module="channels" sub="یک موجودی مرکزی و قفل آنی بین همهٔ کانال‌ها؛ با فروش هر واحد، بلافاصله از فیدها خارج می‌شود."
      empty={{ title: 'هیچ کانالی وصل نیست.', desc: 'اولین کانال فروش را وصل کنید تا محصولات آنجا نمایش داده شوند.' }}
      primary={<Button variant="primary" onClick={async () => { try { await fakeCall(true); mutate(() => {}, { action: 'بازسازی فید کانال', target: tor.name, after: '۱۱ ارسال · ۹ پذیرفته · ۲ رد' }); toast('فید بازسازی شد: ۱۱ کالا ارسال، ۹ پذیرفته، ۲ رد.') } catch { toast(`${tor.name} پاسخ نداد. فید در پس‌زمینه دوباره ارسال می‌شود.`, { tone: 'err' }) } }}>بازسازی فید {tor.name}</Button>}
      tabs={<Tabs value={tab} onChange={setTab} tabs={[{ id: 'overview', label: 'نمای کلی' }, { id: 'feed', label: `فید ${tor.name}`, count: errs.length }, { id: 'rank', label: 'جایگاه قیمت ترب و ایمالز' }, { id: 'risk', label: 'ریسک فروش هم‌زمان' }]} />}>
      {tab === 'overview' && <div className="space-y-4"><SocialChannelStats /><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{ch.map((c) => <Card key={c.id}><div className="flex items-center justify-between"><b className="text-14">{c.name}</b><StatusBadge s={c.status} /></div>{c.status === 'prov.soon' ? <p className="mt-3 text-12 text-t2">اتصال، قواعد انتشار، نگاشت دسته، همگام‌سازی قیمت و موجودی، دریافت سفارش در همین فهرست سفارش‌ها، کارمزد و تسویه به‌زودی اضافه می‌شود.</p> : <div className="mt-3 grid grid-cols-2 gap-2 text-12">{[['سهم فروش', pct(c.share)], ['نرخ تبدیل', c.id === 'torob' ? '۲٫۶٪' : '۲٫۱٪'], ['کالای فعال', fa(c.id === 'torob' ? d.products.filter((p) => p.torob).length : d.products.length)], ['هزینهٔ کانال', c.id === 'torob' ? compactToman(41000000) : '—']].map(([l, v]) => <div key={l} className="rounded-md bg-neutral-bg p-2"><p className="text-11 text-t3">{l}</p><p className="tnum font-bold">{v}</p></div>)}</div>}</Card>)}</div></div>}
      {tab === 'feed' && <div className="space-y-4"><div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><KPI label="آخرین همگام‌سازی" value="۳ دقیقه پیش" /><KPI label="کالای پذیرفته‌شده" value={`${fa(9)} از ${fa(11)}`} /><KPI label="هزینه به ازای سفارش" value={toman(486000)} delta={-4.1} goodDown /><KPI label="اعتبار باقی‌مانده" value={compactToman(18500000)} note="با مصرف فعلی ۱۲ روز کافی است" /></div>
        <Card title="خطاهای فید" pad={false}><ul className="divide-y divide-line">{errs.map(([n, e, to]) => <li key={n} className="flex items-center justify-between gap-2 px-4 py-2.5 text-13"><span><b>{n}</b><span className="mr-2 text-12 text-danger">{e}</span></span><Button size="sm" onClick={() => nav(to)}>اصلاح در کالا</Button></li>)}</ul></Card>
        <Card title="قالب عنوان مخصوص کانال"><p className="ltr rounded-md bg-neutral-bg p-2 text-right font-mono text-12">{'{عنوان_محصول} | {وضعیت_کالا} گرید {گرید} | {رنگ}'}</p><p className="mt-2 text-12 text-t2">برای استوک و جعبه‌باز، وضعیت و گرید در عنوان می‌آید تا با کالای نو اشتباه نشود.</p></Card></div>}
      {tab === 'rank' && <PriceWatch />}
      {tab === 'risk' && <Card title="کالاهای در خطر فروش هم‌زمان"><ul className="space-y-2 text-13">{d.syncIssues.map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-warning-bg px-3 py-2 text-warning"><span>{s.product}: غنیمت {fa(s.ours)}، {s.source} {fa(s.theirs)}</span><Button size="sm" onClick={() => nav('/admin/warehouse?tab=sync')}>رسیدگی</Button></li>)}{d.syncIssues.length === 0 && <li className="text-t2">ریسکی شناسایی نشده است.</li>}</ul><p className="mt-3 text-12 text-t2">قانون رزرو: واحد از شروع پرداخت {fa(d.rules.find((r) => r.key === 'reserve_minutes')!.value)} دقیقه در همهٔ کانال‌ها قفل می‌شود.</p></Card>}
    </Page>
  )
}


/** شبیه‌ساز ثبت کد در پنل مشتری؛ پیام‌ها دقیقاً همان حالت‌های فیگماست (کد تخفیف › ثبت کد) */
function CodeTester() {
  const d = useDB(); const [code, setCode] = useState(''); const [cid, setCid] = useState(d.customers[0]?.id ?? ''); const [res, setRes] = useState<{ ok: boolean; title: string; desc: string } | null>(null)
  const test = () => {
    const c = d.codes.find((x) => x.id.toLowerCase() === code.trim().toLowerCase()); const cu = d.customers.find((x) => x.id === cid)
    if (!c || !c.active) return setRes({ ok: false, title: 'کد نامعتبر', desc: 'این کد تخفیف وجود ندارد یا فعال نیست.' })
    if (c.expires && new Date(c.expires).getTime() < Date.now()) return setRes({ ok: false, title: 'کد منقضی‌شده', desc: `مهلت استفاده از این کد ${new Date(c.expires).toLocaleDateString('fa-IR')} تمام شده است.` })
    if (c.limit > 0 && c.used >= c.limit) return setRes({ ok: false, title: 'ظرفیت کد تمام شده', desc: 'سقف استفادهٔ این کد پر شده است.' })
    if ((c.customerId && c.customerId !== cid) || (/اولین خرید/.test(c.cond) && (cu?.orders ?? 0) > 0)) return setRes({ ok: false, title: 'عدم شمول کاربر', desc: `این کد برای ${c.customerId ? 'مشتری دیگری صادر شده' : 'اولین خرید است و این مشتری قبلاً خرید کرده'}.` })
    if (d.orders.some((o) => o.customerId === cid && (o.tags ?? []).includes(`کد ${c.id}`))) return setRes({ ok: false, title: 'قبلاً ثبت یا استفاده‌شده', desc: 'این مشتری این کد را پیش‌تر استفاده کرده است.' })
    setRes({ ok: true, title: 'ثبت موفق', desc: `${c.value} · شرط: ${c.cond}${c.expires ? ` · تا ${new Date(c.expires).toLocaleDateString('fa-IR')}` : ''}` })
  }
  return <Card title="آزمایش کد برای یک مشتری" className="mb-4"><div className="flex flex-wrap items-end gap-2"><Field label="کد"><Input className="ltr w-44" value={code} onChange={(e) => { setCode(e.target.value); setRes(null) }} placeholder="WELCOME" /></Field><Field label="مشتری"><Select value={cid} onChange={(v) => { setCid(v); setRes(null) }} options={d.customers.map((c) => [c.id, c.name] as [string, string])} /></Field><Button onClick={test} disabled={!code.trim()}>بررسی</Button></div>
    {res && <p className={cx('mt-3 rounded-md px-3 py-2 text-13', res.ok ? 'bg-success-bg text-success' : 'bg-danger-bg text-danger')}><b>{res.title}:</b> {res.desc}</p>}
    <p className="mt-2 text-11 text-t3">همان پیامی که مشتری هنگام ثبت کد در پنل کاربری می‌بیند.</p></Card>
}
