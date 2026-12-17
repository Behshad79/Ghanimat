import { useState } from 'react'
import { ArrowUpRight, Boxes, ChevronDown, Copy, ExternalLink, Eye, ListChecks, Package, PackageOpen, Pencil, Plus, Search, Star, Tag, Trash2 } from 'lucide-react'
import { Badge, Button, cx, EmptyState, Field, Input, Segmented, Select, Textarea } from '@/shared/ui/base'
import { Modal, toast } from '@/shared/ui/overlay'
import { MoneyInput } from '@/shared/ui/money'
import { mutate, notify } from '@/shared/lib/store'
import { fa, jday, num, toman } from '@/shared/lib/fa'
import type { DB, Product } from '@/shared/data/seed'
import { applyDesc, applyPrice, costOf, dealOf, floorOf, mySales, PERM_LABEL, priceOf, stockOf, supplierProducts, type PortalReq } from '@/shared/data/portal'
import { ProductImg, storeUrl } from '../admin/pages/_shared'
import { Head, units } from './ui'

type Kind = PortalReq['kind']
const KIND_LABEL: Record<Kind, string> = { price: 'قیمت', desc: 'توضیحات', specs: 'مشخصات فنی' }
const feats = (p: Product) => (p.keyFeatures ?? '').split(/\s*·\s*|\n/).map((x) => x.trim()).filter(Boolean)

