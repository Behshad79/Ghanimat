// غنی‌یاب: دستیار خرید میدانی (اربیل، گوانگژو، دبی…). خریدار در مغازه از کالا عکس می‌گیرد یا نامش را می‌نویسد،
// غنی‌یاب کالا و تنوع دقیقش را پیدا می‌کند، قیمت روز ایران (ترب، ایمالز، سایر سایت‌ها) و خارج (آمازون، علی‌اکسپرس، نمایندگی…) را می‌آورد،
// بهای تمام‌شده تا انبار ایران و سود را حساب می‌کند و سابقهٔ همان کالا در غنیمت را کنارش می‌گذارد.
// خرید تأییدشده با یک دکمه به «تأمین و ورود بار» پنل غنیمت می‌رود و کد کالا از همان لحظه رزرو می‌شود.
// در نسخهٔ نمایشی، تشخیص تصویر و جست‌وجوی قیمت از همین دادهٔ نمونه خوانده می‌شود؛ در نسخهٔ نهایی هر منبع یک سرویس سمت سرور است.

const ago = (min: number) => new Date(Date.now() - min * 6e4).toISOString()
const nf = (n: number) => n.toLocaleString('en-US').replace(/\d/g, (c) => '۰۱۲۳۴۵۶۷۸۹'[+c]).replace(/,/g, '٬')

/** محور تنوع: رنگ، رم، حافظه، ظرفیت، نسخه… ترتیب مهم است (اول محور اصلی).
 *  priced: این ویژگی قیمت را عوض می‌کند (رم ۱۲ با ۱۶ فرق دارد)، پس آگهی با مقدار دیگر کنار گذاشته می‌شود.
 *  محور بی‌اثر روی قیمت (معمولاً رنگ) فقط برچسب می‌خورد و آگهی رنگ‌های دیگر هم در مقایسه می‌ماند. */
/** ویژگی کالا. custom: خریدار خودش افزوده؛ added: مقدارهایی که خریدار به یک ویژگی موجود افزوده */
export type GyAxis = { key: string; label: string; values: string[]; priced?: boolean; custom?: boolean; added?: string[] }
/** وضعیت کالا در مغازه */
export const GY_COND = ['آکبند', 'جعبه‌باز', 'استوک تمیز', 'استوک با ایراد'] as const
export type GyCond = (typeof GY_COND)[number]
/** ضریب پیش‌فرض قیمت فروش نسبت به کالای نو، وقتی قیمت ایرانی همان وضعیت پیدا نشود */
export const COND_FACTOR: Record<GyCond, number> = { 'آکبند': 1, 'جعبه‌باز': 0.9, 'استوک تمیز': 0.78, 'استوک با ایراد': 0.6 }

/** پیشنهاد یک فروشگاه ایرانی. v: تنوع دقیق آگهی؛ اگر با تنوع انتخاب‌شده فرق کند، در محاسبه نمی‌آید */
export type IrOffer = { src: 'ترب' | 'ایمالز' | 'گوگل'; shop: string; site?: string; price: number; inStock: boolean; v: Record<string, string>; cond?: 'نو' | 'کارکرده'; url?: string }
/** پیشنهاد خارجی به دلار (یا ارز خودش) */
export type FxOffer = { src: 'آمازون' | 'علی‌اکسپرس' | 'نمایندگی رسمی' | 'ای‌بی' | 'نون' | 'گوگل شاپینگ'; seller: string; price: number; cur: 'دلار' | 'درهم' | 'یوان'; inStock: boolean; v: Record<string, string>; ship?: string; url?: string }

/** شناسنامهٔ مرجع یک کالا برای تشخیص و قیمت: نام‌های مستعار فارسی و انگلیسی، تنوع‌ها، وزن و قیمت‌های بازار */
export type GyRef = {
  id: string; title: string; en: string; brand: string; category: string; model: string
  aliases: string[]; axes: GyAxis[]; weightKg: number; image?: string; specs: string[]
  /** کالای همین مرجع در غنیمت (اگر قبلاً داشته‌ایم) */
  ghanimatId?: string
  ir: IrOffer[]; fx: FxOffer[]
}

/** فروشنده یا مغازه در بازار مبدأ */
export type GyVendor = { id: string; name: string; city: string; place?: string; phone?: string; whatsapp?: string; contact?: string; note?: string; tags?: string[]; at: string; by: string }

/** هر استعلام: ورودی (عکس، متن یا هر دو)، کالای تشخیص‌داده‌شده، قیمت فروشنده و تصمیم */
export type GyScan = {
  id: string; at: string; by: string; tripId: string
  photo?: string; text?: string; sample?: string
  refId?: string; confidence?: number; guesses?: string[]
  v: Record<string, string>; cond: GyCond
  vendorId?: string; price?: number; qty: number; weightKg?: number
  decision: 'pending' | 'buy' | 'maybe' | 'skip'
  boughtQty?: number; boughtAt?: string; note?: string
  /** ریز خرید: چند رنگ یا تنوع از یک کالا، هر کدام با تعداد و در صورت فرق، قیمت خودش */
  lines?: GyLine[]
  /** گروه تحلیل دسته‌جمعی (چند کالا با هم) */
  group?: string
  /** بعد از ارسال به پنل: محموله و قلم ساخته‌شده */
  sent?: { batchId: string; itemId: string; at: string }
  /** قلم دستی: غنی‌یاب اطلاعاتی پیدا نکرد و فقط نام، تعداد و قیمت ثبت شد؛ در فاکتور می‌آید و با کد تازه به پنل می‌رود */
  manual?: { name: string; brand?: string; model?: string }
  /** دادهٔ اصالت: سه عکس استاندارد (کوچک‌شده) برای آموزش موتور شناسایی و اصالت‌سنجی */
  shots?: { front?: string; back?: string; label?: string }
  /** علامت «مشکوک به تقلبی» با دلیل؛ در رسید ایران پیش از انتشار کنترل می‌شود */
  suspect?: { reasons: string[]; note?: string; at: string; by: string }
}

