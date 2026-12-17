import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, BarChart3, CalendarClock, CheckCircle2, ChevronDown, Clock, Coins, FileSpreadsheet, FileText, Handshake, Home, LogOut, Package, ReceiptText, ShieldCheck, ShoppingBag, Sparkles, Wallet } from 'lucide-react'
import { DemoBar } from '../admin/shell/Shell'
import { ProductImg } from '../admin/pages/_shared'
import { Badge, Button, Card, cx, EmptyState, Segmented, Select } from '@/shared/ui/base'
import { Modal, toast } from '@/shared/ui/overlay'
import { Columns } from '@/shared/ui/charts'
import { JDateInput } from '@/shared/ui/jdate'
import { currentUser, setSession, useDB, useSession } from '@/shared/lib/store'
import { fa, jdate, jday, num, toman } from '@/shared/lib/fa'
import type { DB } from '@/shared/data/seed'
import { dealOf, myAccount, mySales, specDiff, stockOf, supplierProducts, type MySale, type PortalReq } from '@/shared/data/portal'
import { CYCLE, dayNum, dk, DUE, Head, inDays, Stat, sum, T, units, type Tab } from './ui'
import { Stats } from './Stats'
import { Products } from './Products'
import { moneySheets, payState, productsSheet, reqsSheet, salesSheet, save } from './export'

type Period = 'today' | 'yesterday' | '7' | '30' | 'all' | 'day' | 'range'
const REQ_ST: Record<PortalReq['status'], [string, 'warning' | 'success' | 'danger' | 'neutral']> = { pending: ['در انتظار تأیید غنیمت', 'warning'], approved: ['تأیید و اعمال شد', 'success'], applied: ['اعمال شد', 'success'], rejected: ['رد شد', 'danger'] }
const KIND: Record<PortalReq['kind'], string> = { price: 'قیمت', desc: 'توضیحات', specs: 'مشخصات فنی' }

/**
 * پرتال اختصاصی شریک تأمین‌کننده. همه‌چیز از روی شناسهٔ شریک فیلتر می‌شود:
 * کالاهای خودش، فروش همان کالاها، سهم سود، طلب و پرداختی‌ها. نام مشتری، کالای دیگر، فروش دیگر و هزینه‌های غنیمت اینجا نیست.
 */
