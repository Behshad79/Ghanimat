// ایمیل سازمانی غنیمت: صندوق‌های شخصی (yasin@ghanimat.com) و مشترک (info@، support@، …) روی دامنهٔ خود شرکت.
// در نسخهٔ واقعی، ساخت صندوق از API سرویس ایمیل (Mailcow) و خواندن و ارسال از IMAP/SMTP انجام می‌شود؛ اینجا همان رفتار با دادهٔ نمونه شبیه‌سازی شده است.
const ago = (m: number) => new Date(Date.now() - m * 60000).toISOString()

export type MailPerm = 'read' | 'send' | 'manage'
export type MailFolder = 'inbox' | 'sent' | 'drafts' | 'archive' | 'spam' | 'trash'
export type MailAttachment = { name: string; size: number; type: string; data?: string }
export type MailMessage = {
  id: string; box: string; folder: MailFolder; thread: string
  from: { name: string; email: string }; to: string[]; cc: string[]; bcc?: string[]
  subject: string; body: string; at: string; read: boolean; starred: boolean
  attachments: MailAttachment[]; sentBy?: string; label?: string
}
export type Mailbox = {
  id: string; address: string; name: string; kind: 'personal' | 'shared' | 'system'
  ownerId?: string; members: { userId: string; perm: MailPerm }[]
  status: 'active' | 'suspended' | 'pending'; quotaMB: number; usedMB: number
  forwardTo?: string; autoReply?: { on: boolean; text: string }; signature: string
  appPasswords: number; lastLogin?: string; created: string; aliases: string[]
}

/** نام لاتین اعضا برای ساخت آدرس؛ هنگام ساخت عضو تازه از مدیر کل پرسیده می‌شود */
export const LATIN: Record<string, string> = { u1: 'behshad', u2: 'nima', u3: 'arash', u4: 'yasin', u5: 'sara', u6: 'maryam', u7: 'pouya', u8: 'hasti', u9: 'office' }

export const FOLDERS: [MailFolder, string][] = [['inbox', 'صندوق ورودی'], ['sent', 'ارسال‌شده'], ['drafts', 'پیش‌نویس'], ['archive', 'بایگانی'], ['spam', 'هرزنامه'], ['trash', 'سطل زباله']]
export const PERM_LABEL: Record<MailPerm, string> = { read: 'فقط خواندن', send: 'خواندن و پاسخ', manage: 'مدیریت کامل' }

const sig = (name: string, role: string) => `${name}\n${role} · فروشگاه غنیمت\nghanimat.com · ۰۲۱-۸۲۸۰۶۰۷۴`

