// غنی‌یاب (ghaniyab.ghanimat.com): نسخهٔ موبایلی و جدا از پنل، با همان سامانهٔ طراحی و رنگ تأکید فیروزه‌ای
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, ArrowUpLeft, ReceiptText, Camera, Check, ChevronLeft, DoorOpen, History as HistoryIcon, Images, LayoutDashboard, Loader2, LogOut, Plane, RotateCcw, ScanSearch, Search, ShoppingBasket, Store, X } from 'lucide-react'
import { Avatar, Badge, Button, cx, Input } from '@/shared/ui/base'
import { toast } from '@/shared/ui/overlay'
import { ROLES, currentUser, fakeCall, getSession, setSession } from '@/shared/lib/store'
import { fa, rel } from '@/shared/lib/fa'
import { GY_SAMPLES, type GyScan } from '@/shared/data/ghaniyab'
import { analyze, recognize, shrinkPhoto, VERDICT } from './lib'
import { GyLogo } from './GyLogo'
import { gm, me, mToman, Thumb, uid, useGy } from './common'
import { Result } from './Result'
import { Cart, TripPage, Vendors } from './Manage'
import { Group } from './Group'
import { History } from './History'
import { Invoice } from './Invoice'
import { panelUrl } from './host'

export function Ghaniyab() {
  useSubdomainTitle()
  return (
    <div className="gy min-h-full bg-bg lg:flex">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <TopBar />
        <main className="mx-auto w-full max-w-[560px] px-3 pb-28 pt-3 lg:max-w-[820px] lg:px-6 lg:pb-12 lg:pt-5">
          <Routes>
            <Route index element={<ScanHome />} />
            <Route path="s/:id" element={<Result />} />
            <Route path="g/:group" element={<Group />} />
            <Route path="history" element={<History />} />
            <Route path="cart" element={<Cart />} />
            <Route path="invoice" element={<Invoice />} />
            <Route path="vendors" element={<Vendors />} />
            <Route path="trip" element={<TripPage />} />
            <Route path="*" element={<Navigate to="/ghaniyab" replace />} />
          </Routes>
        </main>
      </div>
      <BottomNav />
    </div>
  )
}

/** رفتن به پنل غنیمت و خروج از حساب؛ روی زیردامنه با نشانی کامل */
function useAccount() {
  const nav = useNavigate()
  const goPanel = (path = '/admin') => { const u = panelUrl(path); if (u) location.href = u; else nav(path) }
  const logout = () => { setSession({ userId: null, viewAs: null }); nav('/ghaniyab/login', { replace: true }) }
  // حساب اختصاصی غنی‌یاب به پنل غنیمت راه ندارد؛ دکمهٔ «پنل غنیمت» برایش نمایش داده نمی‌شود
  const s = getSession(); const u = currentUser(); const hasPanel = ROLES[s.viewAs ?? u?.role ?? '']?.face === 'full'
  return { goPanel, logout, hasPanel }
}

function useNavItems() {
  const { g, trip } = useGy()
  const toSend = g.scans.filter((s) => s.tripId === trip.id && s.decision === 'buy' && !s.sent).length
  return [
    { to: '/ghaniyab', end: true, icon: ScanSearch, label: 'استعلام' },
    { to: '/ghaniyab/history', icon: HistoryIcon, label: 'تاریخچه' },
    { to: '/ghaniyab/cart', icon: ShoppingBasket, label: 'خریدها', count: toSend },
    { to: '/ghaniyab/invoice', icon: ReceiptText, label: 'فاکتور' },
    { to: '/ghaniyab/vendors', icon: Store, label: 'فروشندگان' },
    { to: '/ghaniyab/trip', icon: Plane, label: 'سفر' },
  ]
}