export function Supplier() {
  const d = useDB(); const s = useSession(); const nav = useNavigate(); const me = currentUser()!
  const P = d.stock.parties.find((p) => p.id === s.partnerId && p.portal) ?? d.stock.parties.find((p) => p.userId === me.id) ?? d.stock.parties.find((p) => p.portal)
  const [tab, setTab] = useState<Tab>('home'); const [pickDay, setPickDay] = useState<string | null>(null); const [exp, setExp] = useState(false)
  if (!P) return <div className="grid h-full place-items-center p-6"><EmptyState title="پرتالی برای این حساب تعریف نشده است." desc="با مدیر حساب خود در غنیمت تماس بگیرید." /></div>
  const ro = !!s.viewAs
  const reqs = (d.stock.portalReqs ?? []).filter((r) => r.party === P.id)
  const pending = reqs.filter((r) => r.status === 'pending').length
  const tabs: [Tab, string, typeof Home, number?][] = [['home', 'خلاصه', Home], ['stats', 'آمار فروش', BarChart3], ['products', 'کالاهای من', Package], ['sales', 'فروش', ReceiptText], ['money', 'حساب و پرداخت', Wallet], ['reqs', 'درخواست‌های ویرایش', FileText, pending]]
  const go = (t: Tab) => { setTab(t); document.getElementById('sp-main')?.scrollTo({ top: 0 }) }
  const out = () => { setSession({ userId: null, viewAs: null, partnerId: undefined }); nav('/login') }
  return (
    <div className="flex h-full flex-col bg-bg">
      <DemoBar />
      {ro && <div className="flex min-h-8 shrink-0 flex-wrap items-center justify-center gap-x-3 bg-warning-bg px-3 py-1 text-center text-12 text-warning">نمایش پرتال «{P.name}» دقیقاً همان‌طور که خودش می‌بیند؛ فقط مشاهده.<button className="font-semibold underline" onClick={() => { setSession({ viewAs: null, partnerId: undefined }); setTimeout(() => nav('/admin/ownership?tab=setup'), 0) }}>بازگشت به پنل</button></div>}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-3 sm:px-4">
        <span className="flex min-w-0 items-center gap-2.5"><img src="./brand/logo-full.png" alt="غنیمت" className="h-8 shrink-0 rounded-sm bg-white p-0.5" /><span className="h-6 w-px shrink-0 bg-line" /><span className="truncate text-13 font-semibold">پرتال شرکا</span></span>
        <span className="flex shrink-0 items-center gap-1.5 text-12 sm:gap-2">
          <Button size="sm" icon={<FileSpreadsheet size={14} />} onClick={() => setExp(true)} aria-label="خروجی اکسل"><span className="hidden sm:inline">خروجی اکسل</span></Button>
          <span className="flex items-center gap-1.5 rounded-full border border-line py-0.5 pl-1 pr-2.5"><span className="size-2 rounded-full" style={{ background: P.color }} /><b className="max-w-24 truncate">{P.name}</b></span>
          <button type="button" aria-label="خروج از پرتال" title="خروج" onClick={out} disabled={ro} className="grid size-9 place-items-center rounded-lg text-t2 hover:bg-neutral-bg disabled:opacity-40"><LogOut size={16} /></button>
        </span>
      </header>
      <div className="no-print flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-surface px-3 py-2 md:hidden">
        {tabs.map(([id, l, Icon, n]) => <button key={id} onClick={() => go(id)} className={cx('flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-12 transition-colors', tab === id ? 'bg-brand-solid font-semibold text-white shadow-sm' : 'bg-neutral-bg text-t2')}><Icon size={14} />{l}{!!n && <span className={cx('tnum rounded-full px-1.5 text-11', tab === id ? 'bg-white/25' : 'bg-warning-bg text-warning')}>{fa(n)}</span>}</button>)}
      </div>
      <div className="flex min-h-0 flex-1">
        <nav className="hidden w-60 shrink-0 space-y-1 border-l border-line bg-surface p-3 md:block">
          {tabs.map(([id, l, Icon, n]) => <button key={id} onClick={() => go(id)} className={cx('group flex h-10 w-full items-center gap-2 rounded-xl px-3 text-13 transition-all', tab === id ? 'bg-brand-solid font-semibold text-white shadow-sm' : 'text-t2 hover:bg-neutral-bg hover:text-t1')}><Icon size={17} className={cx('transition-transform', tab !== id && 'group-hover:scale-110')} /><span className="flex-1 text-right">{l}</span>{!!n && <span className={cx('tnum rounded-full px-1.5 text-11', tab === id ? 'bg-white/25' : 'bg-warning-bg text-warning')}>{fa(n)}</span>}</button>)}
          <div className="!mt-6 rounded-xl bg-neutral-bg p-3 text-11 leading-6 text-t2"><p className="mb-1 flex items-center gap-1 font-semibold text-t1"><ShieldCheck size={13} className="text-success" />حریم دادهٔ شما</p>در این پرتال فقط کالا، فروش و حساب خود شما نمایش داده می‌شود و اطلاعات خریداران محفوظ است.</div>
        </nav>
        <main id="sp-main" className="w-full min-w-0 flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6">
          <div key={tab} className="anim-fade mx-auto max-w-6xl space-y-4">
            {tab === 'home' && <Overview d={d} party={P.id} onDay={(k) => { setPickDay(k); go('sales') }} go={go} />}
            {tab === 'stats' && <Stats d={d} party={P.id} />}
            {tab === 'products' && <Products d={d} party={P.id} ro={ro} />}
            {tab === 'sales' && <Sales d={d} party={P.id} initDay={pickDay} key={pickDay ?? 'all'} />}
            {tab === 'money' && <Money d={d} party={P.id} />}
            {tab === 'reqs' && <Requests d={d} reqs={reqs} />}
          </div>
        </main>
      </div>
      {exp && <ExportAll d={d} party={P.id} reqs={reqs} onClose={() => setExp(false)} />}
    </div>
  )
}

