// مسکات «غنی»: ستارهٔ چهارپَرِ لوگو روی شِورونِ نشان.
// قانون استفاده (هم‌راستا با کامپوننت Mascot / غنی در فیگما):
//  - در هر صفحه حداکثر یک بار، فقط در لحظه‌های خالی، انتظار، خطای غیرمالی، اصالت و پشتیبانی؛
//  - هرگز کنار خطای پرداخت یا پول، و هرگز به‌جای آیکون در دکمه، جدول یا منو؛
//  - اندازه‌ها: ۱۶۰ (صفحهٔ کامل)، ۱۲۰ (کارت بزرگ)، ۹۶/۷۲ (کارت و موبایل)، ۳۲ (نشان کوچک)؛
//  - حرکت حلقهٔ ۳٫۲ ثانیه‌ای است و با prefers-reduced-motion کاملاً خاموش می‌شود؛
//  - رنگ بدن معنایی است: تأیید/انجام‌شده سبز، خطا قرمز، انتظار زرد، بقیه آبی برند.
import { memo, useId } from 'react'
import { MASCOT_ART, type MascotState } from './art'

export type { MascotState }

type Props = {
  state?: MascotState
  /** عرض به پیکسل؛ ارتفاع با نسبت ۲۴۰×۲۹۰ محاسبه می‌شود */
  size?: number
  /** حرکت حلقه‌ای؛ پیش‌فرض روشن */
  animate?: boolean
  /** وقتی متن کنار مسکات همان پیام را می‌گوید، تزئینی است و از صفحه‌خوان پنهان می‌شود */
  decorative?: boolean
  /** دایرهٔ کم‌رنگ پشت شخصیت؛ روی پس‌زمینهٔ رنگی (مثل هیروی نتیجه) خاموش شود */
  stage?: boolean
  className?: string
}

export const Mascot = memo(function Mascot({ state = 'hello', size = 120, animate = true, decorative = true, stage = true, className = '' }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const art = MASCOT_ART[state]
  // شناسه‌های گرادیان در هر نمونه یکتا می‌شوند تا چند مسکات در یک سند با هم تداخل نکنند
  const src = stage ? art.svg : art.svg.replace(/<g class="stage">.*?<\/g>/, '')
  const html = src.replace(/id="(\w+)"/g, `id="$1-${uid}"`).replace(/url\(#(\w+)\)/g, `url(#$1-${uid})`)
  return (
    <svg
      viewBox="0 -20 240 290"
      width={size}
      height={Math.round((size * 290) / 240)}
      className={`gh-mascot m-${state}${animate ? ' anim' : ''} ${className}`}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : `غنی: ${art.fa}`}
      focusable="false"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
})