/** نوار کناری دسکتاپ: غنی‌یاب روی صفحهٔ بزرگ هم پنل کامل و جدای خودش را دارد */
function Sidebar() {
  const { g, trip } = useGy(); const items = useNavItems(); const { goPanel, logout, hasPanel } = useAccount()
  const user = currentUser(); const v = g.vendors.find((x) => x.id === trip.activeVendor)
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-[#0b1030] text-white lg:flex" aria-label="منوی غنی‌یاب">
      <Link to="/ghaniyab" className="px-5 pb-4 pt-5"><GyLogo size={32} onDark sub="دستیار خرید غنیمت" /></Link>
      <nav className="space-y-0.5 px-3">
        {items.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => cx('flex h-10 items-center gap-2.5 rounded-md px-3 text-13 transition', isActive ? 'bg-white/10 font-bold text-white shadow-[inset_-3px_0_0_#00a99d]' : 'text-white/65 hover:bg-white/5 hover:text-white')}>
            <it.icon size={18} />{it.label}
            {!!it.count && <span className="tnum ms-auto min-w-5 rounded-full bg-[#00a99d] px-1.5 text-center text-11 leading-5 text-white">{fa(it.count)}</span>}
          </NavLink>
        ))}
      </nav>
      <Link to="/ghaniyab/trip" className="mx-3 mt-5 block rounded-lg bg-white/5 p-3 text-12 ring-1 ring-white/10 hover:bg-white/10">
        <span className="block text-11 text-white/50">سفر فعال</span>
        <span className="mt-0.5 block truncate font-bold">{trip.title}</span>
        <span className="mt-1 block text-white/70">{trip.city}، <span className="tnum">{fa(trip.rates[trip.currency])}</span> تومان هر {trip.currency}</span>
        <span className="mt-1 flex items-center gap-1 text-white/70"><Store size={12} />{v ? v.name : 'داخل فروشگاهی نیستید'}</span>
      </Link>
      <div className="mt-auto space-y-1 border-t border-white/10 p-3">
        {hasPanel && <button onClick={() => goPanel('/admin/inbound')} className="flex h-10 w-full items-center gap-2.5 rounded-md px-3 text-13 text-white/70 hover:bg-white/5 hover:text-white"><LayoutDashboard size={17} />پنل غنیمت<ArrowUpLeft size={14} className="ms-auto opacity-60" /></button>}
        <div className="flex items-center gap-2 rounded-md px-2 py-1.5">
          <Avatar name={user?.name ?? 'خریدار'} />
          <span className="min-w-0 flex-1 leading-4"><span className="block truncate text-12 font-bold">{user?.name}</span><span className="block text-11 text-white/50">{user ? ROLES[user.role]?.label : ''}</span></span>
          <button onClick={logout} title="خروج از حساب" aria-label="خروج از حساب" className="grid size-8 place-items-center rounded-md text-white/60 hover:bg-white/10 hover:text-white"><LogOut size={16} /></button>
        </div>
      </div>
    </aside>
  )
}

