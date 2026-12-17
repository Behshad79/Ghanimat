// لوگوی غنی‌یاب: عدسی توپُر ذره‌بین که ستارهٔ چهارپر غنیمت از دلش خالی شده، با دسته‌ای جدا از عدسی.
// تک‌رنگ و ساده است تا در ۱۶ پیکسل هم خوانا بماند. ستاره با mask بریده می‌شود، پس روی هر زمینه‌ای درست می‌نشیند.
// نوشتار «غنی‌یاب» یک‌رنگ است؛ رنگ تأکید فقط در نشانه می‌آید.
import { useId } from 'react'
import { cx } from '@/shared/ui/base'

export const GY_TEAL = '#00a99d'

/** ستارهٔ چهارپر با لبه‌های کاو، هم‌خانوادهٔ ستارهٔ نشان غنیمت */
export const gyStar = (cx0: number, cy0: number, r: number, c = 0.1) => {
  const p = (x: number, y: number) => `${+(cx0 + x * r).toFixed(2)} ${+(cy0 + y * r).toFixed(2)}`
  return `M${p(0, -1)}Q${p(c, -c)} ${p(1, 0)}Q${p(c, c)} ${p(0, 1)}Q${p(-c, c)} ${p(-1, 0)}Q${p(-c, -c)} ${p(0, -1)}Z`
}

export function GyMark({ size = 32, color = GY_TEAL, className, title }: { size?: number; color?: string; className?: string; title?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <mask id={`gy-m-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48">
        <rect width="48" height="48" fill="#fff" />
        {/* فاصلهٔ باریک بین عدسی و دسته */}
        <circle cx="20.5" cy="20.5" r="18.6" fill="#000" />
        <circle cx="20.5" cy="20.5" r="16" fill="#fff" />
        <path d={gyStar(20.5, 20.5, 9.6)} fill="#000" stroke="#000" strokeWidth="1.5" strokeLinejoin="round" />
      </mask>
      <g mask={`url(#gy-m-${id})`} fill={color}>
        <circle cx="20.5" cy="20.5" r="16" />
        <path d="M31.2 31.2 41.6 41.6" stroke={color} strokeWidth="5.4" strokeLinecap="round" />
      </g>
    </svg>
  )
}

/** نشانه + نوشتار. onDark: نوشتار سفید */
export function GyLogo({ size = 30, onDark = false, sub, className }: { size?: number; onDark?: boolean; sub?: string; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <GyMark size={size} />
      <span className="flex flex-col leading-none">
        <span className={cx('font-black tracking-tight', onDark ? 'text-white' : 'text-t1')} style={{ fontSize: size * 0.7 }}>غنی‌یاب</span>
        {sub && <span className={cx('mt-1 text-11 font-medium', onDark ? 'text-white/55' : 'text-t3')}>{sub}</span>}
      </span>
    </span>
  )
}
