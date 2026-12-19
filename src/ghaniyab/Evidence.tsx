// دادهٔ اصالت هر کالا: سه عکس استاندارد (جلو، پشت جعبه، برچسب سریال) و علامت «مشکوک به تقلبی» با دلیل.
// این داده خوراک موتور شناسایی و اصالت‌سنجی غنیمت است؛ هر سفر خرید، دادهٔ برچسب‌دار تازه می‌سازد.
import { useRef, useState } from 'react'
import { Camera, ShieldAlert, ShieldCheck, X } from 'lucide-react'
import { Badge, cx, Textarea } from '@/shared/ui/base'
import { toast } from '@/shared/ui/overlay'
import { fa } from '@/shared/lib/fa'
import { currentUser } from '@/shared/lib/store'
import type { GyScan } from '@/shared/data/ghaniyab'
import { Sect } from './common'

export const SHOTS = [['front', 'جلوی کالا'], ['back', 'پشت جعبه'], ['label', 'برچسب و سریال']] as const
export type ShotKey = (typeof SHOTS)[number][0]
export const SUSPECT_WHY = ['قیمت غیرعادی پایین', 'بسته‌بندی یا چاپ', 'برچسب یا سریال', 'وزن، جنس یا بو', 'فروشنده یا منبع', 'سایر'] as const

/** تعداد عکس‌های استاندارد یک استعلام */
export const shotCount = (s: GyScan) => SHOTS.filter(([k]) => s.shots?.[k]).length

/** کوچک کردن عکس پیش از ذخیره (ضلع بلند ۶۴۰ پیکسل، JPEG) تا حافظه و حجم ارسال کم بماند */
function shrink(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file)
    img.onload = () => { const k = Math.min(1, 640 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.72)) }
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')) }
    img.src = url
  })
}

export function Evidence({ s, set }: { s: GyScan; set: (p: Partial<GyScan>, a?: string) => void }) {
  const n = shotCount(s); const sus = s.suspect
  const [open, setOpen] = useState(!!sus)
  const lock = !!s.sent
  return (
    <Sect title={<span className="flex items-center gap-1.5">دادهٔ اصالت {n === 3 ? <Badge tone="success" dot={false}>کامل</Badge> : <Badge tone="neutral" dot={false}>{fa(n)} از ۳ عکس</Badge>}{sus && <Badge tone="danger" dot={false}>مشکوک</Badge>}</span>}
      hint="سه عکس استاندارد از هر کالا بگیرید. این عکس‌ها برای آموزش موتور شناسایی و اصالت‌سنجی غنیمت جمع می‌شوند و با رسید بار در ایران هم مقایسه می‌شوند.">
      <div className="grid grid-cols-3 gap-2">{SHOTS.map(([k, label]) => <Shot key={k} label={label} src={s.shots?.[k]} lock={lock}
        onPick={(src) => set({ shots: { ...s.shots, [k]: src } }, `عکس استاندارد: ${label}`)} onClear={() => { const x = { ...s.shots }; delete x[k]; set({ shots: x }, `حذف عکس: ${label}`) }} />)}</div>
      <div className={cx('mt-3 rounded-lg border p-2.5', sus ? 'border-danger/40 bg-danger-bg/40' : 'border-line')}>
        <button type="button" disabled={lock} aria-pressed={!!sus} onClick={() => { if (sus) { set({ suspect: undefined }, 'برداشتن علامت مشکوک'); setOpen(false) } else { set({ suspect: { reasons: [], at: new Date().toISOString(), by: currentUser()?.name ?? '' } }, 'علامت مشکوک به تقلبی'); setOpen(true) } }}
          className="flex w-full items-center justify-between gap-2 text-start text-13 font-bold disabled:opacity-60">
          <span className="flex items-center gap-1.5">{sus ? <ShieldAlert size={16} className="text-danger" /> : <ShieldCheck size={16} className="text-t3" />}مشکوک به تقلبی</span>
          <span className={cx('relative h-6 w-11 rounded-full transition-colors', sus ? 'bg-danger' : 'bg-line')}><span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', sus ? 'end-0.5' : 'start-0.5')} /></span>
        </button>
        {sus && open && <div className="mt-2.5 space-y-2">
          <p className="text-11 text-t2">چه چیزی مشکوک است؟ (چند گزینه)</p>
          <div className="flex flex-wrap gap-1.5">{SUSPECT_WHY.map((w) => { const on = sus.reasons.includes(w); return <button key={w} type="button" disabled={lock} aria-pressed={on}
            onClick={() => set({ suspect: { ...sus, reasons: on ? sus.reasons.filter((x) => x !== w) : [...sus.reasons, w] } }, 'دلیل مشکوک بودن')}
            className={cx('rounded-full border px-2.5 py-1 text-12', on ? 'border-danger bg-danger-bg text-danger' : 'border-line text-t2')}>{w}</button> })}</div>
          <Textarea rows={2} disabled={lock} placeholder="توضیح کوتاه، مثلاً «فونت پشت جعبه با نمونهٔ اصل فرق دارد»" defaultValue={sus.note ?? ''} key={s.id + 'sn'}
            onBlur={(e) => { const v = e.target.value.trim(); if (v !== (sus.note ?? '')) set({ suspect: { ...sus, note: v || undefined } }, 'توضیح مشکوک بودن') }} />
          {s.decision === 'buy' && <p className="text-11 text-danger">این کالا خریده شده؛ هنگام رسید در ایران، پیش از انتشار در سایت باید کنترل اصالت شود.</p>}
        </div>}
      </div>
    </Sect>
  )
}

function Shot({ label, src, lock, onPick, onClear }: { label: string; src?: string; lock: boolean; onPick: (src: string) => void; onClear: () => void }) {
  const inp = useRef<HTMLInputElement>(null)
  return <div className="relative">
    <button type="button" disabled={lock && !src} onClick={() => !lock && inp.current?.click()} className={cx('grid aspect-square w-full place-items-center overflow-hidden rounded-lg border text-center', src ? 'border-brand/40' : 'border-dashed border-line bg-surface-2')}>
      {src ? <img src={src} alt={label} className="size-full object-cover" /> : <span className="flex flex-col items-center gap-1 px-1 text-11 text-t2"><Camera size={18} />{label}</span>}
    </button>
    {src && <span className="pointer-events-none absolute inset-x-0 bottom-0 rounded-b-lg bg-black/55 px-1 py-0.5 text-center text-[10px] text-white">{label}</span>}
    {src && !lock && <button type="button" aria-label={`حذف عکس ${label}`} onClick={onClear} className="absolute end-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white"><X size={13} /></button>}
    <input ref={inp} type="file" accept="image/*" capture="environment" className="hidden" aria-label={label}
      onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { onPick(await shrink(f)) } catch { toast('این فایل عکس خوانده نشد.') } }} />
  </div>
}