/** یک ردیف خرید: تنوع کامل، تعداد و قیمت هر عدد (بی‌قیمت = قیمت استعلام) */
export type GyLine = { v: Record<string, string>; qty: number; price?: number }

/** سفر خرید: شهر، ارز، نرخ روز، هزینهٔ حمل هر کیلو، هزینه‌های قانونی ترخیص و هدف سود */
export type GyTrip = {
  id: string; title: string; city: string; currency: 'دینار' | 'دلار' | 'درهم' | 'یوان'
  rates: Record<'دینار' | 'دلار' | 'درهم' | 'یوان', number>
  freightPerKg: number; clearancePct: number; otherPct: number; feePct: number
  targetPct: number; undercutPct: number; budget?: number
  startedAt: string; endedAt?: string; buyer: string; status: 'open' | 'closed'
  /** فروشگاهی که خریدار الان داخلش است */
  activeVendor?: string
  visits: { vendorId: string; in: string; out?: string }[]
  batchId?: string
}

/** نوع رخداد تاریخچه */
export type GyEventKind = 'search' | 'price' | 'buy' | 'maybe' | 'skip' | 'fix' | 'note' | 'vendor' | 'enter' | 'leave' | 'send' | 'trip'
/** رخداد تاریخچهٔ غنی‌یاب: هر جست‌وجو، افزودن، خرید، ورود و خروج از فروشگاه و ارسال به پنل */
export type GyEvent = {
  id: string; at: string; by: string; tripId: string; kind: GyEventKind
  title: string; detail?: string
  scanId?: string; scanIds?: string[]; vendorId?: string; batchId?: string
  /** متن جست‌وجو و تعداد عکس، برای «دوباره بگرد» */
  query?: string; photos?: number
  /** مقدار همان لحظه، مثل قیمت فروشنده یا تعداد خرید */
  value?: string
}

export type GyDB = { trips: GyTrip[]; activeTrip: string; vendors: GyVendor[]; scans: GyScan[]; refs: GyRef[]; sources: Record<string, boolean>; events: GyEvent[] }

export const GY_SOURCES: { key: string; label: string; kind: 'ir' | 'fx' | 'ai'; note: string }[] = [
  { key: 'torob', label: 'ترب', kind: 'ir', note: 'کمترین قیمت فروشگاه‌ها، فقط تنوع دقیق' },
  { key: 'emalls', label: 'ایمالز', kind: 'ir', note: 'قیمت و موجودی فروشگاه‌ها' },
  { key: 'google-ir', label: 'گوگل (سایت‌های ایرانی)', kind: 'ir', note: 'سایت‌هایی که در ترب و ایمالز نیستند' },
  { key: 'amazon', label: 'آمازون', kind: 'fx', note: 'قیمت دلاری روز' },
  { key: 'aliexpress', label: 'علی‌اکسپرس', kind: 'fx', note: 'کالاهای چینی و لوازم جانبی' },
  { key: 'official', label: 'نمایندگی‌های رسمی برند', kind: 'fx', note: 'قیمت فهرست برند در کشور مبدأ' },
  { key: 'ebay', label: 'ای‌بی', kind: 'fx', note: 'کالای نو و استوک' },
  { key: 'noon', label: 'نون (امارات)', kind: 'fx', note: 'قیمت درهمی بازار امارات' },
  { key: 'google-shop', label: 'گوگل شاپینگ', kind: 'fx', note: 'فروشگاه‌های دیگر خارجی' },
  { key: 'vision', label: 'تشخیص کالا از عکس', kind: 'ai', note: 'مدل بینایی؛ مدل، رنگ و نسخه را از عکس و برچسب جعبه می‌خواند' },
]

const torob = (shop: string, price: number, v: Record<string, string>, inStock = true, cond: IrOffer['cond'] = 'نو'): IrOffer => ({ src: 'ترب', shop, price, inStock, v, cond })
const emalls = (shop: string, price: number, v: Record<string, string>, inStock = true, cond: IrOffer['cond'] = 'نو'): IrOffer => ({ src: 'ایمالز', shop, price, inStock, v, cond })
const gIr = (shop: string, site: string, price: number, v: Record<string, string>, inStock = true, cond: IrOffer['cond'] = 'نو'): IrOffer => ({ src: 'گوگل', shop, site, price, inStock, v, cond })
const fx = (src: FxOffer['src'], seller: string, price: number, v: Record<string, string>, cur: FxOffer['cur'] = 'دلار', inStock = true, ship?: string): FxOffer => ({ src, seller, price, cur, inStock, v, ship })

