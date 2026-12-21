// مهلت مرجوعی بر پایهٔ «روز کاری» (مادهٔ ۳۷ قانون تجارت الکترونیکی: حداقل ۷ روز کاری برای انصراف)
// جمعه همیشه تعطیل است. پنجشنبه و تعطیلات رسمی از «تنظیمات ← پرداخت و سبد ← تقویم مهلت مرجوعی» خوانده می‌شوند
// (storeCfg.returns). تعطیلات به‌صورت YYYY-MM-DD میلادی نگه‌داری و هر سال به‌روز می‌شود.
import { getDB } from './store'

export const RETURN_WORKING_DAYS = 7
/** @deprecated فقط برای سازگاری؛ تعطیلات از تنظیمات خوانده می‌شود */
export const HOLIDAYS: string[] = []

const cal = () => { const r = (getDB().storeCfg as { returns?: { thursdayOff?: boolean; holidays?: string[] } }).returns; return { off: r?.thursdayOff === false ? [5] : [4, 5], hol: r?.holidays ?? HOLIDAYS } } // 0=یکشنبه … 4=پنجشنبه، 5=جمعه
const key = (t: Date) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
const isWorking = (t: Date, c = cal()) => !c.off.includes(t.getDay()) && !c.hol.includes(key(t))

/** پایان مهلت مرجوعی: n روز کاری پس از روز تحویل (روز تحویل شمرده نمی‌شود)، تا پایان همان روز */
export function returnDeadline(deliveredAt: number | string | Date, n = RETURN_WORKING_DAYS): Date {
  const t = new Date(deliveredAt); let left = n; const c = cal()
  while (left > 0) { t.setDate(t.getDate() + 1); if (isWorking(t, c)) left-- }
  t.setHours(23, 59, 59, 0); return t
}

/** چند روز کاری از مهلت مرجوعی باقی مانده است (صفر یعنی تمام شده) */
export function returnDaysLeft(deliveredAt: number | string | Date, now = Date.now()): number {
  // تاریخ تحویل نامعتبر (مثلاً مرجوعی بدون مرسولهٔ تحویل‌شده): بدون این شرط حلقهٔ پایین هرگز تمام نمی‌شود و صفحه قفل می‌شود
  const end = returnDeadline(deliveredAt).getTime(); if (!Number.isFinite(end) || now > end) return 0
  const c = cal(); const t = new Date(now); let n = isWorking(t, c) ? 1 : 0
  for (;;) { t.setDate(t.getDate() + 1); t.setHours(0, 0, 0, 0); if (t.getTime() > end) break; if (isWorking(t, c)) n++ }
  return n
}
