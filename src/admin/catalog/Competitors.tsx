// رصد قیمت رقبا: قیمت ما کنار کمترین قیمت ترب، دیجی‌کالا و فروشنده‌های مشابه؛ هشدار گران‌تر بودن و پیشنهاد قیمت با رعایت کف حاشیه
import { useState } from 'react'
import { RefreshCw, TrendingDown, TrendingUp } from 'lucide-react'
import { Badge, Button, Card, Field, Input, Toggle } from '@/shared/ui/base'
import { toast } from '@/shared/ui/overlay'
import { isChief, mutate, useDB } from '@/shared/lib/store'
import { fa, rel, toman } from '@/shared/lib/fa'
import type { CompWatch } from '@/shared/data/sourcing'

const round = (v: number) => Math.round(v / 10000) * 10000
export function suggest(w: CompWatch, floorPct: number, ignoreOOS: boolean, alertPct = 3) {
  const live = w.competitors.filter((c) => !ignoreOOS || c.inStock); if (!live.length) return null
  const low = Math.min(...live.map((c) => c.price)); const minAllowed = w.cost / (1 - floorPct / 100)
  const diff = ((w.ours - low) / low) * 100; if (Math.abs(diff) <= alertPct) return { low, price: w.ours, blocked: false, diff, keep: true }
  const target = round(low * 0.99); return { low, price: Math.max(target, round(minAllowed)), blocked: target < minAllowed, diff, keep: false }
}

export function Competitors() {
  const d = useDB(); const cfg = d.compCfg; const floor = Number(d.rules.find((r) => r.key === 'margin_floor')?.value ?? 12); const [busy, setBusy] = useState(false)
  const rows = d.compWatch.map((w) => ({ w, s: suggest(w, floor, cfg.ignoreOutOfStock, cfg.alertPct) }))
  const pricier = rows.filter((r) => r.s && r.s.diff > cfg.alertPct)
  const refresh = () => { setBusy(true); setTimeout(() => { mutate((x) => { x.compWatch.forEach((w) => w.competitors.forEach((c) => { c.at = new Date().toISOString() })) }, { action: 'به‌روزرسانی قیمت رقبا', target: `${fa(d.compWatch.length)} کالا` }); setBusy(false); toast('قیمت رقبا به‌روز شد.') }, 600) }
  const apply = (w: CompWatch, price: number) => { if (!isChief()) { mutate((x) => { x.approvals.unshift({ id: `AP-${800 + x.approvals.length}`, type: 'تغییر قیمت', title: `${w.name}: ${toman(w.ours)} ← ${toman(price)}`, ref: 'رصد قیمت رقبا', amount: 0, by: 'کاربر فعلی', byRole: 'x', status: 'approval.pending', at: new Date().toISOString() }) }, { action: 'درخواست تغییر قیمت از رصد رقبا', target: w.name }); return toast('درخواست تغییر قیمت به صندوق تأییدها رفت.') }
    mutate((x) => { const t = x.compWatch.find((y) => y.id === w.id)!; t.ours = price; const p = w.productId ? x.products.find((q) => q.id === w.productId) : undefined; if (p) p.price = price }, { action: 'تغییر قیمت از رصد رقبا', target: w.name, before: toman(w.ours), after: toman(price) }); toast(`قیمت ${w.name} شد ${toman(price)}.`) }
  return <div className="space-y-4">
    <Card title="تنظیمات رصد" actions={<Button size="sm" variant="secondary" loading={busy} icon={<RefreshCw size={14} />} onClick={refresh}>به‌روزرسانی الان</Button>}>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="هشدار وقتی گران‌تر از کمترین قیمت (٪)"><Input type="number" min={0} value={cfg.alertPct} onChange={(e) => mutate((x) => { x.compCfg.alertPct = Math.max(0, +e.target.value || 0) })} /></Field>
        <Field label="به‌روزرسانی خودکار هر (ساعت)"><Input type="number" min={1} value={cfg.autoRefreshHours} onChange={(e) => mutate((x) => { x.compCfg.autoRefreshHours = Math.max(1, +e.target.value || 6) })} /></Field>
        <Field label="منابع">{<p className="pt-2 text-12">{cfg.sources.join('، ')}</p>}</Field>
        <Field label="رقیب ناموجود"><Toggle on={cfg.ignoreOutOfStock} onChange={(v) => mutate((x) => { x.compCfg.ignoreOutOfStock = v })} text="حساب نشود" /></Field>
      </div>
      <p className="mt-2 text-11 text-t2">قیمت پیشنهادی ۱٪ زیر کمترین قیمت رقیب است، اما هیچ‌وقت از کف حاشیهٔ سود ({fa(floor)}٪ روی قیمت تمام‌شده) پایین‌تر نمی‌رود.</p>
    </Card>
    {pricier.length > 0 && <div className="rounded-xl bg-warning-bg px-3 py-2 text-12 text-warning">{fa(pricier.length)} کالا بیش از {fa(cfg.alertPct)}٪ از کمترین قیمت بازار گران‌تر است.</div>}
    <Card pad={false}><div className="overflow-x-auto"><table className="w-full text-12"><thead><tr className="text-t2"><th className="p-3 text-right">کالا</th><th className="p-3 text-right">قیمت ما</th><th className="p-3 text-right">رقبا</th><th className="p-3 text-right">اختلاف</th><th className="p-3 text-right">پیشنهاد</th><th className="p-3" /></tr></thead>
      <tbody>{rows.map(({ w, s }) => <tr key={w.id} className="border-t border-line align-top">
        <td className="p-3 font-semibold">{w.name}<p className="text-11 font-normal text-t2">قیمت تمام‌شده {toman(w.cost)}</p></td>
        <td className="p-3">{toman(w.ours)}</td>
        <td className="p-3">{w.competitors.map((c) => <p key={c.site} className={c.inStock ? '' : 'text-t3 line-through'}>{c.site}: {toman(c.price)} <span className="text-11 text-t2">· {rel(c.at)}</span></p>)}</td>
        <td className="p-3">{s ? <Badge tone={s.diff > cfg.alertPct ? 'danger' : s.diff < -cfg.alertPct ? 'success' : 'neutral'}>{s.diff > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />} {fa(Math.abs(Math.round(s.diff * 10) / 10))}٪ {s.diff > 0 ? 'گران‌تر' : 'ارزان‌تر'}</Badge> : '—'}</td>
        <td className="p-3">{!s ? '—' : s.keep ? <span className="text-t2">مناسب است، تغییر لازم نیست</span> : <>{toman(s.price)}<p className="text-11 text-t2">{s.price > w.ours ? 'می‌شود گران‌تر فروخت و هنوز ارزان‌تر از بازار بود' : 'برای رقابتی‌شدن'}</p>{s.blocked && <p className="text-11 text-warning">به کف حاشیه رسید؛ پایین‌تر نمی‌رود</p>}</>}</td>
        <td className="p-3 text-left">{s && !s.keep && s.price !== w.ours && <Button size="sm" variant="secondary" onClick={() => apply(w, s.price)}>{isChief() ? 'اعمال قیمت' : 'درخواست تغییر'}</Button>}</td>
      </tr>)}</tbody></table></div></Card>
  </div>
}