/** مرجع‌های نمونه. قیمت‌های ایران با دلار حدود ۲۲۰ هزار تومان و دینار ۱۶۸ تومان چیده شده‌اند */
export function makeRefs(): GyRef[] {
  const blk = { رنگ: 'مشکی' }; const slv = { رنگ: 'نقره‌ای' }; const blu = { رنگ: 'سرمه‌ای' }
  return [
    { id: 'r-jbl-c5', title: 'اسپیکر بلوتوثی JBL Charge 5', en: 'JBL Charge 5', brand: 'جی‌بی‌ال', category: 'اسپیکر', model: 'Charge 5', weightKg: 1.1,
      aliases: ['jbl charge 5', 'charge5', 'جی بی ال شارژ ۵', 'اسپیکر جی بی ال', 'jbl charge'], specs: ['ضدآب IP67', 'باتری ۲۰ ساعت', 'پاوربانک داخلی'],
      axes: [{ key: 'رنگ', label: 'رنگ', values: ['مشکی', 'آبی', 'قرمز', 'خاکی'] }],
      ir: [torob('دیجی‌استایل', 44900000, blk), torob('صوت‌مارکت', 45400000, blk), emalls('آوای پارس', 45900000, blk), torob('کالاتک', 46200000, blk), emalls('تکنوسان', 47500000, blk, false), torob('صوت‌مارکت', 44700000, { رنگ: 'آبی' }), torob('بازار دست دوم صوتی', 33900000, blk, true, 'کارکرده'), gIr('اسپیکرلند', 'speakerland.ir', 46800000, blk), gIr('صدای برتر', 'sedayebartar.com', 47900000, blk)],
      fx: [fx('آمازون', 'Amazon.com', 179.95, blk), fx('نمایندگی رسمی', 'JBL Store', 179.95, blk), fx('نون', 'Noon UAE', 629, blk, 'درهم'), fx('ای‌بی', 'eBay (نو)', 152, blk), fx('گوگل شاپینگ', 'Best Buy', 169.99, blk)] },

    { id: 'r-mx3s', title: 'ماوس بی‌سیم لاجیتک MX Master 3S', en: 'Logitech MX Master 3S', brand: 'لاجیتک', category: 'ماوس', model: 'MX Master 3S', weightKg: 0.3, ghanimatId: undefined,
      aliases: ['mx master 3s', 'mx master', 'logitech mx', 'ام ایکس مستر', 'موس لاجیتک', 'ماوس لاجیتک'], specs: ['۸۰۰۰ DPI', 'کلیک بی‌صدا', 'بلوتوث و Bolt'],
      axes: [{ key: 'رنگ', label: 'رنگ', values: ['گرافیتی', 'طوسی روشن'] }],
      ir: [torob('رایانه‌کمک', 26500000, { رنگ: 'گرافیتی' }), emalls('لاجیتک‌شاپ', 26900000, { رنگ: 'گرافیتی' }), torob('کالاتک', 27400000, { رنگ: 'گرافیتی' }), torob('دیجی‌استایل', 27900000, { رنگ: 'گرافیتی' }), emalls('سیستم‌گستر', 28800000, { رنگ: 'گرافیتی' }), torob('لاجیتک‌شاپ', 27900000, { رنگ: 'طوسی روشن' }), gIr('ماوس‌پد', 'mousepad.ir', 28400000, { رنگ: 'گرافیتی' })],
      fx: [fx('آمازون', 'Amazon.com', 99.99, { رنگ: 'گرافیتی' }), fx('نمایندگی رسمی', 'Logitech Store', 99.99, { رنگ: 'گرافیتی' }), fx('علی‌اکسپرس', 'Logitech Official Store', 92.5, { رنگ: 'گرافیتی' }), fx('نون', 'Noon UAE', 379, { رنگ: 'گرافیتی' }, 'درهم')] },

    { id: 'r-xm5', title: 'هدفون بی‌سیم سونی WH-1000XM5', en: 'Sony WH-1000XM5', brand: 'سونی', category: 'هدفون', model: 'WH-1000XM5', weightKg: 0.55, ghanimatId: 'p5', image: './products/p5-500.webp',
      aliases: ['xm5', 'wh-1000xm5', 'wh1000xm5', 'sony xm5', 'هدفون سونی', 'سونی xm5', '1000xm5'], specs: ['حذف نویز فعال', 'باتری ۳۰ ساعت', 'LDAC'],
      axes: [{ key: 'رنگ', label: 'رنگ', values: ['مشکی', 'نقره‌ای', 'سرمه‌ای'] }],
      ir: [torob('صوت‌مارکت', 79500000, blk), emalls('آوای پارس', 80200000, blk), torob('دیجی‌استایل', 81400000, blk), torob('هدفون‌سرا', 82900000, blk), emalls('تکنوسان', 84500000, blk), torob('هدفون‌سرا', 81900000, slv), torob('صوت‌مارکت', 83500000, blu), gIr('سونی‌سنتر', 'sonycenter.ir', 86900000, blk)],
      fx: [fx('آمازون', 'Amazon.com', 329.99, blk), fx('نمایندگی رسمی', 'Sony Store', 399.99, blk), fx('ای‌بی', 'eBay (نو)', 315, blk), fx('نون', 'Noon UAE', 1249, blk, 'درهم'), fx('گوگل شاپینگ', 'Walmart', 328, blk)] },

    { id: 'r-t7s-2tb', title: 'اس‌اس‌دی اکسترنال سامسونگ T7 Shield', en: 'Samsung T7 Shield', brand: 'سامسونگ', category: 'حافظهٔ جانبی', model: 'MU-PE', weightKg: 0.12,
      aliases: ['t7 shield', 't7', 'samsung t7', 'اس اس دی سامسونگ', 'ssd سامسونگ', 'هارد سامسونگ'], specs: ['USB 3.2 Gen2', 'سرعت ۱۰۵۰ مگابایت', 'ضدضربه IP65'],
      axes: [{ key: 'ظرفیت', label: 'ظرفیت', values: ['۱ ترابایت', '۲ ترابایت', '۴ ترابایت'], priced: true }, { key: 'رنگ', label: 'رنگ', values: ['مشکی', 'آبی', 'بژ'] }],
      ir: [
        torob('هاردسنتر', 41500000, { ظرفیت: '۲ ترابایت', رنگ: 'مشکی' }), emalls('رایانه‌کمک', 42300000, { ظرفیت: '۲ ترابایت', رنگ: 'مشکی' }), torob('دیجی‌استایل', 42900000, { ظرفیت: '۲ ترابایت', رنگ: 'مشکی' }), torob('کالاتک', 43800000, { ظرفیت: '۲ ترابایت', رنگ: 'آبی' }),
        torob('هاردسنتر', 24900000, { ظرفیت: '۱ ترابایت', رنگ: 'مشکی' }), emalls('سیستم‌گستر', 25600000, { ظرفیت: '۱ ترابایت', رنگ: 'مشکی' }), torob('کالاتک', 76500000, { ظرفیت: '۴ ترابایت', رنگ: 'مشکی' }),
        gIr('هارد ایران', 'hardiran.com', 44900000, { ظرفیت: '۲ ترابایت', رنگ: 'مشکی' }),
      ],
      fx: [fx('آمازون', 'Amazon.com', 149.99, { ظرفیت: '۲ ترابایت', رنگ: 'مشکی' }), fx('آمازون', 'Amazon.com', 89.99, { ظرفیت: '۱ ترابایت', رنگ: 'مشکی' }), fx('نمایندگی رسمی', 'Samsung Store', 169.99, { ظرفیت: '۲ ترابایت', رنگ: 'مشکی' }), fx('نون', 'Noon UAE', 559, { ظرفیت: '۲ ترابایت', رنگ: 'مشکی' }, 'درهم')] },

    { id: 'r-kindle', title: 'کتاب‌خوان آمازون Kindle Paperwhite نسل ۱۲', en: 'Amazon Kindle Paperwhite 16GB (2024)', brand: 'آمازون', category: 'کتاب‌خوان', model: 'Paperwhite 12th Gen', weightKg: 0.36, ghanimatId: 'p8', image: './products/p8-500.webp',
      aliases: ['kindle', 'paperwhite', 'کیندل', 'کتابخوان', 'کتاب خوان آمازون'], specs: ['نمایشگر ۷ اینچ', 'ضدآب', '۱۶ گیگابایت'],
      axes: [{ key: 'حافظه', label: 'حافظه', values: ['۱۶ گیگابایت', '۳۲ گیگابایت'], priced: true }, { key: 'نسخه', label: 'نسخه', values: ['با تبلیغ', 'بدون تبلیغ'], priced: true }],
      ir: [torob('کتاب‌خوان‌شاپ', 51900000, { حافظه: '۱۶ گیگابایت', نسخه: 'با تبلیغ' }), emalls('دیجی‌استایل', 53400000, { حافظه: '۱۶ گیگابایت', نسخه: 'با تبلیغ' }), torob('کیندل‌ایران', 54900000, { حافظه: '۱۶ گیگابایت', نسخه: 'با تبلیغ' }), torob('کیندل‌ایران', 58900000, { حافظه: '۱۶ گیگابایت', نسخه: 'بدون تبلیغ' }), torob('کیندل‌ایران', 69900000, { حافظه: '۳۲ گیگابایت', نسخه: 'بدون تبلیغ' })],
      fx: [fx('آمازون', 'Amazon.com', 159.99, { حافظه: '۱۶ گیگابایت', نسخه: 'با تبلیغ' }), fx('آمازون', 'Amazon.com', 179.99, { حافظه: '۱۶ گیگابایت', نسخه: 'بدون تبلیغ' }), fx('نون', 'Noon UAE', 599, { حافظه: '۱۶ گیگابایت', نسخه: 'با تبلیغ' }, 'درهم')] },

    { id: 'r-k2pro', title: 'کیبورد مکانیکی Keychron K2 Pro', en: 'Keychron K2 Pro', brand: 'کیکرون', category: 'کیبورد', model: 'K2 Pro', weightKg: 0.9,
      aliases: ['keychron', 'k2 pro', 'کیکرون', 'کیبورد مکانیکی'], specs: ['۷۵٪', 'هات‌سواپ', 'QMK/VIA'],
      axes: [{ key: 'سوئیچ', label: 'سوئیچ', values: ['قرمز', 'قهوه‌ای', 'آبی'] }, { key: 'نور', label: 'نور', values: ['RGB', 'سفید'], priced: true }],
      ir: [],
      fx: [fx('نمایندگی رسمی', 'Keychron.com', 99, { سوئیچ: 'قهوه‌ای', نور: 'RGB' }), fx('آمازون', 'Amazon.com', 109.99, { سوئیچ: 'قهوه‌ای', نور: 'RGB' }), fx('علی‌اکسپرس', 'Keychron Official Store', 94.5, { سوئیچ: 'قهوه‌ای', نور: 'RGB' }), fx('آمازون', 'Amazon.com', 104.99, { سوئیچ: 'قرمز', نور: 'RGB' }), fx('نمایندگی رسمی', 'Keychron.com', 89, { سوئیچ: 'قهوه‌ای', نور: 'سفید' }), fx('آمازون', 'Amazon.com', 94.99, { سوئیچ: 'قرمز', نور: 'سفید' })] },

    { id: 'r-anker737', title: 'پاوربانک انکر 737 ظرفیت ۲۴٬۰۰۰', en: 'Anker 737 Power Bank (PowerCore 24K)', brand: 'انکر', category: 'پاوربانک', model: 'A1289', weightKg: 0.63,
      aliases: ['anker 737', 'powercore 24k', 'پاوربانک انکر', 'انکر ۷۳۷', 'a1289'], specs: ['۱۴۰ وات', 'نمایشگر هوشمند', '۲ درگاه USB-C'],
      axes: [{ key: 'رنگ', label: 'رنگ', values: ['مشکی'] }],
      ir: [torob('انکرشاپ', 33900000, blk), emalls('شارژینو', 34500000, blk), torob('کالاتک', 35200000, blk), torob('دیجی‌استایل', 36900000, blk, false), gIr('انکر ایران', 'ankeriran.com', 35900000, blk)],
      fx: [fx('آمازون', 'Amazon.com', 109.99, blk), fx('نمایندگی رسمی', 'Anker Store', 149.99, blk), fx('علی‌اکسپرس', 'Anker Official Store', 98, blk), fx('نون', 'Noon UAE', 399, blk, 'درهم')] },

    { id: 'r-apmax', title: 'هدست اپل AirPods Max (USB-C)', en: 'Apple AirPods Max USB-C', brand: 'اپل', category: 'هدفون', model: 'A3184', weightKg: 0.6, ghanimatId: 'p2', image: './products/p2-500.webp',
      aliases: ['airpods max', 'ایرپاد مکس', 'هدفون اپل', 'apple headphone'], specs: ['حذف نویز فعال', 'صدای فضایی', 'USB-C'],
      axes: [{ key: 'رنگ', label: 'رنگ', values: ['نیمه‌شب', 'آبی', 'بنفش', 'نارنجی', 'استارلایت'] }],
      ir: [torob('اپل‌سنتر', 151900000, { رنگ: 'نیمه‌شب' }), emalls('آی‌استور', 153500000, { رنگ: 'نیمه‌شب' }), torob('دیجی‌استایل', 154900000, { رنگ: 'نیمه‌شب' }), torob('اپل‌سنتر', 152900000, { رنگ: 'آبی' }), torob('مک‌سرویس', 156000000, { رنگ: 'نیمه‌شب' })],
      fx: [fx('آمازون', 'Amazon.com', 549, { رنگ: 'نیمه‌شب' }), fx('نمایندگی رسمی', 'Apple Store', 549, { رنگ: 'نیمه‌شب' }), fx('نون', 'Noon UAE', 2099, { رنگ: 'نیمه‌شب' }, 'درهم')] },

    { id: 'r-gopro12', title: 'دوربین ورزشی GoPro HERO12 Black', en: 'GoPro HERO12 Black', brand: 'گوپرو', category: 'دوربین', model: 'HERO12', weightKg: 0.45,
      aliases: ['gopro', 'hero12', 'hero 12', 'گوپرو', 'دوربین ورزشی'], specs: ['۵.۳K', 'HyperSmooth 6.0', 'ضدآب ۱۰ متر'],
      axes: [{ key: 'بسته', label: 'بسته', values: ['استاندارد', 'کریتور'], priced: true }],
      ir: [torob('دوربین‌کده', 118500000, { بسته: 'استاندارد' }), emalls('گوپروایران', 121000000, { بسته: 'استاندارد' }), torob('دیجی‌استایل', 123900000, { بسته: 'استاندارد' }), torob('دوربین‌کده', 149000000, { بسته: 'کریتور' })],
      fx: [fx('آمازون', 'Amazon.com', 349, { بسته: 'استاندارد' }), fx('نمایندگی رسمی', 'GoPro.com', 399.99, { بسته: 'استاندارد' }), fx('ای‌بی', 'eBay (نو)', 319, { بسته: 'استاندارد' })] },

    // رم و حافظه قیمت را عوض می‌کنند؛ رنگ نه. ترکیب ۳۲/۵۱۲ عمداً در هیچ منبعی نیست تا نبودِ قیمت دیده شود
    { id: 'r-zenbook14', title: 'لپ‌تاپ ایسوس Zenbook 14 OLED', en: 'ASUS Zenbook 14 OLED UX3405MA', brand: 'ایسوس', category: 'لپ‌تاپ', model: 'UX3405MA', weightKg: 2.1,
      aliases: ['zenbook 14', 'zenbook', 'ux3405', 'ux3405ma', 'ذن بوک', 'زن بوک', 'لپ تاپ ایسوس', 'asus zenbook'], specs: ['Core Ultra 7 155H', 'نمایشگر OLED ۱۴ اینچ ۳K', 'وزن ۱٫۲ کیلو'],
      axes: [{ key: 'رم', label: 'رم', values: ['۱۶ گیگابایت', '۳۲ گیگابایت'], priced: true }, { key: 'حافظه', label: 'حافظه', values: ['۵۱۲ گیگابایت', '۱ ترابایت'], priced: true }, { key: 'رنگ', label: 'رنگ', values: ['سرمه‌ای', 'نقره‌ای'] }],
      ir: [
        torob('لپ‌تاپ‌سنتر', 218900000, { رم: '۱۶ گیگابایت', حافظه: '۵۱۲ گیگابایت', رنگ: 'سرمه‌ای' }), emalls('رایانه‌کمک', 221500000, { رم: '۱۶ گیگابایت', حافظه: '۵۱۲ گیگابایت', رنگ: 'نقره‌ای' }), torob('دیجی‌استایل', 224900000, { رم: '۱۶ گیگابایت', حافظه: '۵۱۲ گیگابایت', رنگ: 'سرمه‌ای' }),
        torob('لپ‌تاپ‌سنتر', 243500000, { رم: '۱۶ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'سرمه‌ای' }), emalls('ایسوس‌شاپ', 246900000, { رم: '۱۶ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'سرمه‌ای' }), torob('کالاتک', 247900000, { رم: '۱۶ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'نقره‌ای' }), torob('رایانه‌کمک', 251900000, { رم: '۱۶ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'سرمه‌ای' }, false),
        torob('لپ‌تاپ‌سنتر', 288900000, { رم: '۳۲ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'سرمه‌ای' }), emalls('ایسوس‌شاپ', 294000000, { رم: '۳۲ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'نقره‌ای' }),
        gIr('لپ‌تاپ ایران', 'laptopiran.com', 249900000, { رم: '۱۶ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'سرمه‌ای' }),
      ],
      fx: [fx('آمازون', 'Amazon.com', 899.99, { رم: '۱۶ گیگابایت', حافظه: '۵۱۲ گیگابایت', رنگ: 'سرمه‌ای' }), fx('آمازون', 'Amazon.com', 999.99, { رم: '۱۶ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'سرمه‌ای' }), fx('نمایندگی رسمی', 'ASUS Store', 1099.99, { رم: '۱۶ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'نقره‌ای' }), fx('آمازون', 'Amazon.com', 1199.99, { رم: '۳۲ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'سرمه‌ای' }), fx('نون', 'Noon UAE', 3899, { رم: '۱۶ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'سرمه‌ای' }, 'درهم')] },
  ]
}

export function makeGhaniyab(): GyDB {
  const vendors: GyVendor[] = [
    { id: 'gv1', name: 'الرافدین الکترونیک', city: 'اربیل', place: 'مجیدی‌مال، طبقهٔ ۲', phone: '+964 750 123 4567', whatsapp: '+964 750 123 4567', contact: 'آقای کاوه', note: 'صوتی و لوازم جانبی؛ برای تعداد بالای ۵ تخفیف می‌دهد', tags: ['صوتی', 'لوازم جانبی'], at: ago(60 * 26), by: 'بهشاد' },
    { id: 'gv2', name: 'فروشگاه نیشتمان دیجیتال', city: 'اربیل', place: 'بازار نیشتمان', phone: '+964 751 987 6543', contact: 'هیوا', note: 'استوک تمیز آمریکایی؛ فاکتور می‌دهد', tags: ['استوک'], at: ago(60 * 25), by: 'بهشاد' },
    { id: 'gv3', name: 'کامپیوتر زاگرس', city: 'اربیل', place: 'فامیلی‌مال، طبقهٔ همکف', phone: '+964 770 445 1188', note: 'ماوس، کیبورد و حافظه', tags: ['کامپیوتر'], at: ago(60 * 3), by: 'بهشاد' },
    { id: 'gv4', name: 'بازار سرای الکترونیک', city: 'سلیمانیه', place: 'بازار مرکزی، راستهٔ موبایل', phone: '+964 770 210 3344', contact: 'آقای ریبین', note: 'لوازم جانبی و شارژ؛ عمده‌فروش', tags: ['شارژ', 'لوازم جانبی'], at: ago(60 * 24 * 62), by: 'بهشاد' },
  ]
  const past: GyTrip = {
    id: 'GT-1405-00', title: 'سفر خرید سلیمانیه، مهر ۱۴۰۵', city: 'سلیمانیه', currency: 'دینار',
    rates: { دینار: 165, دلار: 214000, درهم: 58300, یوان: 30000 },
    freightPerKg: 950000, clearancePct: 0, otherPct: 1, feePct: 1.6, targetPct: 18, undercutPct: 1,
    startedAt: ago(60 * 24 * 62), endedAt: ago(60 * 24 * 59), buyer: 'بهشاد', status: 'closed',
    visits: [{ vendorId: 'gv4', in: ago(60 * 24 * 61), out: ago(60 * 24 * 61 - 90) }],
  }
  const trip: GyTrip = {
    id: 'GT-1405-01', title: 'سفر خرید اربیل، آذر ۱۴۰۵', city: 'اربیل', currency: 'دینار',
    rates: { دینار: 168, دلار: 220000, درهم: 59900, یوان: 30900 },
    freightPerKg: 1000000, clearancePct: 0, otherPct: 1, feePct: 1.6, targetPct: 18, undercutPct: 1, budget: 25000000,
    startedAt: ago(60 * 27), buyer: 'بهشاد', status: 'open', activeVendor: 'gv3',
    visits: [{ vendorId: 'gv1', in: ago(60 * 26), out: ago(60 * 24) }, { vendorId: 'gv2', in: ago(60 * 23), out: ago(60 * 22) }, { vendorId: 'gv3', in: ago(45) }],
  }
  const by = 'بهشاد'
  const scans: GyScan[] = [
    { id: 'gs1', at: ago(60 * 25.5), by, tripId: trip.id, sample: 'jbl', text: 'jbl charge 5', refId: 'r-jbl-c5', confidence: 0.96, v: { رنگ: 'مشکی' }, cond: 'آکبند', vendorId: 'gv1', price: 100000, qty: 6, decision: 'buy', boughtQty: 6, boughtAt: ago(60 * 25), lines: [{ v: { رنگ: 'مشکی' }, qty: 4 }, { v: { رنگ: 'آبی' }, qty: 2 }] },
    { id: 'gs2', at: ago(60 * 25.2), by, tripId: trip.id, sample: 'xm5', refId: 'r-xm5', confidence: 0.93, v: { رنگ: 'مشکی' }, cond: 'آکبند', vendorId: 'gv1', price: 470000, qty: 3, decision: 'skip', note: 'سود زیر هدف؛ در ایران ارزان‌تر پیدا می‌شود' },
    { id: 'gs3', at: ago(60 * 22.5), by, tripId: trip.id, text: 'anker 737', refId: 'r-anker737', confidence: 0.9, v: { رنگ: 'مشکی' }, cond: 'استوک تمیز', vendorId: 'gv2', price: 95000, qty: 4, decision: 'buy', suspect: { reasons: ['قیمت غیرعادی پایین', 'برچسب یا سریال'], note: 'سریال روی جعبه و بدنه یکی نیست؛ قیمت حدود ۲۰٪ زیر بقیهٔ بازار', at: ago(60 * 22.4), by }, boughtQty: 4, boughtAt: ago(60 * 22.3) },
    { id: 'gs4', at: ago(60 * 22.4), by, tripId: trip.id, sample: 'mx3s', refId: 'r-mx3s', confidence: 0.88, v: { رنگ: 'گرافیتی' }, cond: 'آکبند', vendorId: 'gv2', price: 142000, qty: 10, decision: 'maybe', note: 'قیمت را در مغازه‌های دیگر هم بپرس' },
    { id: 'gs5', at: ago(40), by, tripId: trip.id, text: 'mx master 3s graphite', refId: 'r-mx3s', confidence: 0.97, v: { رنگ: 'گرافیتی' }, cond: 'آکبند', vendorId: 'gv3', price: 128000, qty: 10, decision: 'pending' },
    { id: 'gs6', at: ago(32), by, tripId: trip.id, sample: 't7', refId: 'r-t7s-2tb', confidence: 0.81, v: { ظرفیت: '۲ ترابایت', رنگ: 'مشکی' }, cond: 'آکبند', vendorId: 'gv3', price: 205000, qty: 5, decision: 'pending', note: 'روی جعبه 2TB نوشته؛ با ۱ ترابایتی اشتباه نشود' },
    { id: 'gs7', at: ago(20), by, tripId: trip.id, text: 'keychron k2 pro brown rgb', refId: 'r-k2pro', confidence: 0.92, v: { سوئیچ: 'قهوه‌ای', نور: 'RGB' }, cond: 'آکبند', vendorId: 'gv3', price: 150000, qty: 3, decision: 'pending' },
    { id: 'gs9', at: ago(60 * 22.2), by, tripId: trip.id, text: 'شارژر فندکی دوپورت', manual: { name: 'شارژر فندکی خودرو دوپورت (بی‌برند)' }, v: {}, cond: 'آکبند', vendorId: 'gv2', price: 7000, qty: 12, decision: 'buy', boughtQty: 12, boughtAt: ago(60 * 22.1), note: 'غنی‌یاب پیدا نکرد؛ فقط برای فاکتور' },
    { id: 'gp1', at: ago(60 * 24 * 61), by, tripId: past.id, text: 'anker 737', refId: 'r-anker737', confidence: 0.95, v: { رنگ: 'مشکی' }, cond: 'آکبند', vendorId: 'gv4', price: 112000, qty: 5, decision: 'buy', boughtQty: 5, boughtAt: ago(60 * 24 * 61 - 20), sent: { batchId: 'IN-GY-1405-00', itemId: 'gp1', at: ago(60 * 24 * 59) } },
    { id: 'gp2', at: ago(60 * 24 * 61 - 30), by, tripId: past.id, sample: 'jbl', refId: 'r-jbl-c5', confidence: 0.94, v: { رنگ: 'مشکی' }, cond: 'آکبند', vendorId: 'gv4', price: 98000, qty: 3, decision: 'buy', boughtQty: 3, boughtAt: ago(60 * 24 * 61 - 40), lines: [{ v: { رنگ: 'مشکی' }, qty: 2 }, { v: { رنگ: 'قرمز' }, qty: 1 }], sent: { batchId: 'IN-GY-1405-00', itemId: 'gp2', at: ago(60 * 24 * 59) } },
    { id: 'gp3', at: ago(60 * 24 * 61 - 50), by, tripId: past.id, text: 'کابل تایپ‌سی بافتی ۲ متری', manual: { name: 'کابل USB-C بافتی ۲ متری', brand: 'بی‌برند' }, v: {}, cond: 'آکبند', vendorId: 'gv4', price: 2500, qty: 40, decision: 'buy', boughtQty: 40, boughtAt: ago(60 * 24 * 61 - 55) },
    { id: 'gs8', at: ago(12), by, tripId: trip.id, text: 'zenbook 14 oled 16gb 1tb', refId: 'r-zenbook14', confidence: 0.94, v: { رم: '۱۶ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'سرمه‌ای' }, cond: 'آکبند', vendorId: 'gv3', price: 1050000, qty: 3, decision: 'buy', boughtQty: 3, boughtAt: ago(8), lines: [{ v: { رم: '۱۶ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'سرمه‌ای' }, qty: 2 }, { v: { رم: '۳۲ گیگابایت', حافظه: '۱ ترابایت', رنگ: 'سرمه‌ای' }, qty: 1, price: 1230000 }], note: 'یکی ۳۲ گیگ رم داشت؛ جداگانه قیمت داد' },
  ]
  const refs = makeRefs()
  const title = (id?: string, sc?: GyScan) => refs.find((r) => r.id === id)?.title ?? sc?.manual?.name ?? 'کالای ناشناخته'
  const vn = (id?: string) => vendors.find((v) => v.id === id)?.name
  // تاریخچهٔ نمونه، ساخته‌شده از همان سفر و استعلام‌ها
  const ev: Omit<GyEvent, 'id' | 'by' | 'tripId'>[] = [
    { at: trip.startedAt, kind: 'trip', title: 'سفر تازه', detail: trip.title },
    ...vendors.map((v) => ({ at: v.at, kind: 'vendor' as const, title: 'ثبت فروشندهٔ تازه', detail: v.name, vendorId: v.id })),
    ...trip.visits.flatMap((x) => [{ at: x.in, kind: 'enter' as const, title: 'ورود به فروشگاه', detail: vn(x.vendorId), vendorId: x.vendorId }, ...(x.out ? [{ at: x.out, kind: 'leave' as const, title: 'خروج از فروشگاه', detail: vn(x.vendorId), vendorId: x.vendorId }] : [])]),
    ...scans.filter((x) => x.tripId === trip.id).map((x) => ({ at: x.at, kind: 'search' as const, title: 'استعلام کالا', detail: title(x.refId, x), scanId: x.id, query: x.text, photos: x.sample || x.photo ? 1 : 0, vendorId: x.vendorId })),
    ...scans.filter((x) => x.price && x.tripId === trip.id).map((x) => ({ at: new Date(new Date(x.at).getTime() + 9e4).toISOString(), kind: 'price' as const, title: 'ثبت قیمت فروشنده', detail: title(x.refId, x), scanId: x.id, vendorId: x.vendorId, value: `${nf(x.price!)} ${trip.currency}` })),
    ...scans.filter((x) => x.decision !== 'pending' && x.tripId === trip.id).map((x) => ({ at: x.boughtAt ?? new Date(new Date(x.at).getTime() + 3e5).toISOString(), kind: x.decision as 'buy' | 'maybe' | 'skip', title: { buy: 'ثبت خرید', maybe: 'شاید بعداً', skip: 'نخریدیم' }[x.decision as 'buy'], detail: title(x.refId, x), scanId: x.id, vendorId: x.vendorId, value: x.decision === 'buy' ? (x.lines ?? [{ v: x.v, qty: x.boughtQty ?? x.qty }]).map((l) => `${nf(l.qty)} عدد ${Object.values(l.v).join(' ')}`).join('، ') : undefined })),
  ]
  const events: GyEvent[] = ev.sort((a, b) => b.at.localeCompare(a.at)).map((e, i) => ({ ...e, id: `ge${i + 1}`, by, tripId: trip.id }))
  return { trips: [trip, past], activeTrip: trip.id, vendors, scans, refs, sources: Object.fromEntries(GY_SOURCES.map((s) => [s.key, true])), events }
}