/** خروجی اکسل یک‌جا: هر بخشی که شریک بخواهد، در برگه‌های جدا */
function ExportAll({ d, party, reqs, onClose }: { d: DB; party: string; reqs: PortalReq[]; onClose: () => void }) {
  const all = useMemo(() => mySales(d, party), [d, party]); const P = d.stock.parties.find((p) => p.id === party)!
  const [pick, setPick] = useState({ products: true, sales: true, money: true, reqs: false })
  const [per, setPer] = useState<'7' | '30' | '90' | 'all' | 'range'>('30'); const [from, setFrom] = useState(dk(Date.now() - 30 * 864e5)); const [to, setTo] = useState(dk(Date.now()))
  const L = all.filter((r) => (per === 'all' ? true : per === 'range' ? dk(r.x.at) >= from && dk(r.x.at) <= to : Date.now() - +new Date(r.x.at) < +per * 864e5))
  const label = per === 'all' ? 'از ابتدا' : per === 'range' ? `از ${jday(from)} تا ${jday(to)}` : `${fa(per)} روز اخیر`
  const items: [keyof typeof pick, string, string][] = [['products', 'کالاها', 'قیمت، قیمت خرید، سهم هر عدد، موجودی، فروش و پیوند صفحه'], ['sales', 'فروش', `ریز فروش‌ها با سهم سود و وضعیت پرداخت · ${fa(L.length)} ردیف`], ['money', 'حساب و پرداخت', 'پرداختی‌ها و زمان‌بندی پرداخت‌های آینده'], ['reqs', 'درخواست‌های ویرایش', `${fa(reqs.length)} درخواست`]]
  const none = !Object.values(pick).some(Boolean)
  const run = () => {
    save(`گزارش-${P.name}`, [...(pick.products ? [productsSheet(d, party, all)] : []), ...(pick.sales ? [salesSheet(d, party, L, [`بازه: ${label}`])] : []), ...(pick.money ? moneySheets(d, party) : []), ...(pick.reqs ? [reqsSheet(d, reqs)] : [])])
    toast('فایل اکسل آماده شد.'); onClose()
  }
  return <Modal open onClose={onClose} title={<span className="flex items-center gap-2"><FileSpreadsheet size={17} className="text-success" />خروجی اکسل</span>} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" icon={<FileSpreadsheet size={14} />} disabled={none} onClick={run}>دریافت فایل</Button></>}>
    <div className="space-y-3">
      <p className="text-12 text-t2">هر بخش در یک برگهٔ جدا می‌آید؛ جدول‌ها راست‌به‌چپ، با فیلتر ستون‌ها و سطر جمع.</p>
      <ul className="space-y-2">{items.map(([k, l, h]) => <li key={k}><label className={cx('flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors', pick[k] ? 'border-brand bg-brand-tint/50' : 'border-line hover:bg-neutral-bg')}><input type="checkbox" className="mt-1 size-4 accent-[var(--brand-solid)]" checked={pick[k]} onChange={(e) => setPick({ ...pick, [k]: e.target.checked })} /><span><span className="block text-13 font-semibold">{l}</span><span className="text-11 text-t2">{h}</span></span></label></li>)}</ul>
      {pick.sales && <div className="space-y-2 rounded-xl bg-neutral-bg p-3"><p className="text-12 font-medium">بازهٔ فروش</p><div className="max-w-full overflow-x-auto"><Segmented size="sm" value={per} onChange={setPer} options={[['7', '۷ روز'], ['30', '۳۰ روز'], ['90', '۹۰ روز'], ['all', 'همه'], ['range', 'از تاریخ تا تاریخ']]} /></div>
        {per === 'range' && <div className="grid grid-cols-2 gap-2"><JDateInput aria-label="از تاریخ" value={from} onChange={(e) => setFrom(e.target.value || from)} /><JDateInput aria-label="تا تاریخ" value={to} onChange={(e) => setTo(e.target.value || to)} /></div>}</div>}
    </div>
  </Modal>
}

