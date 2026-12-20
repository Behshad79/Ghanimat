import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight, ChevronsDownUp, ChevronsUpDown, Sparkles, WifiOff } from 'lucide-react'
import { CountUp } from './motion'
import { Button, Card, cx, setCardScope, EmptyState, ErrorState, NoAccess, SkeletonPage } from './base'
import { askCopilot, Hint } from './overlay'
import { Spark } from './charts'
import { isZero, kpiAnim, kpiIcon, kpiTone, TONE_CLS, type KpiTone } from './kpiMeta'
import { can, useSession } from '../lib/store'
import { fa, rel, signedPct } from '../lib/fa'
import { KpiDetail } from './kpiDetail'

/** قالب صفحه: عنوان و وضعیت → اقدام اصلی (فقط یکی) → محتوا. «منوی حالت‌ها» همین‌جا اعمال می‌شود (بخش ۱۸.۲). */
export function Page({ title, sub, badge, actions, primary, children, module, empty, back, tabs }: {
  title: ReactNode; sub?: ReactNode; badge?: ReactNode; actions?: ReactNode; primary?: ReactNode; children: ReactNode
  module?: string; empty?: { title: string; desc?: string; action?: ReactNode }; back?: string; tabs?: ReactNode
}) {
  const s = useSession()
  const nav = useNavigate(); const loc = useLocation()
  const denied = (module && !can(module, s)) || s.viewState === 'noaccess'
  const qs = new URLSearchParams(loc.search); const fromCard = qs.get('fl'); const hasSt = qs.has('st')
  setCardScope(`${loc.pathname}?${qs.get('tab') ?? ''}`)
  const [allOpen, setAllOpen] = useState(true)
  const head = useRef<HTMLElement>(null); const [stuck, setStuck] = useState(false)
  useEffect(() => { const main = head.current?.closest('main'); if (!main) return; const f = () => setStuck(main.scrollTop > 24); f(); main.addEventListener('scroll', f, { passive: true }); return () => main.removeEventListener('scroll', f) }, [])
  return (
    <div key={typeof title === 'string' ? title : undefined} className="page-enter mx-auto w-full max-w-[1600px] p-4 md:p-6">
      <header ref={head} className={cx('page-head -mx-4 mb-4 flex flex-wrap items-start justify-between gap-3 bg-bg/90 px-4 py-2 backdrop-blur md:-mx-6 md:px-6', stuck && 'stuck')}>
        <div className="min-w-0">
          {back && <button type="button" onClick={() => (loc.key !== 'default' ? nav(-1) : nav(back))} className="mb-2 inline-flex h-8 items-center gap-1 rounded-full border border-line bg-surface pl-3 pr-2 text-12 font-medium text-t1 transition-colors hover:border-brand/50 hover:text-brand"><ChevronRight size={15} />بازگشت</button>}
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-20 font-bold">{title}</h1>{badge}</div>
          {sub && <p className="mt-0.5 text-13 text-t2">{sub}</p>}
        </div>
        {!denied && <div className="no-print flex flex-wrap items-center gap-2">{actions}{primary}<button type="button" onClick={() => { const v = !allOpen; setAllOpen(v); window.dispatchEvent(new CustomEvent('gh-cards-all', { detail: v })) }} title={allOpen ? 'بستن همهٔ باکس‌ها' : 'باز کردن همهٔ باکس‌ها'} aria-label={allOpen ? 'بستن همهٔ باکس‌ها' : 'باز کردن همهٔ باکس‌ها'} className="grid size-9 place-items-center rounded-lg border border-line bg-surface text-t2 hover:border-brand/50 hover:text-brand">{allOpen ? <ChevronsDownUp size={16} /> : <ChevronsUpDown size={16} />}</button></div>}
      </header>
      {s.viewState === 'offline' && (
        <div role="status" className="mb-3 flex items-center gap-2 rounded-md bg-warning-bg px-3 py-2 text-12 text-warning"><WifiOff size={14} />اتصال اینترنت قطع است. تغییرها روی همین دستگاه نگه داشته می‌شود و با برگشت اتصال ارسال می‌شود.</div>
      )}
      {!denied && tabs && <div className="mb-4">{tabs}</div>}
      {!denied && fromCard && !hasSt && <div className="no-print mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand/30 bg-brand-tint/40 px-3 py-2 text-12" role="status"><span className="flex-1">نمای فیلترشده برای <b className="text-brand">{fromCard}</b></span><Button size="sm" variant="ghost" onClick={() => (loc.key !== 'default' ? nav(-1) : nav('/admin'))}>بازگشت</Button><Button size="sm" onClick={() => nav(loc.pathname, { replace: true })}>نمایش همهٔ این بخش</Button></div>}
      {denied ? <Card><NoAccess what={typeof title === 'string' ? `«${title}»` : 'این صفحه'} /></Card>
        : s.viewState === 'loading' ? <SkeletonPage />
        : s.viewState === 'error' ? <Card><ErrorState mascot /></Card>
        : s.viewState === 'empty' ? <Card><EmptyState mascot="box" mascotSize={112} {...(empty ?? { title: `${typeof title === 'string' ? `«${title}»` : 'این بخش'} هنوز داده‌ای ندارد.`, desc: 'با ثبت اولین مورد، اینجا پر می‌شود. اگر انتظار داده داشتید، بازهٔ زمانی یا فیلترها را بررسی کنید.' })} /></Card>
        : children}
    </div>
  )
}