export function makeMail() {
  const box = (id: string, address: string, name: string, kind: Mailbox['kind'], members: Mailbox['members'], extra: Partial<Mailbox> = {}): Mailbox => ({
    id, address, name, kind, members, status: 'active', quotaMB: kind === 'shared' ? 10240 : 5120, usedMB: 0, signature: '', appPasswords: 0, created: ago(60 * 24 * 40), aliases: [], ...extra,
  })
  const boxes: Mailbox[] = [
    box('mb-info', 'info@ghanimat.com', 'اطلاعات و ارتباط عمومی', 'shared', [{ userId: 'u1', perm: 'manage' }, { userId: 'u9', perm: 'send' }, { userId: 'u5', perm: 'read' }], { usedMB: 1840, signature: sig('تیم غنیمت', 'ارتباط عمومی'), aliases: ['hello@ghanimat.com'], lastLogin: ago(12) }),
    box('mb-support', 'support@ghanimat.com', 'پشتیبانی مشتریان', 'shared', [{ userId: 'u5', perm: 'send' }, { userId: 'u2', perm: 'send' }, { userId: 'u1', perm: 'manage' }], { usedMB: 3120, signature: sig('پشتیبانی غنیمت', 'شنبه تا پنجشنبه ۹ تا ۲۱'), autoReply: { on: true, text: 'پیام شما رسید. کارشناس پشتیبانی در ساعات کاری (شنبه تا پنجشنبه ۹ تا ۲۱) پاسخ می‌دهد. برای پیگیری سریع‌تر، شمارهٔ سفارش را در پاسخ بنویسید.' }, lastLogin: ago(4) }),
    box('mb-sales', 'sales@ghanimat.com', 'فروش سازمانی و همکاری', 'shared', [{ userId: 'u7', perm: 'send' }, { userId: 'u1', perm: 'manage' }], { usedMB: 640, signature: sig('فروش سازمانی غنیمت', 'همکاری و خرید عمده'), lastLogin: ago(95) }),
    box('mb-finance', 'finance@ghanimat.com', 'مالی و تسویه', 'shared', [{ userId: 'u6', perm: 'send' }, { userId: 'u1', perm: 'manage' }], { usedMB: 980, signature: sig('واحد مالی غنیمت', 'تسویه و صورت‌حساب'), lastLogin: ago(40) }),
    box('mb-noreply', 'noreply@ghanimat.com', 'ارسال خودکار سیستم', 'system', [{ userId: 'u1', perm: 'manage' }], { usedMB: 210, signature: '', quotaMB: 2048, lastLogin: ago(2) }),
    box('mb-u1', 'behshad@ghanimat.com', 'بهشاد', 'personal', [], { ownerId: 'u1', usedMB: 1210, signature: sig('بهشاد', 'مدیر کل'), appPasswords: 2, lastLogin: ago(6) }),
    box('mb-u4', 'yasin@ghanimat.com', 'یاسین', 'personal', [], { ownerId: 'u4', usedMB: 420, signature: sig('یاسین', 'مدیر کل دوم و انبار مهاباد'), appPasswords: 1, lastLogin: ago(180) }),
    box('mb-u2', 'nima@ghanimat.com', 'نیما', 'personal', [], { ownerId: 'u2', usedMB: 530, signature: sig('نیما', 'مدیر عملیات'), lastLogin: ago(30) }),
    box('mb-u5', 'sara@ghanimat.com', 'سارا', 'personal', [], { ownerId: 'u5', usedMB: 300, signature: sig('سارا', 'کارشناس پشتیبانی'), lastLogin: ago(15) }),
    box('mb-u6', 'maryam@ghanimat.com', 'مریم', 'personal', [], { ownerId: 'u6', usedMB: 610, signature: sig('مریم', 'کارشناس مالی'), lastLogin: ago(50) }),
  ]
  let n = 0
  const msg = (b: string, folder: MailFolder, from: [string, string], to: string[], subject: string, body: string, m: number, extra: Partial<MailMessage> = {}): MailMessage => ({
    id: `ml${++n}`, box: b, folder, thread: `th${n}`, from: { name: from[0], email: from[1] }, to, cc: [], subject, body, at: ago(m), read: folder !== 'inbox', starred: false, attachments: [], ...extra,
  })
  const messages: MailMessage[] = [
    msg('mb-support', 'inbox', ['محمدرضا کیانی', 'm.kiani@example.com'], ['support@ghanimat.com'], 'پیگیری سفارش GH-10479 — هنوز به دستم نرسیده', 'سلام وقت بخیر.\nسفارشم را دیروز ثبت کردم و نوشته بود ارسال حدود ۳ ساعته در تهران. هنوز به دستم نرسیده و کد رهگیری هم ندارم. لطفاً بررسی کنید.\nممنون', 35, { label: 'سفارش' }),
    msg('mb-support', 'inbox', ['الهام صادقی', 'elham.sadeghi@example.com'], ['support@ghanimat.com'], 'درخواست فاکتور رسمی برای شرکت', 'با سلام،\nبرای خرید هدفون سونی WH-1000XM5 (سفارش GH-10452) فاکتور رسمی به نام شرکت لازم داریم. مشخصات شرکت پیوست شد.\nبا تشکر', 140, { attachments: [{ name: 'مشخصات-شرکت.pdf', size: 184000, type: 'application/pdf' }] }),
    msg('mb-info', 'inbox', ['فروشگاه دیجی‌پارت', 'partner@digipart.example'], ['info@ghanimat.com'], 'پیشنهاد همکاری: تأمین لوازم جانبی اپل', 'سلام.\nما تأمین‌کنندهٔ لوازم جانبی اورجینال اپل هستیم و مایلیم برای عرضه در غنیمت همکاری کنیم. کاتالوگ و لیست قیمت عمده پیوست است.\nمنتظر پاسخ شما هستیم.', 260, { attachments: [{ name: 'catalog-2026.pdf', size: 2400000, type: 'application/pdf' }, { name: 'price-list.xlsx', size: 96000, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }], label: 'همکاری' }),
    msg('mb-info', 'inbox', ['خبرنگار تک‌نیوز', 'editor@technews.example'], ['info@ghanimat.com'], 'درخواست مصاحبه دربارهٔ بازار کالای اوپن‌باکس', 'با سلام،\nدر حال تهیهٔ گزارشی دربارهٔ بازار کالای اوپن‌باکس و استوک در ایران هستیم. اگر امکانش هست، یک گفتگوی کوتاه با مدیر فروشگاه داشته باشیم.', 720),
    msg('mb-finance', 'inbox', ['تسویهٔ اسنپ‌پی', 'settlement@snapppay.example'], ['finance@ghanimat.com'], 'گزارش تسویهٔ هفتگی — هفتهٔ سوم آبان', 'گزارش تسویهٔ اقساطی هفتهٔ جاری پیوست است. جمع قابل تسویه پس از کسر کارمزد: ۱۸۴٬۲۰۰٬۰۰۰ تومان.', 300, { attachments: [{ name: 'settlement-week3.csv', size: 32000, type: 'text/csv' }], label: 'تسویه' }),
    msg('mb-sales', 'inbox', ['واحد خرید شرکت آریا', 'procurement@arya.example'], ['sales@ghanimat.com'], 'استعلام خرید ۱۲ دستگاه MacBook Air M2', 'سلام.\nبرای تجهیز تیم طراحی، ۱۲ دستگاه MacBook Air M2 با گارانتی لازم داریم. لطفاً قیمت، شرایط اقساطی سازمانی و زمان تحویل را اعلام کنید.', 410, { label: 'عمده' }),
    msg('mb-u1', 'inbox', ['یاسین', 'yasin@ghanimat.com'], ['behshad@ghanimat.com'], 'گزارش موجودی انبار مهاباد', 'سلام بهشاد جان.\nشمارش هفتگی انبار مهاباد انجام شد. دو کالا مغایرت دارد که توضیحش در فایل پیوست است.', 90, { attachments: [{ name: 'stock-count-mahabad.xlsx', size: 54000, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }] }),
    msg('mb-u4', 'sent', ['یاسین', 'yasin@ghanimat.com'], ['behshad@ghanimat.com'], 'گزارش موجودی انبار مهاباد', 'سلام بهشاد جان.\nشمارش هفتگی انبار مهاباد انجام شد. دو کالا مغایرت دارد که توضیحش در فایل پیوست است.', 90, { attachments: [{ name: 'stock-count-mahabad.xlsx', size: 54000, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }] }),
    msg('mb-u4', 'inbox', ['شرکت حمل بار سریع', 'ops@cargo.example'], ['yasin@ghanimat.com'], 'زمان بارگیری محمولهٔ هفتهٔ بعد', 'سلام آقای یاسین. بارگیری محمولهٔ تهران به مهاباد پنجشنبه ساعت ۸ صبح انجام می‌شود.', 600),
    msg('mb-u2', 'inbox', ['پست پیشتاز', 'noreply@post.example'], ['nima@ghanimat.com'], 'رسید تحویل مرسوله‌های امروز', 'تعداد ۱۴ مرسولهٔ امروز تحویل شد. فهرست کامل در فایل پیوست.', 200, { attachments: [{ name: 'post-receipts.pdf', size: 230000, type: 'application/pdf' }] }),
    msg('mb-u6', 'inbox', ['حسابداری مالیاتی', 'tax@advisor.example'], ['maryam@ghanimat.com'], 'یادآوری اظهارنامهٔ ارزش افزوده', 'یادآوری: مهلت ارسال اظهارنامهٔ فصل جاری تا ۱۵ آذر است.', 1400),
    msg('mb-support', 'sent', ['پشتیبانی غنیمت', 'support@ghanimat.com'], ['customer@example.com'], 'پاسخ: وضعیت گارانتی', 'سلام. کالای شما در مرکز خدمات غنیمت در حال بررسی است و نتیجه حداکثر تا ۴۸ ساعت اعلام می‌شود.', 500, { sentBy: 'u5' }),
    msg('mb-noreply', 'sent', ['غنیمت', 'noreply@ghanimat.com'], ['m.kiani@example.com'], 'سفارش GH-10479 ثبت شد', 'سفارش شما با موفقیت ثبت شد. ارسال: ۳ ساعته در مناطق تحت پوشش تهران و البرز.', 1500),
  ]
  messages.filter((m) => ['ml3', 'ml5'].includes(m.id)).forEach((m) => { m.starred = true })
  return {
    domain: 'ghanimat.com',
    provider: { name: 'Mailcow (سرور اختصاصی)', host: 'mail.ghanimat.com', webmail: 'https://mail.ghanimat.com/SOGo', imap: 'mail.ghanimat.com:993 (SSL)', smtp: 'mail.ghanimat.com:587 (STARTTLS)', connected: true, lastSync: ago(1) },
    dns: [
      { type: 'MX', host: '@', value: 'mail.ghanimat.com (اولویت ۱۰)', ok: true },
      { type: 'TXT', host: '@', value: 'v=spf1 mx include:relay.ghanimat.com -all', ok: true, label: 'SPF' },
      { type: 'TXT', host: 'dkim._domainkey', value: 'v=DKIM1; k=rsa; p=MIIBIjANBg…', ok: true, label: 'DKIM' },
      { type: 'TXT', host: '_dmarc', value: 'v=DMARC1; p=quarantine; rua=mailto:dmarc@ghanimat.com', ok: false, label: 'DMARC' },
      { type: 'CNAME', host: 'autodiscover', value: 'mail.ghanimat.com', ok: true, label: 'تنظیم خودکار اپ‌ها' },
    ],
    policy: { logOversight: true, notifyOwner: false, retentionDays: 730, forbidForwardOutside: true, require2FA: true, maxAttachMB: 25 },
    boxes, messages,
  }
}
