// پیش‌خرید کالای در راه: فروش کالای محموله‌ای که هنوز نرسیده با بیعانه. سقف پیش‌فروش از هر قلم، تخصیص به سفارش‌ها هنگام رسید انبار،
// اطلاع تأخیر با پیامک و انصراف با بازگشت کامل بیعانه.
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString()

/** تنظیم پیش‌فروش هر قلم محموله */
export type PreSale = { on: boolean; deposit: number; cap: number; price: number; note?: string }
export type PreStatus = 'reserved' | 'allocated' | 'delivered' | 'cancelled' | 'refunded'
export type PreOrder = {
  id: string; batchId: string; itemId: string; name: string; customer: string; phone: string; qty: number
  /** قیمت نهایی هر عدد و بیعانهٔ پرداخت‌شده (تومان) */
  price: number; deposit: number; status: PreStatus; at: string; channel: 'سایت' | 'تلفن' | 'اینستاگرام' | 'حضوری'
  log: { at: string; by: string; text: string }[]; orderId?: string; refundAt?: string; notifiedDelay?: boolean
}
export const PRE_STATUS: Record<PreStatus, { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'purple' }> = {
  reserved: { label: 'رزرو با بیعانه', tone: 'info' }, allocated: { label: 'تخصیص داده شد', tone: 'purple' }, delivered: { label: 'تحویل شد', tone: 'success' },
  cancelled: { label: 'لغو شد', tone: 'neutral' }, refunded: { label: 'بیعانه برگشت داده شد', tone: 'warning' },
}
export const preCfgDefault = () => ({ on: true, deposit: 30, maxDelay: 7, autoRefund: true, delaySms: true, minLead: 5,
  text: 'پیش‌خرید با {بیعانه}٪ بیعانه؛ تحویل حدود {تاریخ}. اگر بیش از {تأخیر} روز دیرتر برسد، می‌توانید بدون هزینه انصراف دهید و کل بیعانه برمی‌گردد.' })
export type PreCfg = ReturnType<typeof preCfgDefault>

export const makePreorders = (): PreOrder[] => [
  { id: 'PRE-1041', batchId: 'IN-1405-C1', itemId: 'ic1', name: 'هندزفری بی‌سیم ANC با کیس شارژ', customer: 'نگار احمدی', phone: '0912•••4410', qty: 2, price: 1450000, deposit: 870000, status: 'reserved', at: day(-4), channel: 'سایت', log: [{ at: day(-4), by: 'سایت', text: 'پیش‌خرید با ۳۰٪ بیعانه' }] },
  { id: 'PRE-1042', batchId: 'IN-1405-C1', itemId: 'ic2', name: 'پاوربانک ۲۰٬۰۰۰ میلی‌آمپر فست‌شارژ ۲۲.۵ وات', customer: 'پارسا مرادی', phone: '0935•••2218', qty: 1, price: 3290000, deposit: 987000, status: 'reserved', at: day(-3), channel: 'اینستاگرام', log: [{ at: day(-3), by: 'سارا', text: 'ثبت از دایرکت اینستاگرام' }] },
  { id: 'PRE-1043', batchId: 'IN-1405-08', itemId: 'ii1', name: 'AirPods Pro 2 (USB-C)', customer: 'امیر رضایی', phone: '0919•••7731', qty: 1, price: 13900000, deposit: 4170000, status: 'reserved', at: day(-5), channel: 'سایت', log: [{ at: day(-5), by: 'سایت', text: 'پیش‌خرید با ۳۰٪ بیعانه' }] },
  { id: 'PRE-1039', batchId: 'IN-1405-08', itemId: 'ii1', name: 'AirPods Pro 2 (USB-C)', customer: 'رامین کریمیان', phone: '0901•••0042', qty: 1, price: 13900000, deposit: 4170000, status: 'refunded', at: day(-9), refundAt: day(-2), channel: 'تلفن', log: [{ at: day(-9), by: 'سارا', text: 'ثبت تلفنی' }, { at: day(-2), by: 'مریم', text: 'انصراف مشتری؛ کل بیعانه به کیف پول برگشت' }] },
]
/** پیش‌فروش پیش‌فرض اقلام محموله‌های نمونه */
export const seedPreSale: Record<string, PreSale> = {
  'IN-1405-C1:ic1': { on: true, deposit: 30, cap: 60, price: 1450000 },
  'IN-1405-C1:ic2': { on: true, deposit: 30, cap: 30, price: 3290000 },
  'IN-1405-08:ii1': { on: true, deposit: 30, cap: 10, price: 13900000 },
}
export const reservedQty = (list: PreOrder[], batchId: string, itemId: string) => list.filter((p) => p.batchId === batchId && p.itemId === itemId && ['reserved', 'allocated'].includes(p.status)).reduce((a, p) => a + p.qty, 0)