function Overview({ d, party, onDay, go }: { d: DB; party: string; onDay: (k: string) => void; go: (t: Tab) => void }) {
  const P = d.stock.parties.find((p) => p.id === party)!
  const sales = useMemo(() => mySales(d, party), [d, party]); const acc = useMemo(() => myAccount(d, party), [d, party])
  const prods = supplierProducts(d, party); const deal = dealOf(d, party)
  const today = dk(Date.now()); const tday = sales.filter((r) => dk(r.x.at) === today)
  const w = inDays(sales, 7); const pw = inDays(sales, 7, 1)
  const days = Array.from({ length: 14 }, (_, i) => { const t = Date.now() - (13 - i) * 864e5; const k = dk(t); const L = sales.filter((r) => dk(r.x.at) === k); return { k, label: dayNum.format(new Date(t)), value: units(L), sub: L.length ? toman(sum(L, (r) => r.gross)) : 'بدون فروش' } })
  const R = d.stock.rules ?? { discount: 'shared', fee: 'shared' }
  const lots = d.stock.lots.filter((l) => l.owner === party && l.qty > 0)
  const expired = lots.filter((l) => l.expiry && +new Date(l.expiry) <= Date.now())
  const soon = lots.filter((l) => l.expiry && +new Date(l.expiry) > Date.now() && +new Date(l.expiry) - Date.now() < 90 * 864e5)
  const low = prods.filter((p) => stockOf(d, party, p.id) <= 3)
  const title = (pid: string) => d.products.find((p) => p.id === pid)?.title ?? pid
  const daysLeft = (iso: string) => Math.ceil((+new Date(iso) - Date.now()) / 864e5)
  const top = prods.map((p) => ({ p, n: units(inDays(sales.filter((r) => r.x.productId === p.id), 30)) })).sort((a, b) => b.n - a.n)[0]
  const delta = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null)
  const wd = delta(units(w), units(pw))
  return <>
    <section className="anim-pop relative overflow-hidden rounded-3xl p-5 text-white shadow-float sm:p-6" style={{ background: 'linear-gradient(125deg, var(--brand-solid) 0%, color-mix(in srgb, var(--brand-solid) 72%, #10123d) 100%)' }}>
      <span aria-hidden className="pointer-events-none absolute -left-16 -top-20 size-64 rounded-full bg-white/10" /><span aria-hidden className="pointer-events-none absolute -bottom-24 left-24 size-52 rounded-full bg-white/5" />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-12 text-white/80"><Sparkles size={13} />{jday(Date.now())} · آخرین ورود {P.portal?.lastLogin ? jdate(P.portal.lastLogin) : '—'}</p>
          <h1 className="mt-1 text-22 font-bold">سلام {P.name}</h1>
          <p className="mt-1 max-w-lg text-13 leading-7 text-white/85">{units(w) ? <>در ۷ روز اخیر <b>{fa(units(w))} عدد</b> از کالاهای شما فروخته شد{wd !== null && <> ({wd >= 0 ? `${fa(wd)}٪ بیشتر` : `${fa(-wd)}٪ کمتر`} از هفتهٔ قبل)</>}{top?.n ? <>؛ پرفروش‌ترین کالای ماه «{top.p.title}» است.</> : '.'}</> : 'در ۷ روز اخیر فروشی ثبت نشده است.'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => go('stats')} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3 text-13 font-semibold text-brand transition-transform hover:-translate-y-0.5"><BarChart3 size={15} />آمار کامل</button>
          <button type="button" onClick={() => go('products')} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/15 px-3 text-13 font-medium text-white ring-1 ring-white/25 transition-colors hover:bg-white/25"><Package size={15} />کالاهای من</button>
        </div>
      </div>
    </section>
    <div className="stagger grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
      <Stat icon={<ShoppingBag size={16} />} label="فروش امروز" value={`${fa(units(tday))} عدد`} note={tday.length ? toman(sum(tday, (r) => r.gross)) : 'هنوز فروشی ثبت نشده'} />
      <Stat icon={<Coins size={16} />} label="سهم سود شما امروز" value={T(sum(tday, (r) => r.mine))} note={`${fa(100 - deal.ourPct)}٪ از سود هر فروش`} />
      <Stat icon={<Wallet size={16} />} tone={acc.payable > 0 ? 'success' : undefined} label="طلب شما از غنیمت" value={T(acc.total)} note={acc.payable > 0 ? `قابل پرداخت: ${toman(acc.payable)}` : 'فعلاً مبلغی سررسید نشده'} />
      <Stat icon={<Package size={16} />} label="موجودی شما روی سایت" value={`${fa(prods.reduce((a, p) => a + stockOf(d, party, p.id), 0))} عدد`} note={`${fa(prods.length)} کالا`} />
    </div>
    {(expired.length > 0 || soon.length > 0 || low.length > 0) && <Card title={<span className="flex items-center gap-1.5"><AlertTriangle size={15} className="text-warning" />نیاز به توجه</span>}>
      <ul className="space-y-2 text-13">
        {expired.map((l) => <li key={l.id} className="rounded-lg bg-danger-bg px-3 py-2 text-danger">{fa(l.qty)} عدد «{title(l.productId)}» (سری <span className="ltr font-mono">{l.batch}</span>) منقضی شده و از فروش خارج است. برای جمع‌آوری یا جایگزینی هماهنگ کنید.</li>)}
        {soon.map((l) => <li key={l.id} className="rounded-lg bg-warning-bg px-3 py-2 text-warning">{fa(l.qty)} عدد «{title(l.productId)}» (سری <span className="ltr font-mono">{l.batch}</span>) تا {fa(daysLeft(l.expiry!))} روز دیگر منقضی می‌شود.</li>)}
        {low.map((p) => <li key={p.id} className="rounded-lg bg-neutral-bg px-3 py-2">موجودی «{p.title}» به {fa(stockOf(d, party, p.id))} عدد رسیده است؛ برای ارسال محمولهٔ تازه هماهنگ کنید.</li>)}
      </ul>
    </Card>}
    <Card title={<span className="flex items-center gap-1.5"><ReceiptText size={15} className="text-brand" />فروش ۱۴ روز اخیر</span>} actions={<Button size="sm" variant="ghost" onClick={() => go('stats')}>آمار بیشتر<ArrowLeft size={13} /></Button>}>
      <p className="-mt-1 mb-3 text-12 text-t2">تعداد فروخته‌شده در هر روز؛ روی هر روز بزنید تا جزئیات همان روز را ببینید.</p>
      {days.some((x) => x.value) ? <Columns data={days} h={180} fmt={(n) => `${fa(n)} عدد`} onPick={(i) => onDay(days[i].k)} /> : <EmptyState title="در ۱۴ روز اخیر فروشی ثبت نشده است." />}
    </Card>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title={<span className="flex items-center gap-1.5"><Handshake size={15} className="text-brand" />قرارداد شما با غنیمت</span>}>
        {deal.model === 'profit_share' ? <>
          <div className="mb-3 flex h-3 overflow-hidden rounded-full"><span className="bar-grow-x h-full" style={{ width: `${100 - deal.ourPct}%`, background: P.color }} /><span className="h-full flex-1 bg-brand-solid" /></div>
          <div className="mb-3 flex justify-between text-12"><span><b className="tnum">{fa(100 - deal.ourPct)}٪</b> سهم شما</span><span><b className="tnum">{fa(deal.ourPct)}٪</b> سهم غنیمت</span></div>
        </> : <p className="mb-3 text-13">{deal.model === 'fixed_price' ? 'قیمت توافقی ثابت: مبلغ خرید هر عدد به شما پرداخت می‌شود.' : `کمیسیون غنیمت: ${fa(deal.ourPct)}٪ از مبلغ فروش.`}</p>}
        <ul className="space-y-1.5 text-12 leading-6 text-t2">
          <li className="flex gap-2"><CheckCircle2 size={14} className="mt-1 shrink-0 text-success" />قیمت خریدی که برای هر محموله ثبت شده، کامل به شما برمی‌گردد و سود فروش (قیمت فروش منهای قیمت خرید) طبق درصد بالا تقسیم می‌شود.</li>
          <li className="flex gap-2"><CheckCircle2 size={14} className="mt-1 shrink-0 text-success" />{R.fee === 'shared' ? 'کارمزد درگاه و اقساط پیش از تقسیم از سود کم می‌شود.' : 'کارمزد درگاه و اقساط با غنیمت است.'} {R.discount === 'shared' ? 'تخفیف‌ها هم پیش از تقسیم کم می‌شوند.' : 'تخفیف‌ها با غنیمت است.'}</li>
          <li className="flex gap-2"><CalendarClock size={14} className="mt-1 shrink-0 text-brand" />تسویه {CYCLE[P.payout?.cycle ?? 'weekly']} است؛ پول هر فروش بعد از رسیدن به حساب غنیمت و {fa(P.payout?.holdDays ?? 0)} روز مهلت مرجوعی قابل پرداخت می‌شود.</li>
        </ul>
      </Card>
      <Card title={<span className="flex items-center gap-1.5"><Clock size={15} className="text-brand" />آخرین فروش‌ها</span>} actions={<Button size="sm" variant="ghost" onClick={() => go('sales')}>همهٔ فروش‌ها<ArrowLeft size={13} /></Button>}>
        {sales.length ? <ul className="stagger divide-y divide-line">{sales.slice(0, 5).map((r) => <li key={r.x.id} className="flex items-center gap-3 py-2"><ProductImg pid={r.x.productId} size={40} rounded="rounded-xl" /><div className="min-w-0 flex-1"><p className="truncate text-13">{title(r.x.productId)}</p><p className="text-11 text-t3">{jdate(r.x.at)} · {fa(r.x.qty)} عدد</p></div><div className="text-left"><p className="tnum text-13 font-semibold">{num(r.payout)}</p><p className="text-11 text-success">سهم سود {num(r.mine)}</p></div></li>)}</ul> : <EmptyState title="هنوز فروشی ثبت نشده است." />}
      </Card>
    </div>
  </>
}