/** کالاهای شریک: جست‌وجو، فیلتر وضعیت، مرتب‌سازی و صفحهٔ هر کالا همان‌طور که مشتری در غنیمت می‌بیند */
export function Products({ d, party, ro }: { d: DB; party: string; ro: boolean }) {
  const P = d.stock.parties.find((p) => p.id === party)!; const cfg = P.portal
  const sales = mySales(d, party)
  const [q, setQ] = useState(''); const [f, setF] = useState<'all' | 'live' | 'out' | 'pending'>('all'); const [sort, setSort] = useState('sold')
  const [page, setPage] = useState<string | null>(null); const [edit, setEdit] = useState<{ p: Product; kind: Kind } | null>(null)
  const reqs = (d.stock.portalReqs ?? []).filter((r) => r.party === party && r.status === 'pending')
  const rows = supplierProducts(d, party).map((p) => ({ p, st: stockOf(d, party, p.id), sold: units(sales.filter((r) => r.x.productId === p.id)), pr: reqs.filter((r) => r.productId === p.id) }))
  const n = { all: rows.length, live: rows.filter((r) => r.st > 0 && r.p.status === 'product.published').length, out: rows.filter((r) => r.st <= 0).length, pending: rows.filter((r) => r.pr.length).length }
  const L = rows.filter((r) => (f === 'all' || (f === 'live' ? r.st > 0 && r.p.status === 'product.published' : f === 'out' ? r.st <= 0 : r.pr.length > 0)) && (!q.trim() || `${r.p.title} ${r.p.en} ${r.p.brand} ${r.p.code ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => (sort === 'stock' ? b.st - a.st : sort === 'name' ? a.p.title.localeCompare(b.p.title, 'fa') : b.sold - a.sold))
  const open = (p: Product, kind: Kind) => setEdit({ p, kind })
  const cur = page ? d.products.find((p) => p.id === page) : undefined
  return <>
    <Head icon={<Package size={20} />} title="کالاهای من" sub="کالاهای شما روی سایت غنیمت، با قیمت، موجودی، فروش و صفحهٔ هر کالا"
      actions={<p className="flex flex-wrap gap-1.5 text-11"><Badge dot={false}>قیمت: {PERM_LABEL[cfg?.price ?? 'none']}</Badge><Badge dot={false}>توضیحات: {PERM_LABEL[cfg?.desc ?? 'none']}</Badge><Badge dot={false}>مشخصات: {(cfg?.specs ?? 'none') === 'none' ? 'بسته' : 'با تأیید غنیمت'}</Badge></p>} />
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative w-full sm:w-72"><Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-t3" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجوی نام، برند یا کد کالا" aria-label="جست‌وجوی کالا" className="pr-9" /></label>
      <div className="max-w-full overflow-x-auto"><Segmented size="sm" value={f} onChange={setF} options={[['all', `همه ${fa(n.all)}`], ['live', `روی سایت ${fa(n.live)}`], ['out', `ناموجود ${fa(n.out)}`], ['pending', `در انتظار تأیید ${fa(n.pending)}`]]} /></div>
      <div className="w-44"><Select value={sort} onChange={setSort} options={[['sold', 'پرفروش‌ترین'], ['stock', 'بیشترین موجودی'], ['name', 'نام کالا']]} /></div>
    </div>
    {rows.length === 0 ? <EmptyState icon={<PackageOpen size={22} />} title="هنوز کالایی از شما روی سایت نیست." desc="پس از ثبت اولین محمولهٔ شما، کالاها اینجا نمایش داده می‌شوند." />
      : L.length === 0 ? <EmptyState icon={<Search size={22} />} title="کالایی با این فیلتر پیدا نشد." action={<Button size="sm" onClick={() => { setQ(''); setF('all') }}>پاک کردن فیلترها</Button>} />
      : <div className="stagger grid gap-3 md:grid-cols-2">{L.map(({ p, st, sold, pr }) => <ProductCard key={p.id} d={d} party={party} p={p} st={st} sold={sold} pr={pr} ro={ro} onPage={() => setPage(p.id)} onEdit={open} />)}</div>}
    {cur && <ProductPage d={d} party={party} p={cur} ro={ro} onClose={() => setPage(null)} onEdit={open} />}
    {edit?.kind === 'price' && <PriceEdit d={d} party={party} p={edit.p} onClose={() => setEdit(null)} />}
    {edit?.kind === 'desc' && <DescEdit d={d} party={party} p={edit.p} onClose={() => setEdit(null)} />}
    {edit?.kind === 'specs' && <SpecsEdit d={d} party={party} p={edit.p} onClose={() => setEdit(null)} />}
  </>
}

function permOf(d: DB, party: string, kind: Kind) { const c = d.stock.parties.find((x) => x.id === party)?.portal; return kind === 'specs' ? ((c?.specs ?? 'none') === 'none' ? 'none' : 'approve') : c?.[kind] ?? 'none' }

function EditBtn({ d, party, p, kind, ro, onEdit, compact }: { d: DB; party: string; p: Product; kind: Kind; ro: boolean; onEdit: (p: Product, k: Kind) => void; compact?: boolean }) {
  const perm = permOf(d, party, kind); const label = `ویرایش ${KIND_LABEL[kind]}`; const icon = kind === 'price' ? <Tag size={13} /> : kind === 'specs' ? <ListChecks size={13} /> : <Pencil size={13} />
  if (perm === 'none') return <Button size="sm" variant="ghost" icon={icon} disabled title="این دسترسی برای حساب شما باز نیست؛ از مدیر حساب خود در غنیمت بخواهید.">{compact ? KIND_LABEL[kind] : label} (بسته)</Button>
  return <Button size="sm" icon={icon} disabled={ro} onClick={() => onEdit(p, kind)}>{compact ? KIND_LABEL[kind] : label}{perm === 'approve' && <span className="text-11 text-t3"> · با تأیید</span>}</Button>
}

function ProductCard({ d, party, p, st, sold, pr, ro, onPage, onEdit }: { d: DB; party: string; p: Product; st: number; sold: number; pr: PortalReq[]; ro: boolean; onPage: () => void; onEdit: (p: Product, k: Kind) => void }) {
  const deal = dealOf(d, party); const price = priceOf(p); const cost = costOf(d, party, p.id); const mineU = Math.round(((price - cost) * (100 - deal.ourPct)) / 100)
  const [lotsOpen, setLotsOpen] = useState(false)
  const lots = d.stock.lots.filter((l) => l.owner === party && l.productId === p.id).sort((a, b) => b.at.localeCompare(a.at))
  return <div className="lift flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-3 sm:p-4">
    <div className="flex gap-3">
      <button type="button" onClick={onPage} aria-label={`صفحهٔ ${p.title}`} className="group relative shrink-0 rounded-xl"><ProductImg pid={p.id} size={96} rounded="rounded-xl" className="transition-transform duration-300 group-hover:scale-[1.03]" /><span className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-lg bg-[#10123d]/70 py-0.5 text-11 text-white opacity-0 transition-opacity group-hover:opacity-100"><Eye size={11} />صفحهٔ کالا</span></button>
      <div className="min-w-0 flex-1">
        <p className="text-11 text-t3">{p.brand} · <span className="ltr font-mono">{p.code}</span></p>
        <button type="button" onClick={onPage} className="mt-0.5 line-clamp-2 text-right text-14 font-semibold leading-6 hover:text-brand">{p.title}</button>
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-11">{p.status === 'product.published' ? (st > 0 ? <Badge tone="success">روی سایت</Badge> : <Badge tone="warning">ناموجود</Badge>) : <Badge>منتشر نشده</Badge>}<span className="inline-flex items-center gap-0.5 text-t2"><Star size={11} className="fill-current text-warning" />{fa(p.rating)} · {fa(p.reviews)} نظر</span>{pr.map((r) => <Badge key={r.id} tone="warning">{KIND_LABEL[r.kind]} در انتظار تأیید</Badge>)}</p>
      </div>
    </div>
    <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {([['قیمت در غنیمت', num(price), true], ['سهم شما از هر عدد', num(mineU), true], ['موجودی', `${fa(st)} عدد`], ['فروخته‌شده', `${fa(sold)} عدد`]] as [string, string, boolean?][]).map(([k, v, hi]) => <div key={k} className={cx('rounded-xl p-2.5', hi ? 'bg-brand-tint' : 'bg-neutral-bg')}><dt className="text-11 text-t2">{k}</dt><dd className="tnum mt-0.5 text-13 font-semibold">{v}</dd></div>)}
    </dl>
    <p className="mt-2 text-11 text-t3">قیمت خرید شما {num(cost)} · سود هر عدد پیش از کسورات {num(price - cost)} تومان</p>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Button size="sm" variant="primary" icon={<Eye size={13} />} onClick={onPage}>صفحهٔ کالا</Button>
      <EditBtn d={d} party={party} p={p} kind="price" ro={ro} onEdit={onEdit} compact />
      <EditBtn d={d} party={party} p={p} kind="desc" ro={ro} onEdit={onEdit} compact />
      <EditBtn d={d} party={party} p={p} kind="specs" ro={ro} onEdit={onEdit} compact />
    </div>
    <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-2.5 text-12 [margin-top:12px]">
      <a href={storeUrl(p)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">مشاهده در سایت غنیمت<ArrowUpRight size={13} /></a>
      <button type="button" onClick={() => setLotsOpen(!lotsOpen)} className="flex items-center gap-1 text-t2 hover:text-brand" aria-expanded={lotsOpen}><Boxes size={13} />محموله‌ها ({fa(lots.length)})<ChevronDown size={14} className={cx('transition-transform', lotsOpen && 'rotate-180')} /></button>
    </div>
    {lotsOpen && <ul className="anim-fade mt-2 divide-y divide-line rounded-xl border border-line text-12">{lots.map((l) => { const ex = l.expiry && +new Date(l.expiry) <= Date.now(); return <li key={l.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2"><span>{l.ref ?? l.id} · {jday(l.at)}</span><span className="text-t2">سری <span className="ltr font-mono">{l.batch ?? '—'}</span>{l.expiry && <> · انقضا {jday(l.expiry)}</>}</span><span className="tnum">{fa(l.qty)} عدد مانده · خرید {num(l.cost)}</span>{ex && <Badge tone="danger">منقضی؛ خارج از فروش</Badge>}</li> })}</ul>}
  </div>
}

/** صفحهٔ کالا به شکلی که مشتری در فروشگاه می‌بیند، به‌اضافهٔ دکمه‌های ویرایش */
function ProductPage({ d, party, p, ro, onClose, onEdit }: { d: DB; party: string; p: Product; ro: boolean; onClose: () => void; onEdit: (p: Product, k: Kind) => void }) {
  const price = priceOf(p); const st = stockOf(d, party, p.id); const url = storeUrl(p)
  const imgs = (p.images?.length ? p.images : [p.image]).filter(Boolean); const [img, setImg] = useState(0)
  const pr = (d.stock.portalReqs ?? []).filter((r) => r.party === party && r.productId === p.id && r.status === 'pending')
  const specs = Object.entries(p.specs ?? {}); const F = feats(p)
  const edit = (k: Kind) => onEdit(p, k)
  return <Modal open xl onClose={onClose} title={<span className="flex items-center gap-2"><Eye size={16} className="text-brand" />صفحهٔ کالا در غنیمت</span>}
    footer={<><Button icon={<Copy size={13} />} onClick={() => { void navigator.clipboard?.writeText(url); toast('پیوند صفحهٔ کالا کپی شد.') }}>کپی پیوند</Button><a href={url} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-solid px-3 text-13 font-medium text-on-brand hover:bg-brand-solid-pressed"><ExternalLink size={14} />مشاهده در سایت غنیمت</a></>}>
    <div className="space-y-5">
      {pr.length > 0 && <p className="rounded-xl bg-warning-bg px-3 py-2 text-12 text-warning">{pr.map((r) => KIND_LABEL[r.kind]).join('، ')} این کالا در انتظار تأیید غنیمت است؛ تا تأیید، مشتری نسخهٔ فعلی را می‌بیند.</p>}
      <div className="grid gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <div className="grid aspect-square place-items-center overflow-hidden rounded-2xl border border-line bg-white">{imgs[img] ? <img src={imgs[img]} alt={p.title} className="anim-fade size-full object-contain" key={img} /> : <ProductImg pid={p.id} size={200} />}</div>
          {imgs.length > 1 && <div className="mt-2 flex gap-2">{imgs.map((s, i) => <button key={s + i} type="button" onClick={() => setImg(i)} aria-label={`تصویر ${fa(i + 1)}`} className={cx('size-14 overflow-hidden rounded-lg border-2 bg-white', i === img ? 'border-brand' : 'border-line')}><img src={s} alt="" className="size-full object-contain" /></button>)}</div>}
        </div>
        <div className="min-w-0 space-y-3">
          <div><p className="text-12 font-medium text-brand">{p.brand}</p><h2 className="mt-0.5 text-18 font-bold leading-8">{p.title}</h2><p className="ltr text-right text-12 text-t3">{p.en}</p></div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-12 text-t2"><span className="inline-flex items-center gap-1"><span className="flex text-warning">{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={13} className={i <= Math.round(p.rating) ? 'fill-current' : 'opacity-30'} />)}</span>{fa(p.rating)} از ۵</span><span>{fa(p.reviews)} دیدگاه خریدار</span><span className="inline-flex items-center gap-1"><Eye size={12} />{fa(p.views)} بازدید</span><span className="ltr font-mono text-11">{p.code}</span></p>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-3">
            <div><p className="tnum text-22 font-bold">{num(price)} <span className="text-13 font-normal text-t2">تومان</span></p><p className={cx('mt-0.5 text-12', st > 0 ? 'text-success' : 'text-danger')}>{st > 0 ? `موجود در انبار غنیمت · ${fa(st)} عدد` : 'ناموجود'}</p></div>
            <EditBtn d={d} party={party} p={p} kind="price" ro={ro} onEdit={onEdit} />
          </div>
          <Section title="معرفی کوتاه" action={<EditBtn d={d} party={party} p={p} kind="desc" ro={ro} onEdit={onEdit} />}>{p.short ? <p className="text-13 leading-7 text-t1">{p.short}</p> : <Missing onClick={() => edit('desc')} ro={ro || permOf(d, party, 'desc') === 'none'} />}</Section>
          {F.length > 0 && <Section title="ویژگی‌های کلیدی"><ul className="grid gap-1.5 sm:grid-cols-2">{F.map((x) => <li key={x} className="flex items-start gap-2 text-13"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-solid" />{x}</li>)}</ul></Section>}
        </div>
      </div>
      <Section title="مشخصات فنی" action={<EditBtn d={d} party={party} p={p} kind="specs" ro={ro} onEdit={onEdit} />}>
        {specs.length ? <dl className="overflow-hidden rounded-xl border border-line text-13">{specs.map(([k, v], i) => <div key={k} className={cx('grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-3 py-2', i % 2 ? 'bg-surface' : 'bg-neutral-bg/60')}><dt className="text-t2">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl> : <Missing onClick={() => edit('specs')} ro={ro || permOf(d, party, 'specs') === 'none'} />}
      </Section>
      {p.long && <Section title="بررسی و توضیحات کامل"><p className="whitespace-pre-line text-13 leading-7 text-t1">{p.long}</p></Section>}
      {p.box && <Section title="محتویات بسته"><p className="text-13">{p.box}</p></Section>}
    </div>
  </Modal>
}
const Section = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) => <section><div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-14 font-bold">{title}</h3>{action}</div>{children}</section>
const Missing = ({ onClick, ro }: { onClick: () => void; ro: boolean }) => <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-line px-3 py-3 text-12 text-t3">هنوز چیزی ثبت نشده است.{!ro && <Button size="sm" variant="ghost" icon={<Plus size={13} />} onClick={onClick}>افزودن</Button>}</div>

/** ثبت درخواست یا اعمال مستقیم؛ درخواست در انتظارِ قبلی همان کالا و همان نوع جایگزین می‌شود. مشخصات فنی همیشه با تأیید غنیمت است. */
function submitReq(d: DB, party: string, p: Product, kind: Kind, before: PortalReq['before'], after: PortalReq['after'], note: string) {
  const P = d.stock.parties.find((x) => x.id === party)!; const perm = permOf(d, party, kind); const by = P.name; const at = new Date().toISOString()
  const what = `${KIND_LABEL[kind]} «${p.title}»`
  const req = (status: PortalReq['status']): PortalReq => ({ id: `PR-${Date.now().toString(36)}`, party, productId: p.id, kind, before, after, note: note || undefined, at, by, status })
  if (perm === 'direct') {
    mutate((x) => { if (kind === 'price') applyPrice(x, p.id, after.price!, `${by} (پرتال)`); else applyDesc(x, p.id, after); (x.stock.portalReqs ??= []).unshift(req('applied')) },
      { action: kind === 'price' ? 'تغییر قیمت از پرتال شریک' : 'ویرایش توضیحات از پرتال شریک', target: p.title, before: kind === 'price' ? String(before.price) : undefined, after: kind === 'price' ? String(after.price) : undefined })
    notify(`${by} ${what} را تغییر داد`, kind === 'price' ? `${toman(before.price!)} ← ${toman(after.price!)}` : 'توضیحات کالا از پرتال شریک به‌روز شد.', '/admin/ownership?tab=setup', 'شرکا', 'info')
    toast(kind === 'price' ? 'قیمت تازه روی سایت اعمال شد.' : 'توضیحات تازه روی سایت اعمال شد.')
  } else {
    mutate((x) => { x.stock.portalReqs = (x.stock.portalReqs ?? []).filter((r) => !(r.party === party && r.productId === p.id && r.kind === kind && r.status === 'pending')); x.stock.portalReqs.unshift(req('pending')) },
      { action: 'درخواست ویرایش از پرتال شریک', target: p.title })
    notify(`درخواست تغییر ${what}`, `${by} از پرتال شرکا درخواست داده است${kind === 'price' ? `: ${toman(before.price!)} ← ${toman(after.price!)}` : ''}. در «مالکیت و تسویه» بررسی کنید.`, '/admin/ownership?tab=setup', 'شرکا', 'warning')
    toast('درخواست برای غنیمت فرستاده شد. نتیجه در «درخواست‌های ویرایش» نمایش داده می‌شود.')
  }
}

function PriceEdit({ d, party, p, onClose }: { d: DB; party: string; p: Product; onClose: () => void }) {
  const P = d.stock.parties.find((x) => x.id === party)!; const deal = dealOf(d, party)
  const cur = priceOf(p); const cost = costOf(d, party, p.id); const floor = floorOf(d, party, p.id)
  const [v, setV] = useState(cur); const [note, setNote] = useState('')
  const unit = v - cost; const mine = Math.round((unit * (100 - deal.ourPct)) / 100)
  const err = !v ? 'قیمت تازه را بنویسید.' : v < floor ? `کمتر از کف مجاز است. کف قیمت این کالا ${toman(floor)} است (قیمت خرید به‌اضافهٔ ${fa(P.portal?.floorPct ?? 0)}٪).` : v === cur ? 'قیمت تازه با قیمت فعلی یکی است.' : ''
  const direct = P.portal?.price === 'direct'
  return <Modal open onClose={onClose} title={`قیمت «${p.title}»`} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" disabled={!!err} onClick={() => { submitReq(d, party, p, 'price', { price: cur }, { price: v }, note.trim()); onClose() }}>{direct ? 'اعمال روی سایت' : 'ارسال برای تأیید غنیمت'}</Button></>}>
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-12">{([['قیمت فعلی', cur], ['قیمت خرید شما', cost], ['کف مجاز', floor]] as [string, number][]).map(([k, n]) => <div key={k} className="rounded-xl bg-neutral-bg p-2.5"><p className="text-t2">{k}</p><p className="tnum mt-0.5 font-semibold">{num(n)}</p></div>)}</div>
      <Field label="قیمت فروش تازه" error={v && v !== cur ? (v < floor ? err : '') : ''}><MoneyInput value={v} onChange={setV} autoFocus aria-label="قیمت فروش تازه" /></Field>
      {v >= floor && v !== cur && <div className="rounded-xl border border-line p-3 text-12 leading-6"><p>با این قیمت، سود هر عدد پیش از کسورات <b className="tnum">{toman(unit)}</b> است و سهم شما <b className="tnum">{toman(mine)}</b> ({fa(100 - deal.ourPct)}٪).</p><p className="text-t2">تغییر نسبت به قیمت فعلی: <span className="tnum">{v > cur ? '+' : '−'}{fa(Math.abs(((v - cur) / cur) * 100).toFixed(1))}٪</span></p></div>}
      <Field label="توضیح برای غنیمت (اختیاری)"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً: قیمت خرید محمولهٔ تازه بالا رفته است." /></Field>
      <p className="text-11 text-t3">{direct ? 'قیمت تازه بلافاصله روی سایت اعمال و در تاریخچهٔ قیمت ثبت می‌شود.' : 'قیمت پس از تأیید غنیمت روی سایت اعمال می‌شود.'}</p>
    </div>
  </Modal>
}

function DescEdit({ d, party, p, onClose }: { d: DB; party: string; p: Product; onClose: () => void }) {
  const P = d.stock.parties.find((x) => x.id === party)!; const direct = P.portal?.desc === 'direct'
  const [f, setF] = useState({ short: p.short ?? '', long: p.long ?? '' }); const [note, setNote] = useState('')
  const same = f.short === (p.short ?? '') && f.long === (p.long ?? '')
  const err = f.short.trim().length < 20 ? 'توضیح کوتاه دست‌کم ۲۰ نویسه باشد.' : f.short.length > 300 ? 'توضیح کوتاه حداکثر ۳۰۰ نویسه.' : ''
  return <Modal open wide onClose={onClose} title={`توضیحات «${p.title}»`} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" disabled={!!err || same} onClick={() => { submitReq(d, party, p, 'desc', { short: p.short ?? '', long: p.long ?? '' }, { short: f.short.trim(), long: f.long.trim() }, note.trim()); onClose() }}>{direct ? 'اعمال روی سایت' : 'ارسال برای تأیید غنیمت'}</Button></>}>
    <div className="space-y-3">
      <Field label="توضیح کوتاه" error={f.short && err ? err : ''} help={`${fa(f.short.length)} از ۳۰۰ نویسه · بالای صفحهٔ کالا کنار قیمت نمایش داده می‌شود`}><Textarea rows={3} value={f.short} onChange={(e) => setF({ ...f, short: e.target.value })} /></Field>
      <Field label="توضیحات کامل"><Textarea rows={7} value={f.long} onChange={(e) => setF({ ...f, long: e.target.value })} /></Field>
      <Field label="توضیح برای غنیمت (اختیاری)"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <p className="text-11 leading-6 text-t3">ادعاهای درمانی، مقایسه با برندهای دیگر و وعدهٔ اصالت بدون مدرک در توضیحات پذیرفته نمی‌شود. {direct ? 'تغییرات بلافاصله روی سایت اعمال می‌شود و غنیمت در جریان قرار می‌گیرد.' : 'متن پس از بازبینی غنیمت روی سایت می‌نشیند.'}</p>
    </div>
  </Modal>
}

/** ویرایش جدول مشخصات فنی؛ همیشه پس از تأیید غنیمت روی سایت می‌نشیند */
function SpecsEdit({ d, party, p, onClose }: { d: DB; party: string; p: Product; onClose: () => void }) {
  const init = Object.entries(p.specs ?? {}); const [rows, setRows] = useState<[string, string][]>(init.length ? init : [['', '']]); const [note, setNote] = useState('')
  const set = (i: number, j: 0 | 1, v: string) => setRows(rows.map((r, k) => (k === i ? (j ? [r[0], v] : [v, r[1]]) : r)))
  const clean = rows.map(([k, v]) => [k.trim(), v.trim()] as [string, string]).filter(([k, v]) => k || v)
  const keys = clean.map(([k]) => k); const dup = keys.find((k, i) => k && keys.indexOf(k) !== i)
  const err = clean.some(([k, v]) => !k || !v) ? 'هر ردیف هم عنوان و هم مقدار داشته باشد.' : dup ? `عنوان «${dup}» تکراری است.` : !clean.length ? 'دست‌کم یک ردیف لازم است.' : ''
  const next = Object.fromEntries(clean); const same = JSON.stringify(next) === JSON.stringify(p.specs ?? {})
  return <Modal open wide onClose={onClose} title={`مشخصات فنی «${p.title}»`} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" disabled={!!err || same} onClick={() => { submitReq(d, party, p, 'specs', { specs: { ...(p.specs ?? {}) } }, { specs: next }, note.trim()); onClose() }}>ارسال برای تأیید غنیمت</Button></>}>
    <div className="space-y-3">
      <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.25rem] gap-2 px-0.5 text-11 font-medium text-t2 sm:grid"><span>عنوان</span><span>مقدار</span><span /></div>
      <ul className="space-y-2">{rows.map(([k, v], i) => <li key={i} className="anim-fade grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.25rem] gap-2">
        <Input value={k} onChange={(e) => set(i, 0, e.target.value)} placeholder="مثلاً حجم" aria-label={`عنوان ردیف ${fa(i + 1)}`} />
        <Input value={v} onChange={(e) => set(i, 1, e.target.value)} placeholder="مثلاً ۲۳۶ میلی‌لیتر" aria-label={`مقدار ردیف ${fa(i + 1)}`} />
        <button type="button" aria-label={`حذف ردیف ${fa(i + 1)}`} onClick={() => setRows(rows.length > 1 ? rows.filter((_, j) => j !== i) : [['', '']])} className="grid size-9 place-items-center rounded-lg text-t3 hover:bg-danger-bg hover:text-danger"><Trash2 size={15} /></button>
      </li>)}</ul>
      <Button size="sm" variant="ghost" icon={<Plus size={13} />} onClick={() => setRows([...rows, ['', '']])}>افزودن ردیف</Button>
      {err && clean.length > 0 && <p className="text-11 text-danger">{err}</p>}
      <Field label="توضیح برای غنیمت (اختیاری)"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً: مشخصات طبق برچسب محمولهٔ تازه اصلاح شد." /></Field>
      <p className="text-11 leading-6 text-t3">مشخصات فنی پس از بررسی غنیمت روی صفحهٔ کالا می‌نشیند. مقدارها را دقیقاً از روی بسته‌بندی یا برگهٔ سازنده بنویسید.</p>
    </div>
  </Modal>
}
