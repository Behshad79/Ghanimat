// ساخت متن پیامک از «قالب پیام‌ها» (مارکتینگ ← قالب پیام‌ها): ویرایش قالب در پنل، متن ارسال‌های بعدی را عوض می‌کند
import { SMS_FLEX, SMS_TEMPLATES, SMS_VAR_MAX } from '../data/smsTemplates'
import { getDB } from './store'

const VAR = /\{([^}]+)\}/g
/** یک پیامک ۷۰ نویسه و دو پیامک ۱۳۴ نویسه؛ ایموجی در length دو واحد است، همان‌طور که اپراتور می‌شمارد */
const PART = 70, TWO = 134, FLEX_MAX = 40, FLEX_MIN = 20
/** جای متغیر انعطاف‌پذیر: اگر در یک پیامک جای کافی نماند، پیام دو بخشی می‌شود */
const roomFor = (base: number) => Math.min((base <= PART - FLEX_MIN ? PART : TWO) - base, FLEX_MAX)

/** بیشترین طول ممکن متن با بلندترین مقدار متغیرها؛ flex یعنی متغیر انعطاف‌پذیر دارد و room جای باقی‌مانده برای آن است */
export function smsMax(text: string) {
  const flex = SMS_FLEX.find((f) => text.includes(`{${f}}`))
  const max = text.replace(VAR, (_, k: string) => (SMS_FLEX.includes(k) ? '' : '0'.repeat(SMS_VAR_MAX[k] ?? 12))).length
  const room = flex ? roomFor(max) : 0; const total = max + Math.max(0, room)
  return { max, flex, room, total, parts: total <= PART ? 1 : Math.ceil(total / 67) }
}

const cut = (v: string, n: number) => { if (v.length <= n) return v; const s = v.slice(0, Math.max(1, n - 1)); return `${s.includes(' ') ? s.slice(0, s.lastIndexOf(' ')) : s}…` }

/** پر کردن یک قالب: اگر نام مشتری نباشد خط سلام حذف می‌شود؛ خطی که متغیرش خالی باشد حذف می‌شود و متغیر انعطاف‌پذیر به اندازهٔ جای باقی‌مانده کوتاه می‌شود */
export function fillSms(text: string, vars: Record<string, string | number | undefined>) {
  const val = (k: string) => String(vars[k] ?? '')
  if (!val('نام')) text = text.replace(/\{نام\}(?: (?:عزیز|جان))?[،:]?\s*/g, '')
  let s = text.split('\n').filter((l) => [...l.matchAll(VAR)].every((m) => !(m[1] in vars) || val(m[1]) !== '')).join('\n')
  if (!/غنیمت|ghanimat/.test(s)) s = `غنیمت: ${s}`
  s = s.replace(VAR, (m, k: string) => (k in vars && !SMS_FLEX.includes(k) ? val(k) : m))
  const room = roomFor(s.replace(VAR, '').length)
  return s.replace(VAR, (m, k: string) => (k in vars ? cut(val(k), room) : m))
}

/** متن آمادهٔ ارسال یک قالب با شناسهٔ آن (بدون پیشوند sms-) */
export function smsText(id: string, vars: Record<string, string | number | undefined> = {}) {
  const key = `sms-${id}`
  const t = (getDB().entities.templates ?? []).find((x) => x.id === key) ?? SMS_TEMPLATES.find((x) => x.id === key)!
  return fillSms(String(t.text), vars)
}

/** پیشوند نام برند برای متن‌هایی که از قالب نیامده‌اند */
export const brandSms = (t: string) => (/^غنیمت:|\n/.test(t) ? t : `غنیمت: ${t}`)
/** نام کوچک برای خط سلام؛ نام خیلی بلند نوشته نمی‌شود تا طول پیام به‌هم نخورد */
export const smsName = (name?: string) => { const n = (name ?? '').trim().split(/\s+/)[0]; return n.length <= SMS_VAR_MAX['نام'] && !/^(شرکت|فروشگاه|مشتری|مهمان|آقا|آقای|خانم|دکتر|مهندس)$/.test(n) ? n : '' }
export const smsNo = (id: string) => id.replace(/\D/g, '')
export const smsMoney = (n: number) => Math.round(n).toLocaleString('fa-IR')
export const smsDay = (at: string | number | Date) => new Date(at).toLocaleDateString('fa-IR', { day: 'numeric', month: 'long' })
/** مقصد بازگشت وجه به زبان کوتاه مشتری */
export const smsDest = (dest: string) => (/کیف پول/.test(dest) ? 'کیف پول' : /اقساط|اعتبار/.test(dest) ? 'اعتبار اقساطی' : /شبا/.test(dest) ? 'حساب بانکی' : /کارت/.test(dest) ? 'کارتت' : 'همون روش پرداخت')

/** پیامک «آمادهٔ دریافت حضوری»؛ کد تحویل فقط همین‌جا می‌آید. در حالت «بازهٔ مشخص» به‌جای مهلت، زمان مراجعه نوشته می‌شود */
export function pickupReadySms(p: { branch: string; code: string; deadline: string; window?: string }) {
  const P = getDB().delivery.pickup
  const s = smsText('pickup-ready', { کدتحویل: P.showCode ? p.code : '', شعبه: branchShort(p.branch), مهلت: P.mode === 'window' && p.window ? '\u0001' : smsDay(p.deadline) })
  return s.replace(/(?:، )?\s?تا \u0001/, `، ${(p.window ?? '').replace('ساعت ', '')}`)
}
export const branchShort = (b: string) => b.replace(/^شعبهٔ?\s+/, '')