/** عکس‌های نمونه برای آزمایش تشخیص (در نسخهٔ نهایی همان عکس دوربین است) */
export const GY_SAMPLES: { key: string; refId: string; label: string; image?: string; v?: Record<string, string> }[] = [
  { key: 'xm5', refId: 'r-xm5', label: 'هدفون سونی روی ویترین', image: './products/p5-500.webp', v: { رنگ: 'مشکی' } },
  { key: 'kindle', refId: 'r-kindle', label: 'کتاب‌خوان در جعبه', image: './products/p8-500.webp', v: { حافظه: '۱۶ گیگابایت', نسخه: 'با تبلیغ' } },
  { key: 'apmax', refId: 'r-apmax', label: 'هدست اپل', image: './products/p2-500.webp', v: { رنگ: 'نیمه‌شب' } },
  { key: 'jbl', refId: 'r-jbl-c5', label: 'اسپیکر JBL در قفسه', v: { رنگ: 'مشکی' } },
  { key: 'mx3s', refId: 'r-mx3s', label: 'ماوس لاجیتک در جعبه', v: { رنگ: 'گرافیتی' } },
  { key: 't7', refId: 'r-t7s-2tb', label: 'اس‌اس‌دی سامسونگ', v: { ظرفیت: '۲ ترابایت', رنگ: 'مشکی' } },
  { key: 'gopro', refId: 'r-gopro12', label: 'دوربین گوپرو', v: { بسته: 'استاندارد' } },
  { key: 'anker', refId: 'r-anker737', label: 'پاوربانک انکر', v: { رنگ: 'مشکی' } },
  { key: 'zenbook', refId: 'r-zenbook14', label: 'لپ‌تاپ ایسوس در ویترین', v: { رنگ: 'سرمه‌ای' } },
]