/** کارت شاخص: آیکون در دایرهٔ رنگی، مقدار (با شمارش متحرک)، قرص تغییر، Sparkline، «چرا تغییر کرد؟» و پیکان رفتن به جزئیات */
/** کارت شاخص: آیکون معنادار و رنگ لحن خودکار از عنوان؛ شاخص‌های هشدار با مقدار غیرصفر اولویت بصری می‌گیرند */
export function KPI({ label, value, full, delta, spark, hint, note, to, goodDown, icon, featured, num, fmt, tone, priority }: { label: string; value?: ReactNode; full?: string; delta?: number; spark?: number[]; hint?: string; note?: string; to?: string; goodDown?: boolean; icon?: ReactNode; featured?: boolean; num?: number; fmt?: (n: number) => string; tone?: KpiTone; priority?: boolean }) {
  const t: KpiTone = tone ?? kpiTone(label); const zero = num === 0 || isZero(value)
  const urgent = !featured && (priority ?? ((t === 'danger' || t === 'warning') && !zero))
  const calm = !featured && (t === 'danger' || t === 'warning') && zero
  const T = TONE_CLS[calm ? 'success' : t]
  const nav = useNavigate()
  // قانون طراحی غنیمت: هر روند کاهشی قرمز و هر روند افزایشی سبز است، مستقل از اینکه کاهش آن شاخص خوب باشد یا بد (goodDown فقط معنا را در راهنما نگه می‌دارد)
  const good = delta === undefined ? true : delta >= 0; void goodDown
  // قانون: هر کارت شاخص یک CTA است؛ با «to» به صفحهٔ منبع می‌رود، بدون آن جزئیات منبع و روش محاسبه باز می‌شود
  const [info, setInfo] = useState(false)
  // هر کارت به صفحهٔ جزئیات می‌رود: «to» دقیق (با تب یا فیلتر) مستقیم؛ بقیه به صفحهٔ ریز موارد همان عدد
  const go = () => {
    const here = window.location.hash.replace(/^#/, '') || window.location.pathname
    if (/^\/(partner|simple)/.test(here)) return to ? nav(to) : setInfo(true)
    if (to && to.includes('?')) return nav(/[?&]fl=/.test(to) ? to : `${to}&fl=${encodeURIComponent(label)}`)
    const v = typeof value === 'string' ? value : num !== undefined && fmt ? fmt(num) : ''
    nav(`/admin/insight/${encodeURIComponent(label)}?from=${encodeURIComponent(here)}${v ? `&v=${encodeURIComponent(v)}` : ''}${to ? `&to=${encodeURIComponent(to)}` : ''}`)
  }
  return (<>
    <div data-kpi role="link" tabIndex={0} onClick={go} onKeyDown={(e) => e.key === 'Enter' && go()}
      className={cx('group relative overflow-hidden rounded-2xl border p-4 text-right', featured ? 'border-transparent bg-brand-solid text-white' : urgent ? cx(T.ring, 'bg-linear-to-bl to-surface to-60%', T.wash) : 'border-line bg-surface', 'lift cursor-pointer', !featured && 'hover:border-brand/40')}>
      {featured && <span className="pointer-events-none absolute -top-12 -left-12 size-36 rounded-full bg-white/10" />}
      <span aria-hidden className={cx('kpi-mark pointer-events-none absolute -bottom-5 -left-4 opacity-[0.07] transition-transform duration-700 group-hover:-translate-y-1 group-hover:rotate-[-8deg]', featured ? 'text-white opacity-[0.12]' : T.text)}>{kpiIcon(label, 96)}</span>
      {urgent && <span aria-hidden className={cx('absolute inset-y-3 right-0 w-1 rounded-l-full', t === 'danger' ? 'bg-danger' : 'bg-warning')} />}
      <div className="relative flex items-start justify-between gap-2">
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 sm:flex-nowrap"><span className={cx('kpi-ico grid size-9 shrink-0 place-items-center rounded-xl', kpiAnim(label), featured ? 'bg-white/15 text-white' : T.bubble)}>{icon ?? kpiIcon(label)}</span><span title={label} className={cx('line-clamp-2 min-w-0 basis-full text-13 leading-5 font-medium sm:basis-auto', featured ? 'text-white/90' : urgent ? 'text-t1' : 'text-t2')}>{label}</span>{hint && !featured && <Hint k={hint} />}</span>
        <span className="flex items-center gap-1">
          <button title="چرا تغییر کرد؟" onClick={(e) => { e.stopPropagation(); askCopilot(`چرا «${label}» تغییر کرد؟`) }} className={cx('hidden opacity-0 sm:inline transition-opacity group-hover:opacity-100', featured ? 'text-white/80' : 'text-t3 hover:text-brand')}><Sparkles size={13} /></button>
          <button aria-label={`این عدد از کجا آمده؟ ${label}`} title="این عدد از کجا آمده؟" onClick={(e) => { e.stopPropagation(); setInfo(true) }} className={cx('grid size-6 place-items-center rounded-full text-11 font-bold', featured ? 'text-white/80 hover:bg-white/15' : 'text-t3 hover:bg-neutral-bg hover:text-brand')}>؟</button>
          {<span className={cx('hidden size-7 place-items-center rounded-full border transition-colors sm:grid', featured ? 'border-white/30 text-white' : 'border-line text-t2 group-hover:border-brand group-hover:text-brand')}><ArrowUpLeft size={14} /></span>}
        </span>
      </div>
      <div className="relative mt-3 flex items-center justify-between gap-2"><p className={cx('tnum min-w-0 truncate font-bold whitespace-nowrap leading-tight', String(typeof value === 'string' ? value : fmt && num !== undefined ? fmt(num) : '').length > 14 ? 'text-16 sm:text-20' : 'text-18 sm:text-24', urgent && t === 'danger' && 'text-danger')} title={full ?? (typeof value === 'string' ? value : undefined)}>{num !== undefined && fmt ? <CountUp value={num} format={fmt} /> : value}</p>{urgent && <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap', t === 'danger' ? 'bg-danger-solid text-white' : 'bg-warning-bg text-warning')}>{t === 'danger' ? 'نیاز به اقدام' : 'پیگیری'}</span>}</div>
      <div className="relative mt-2 flex min-h-7 items-end justify-between gap-2">
        {delta !== undefined ? (
          <span className={cx('tnum inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-11 font-medium', featured ? (good ? 'bg-white/15 text-white' : 'bg-[#b3261e] text-white') : good ? 'bg-success-bg text-success' : 'bg-danger-bg text-danger')}>
            {delta >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownLeft size={12} />}{signedPct(delta)}<span className={cx('mr-1 hidden font-normal sm:inline', featured ? 'text-white/85' : '')}>نسبت به دورهٔ قبل</span>
          </span>
        ) : note ? <span className={cx('text-11', featured ? 'text-white/85' : 'text-t2')}>{note}</span> : <span />}
        {spark && <Spark data={spark} w={64} h={24} color={featured ? '#ffffff' : good ? 'var(--success)' : 'var(--danger)'} />}
      </div>
      {note && delta !== undefined && <p className={cx('relative mt-1 text-11 leading-4', featured ? 'text-white/85' : 'text-t2')}>{note}</p>}
    </div>
    <KpiDetail open={info} onClose={() => setInfo(false)} label={label} value={num !== undefined && fmt ? fmt(num) : value} delta={delta} spark={spark} note={note} to={to} />
  </>)
}

export type TL = { at: string; who?: string; text: ReactNode; tone?: 'ok' | 'warn' | 'err' | 'ai' }
export const Timeline = ({ items }: { items: TL[] }) => (
  <ol className="relative space-y-3 border-r border-line pr-4">
    {items.map((t, i) => (
      <li key={i} className="relative">
        <span className={cx('absolute top-1.5 -right-[21px] size-2.5 rounded-full ring-2 ring-surface', t.tone === 'err' ? 'bg-danger' : t.tone === 'warn' ? 'bg-warning' : t.tone === 'ai' ? 'bg-brand' : t.tone === 'ok' ? 'bg-success' : 'bg-t3')} />
        <p className="text-13">{t.text}</p>
        <p className="text-11 text-t3">{t.who && `${t.who} · `}{rel(t.at)}</p>
      </li>
    ))}
  </ol>
)
export const Stepper = ({ steps, current }: { steps: string[]; current: number }) => (
  <ol className="flex items-center overflow-x-auto">
    {steps.map((s, i) => (
      <li key={s} className="flex shrink-0 items-center">
        <span className={cx('grid size-6 place-items-center rounded-full text-11 font-semibold', i < current ? 'bg-success-solid text-white' : i === current ? 'bg-brand-solid text-white' : 'bg-neutral-bg text-t3')}>{i < current ? <Check size={13} /> : i + 1}</span>
        <span className={cx('mx-2 text-12', i === current ? 'font-semibold text-t1' : 'text-t2')}>{s}</span>
        {i < steps.length - 1 && <span className={cx('ml-2 h-px w-6', i < current ? 'bg-success' : 'bg-line')} />}
      </li>
    ))}
  </ol>
)
/** ردیف «نیازمند اقدام»: همیشه بالای داشبورد */
export function ActionChips({ items }: { items: { label: string; count: number; to: string; tone?: 'danger' | 'warning' }[] }) {
  const nav = useNavigate()
  const live = items.filter((i) => i.count > 0)
  if (!live.length) return <div className="rounded-lg border border-line bg-success-bg px-4 py-3 text-13 text-success">همه‌چیز انجام شده است. کار معوقی ندارید.</div>
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {live.map((i) => (
        <button key={i.label} onClick={() => nav(i.to)} className="flex shrink-0 items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-right hover:border-brand">
          <span className={cx('tnum grid h-7 min-w-7 place-items-center rounded-md px-1 text-13 font-bold', i.tone === 'danger' ? 'bg-danger-bg text-danger' : 'bg-warning-bg text-warning')}>{i.count.toLocaleString('fa-IR')}</span>
          <span className="text-12 font-medium">{i.label}</span>
        </button>
      ))}
    </div>
  )
}
export function AISummary({ lines, source }: { lines: string[]; source: string }) {
  const [open, setOpen] = useState(true)
  return (
    <Card className="border-brand/30 bg-brand-tint/40" title={<span className="flex items-center gap-1.5 text-brand"><Sparkles size={14} />خلاصهٔ امروز با AI</span>} actions={<Button size="sm" variant="ghost" onClick={() => setOpen(!open)}>{open ? 'بستن' : 'نمایش'}</Button>}>
      {open && <><ul className="list-disc space-y-1 pr-4 text-13 leading-6">{lines.map((l) => <li key={l}>{l}</li>)}</ul><p className="mt-2 text-11 text-t3">منبع: {source} · اطمینان: متوسط · پیشنهاد AI؛ بازبینی نشده</p></>}
    </Card>
  )
}

/** بیرون رفتن یک بخش از دید (بالای ناحیهٔ اسکرول): برای نشان دادن نوار چسبان وقتی خلاصهٔ بالای صفحه دیگر دیده نمی‌شود */
export function useScrolledPast<T extends HTMLElement>() {
  const ref = useRef<T>(null); const [past, setPast] = useState(false)
  useEffect(() => { const el = ref.current; if (!el) return; const io = new IntersectionObserver(([e]) => setPast(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0)), { root: el.closest('main'), threshold: 0 }); io.observe(el); return () => io.disconnect() }, [])
  return [ref, past] as const
}
/** نوار چسبان پایین صفحه‌های مرحله‌دار: مرحلهٔ فعلی، پیشرفت و اقدام بعدی بدون اسکرول در دسترس می‌ماند. باید آخرین فرزند صفحه باشد. */
export function StickyStepBar({ show = true, at, total, label, children }: { show?: boolean; at: number; total: number; label: ReactNode; children?: ReactNode }) {
  if (!show) return null
  const done = Math.min(total, at + 1)
  return (
    <div role="region" aria-label="مرحله و اقدام بعدی" className="no-print page-enter sticky bottom-0 z-20 -mx-4 mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-surface/95 px-4 py-2.5 shadow-[0_-10px_24px_-18px_rgba(0,0,0,.45)] backdrop-blur md:-mx-6 md:px-6 pl-20 md:pl-40">
      <div className="min-w-0 flex-1">
        <p className="truncate text-12"><b>مرحلهٔ {fa(done)} از {fa(total)}</b><span className="text-t2"> · </span>{label}</p>
        <div className="mt-1.5 h-1 w-full max-w-64 overflow-hidden rounded-full bg-neutral-bg"><div className="h-full rounded-full bg-brand-solid transition-all duration-300" style={{ width: `${(done / total) * 100}%` }} /></div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}