function TopBar() {
  const { g, trip } = useGy(); const { goPanel, logout, hasPanel } = useAccount()
  const [menu, setMenu] = useState(false)
  const user = currentUser()
  const v = g.vendors.find((x) => x.id === trip.activeVendor)
  const leave = () => gm((x) => { const t = x.ghaniyab.trips.find((y) => y.id === trip.id)!; const vis = t.visits.find((y) => y.vendorId === t.activeVendor && !y.out); if (vis) vis.out = new Date().toISOString(); t.activeVendor = undefined }, 'خروج از فروشگاه', v?.name, { vendorId: v?.id })
  return (
    <header className="sticky top-0 z-30 bg-[#0b1030] text-white shadow-[0_6px_20px_rgba(11,16,48,.25)] lg:shadow-none">
      <div className="mx-auto flex max-w-[560px] items-center justify-between gap-2 px-3 py-2.5 lg:max-w-[820px] lg:px-6">
        <div className="flex min-w-0 items-center gap-2">
          {/* بازگشت به همان صفحه‌ای از پنل که غنی‌یاب از آن باز شد؛ حساب «فقط غنی‌یاب» این دکمه را ندارد */}
          {hasPanel && <button onClick={() => goPanel(sessionStorage.getItem('gy-back') || '/admin')} aria-label="بازگشت به پنل غنیمت" title="بازگشت به پنل غنیمت" className="flex h-8 shrink-0 items-center gap-1 rounded-md bg-white/10 px-2 text-12 font-semibold hover:bg-white/20"><ArrowRight size={16} /><span className="hidden sm:inline">پنل غنیمت</span></button>}
          <Link to="/ghaniyab" aria-label="غنی‌یاب، صفحهٔ استعلام" className="lg:hidden"><GyLogo size={30} onDark sub="دستیار خرید غنیمت" /></Link>
          <span className="hidden text-13 text-white/60 lg:block">ghaniyab.ghanimat.com</span>
        </div>
        <div className="relative flex items-center gap-1.5">
          <Link to="/ghaniyab/trip" className="flex h-8 items-center gap-1 rounded-md bg-white/10 px-2 text-12 hover:bg-white/15"><Plane size={14} />{trip.city}، <span className="tnum">{fa(trip.rates[trip.currency])}</span> ت/{trip.currency}</Link>
          <button onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-label="حساب و پنل غنیمت" className="grid size-8 place-items-center rounded-full bg-[#00a99d] text-12 font-bold lg:hidden">{(user?.name ?? 'خ').trim()[0]}</button>
          {menu && <>
            <div className="fixed inset-0 z-0" aria-hidden onClick={() => setMenu(false)} />
            <div className="anim-pop absolute end-0 top-10 z-10 w-56 rounded-lg border border-line bg-surface p-1.5 text-13 text-t1 shadow-float">
              <div className="border-b border-line px-2.5 pb-2 pt-1"><div className="font-bold">{user?.name}</div><div className="text-11 text-t3">{user ? ROLES[user.role]?.label : ''}</div></div>
              {hasPanel && <button onClick={() => { setMenu(false); goPanel('/admin/inbound') }} className="mt-1 flex w-full items-center gap-2 rounded-md px-2.5 py-2 hover:bg-neutral-bg"><LayoutDashboard size={15} className="text-t2" />رفتن به پنل غنیمت</button>}
              <button onClick={() => { setMenu(false); logout() }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-danger hover:bg-danger-bg"><LogOut size={15} />خروج از حساب</button>
            </div>
          </>}
        </div>
      </div>
      <div className="mx-auto max-w-[560px] px-3 pb-2.5 lg:max-w-[820px] lg:px-6">
        {v ? (
          <div className="flex items-center justify-between gap-2 rounded-md bg-[#00a99d]/20 px-2.5 py-1.5 text-12 ring-1 ring-[#00a99d]/50">
            <span className="flex min-w-0 items-center gap-1.5"><Store size={14} className="shrink-0 text-[#5fe0d4]" /><span className="truncate">الان در <b>{v.name}</b>{v.place ? `، ${v.place}` : ''}</span></span>
            <button onClick={leave} className="flex shrink-0 items-center gap-1 rounded-sm bg-white/10 px-2 py-1 hover:bg-white/20"><DoorOpen size={13} />خروج از فروشگاه</button>
          </div>
        ) : (
          <Link to="/ghaniyab/vendors" className="flex items-center justify-between rounded-md bg-white/5 px-2.5 py-1.5 text-12 text-white/75 ring-1 ring-white/10 hover:bg-white/10"><span className="flex items-center gap-1.5"><Store size={14} />داخل فروشگاهی نیستید؛ قیمت‌ها بی‌فروشنده ثبت می‌شوند</span><span className="flex items-center text-[#5fe0d4]">انتخاب<ChevronLeft size={14} /></span></Link>
        )}
      </div>
    </header>
  )
}

function BottomNav() {
  const items = useNavItems()
  return (
    <nav aria-label="منوی غنی‌یاب" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-[560px] grid-cols-6">
        {items.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => cx('relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-11 font-medium', isActive ? 'text-brand' : 'text-t2')}>
            <it.icon size={21} />{it.label}
            {!!it.count && <span className="absolute top-1.5 start-[calc(50%+6px)] min-w-4 rounded-full bg-danger-solid px-1 text-center text-[10px] leading-4 text-white">{fa(it.count)}</span>}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

const STEPS = ['شناختن کالا و تنوع', 'ترب و ایمالز', 'سایر سایت‌های ایرانی در گوگل', 'آمازون، علی‌اکسپرس و نمایندگی‌ها', 'سابقهٔ غنیمت و محاسبهٔ سود']

function ScanHome() {
  const { g, trip } = useGy(); const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [photos, setPhotos] = useState<{ photo?: string; sample?: string }[]>([])
  const [text, setText] = useState(() => params.get('q') ?? '')
  useEffect(() => { const q = params.get('q'); if (q != null) { setText(q); setParams({}, { replace: true }) } }, [params, setParams])
  const searches = [...new Set((g.events ?? []).filter((e) => e.kind === 'search' && e.query).map((e) => e.query!.trim()))].slice(0, 6)
  const [busy, setBusy] = useState(-1)
  const cam = useRef<HTMLInputElement>(null); const gal = useRef<HTMLInputElement>(null)
  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return
    try { const out = await Promise.all([...files].slice(0, 8).map((f) => shrinkPhoto(f))); setPhotos((p) => [...p, ...out.map((photo) => ({ photo }))].slice(0, 8)) }
    catch (e) { toast((e as Error).message, { tone: 'err' }) }
  }
  const toggleSample = (key: string) => setPhotos((p) => p.some((x) => x.sample === key) ? p.filter((x) => x.sample !== key) : [...p, { sample: key }].slice(0, 8))
  const can = photos.length > 0 || text.trim().length >= 2
  const run = async () => {
    if (!can) return
    setBusy(0)
    try {
      for (let i = 0; i < STEPS.length; i++) { setBusy(i); await fakeCall(true, 260) }
    } catch { setBusy(-1); toast('سرویس جست‌وجو پاسخ نداد. اتصال اینترنت را بررسی کنید و دوباره بگردید.', { tone: 'err' }); return }
    const inputs = photos.length ? photos.map((p) => ({ ...p, text: photos.length === 1 ? text.trim() : '' })) : [{ text: text.trim() }]
    const group = inputs.length > 1 ? uid('grp') : undefined
    const made: GyScan[] = inputs.map((inp) => {
      const r = recognize(g.refs, inp)
      return { id: uid('gs'), at: new Date().toISOString(), by: me(), tripId: trip.id, ...inp, text: inp.text || undefined, refId: r.refId, confidence: r.confidence, guesses: r.guesses, v: r.v, cond: 'آکبند', vendorId: trip.activeVendor, qty: 1, decision: 'pending', group }
    })
    gm((x) => { x.ghaniyab.scans.unshift(...made) }, inputs.length > 1 ? 'استعلام دسته‌جمعی' : 'استعلام کالا', made.map((m) => g.refs.find((r) => r.id === m.refId)?.title ?? 'کالای ناشناخته').join('، '), { scanId: made.length === 1 ? made[0].id : undefined, scanIds: made.map((m) => m.id), query: text.trim() || undefined, photos: photos.length, vendorId: trip.activeVendor })
    setBusy(-1); setPhotos([]); setText('')
    nav(group ? `/ghaniyab/g/${group}` : `/ghaniyab/s/${made[0].id}`)
  }
  const recent = g.scans.filter((s) => s.tripId === trip.id).slice(0, 12)

  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-line bg-surface p-3.5 shadow-sm">
        <h1 className="text-16 font-bold">این کالا را بخریم؟</h1>
        <p className="mt-0.5 text-12 text-t2">عکس بگیرید، نام را بنویسید یا هر دو. چند عکس با هم، یعنی تحلیل دسته‌جمعی.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={() => cam.current?.click()} className="flex h-24 flex-col items-center justify-center gap-1.5 rounded-lg bg-brand-solid text-14 font-bold text-on-brand shadow-sm active:scale-[.98]"><Camera size={28} />عکس بگیرید</button>
          <button onClick={() => gal.current?.click()} className="flex h-24 flex-col items-center justify-center gap-1.5 rounded-lg border border-line bg-surface-2 text-14 font-bold text-t1 active:scale-[.98]"><Images size={26} className="text-brand" />از گالری (چند عکس)</button>
          <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
          <input ref={gal} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
        </div>
        {photos.length > 0 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {photos.map((p, i) => { const s = GY_SAMPLES.find((x) => x.key === p.sample); return (
              <div key={i} className="relative shrink-0">
                {p.photo || s?.image ? <img src={p.photo ?? s!.image} alt="" className="size-16 rounded-lg border border-line object-cover" /> : <div className="grid size-16 place-items-center rounded-lg border border-line bg-surface-2 px-1 text-center text-[10px] leading-3 text-t2">{s?.label}</div>}
                <button aria-label="حذف عکس" onClick={() => setPhotos((x) => x.filter((_, j) => j !== i))} className="absolute -top-1.5 -start-1.5 grid size-5 place-items-center rounded-full bg-t1 text-white"><X size={12} /></button>
              </div>) })}
          </div>
        )}
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); run() }}>
          <div className="relative flex-1"><Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-t3" /><Input value={text} onChange={(e) => setText(e.target.value)} placeholder={photos.length > 1 ? 'برای چند عکس، متن لازم نیست' : 'مدل کالا، مثلاً MX Master 3S گرافیتی'} className="h-11 w-full ps-9 text-14" disabled={photos.length > 1} /></div>
          <Button type="submit" variant="primary" size="lg" disabled={!can || busy >= 0} className="w-24">{busy >= 0 ? <Loader2 size={18} className="animate-spin" /> : 'بگرد'}</Button>
        </form>
        {searches.length > 0 && !text && photos.length === 0 && busy < 0 && (
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="flex shrink-0 items-center gap-1 text-11 text-t3"><RotateCcw size={12} />اخیر:</span>
            {searches.map((q) => <button key={q} type="button" onClick={() => setText(q)} className="ltr shrink-0 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-12 text-t2 hover:border-brand hover:text-brand">{q}</button>)}
            <Link to="/ghaniyab/history" className="shrink-0 text-12 text-brand">همه</Link>
          </div>
        )}
        {photos.length === 1 && <p className="mt-1.5 text-11 text-t3">اگر عکس کافی نبود، مدل یا ظرفیت را هم بنویسید تا تنوع دقیق پیدا شود.</p>}
        {busy >= 0 && (
          <ol className="mt-3 space-y-1 rounded-md bg-brand-tint p-2.5 text-12" aria-live="polite">
            {STEPS.map((s, i) => <li key={s} className={cx('flex items-center gap-1.5', i > busy && 'text-t3', i === busy && 'font-bold text-brand')}>{i < busy ? <Check size={13} className="text-success" /> : i === busy ? <Loader2 size={13} className="animate-spin" /> : <span className="size-[13px]" />}{s}</li>)}
          </ol>
        )}
      </section>

      <section className="rounded-lg border border-dashed border-line bg-surface p-3">
        <div className="mb-2 flex items-center justify-between"><h2 className="text-13 font-bold">عکس‌های نمونه برای آزمایش</h2><span className="text-11 text-t3">چند تا را انتخاب کنید = تحلیل دسته‌جمعی</span></div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {GY_SAMPLES.map((s) => { const on = photos.some((p) => p.sample === s.key); return (
            <button key={s.key} onClick={() => toggleSample(s.key)} aria-pressed={on} className={cx('flex w-20 shrink-0 flex-col items-center gap-1 rounded-lg border p-1.5 text-center text-[11px] leading-4 transition', on ? 'border-brand bg-brand-tint text-brand' : 'border-line text-t2')}>
              {s.image ? <img src={s.image} alt="" className="size-14 rounded-md object-cover" /> : <span className="grid size-14 place-items-center rounded-md bg-surface-2 text-[10px] font-bold text-t2">{g.refs.find((r) => r.id === s.refId)?.brand}</span>}
              {s.label}
            </button>) })}
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between px-1"><h2 className="text-13 font-bold">استعلام‌های این سفر</h2><Link to="/ghaniyab/cart" className="text-12 text-brand">خریدها</Link></div>
        {recent.length === 0 ? <p className="rounded-lg border border-line bg-surface p-4 text-center text-12 text-t2">هنوز استعلامی ثبت نشده. از اولین کالا عکس بگیرید.</p> : (
          <ul className="space-y-2">
            {recent.map((s) => <ScanRow key={s.id} s={s} />)}
          </ul>
        )}
      </section>
    </div>
  )
}

