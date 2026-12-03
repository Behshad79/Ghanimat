// تأمین هوشمند: درخواست قیمت و نمونه از چند تأمین‌کنندهٔ چینی (RFQ)، و رصد قیمت رقبا برای هر کالا
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString()

export type SampleState = 'none' | 'requested' | 'received' | 'approved' | 'rejected'
export const SAMPLE_L: Record<SampleState, { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }> = {
  none: { label: 'نمونه نخواستیم', tone: 'neutral' }, requested: { label: 'نمونه در راه', tone: 'info' }, received: { label: 'نمونه رسید، منتظر بررسی', tone: 'warning' },
  approved: { label: 'نمونه تأیید شد', tone: 'success' }, rejected: { label: 'نمونه رد شد', tone: 'danger' },
}
export type Quote = { id: string; supplier: string; platform: string; unitPrice: number; moq: number; leadDays: number; sample: SampleState; sampleNote?: string; rating?: number; tradeAssurance?: boolean }
export type Rfq = { id: string; title: string; spec: string; qty: number; targetToman?: number; status: 'open' | 'decided' | 'ordered' | 'cancelled'; chosen?: string; at: string; by: string; quotes: Quote[]; batchId?: string }
export const makeRfqs = (): Rfq[] => [
  { id: 'RFQ-031', title: 'هندزفری بی‌سیم ANC', spec: 'بلوتوث ۵.۳، ANC تا ۳۵ دسی‌بل، کیس با شارژ USB-C، جعبهٔ بدون لوگو', qty: 300, targetToman: 1450000, status: 'open', at: day(-6), by: 'بهشاد',
    quotes: [
      { id: 'q1', supplier: 'Shenzhen Audio Tech', platform: 'علی‌بابا', unitPrice: 95, moq: 200, leadDays: 12, sample: 'approved', rating: 4.7, tradeAssurance: true, sampleNote: 'کیفیت صدا خوب، کیس کمی خط دارد' },
      { id: 'q2', supplier: 'Guangzhou Sound Co.', platform: '۱۶۸۸', unitPrice: 78, moq: 500, leadDays: 18, sample: 'received', rating: 4.4 },
      { id: 'q3', supplier: 'Dongguan Earbuds', platform: 'علی‌بابا', unitPrice: 102, moq: 100, leadDays: 9, sample: 'requested', rating: 4.8, tradeAssurance: true },
    ] },
  { id: 'RFQ-032', title: 'پاوربانک ۲۰٬۰۰۰ میلی‌آمپر ۲۲.۵ وات', spec: 'سلول A، نمایشگر درصد، USB-C دوطرفه، گواهی MSDS برای حمل هوایی', qty: 150, targetToman: 3290000, status: 'decided', chosen: 'q5', at: day(-14), by: 'بهشاد', batchId: 'IN-1405-C1',
    quotes: [
      { id: 'q4', supplier: 'Yiwu Power', platform: 'بازار ییوو', unitPrice: 240, moq: 300, leadDays: 15, sample: 'rejected', sampleNote: 'ظرفیت واقعی ۱۶ هزار' },
      { id: 'q5', supplier: 'Shenzhen Cell Factory', platform: 'کارخانه (مستقیم)', unitPrice: 270, moq: 100, leadDays: 10, sample: 'approved', rating: 4.9, tradeAssurance: true },
    ] },
]

export type CompPrice = { site: string; price: number; inStock: boolean; at: string; url?: string }
export type CompWatch = { id: string; productId?: string; name: string; ours: number; cost: number; competitors: CompPrice[] }
export const COMP_SITES = ['ترب (کمترین)', 'دیجی‌کالا', 'تکنولایف', 'اینستاگرام (فروشندهٔ مشابه)'] as const
export const makeCompWatch = (): CompWatch[] => [
  { id: 'cw1', productId: 'p3', name: 'MacBook Air M2 ۲۵۶ گیگ', ours: 55900000, cost: 48200000, competitors: [{ site: 'ترب (کمترین)', price: 56400000, inStock: true, at: day(0) }, { site: 'دیجی‌کالا', price: 58900000, inStock: true, at: day(0) }, { site: 'تکنولایف', price: 57200000, inStock: false, at: day(-1) }] },
  { id: 'cw2', productId: 'p2', name: 'AirPods Max', ours: 27500000, cost: 22900000, competitors: [{ site: 'ترب (کمترین)', price: 26800000, inStock: true, at: day(0) }, { site: 'دیجی‌کالا', price: 29400000, inStock: true, at: day(0) }] },
  { id: 'cw3', name: 'هندزفری بی‌سیم ANC (چین)', ours: 1450000, cost: 1020000, competitors: [{ site: 'ترب (کمترین)', price: 1390000, inStock: true, at: day(0) }, { site: 'اینستاگرام (فروشندهٔ مشابه)', price: 1250000, inStock: true, at: day(-2) }] },
  { id: 'cw4', name: 'پاوربانک ۲۰ هزار ۲۲.۵ وات', ours: 3290000, cost: 2650000, competitors: [{ site: 'ترب (کمترین)', price: 3450000, inStock: true, at: day(0) }, { site: 'دیجی‌کالا', price: 3690000, inStock: true, at: day(0) }] },
]
export const compCfgDefault = () => ({ alertPct: 3, autoRefreshHours: 6, sources: [...COMP_SITES] as string[], ignoreOutOfStock: true })
