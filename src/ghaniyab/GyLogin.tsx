// ورود به غنی‌یاب: صفحهٔ ورود جدا با هویت غنی‌یاب، ولی با همان حساب و همان کد پیامکی پنل غنیمت
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { Button, Field, Input } from '@/shared/ui/base'
import { ROLES, can, setSession, useDB, useSession } from '@/shared/lib/store'
import { fa } from '@/shared/lib/fa'
import { GyLogo } from './GyLogo'

export function GyLogin() {
  const d = useDB(); const s = useSession(); const nav = useNavigate()
  const [phone, setPhone] = useState(''); const [step, setStep] = useState<'phone' | 'code'>('phone'); const [code, setCode] = useState(''); const [err, setErr] = useState('')
  const allowed = (role: string) => can('ghaniyab', { ...s, viewAs: role })
  const user = d.team.find((u) => u.phone === phone.trim())
  const closed = (u: (typeof d.team)[number]) => (u as { disabled?: boolean }).disabled || u.status === 'غیرفعال'
  const enter = (id: string) => {
    setSession({ userId: id, viewAs: null, viewState: 'normal' })
    if (!can('ghaniyab')) { setSession({ userId: null }); setStep('phone'); setErr('این حساب به غنی‌یاب دسترسی ندارد. مدیر کل می‌تواند از «نقش‌ها و دسترسی» آن را باز کند.'); return }
    nav('/ghaniyab', { replace: true })
  }
  const demo = d.team.filter((u) => !closed(u) && allowed(u.role)).slice(0, 4)
  return (
    <div className="gy grid min-h-full place-items-center bg-[#0b1030] p-4 text-white">
      <div className="w-full max-w-[380px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <GyLogo size={44} onDark />
          <p className="mt-3 text-13 text-white/60">دستیار خرید میدانی غنیمت</p>
        </div>
        <div className="rounded-xl bg-surface p-5 text-t1 shadow-float">
          <h1 className="text-15 font-bold">ورود به غنی‌یاب</h1>
          <p className="mb-4 mt-0.5 text-12 text-t2">با همان شماره و حساب پنل غنیمت وارد شوید.</p>
          {step === 'phone' ? (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!user) return setErr('این شماره در غنیمت حساب ندارد.'); if (closed(user)) return setErr('ورود این حساب بسته شده است.'); if (!allowed(user.role)) return setErr('این حساب به غنی‌یاب دسترسی ندارد.'); setErr(''); setStep('code') }}>
              <Field label="شمارهٔ موبایل" error={err}><Input className="ltr h-12 text-left font-mono text-15" inputMode="numeric" autoComplete="tel" placeholder="09000000001" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
              <Button variant="primary" size="lg" className="w-full">دریافت کد ورود</Button>
            </form>
          ) : (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (code !== '111111') return setErr('کد درست نیست. دوباره وارد کنید.'); enter(user!.id) }}>
              <p className="flex items-center gap-1.5 text-12 text-t2"><ShieldCheck size={14} className="text-success" />کد ۶ رقمی با پیامک به {fa(phone)} ارسال شد.</p>
              <Field label="کد ورود" error={err}><Input autoFocus className="ltr h-12 text-center font-mono tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="111111" value={code} onChange={(e) => setCode(e.target.value)} /></Field>
              <Button variant="primary" size="lg" className="w-full">ورود</Button>
              <button type="button" className="w-full text-12 text-t2 hover:text-brand" onClick={() => { setStep('phone'); setErr(''); setCode('') }}>تغییر شماره</button>
            </form>
          )}
        </div>
        {demo.length > 0 && (
          <div className="mt-4 rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
            <p className="mb-2 text-11 text-white/55">نسخهٔ نمایشی: ورود سریع با حساب‌هایی که به غنی‌یاب دسترسی دارند</p>
            <ul className="space-y-1">{demo.map((u) => (
              <li key={u.id}><button onClick={() => enter(u.id)} className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-13 hover:bg-white/10"><span>{u.name}<span className="ms-1.5 text-11 text-white/50">{ROLES[u.role]?.label}</span></span><span className="text-12 text-[#5fe0d4]">ورود</span></button></li>
            ))}</ul>
          </div>
        )}
        <p className="mt-4 text-center text-11 text-white/40">ghaniyab.ghanimat.com</p>
      </div>
    </div>
  )
}