function Sales({ d, party, initDay }: { d: DB; party: string; initDay: string | null }) {
  const all = useMemo(() => mySales(d, party), [d, party]); const deal = dealOf(d, party)
  const [per, setPer] = useState<Period>(initDay ? 'day' : '30'); const [day, setDay] = useState(initDay ?? dk(Date.now()))
  const [from, setFrom] = useState(dk(Date.now() - 30 * 864e5)); const [to, setTo] = useState(dk(Date.now()))
  const [pid, setPid] = useState(''); const [pay, setPay] = useState<'all' | 'payable' | 'wait'>('all'); const [sort, setSort] = useState('new'); const [open, setOpen] = useState<string | null>(null)
  const prods = supplierProducts(d, party)
  const now = Date.now(); const today = dk(now); const yest = dk(now - 864e5)
  const inP = (at: string) => per === 'today' ? dk(at) === today : per === 'yesterday' ? dk(at) === yest : per === 'day' ? dk(at) === day : per === 'range' ? dk(at) >= from && dk(at) <= to : per === 'all' ? true : now - +new Date(at) < +per * 864e5
  const L = all.filter((r) => inP(r.x.at) && (!pid || r.x.productId === pid) && (pay === 'all' || (pay === 'payable') === (payState(r, party) === 'payable')))
    .sort((a, b) => (sort === 'old' ? a.x.at.localeCompare(b.x.at) : sort === 'amount' ? b.payout - a.payout : b.x.at.localeCompare(a.x.at)))
  const S = (f: (r: MySale) => number) => sum(L, f)
  const title = (id: string) => d.products.find((p) => p.id === id)?.title ?? id
  const byP = prods.map((p) => ({ p, n: units(L.filter((r) => r.x.productId === p.id)) })).filter((x) => x.n)
  const label = per === 'day' ? jday(day) : per === 'range' ? `${jday(from)} تا ${jday(to)}` : { today: 'امروز', yesterday: 'دیروز', '7': '۷ روز اخیر', '30': '۳۰ روز اخیر', all: 'از ابتدا' }[per]
  const filters = [`بازه: ${label}`, ...(pid ? [`کالا: ${title(pid)}`] : []), ...(pay !== 'all' ? [`وضعیت پرداخت: ${pay === 'payable' ? 'قابل پرداخت' : 'در انتظار'}`] : [])]
  const exp = () => { save(`فروش-${label}`, [salesSheet(d, party, L, filters)]); toast('فایل اکسل فروش آماده شد.') }
  const dirty = pid || pay !== 'all' || sort !== 'new'
  return <>
    <Head icon={<ReceiptText size={20} />} title="فروش" sub="هر فروش از کالاهای شما، با سهم سود و مبلغی که به شما تعلق می‌گیرد" actions={<Button size="sm" icon={<FileSpreadsheet size={14} />} disabled={!L.length} onClick={exp}>خروجی اکسل</Button>} />
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="max-w-full overflow-x-auto"><Segmented size="sm" value={per} onChange={setPer} options={[['today', 'امروز'], ['yesterday', 'دیروز'], ['7', '۷ روز'], ['30', '۳۰ روز'], ['all', 'همه'], ['day', 'روز مشخص'], ['range', 'از تا']]} /></div>
        {per === 'day' && <div className="w-44"><JDateInput aria-label="انتخاب روز" value={day} onChange={(e) => setDay(e.target.value || today)} /></div>}
        {per === 'range' && <div className="flex items-center gap-1.5 text-12"><div className="w-40"><JDateInput aria-label="از تاریخ" value={from} onChange={(e) => setFrom(e.target.value || from)} /></div>تا<div className="w-40"><JDateInput aria-label="تا تاریخ" value={to} onChange={(e) => setTo(e.target.value || to)} /></div></div>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-60"><Select value={pid} onChange={setPid} options={[['', 'همهٔ کالاها'], ...prods.map((p) => [p.id, p.title] as [string, string])]} /></div>
        <Segmented size="sm" value={pay} onChange={setPay} options={[['all', 'همهٔ وضعیت‌ها'], ['payable', 'قابل پرداخت'], ['wait', 'در انتظار']]} />
        <div className="w-40"><Select value={sort} onChange={setSort} options={[['new', 'جدیدترین'], ['old', 'قدیمی‌ترین'], ['amount', 'بیشترین مبلغ']]} /></div>
        {dirty && <Button size="sm" variant="ghost" onClick={() => { setPid(''); setPay('all'); setSort('new') }}>پاک کردن فیلترها</Button>}
      </div>
    </div>
    <div className="stagger grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
      <Stat icon={<ShoppingBag size={16} />} label={`فروخته‌شده · ${label}`} value={`${fa(S((r) => r.x.qty))} عدد`} note={`${fa(L.length)} فروش`} />
      <Stat icon={<Coins size={16} />} label="مبلغ فروش" value={T(S((r) => r.gross))} note={S((r) => r.ded) ? `کسورات ${toman(S((r) => r.ded))}` : undefined} />
      <Stat tone="brand" icon={<Sparkles size={16} />} label={`سهم سود شما (${fa(100 - deal.ourPct)}٪)`} value={T(S((r) => r.mine))} note={`سهم غنیمت ${toman(S((r) => r.ours))}`} />
      <Stat icon={<Wallet size={16} />} label="مبلغ متعلق به شما" value={T(S((r) => r.payout))} note="قیمت خرید + سهم سود" />
    </div>
    {byP.length > 0 && <div className="flex flex-wrap gap-1.5">{byP.map(({ p, n }) => <button key={p.id} type="button" onClick={() => setPid(pid === p.id ? '' : p.id)} className={cx('flex items-center gap-1.5 rounded-full py-0.5 pl-3 pr-0.5 text-12 ring-1 transition-colors', pid === p.id ? 'bg-brand-tint ring-brand' : 'bg-surface ring-line hover:ring-brand/50')}><ProductImg pid={p.id} size={22} rounded="rounded-full" />{p.title}: <b className="tnum">{fa(n)} عدد</b></button>)}</div>}
    <Card pad={false}>
      {L.length === 0 ? <div className="p-4"><EmptyState title={`${label} فروشی با این فیلتر ثبت نشده است.`} desc="بازه یا فیلتر دیگری را انتخاب کنید." /></div> : <ul className="divide-y divide-line">{L.map((r) => { const o = open === r.x.id; const due = r.due.filter((t) => t.to === party); const st = payState(r, party)
        return <li key={r.x.id}>
          <button type="button" onClick={() => setOpen(o ? null : r.x.id)} aria-expanded={o} className="flex w-full items-center gap-3 px-3 py-2.5 text-right transition-colors hover:bg-neutral-bg sm:px-4">
            <ProductImg pid={r.x.productId} size={42} rounded="rounded-xl" />
            <div className="min-w-0 flex-1"><p className="truncate text-13 font-medium">{title(r.x.productId)}</p><p className="text-11 text-t3">{jdate(r.x.at)} · {fa(Math.abs(r.x.qty))} عدد × {num(r.x.price)}{r.x.qty < 0 && ' · برگشتی'}</p></div>
            <div className="shrink-0 text-left"><p className="tnum text-13 font-semibold">{num(r.payout)}</p><p className={cx('text-11', st === 'payable' ? 'text-success' : 'text-t3')}>{DUE[st]}</p></div>
            <ChevronDown size={15} className={cx('shrink-0 text-t3 transition-transform', o && 'rotate-180')} />
          </button>
          {o && <div className="anim-fade bg-neutral-bg/60 px-3 pb-3 pt-1 sm:px-4"><dl className="grid gap-x-6 text-12 sm:grid-cols-2">
            {([['مبلغ فروش', r.gross], ['کسورات (کارمزد پرداخت و تخفیف)', -r.ded], ['قیمت خرید شما', -r.costT], ['سود قابل تقسیم', r.profit, true], [`سهم شما (${fa(100 - deal.ourPct)}٪)`, r.mine, true], [`سهم غنیمت (${fa(deal.ourPct)}٪)`, r.ours], ...(r.handling ? [['هزینهٔ ارسال از انبار', -r.handling]] : []), ['مبلغ متعلق به شما', r.payout, true]] as [string, number, boolean?][]).map(([k, n, b]) => <div key={k} className="flex justify-between border-b border-line/70 py-1.5"><dt className="text-t2">{k}</dt><dd className={cx('tnum', b && 'font-semibold')}>{n < 0 ? '−' : ''}{num(Math.abs(n))}</dd></div>)}
          </dl>
          {due.length > 0 && <div className="mt-2 text-11 text-t2"><p className="mb-1 flex items-center gap-1 font-semibold text-t1"><Clock size={12} />زمان پرداخت این مبلغ</p>{due.map((t, i) => <p key={i} className="flex justify-between gap-2 py-0.5"><span>{t.at ? jday(t.at) : 'پس از تحویل به مشتری'} · {DUE[t.state]}</span><span className="tnum">{num(t.amount)}</span></p>)}</div>}</div>}
        </li> })}</ul>}
    </Card>
  </>
}

function Money({ d, party }: { d: DB; party: string }) {
  const P = d.stock.parties.find((p) => p.id === party)!; const acc = useMemo(() => myAccount(d, party), [d, party])
  const laterSum = acc.later.reduce((a, l) => a + l.amount, 0)
  const exp = () => { save(`صورت‌حساب-${P.name}`, moneySheets(d, party)); toast('صورت‌حساب اکسل آماده شد.') }
  return <>
    <Head icon={<Wallet size={20} />} title="حساب و پرداخت" sub="طلب شما، زمان پرداخت‌های آینده و پرداخت‌هایی که غنیمت انجام داده است" actions={<Button size="sm" icon={<FileSpreadsheet size={14} />} onClick={exp}>صورت‌حساب اکسل</Button>} />
    <div className="stagger grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
      <Stat tone="brand" icon={<Wallet size={16} />} label="طلب کل شما" value={T(acc.total)} note="همهٔ فروش‌ها منهای پرداخت‌شده" />
      <Stat icon={<CheckCircle2 size={16} />} label="قابل پرداخت در تسویهٔ بعدی" value={T(Math.max(0, acc.payable))} tone={acc.payable > 0 ? 'success' : undefined} note={CYCLE[P.payout?.cycle ?? 'weekly']} />
      <Stat icon={<CalendarClock size={16} />} tone="warning" label="در راه (بعداً قابل پرداخت)" value={T(laterSum)} note={acc.later[0] ? `نزدیک‌ترین: ${acc.later[0].at.includes('-') ? jday(acc.later[0].at) : acc.later[0].at}` : 'موردی نیست'} />
      <Stat icon={<Coins size={16} />} label="پرداخت‌شده تا امروز" value={T(acc.paidSum)} note={`${fa(acc.paid.length)} پرداخت`} />
    </div>
    {acc.payable < 0 && <p className="rounded-lg bg-warning-bg px-3 py-2 text-12 text-warning">بخشی از پرداخت‌های قبلی پیش از سررسید انجام شده است؛ از فروش‌های بعدی کسر می‌شود.</p>}
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title={<span className="flex items-center gap-1.5"><CalendarClock size={15} className="text-brand" />زمان‌بندی پرداخت‌های آینده</span>}>
        <p className="-mt-1 mb-2 text-12 leading-6 text-t2">پول هر فروش وقتی قابل پرداخت می‌شود که به حساب غنیمت رسیده باشد و مهلت مرجوعی تمام شده باشد.</p>
        {acc.later.length ? <ol className="relative space-y-3 border-r-2 border-line pr-4">{acc.later.map((l) => <li key={l.at} className="relative"><span className="absolute -right-[23px] top-1.5 size-3 rounded-full border-2 border-surface bg-brand-solid" /><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-13 font-medium">{l.at.includes('-') ? jday(l.at) : l.at}</p><p className="text-11 leading-5 text-t3">{l.why}</p></div><p className="tnum shrink-0 text-13 font-semibold">{num(l.amount)}</p></div></li>)}</ol> : <EmptyState title="پرداخت در راهی نیست." />}
      </Card>
      <Card title={<span className="flex items-center gap-1.5"><Coins size={15} className="text-brand" />پرداختی‌ها</span>}>
        {acc.paid.length ? <ul className="divide-y divide-line">{acc.paid.map((t) => <li key={t.id} className="flex items-start justify-between gap-3 py-2"><div className="min-w-0"><p className="text-13 font-medium">{t.sign > 0 ? 'پرداخت غنیمت به شما' : 'پرداخت شما به غنیمت'}{t.note && <span className="text-t2"> · {t.note}</span>}</p><p className="text-11 text-t3">{jdate(t.at)} · پیگیری <span className="ltr font-mono">{fa(t.ref)}</span></p></div><p className={cx('tnum shrink-0 text-13 font-semibold', t.sign > 0 ? 'text-success' : 'text-danger')}>{t.sign > 0 ? '+' : '−'}{num(t.amount)}</p></li>)}</ul> : <EmptyState title="هنوز پرداختی ثبت نشده است." />}
      </Card>
    </div>
  </>
}

function Requests({ d, reqs }: { d: DB; reqs: PortalReq[] }) {
  const title = (id: string) => d.products.find((p) => p.id === id)?.title ?? id
  const [f, setF] = useState<'all' | PortalReq['status']>('all')
  const L = reqs.filter((r) => f === 'all' || r.status === f || (f === 'applied' && r.status === 'approved'))
  return <>
    <Head icon={<FileText size={20} />} title="درخواست‌های ویرایش" sub="تغییرهایی که در قیمت، توضیحات یا مشخصات کالاهایتان ثبت کرده‌اید و نتیجهٔ هرکدام"
      actions={<Button size="sm" icon={<FileSpreadsheet size={14} />} disabled={!L.length} onClick={() => { save('درخواست‌های-ویرایش', [reqsSheet(d, L)]); toast('فایل اکسل آماده شد.') }}>خروجی اکسل</Button>} />
    <Segmented size="sm" value={f} onChange={setF} options={[['all', 'همه'], ['pending', 'در انتظار'], ['applied', 'اعمال‌شده'], ['rejected', 'ردشده']]} />
    <Card pad={false}>{L.length === 0 ? <div className="p-4"><EmptyState title="درخواستی در این فهرست نیست." desc="از «کالاهای من» می‌توانید قیمت، توضیحات یا مشخصات را ویرایش کنید." /></div> : <ul className="divide-y divide-line">{L.map((r) => { const [l, tone] = REQ_ST[r.status]; return <li key={r.id} className="flex gap-3 px-3 py-3 sm:px-4">
      <ProductImg pid={r.productId} size={40} rounded="rounded-xl" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2"><span className="text-13 font-medium">{KIND[r.kind]} · {title(r.productId)}</span><Badge tone={tone}>{l}</Badge><span className="flex-1" /><span className="text-11 text-t3">{jdate(r.at)}</span></div>
        {r.kind === 'price' ? <p className="tnum text-12">{num(r.before.price ?? 0)} ← <b>{num(r.after.price ?? 0)}</b> تومان</p>
          : r.kind === 'specs' ? <ul className="space-y-0.5 text-12">{specDiff(r.before.specs, r.after.specs).map((x) => <li key={x.k} className="flex flex-wrap gap-1"><span className="text-t2">{x.k}:</span>{x.kind === 'add' ? <b className="text-success">+ {x.to}</b> : x.kind === 'del' ? <s className="text-danger">{x.from}</s> : <><s className="text-t3">{x.from}</s> ← <b>{x.to}</b></>}</li>)}</ul>
          : <p className="line-clamp-2 text-12 text-t2">{r.after.short}</p>}
        {r.note && <p className="text-11 text-t3">توضیح شما: {r.note}</p>}
        {r.status === 'rejected' && r.why && <p className="rounded-md bg-danger-bg px-2 py-1 text-11 text-danger">دلیل غنیمت: {r.why}</p>}
      </div>
    </li> })}</ul>}</Card>
  </>
}