export function ScanRow({ s }: { s: GyScan }) {
  const { g, trip } = useGy()
  const ref = g.refs.find((r) => r.id === s.refId)
  const an = ref ? analyze(trip, ref, s) : null
  const vd = an ? VERDICT[an.verdict] : null
  const vendor = g.vendors.find((v) => v.id === s.vendorId)
  const dec = { buy: <Badge tone="success">خریدیم {fa(s.boughtQty ?? s.qty)}</Badge>, maybe: <Badge tone="warning">شاید</Badge>, skip: <Badge tone="neutral">نخریدیم</Badge>, pending: null }[s.decision]
  return (
    <li>
      <Link to={`/ghaniyab/s/${s.id}`} className="flex items-center gap-2.5 rounded-lg border border-line bg-surface p-2.5 active:bg-surface-2">
        <Thumb scan={s} ref={ref} size={48} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-13 font-bold">{ref?.title ?? s.manual?.name ?? 'کالا شناخته نشد'}{s.manual && <Badge tone="warning" dot={false}>دستی</Badge>}{s.suspect && <Badge tone="danger" dot={false}>مشکوک</Badge>}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-11 text-t2">{vendor?.name ?? 'بی‌فروشنده'}، {rel(s.at)}{s.sent && <Badge tone="info" dot={false}>در پنل</Badge>}</div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {dec ?? (vd && <Badge tone={vd.tone}>{vd.label}</Badge>)}
          {an && s.price ? <span className={cx('tnum text-12 font-bold', an.profit >= 0 ? 'text-success' : 'text-danger')}>{an.profit >= 0 ? '+' : ''}{mToman(an.profit)}</span> : <span className="text-11 text-t3">بی‌قیمت</span>}
        </div>
      </Link>
    </li>
  )
}

/** سنجاق شدن نشانی غنی‌یاب روی زیردامنه: ghaniyab.ghanimat.com مستقیم به همین بخش می‌رود */
export function useSubdomainTitle() {
  // پنجره‌ها و کشوها بیرون از ریشهٔ غنی‌یاب رندر می‌شوند؛ رنگ تأکید فیروزه‌ای باید به آن‌ها هم برسد
  useEffect(() => { document.body.classList.add('gy'); return () => document.body.classList.remove('gy') }, [])
  useEffect(() => {
    const t = document.title; document.title = 'غنی‌یاب، دستیار خرید غنیمت'
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]'); const was = icon?.href
    if (icon) { icon.type = 'image/svg+xml'; icon.href = './brand/ghaniyab-icon.svg' }
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]'); const color = meta?.content
    if (meta) meta.content = '#0b1030'
    return () => { document.title = t; if (icon && was) { icon.type = 'image/png'; icon.href = was } if (meta && color) meta.content = color }
  }, [])
}
