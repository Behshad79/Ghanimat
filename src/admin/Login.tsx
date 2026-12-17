import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react'
import { Button, Field, Input, Segmented } from '@/shared/ui/base'
import { mutate, ROLES, setSession, useDB } from '@/shared/lib/store'
import { hashPass } from '@/shared/data/portal'
import { fa } from '@/shared/lib/fa'

const ERR: Record<string, string> = {
  code: 'کد واردشده درست نیست. کد نمونه ۱۱۱۱۱۱ است. ۲ تلاش دیگر دارید.',
  expired: 'کد منقضی شده است. کد تازه بخواهید.',
  inactive: 'این حساب غیرفعال است. برای فعال‌سازی با مدیر کل تماس بگیرید.',
  locked: 'به‌خاطر تلاش زیاد، ورود تا ۱۵ دقیقهٔ دیگر بسته است.',
  ip: 'ورود از این نشانی اینترنتی مجاز نیست. از شبکهٔ دفتر وارد شوید یا از مدیر کل بخواهید آن را اضافه کند.',
  phone: 'این شماره در تیم ثبت نشده است. شماره را بررسی کنید یا یکی از حساب‌های نمونه را انتخاب کنید.',
}
/** ورود با حساب‌های نمونه (بخش ۱۸.۳). حالت‌های خطای ورود از فهرست پایین قابل دیدن است. */
export function Login() {
  const d = useDB(); const nav = useNavigate()
  const [phone, setPhone] = useState(''); const [step, setStep] = useState<'phone' | 'code'>('phone'); const [code, setCode] = useState(''); const [err, setErr] = useState('')
  const user = d.team.find((u) => u.phone === phone)
  const enter = (id: string) => { const u = d.team.find((x) => x.id === id)!; const party = d.stock.parties.find((p) => p.userId === id); setSession({ userId: id, viewAs: null, viewState: 'normal', partnerId: party?.id }); nav(ROLES[u.role].home) }
  const [mode, setMode] = useState<'team' | 'partner'>((window as { __PORTAL_FOCUS?: boolean }).__PORTAL_FOCUS ? 'partner' : 'team')
  return (
    <div className="grid min-h-full place-items-center bg-bg p-4">
      <div className="grid w-full max-w-4xl gap-4 md:grid-cols-[360px_1fr]">
        <div className="rounded-lg border border-line bg-surface p-6">
          <img src="./brand/logo-full.png" alt="غنیمت" className="mb-1 h-10 rounded-sm bg-white p-0.5" />
          <p className="mb-4 text-12 text-t2">{mode === 'team' ? 'مرکز فرماندهی غنیمت' : 'پرتال شرکای تأمین‌کنندهٔ غنیمت'}</p>
          <div className="mb-5"><Segmented value={mode} onChange={(v) => { setMode(v); setErr('') }} options={[['team', 'تیم غنیمت'], ['partner', 'ورود شرکا']]} /></div>
          {mode === 'partner' ? <PartnerLogin onEnter={enter} /> : step === 'phone' ? (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!user) return setErr(ERR.phone); if ((user as { disabled?: boolean }).disabled || user.status === 'غیرفعال') return setErr('ورود این حساب از طرف مدیر کل بسته شده است.'); setErr(''); setStep('code') }}>
              <Field label="شمارهٔ موبایل" error={err}><Input className="ltr text-left font-mono" inputMode="numeric" placeholder="مثلاً 09000000001" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
              <Button variant="primary" size="lg" className="w-full">دریافت کد ورود</Button>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (code !== '111111') return setErr(ERR.code); enter(user!.id) }}>
              <p className="flex items-center gap-1.5 text-12 text-t2"><ShieldCheck size={14} className="text-success" />کد ۶ رقمی با پیامک به {fa(phone)} ارسال شد.</p>
              <Field label="کد ورود" error={err} help="کد ورود همیشه با پیامک ارسال می‌شود، نه پیام‌رسان."><Input autoFocus className="ltr text-center font-mono tracking-[0.4em]" inputMode="numeric" maxLength={6} placeholder="111111" value={code} onChange={(e) => setCode(e.target.value)} /></Field>
              <Button variant="primary" size="lg" className="w-full">ورود به پنل</Button>
              <button type="button" className="w-full text-12 text-t2 hover:text-brand" onClick={() => { setStep('phone'); setErr('') }}>تغییر شماره</button>
            </form>
          )}
          {mode === 'team' && <details className="mt-6 text-12 text-t2"><summary className="cursor-pointer">نمایش حالت‌های خطای ورود</summary>
            <div className="mt-2 flex flex-wrap gap-1">{Object.entries({ code: 'کد اشتباه', expired: 'کد منقضی', inactive: 'حساب غیرفعال', locked: 'قفل تلاش زیاد', ip: 'IP غیرمجاز' }).map(([k, l]) => <button key={k} onClick={() => setErr(ERR[k])} className="rounded-sm bg-neutral-bg px-2 py-1 hover:text-brand">{l}</button>)}</div>
          </details>}
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="mb-1 text-14 font-semibold">حساب‌های نمونه</p>
          <p className="mb-3 text-12 text-t2">کد ورود نمونه برای همه: {fa('111111')}. در بالای پنل می‌توانید بدون خروج، نقش را عوض کنید.</p>
          <ul className="divide-y divide-line">
            {d.team.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0"><p className="text-13 font-medium">{u.name} · {ROLES[u.role].label}</p><p className="truncate text-11 text-t3">{(() => { const pt = d.stock.parties.find((p) => p.userId === u.id)?.portal; return pt?.on ? <>نام کاربری <span className="ltr font-mono">{pt.username}</span>{pt.username === 'yusuf' && <> · رمز نمونه <span className="ltr font-mono">Yusuf@1405</span></>}</> : <span className="ltr font-mono">{fa(u.phone)}</span> })()} · {ROLES[u.role].opens}</p></div>
                <Button size="sm" disabled={(u as { disabled?: boolean }).disabled || u.status === 'غیرفعال'} onClick={() => enter(u.id)}>{(u as { disabled?: boolean }).disabled || u.status === 'غیرفعال' ? 'ورود بسته است' : 'ورود با این حساب'}</Button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

/** ورود شریک تأمین‌کننده با نام کاربری و رمز؛ پس از ۵ تلاش ناموفق، ورود ۱۵ دقیقه بسته می‌شود */
function PartnerLogin({ onEnter }: { onEnter: (id: string) => void }) {
  const d = useDB()
  const [f, setF] = useState({ user: '', pass: '' }); const [show, setShow] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const [tries, setTries] = useState(0); const [until, setUntil] = useState(0)
  const submit = async () => {
    if (until > Date.now()) return setErr(ERR.locked)
    if (!f.user.trim() || !f.pass) return setErr('نام کاربری و رمز عبور را بنویسید.')
    setBusy(true)
    const party = d.stock.parties.find((p) => p.portal?.username.toLowerCase() === f.user.trim().toLowerCase())
    const ok = !!party?.portal && (await hashPass(party.portal.username, f.pass)) === party.portal.passHash
    setBusy(false)
    if (!ok || !party) { const n = tries + 1; setTries(n); if (n >= 5) { setUntil(Date.now() + 15 * 6e4); return setErr(ERR.locked) } return setErr(`نام کاربری یا رمز عبور درست نیست. ${fa(5 - n)} تلاش دیگر دارید.`) }
    const u = d.team.find((x) => x.id === party.userId) as (typeof d.team)[number] & { disabled?: boolean } | undefined
    if (!party.active || !party.portal!.on || party.pause?.login || !u || u.disabled) return setErr(ERR.inactive)
    mutate((x) => { const q = x.stock.parties.find((y) => y.id === party.id); if (q?.portal) q.portal.lastLogin = new Date().toISOString() }, { action: 'ورود به پرتال شریک', target: party.name })
    onEnter(u.id)
  }
  return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit() }}>
    <Field label="نام کاربری"><Input autoComplete="username" className="ltr text-left font-mono" value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })} placeholder="username" /></Field>
    <Field label="رمز عبور" error={err} help="نام کاربری و رمز را غنیمت به شما داده است. برای تغییر یا فراموشی رمز با مدیر حساب خود تماس بگیرید.">
      <div className="relative"><Input type={show ? 'text' : 'password'} autoComplete="current-password" className="ltr pl-10 text-left font-mono" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} />
        <button type="button" aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'} onClick={() => setShow(!show)} className="absolute left-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-t3 hover:text-t1">{show ? <EyeOff size={15} /> : <Eye size={15} />}</button></div>
    </Field>
    <Button variant="primary" size="lg" className="w-full" icon={<KeyRound size={15} />} disabled={busy}>{busy ? 'در حال بررسی…' : 'ورود به پرتال'}</Button>
    <p className="text-11 leading-6 text-t3">این پرتال فقط کالاها، فروش و حساب خود شما را نشان می‌دهد.</p>
  </form>
}
