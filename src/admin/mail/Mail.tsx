import { useMemo, useRef, useState } from 'react'
import { Archive, AtSign, Eye, Forward, Inbox, KeyRound, Mail as MailIcon, Paperclip, PauseCircle, PenSquare, PlayCircle, Plus, Reply, ReplyAll, Search, Send, ShieldCheck, Smartphone, Star, Trash2, X } from 'lucide-react'
import { Badge, Button, Card, copyText, cx, EmptyState, Field, Input, Progress, Segmented, Select, Tabs, Textarea, Toggle } from '@/shared/ui/base'
import { KPI, Page } from '@/shared/ui/page'
import { confirm, Modal, toast } from '@/shared/ui/overlay'
import { currentUser, fakeCall, getDB, getSession, isChief, mutate, notify, ROLES, useDB, useSession } from '@/shared/lib/store'
import { fa, jdate, num, rel } from '@/shared/lib/fa'
import { FOLDERS, LATIN, PERM_LABEL, type MailAttachment, type Mailbox, type MailFolder, type MailMessage, type MailPerm } from '@/shared/data/mail'
import type { DB } from '@/shared/data/seed'
import { useTab } from '../pages/_shared'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const kb = (b: number) => (b >= 1048576 ? `${fa((b / 1048576).toFixed(1))} مگابایت` : `${fa(Math.max(1, Math.round(b / 1024)))} کیلوبایت`)
const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const split = (s: string) => s.split(/[,،;\s]+/).map((x) => x.trim()).filter(Boolean)

/** سطح دسترسی کاربر فعلی به یک صندوق؛ مدیر کل به همه دسترسی کامل دارد (صندوق شخصی دیگران = نظارت) */
export function permFor(b: Mailbox, userId?: string | null): MailPerm | null {
  if (!userId) return null
  if (b.ownerId === userId) return 'manage'
  const m = b.members.find((x) => x.userId === userId)?.perm
  if (m) return m
  return isChief() ? 'manage' : null
}
/** صندوق‌هایی که کاربر فعلی می‌بیند */
export const myBoxes = (d: DB, userId?: string | null) => d.mail.boxes.filter((b) => b.status !== 'pending' && permFor(b, userId))
/** تعداد ایمیل خوانده‌نشدهٔ صندوق‌های خود فرد (برای شمارندهٔ منو) */
export const myUnread = (d: DB) => { const u = currentUser(); if (!u || !d.mail) return 0; const ids = new Set(d.mail.boxes.filter((b) => b.ownerId === u.id || b.members.some((m) => m.userId === u.id)).map((b) => b.id)); return d.mail.messages.filter((m) => ids.has(m.box) && m.folder === 'inbox' && !m.read).length }
const isOversight = (b: Mailbox, userId?: string | null) => b.kind === 'personal' && b.ownerId !== userId && !b.members.some((m) => m.userId === userId)

const seen = new Set<string>()
/** هر بار که مدیر کل صندوق شخصی دیگری را باز می‌کند، در لاگ ممیزی ثبت می‌شود (و در صورت فعال بودن، به صاحب صندوق خبر داده می‌شود) */
function logOversight(b: Mailbox) {
  const key = `${getSession().userId}:${b.id}`; if (seen.has(key)) return; seen.add(key)
  mutate(() => {}, { action: 'مشاهدهٔ صندوق ایمیل عضو (نظارت مدیر کل)', target: b.address })
  if (getDB().mail.policy.notifyOwner) notify('صندوق ایمیل شما مشاهده شد', `${currentUser()?.name ?? 'مدیر کل'} صندوق ${b.address} را برای نظارت باز کرد.`, '/admin/mail', 'سازمان')
}

type Draft = { id?: string; from: string; to: string; cc: string; bcc: string; showBcc: boolean; subject: string; body: string; attachments: MailAttachment[]; sig: boolean; replyOf?: string }

/** ایمیل سازمانی: صندوق‌های شخصی و مشترک روی دامنهٔ غنیمت، نوشتن و پیوست، مدیریت حساب‌ها و نظارت مدیر کل */
export function Mail() {
  const d = useDB(); const s = useSession(); const me = currentUser(); const chief = isChief(s)
  const [tab, setTab] = useTab('inbox')
  const boxes = myBoxes(d, me?.id)
  const unread = (id: string) => d.mail.messages.filter((m) => m.box === id && m.folder === 'inbox' && !m.read).length
  const totalUnread = boxes.reduce((a, b) => a + unread(b.id), 0)
  return (
    <Page title="ایمیل سازمانی" module="mail" sub={`صندوق‌های @${d.mail.domain}: ایمیل شخصی هر عضو و صندوق‌های مشترک مثل info@ و support@`}
      tabs={<Tabs value={tab} onChange={setTab} tabs={[{ id: 'inbox', label: 'صندوق‌ها', count: totalUnread || undefined }, { id: 'accounts', label: 'حساب‌ها و دسترسی', count: chief ? d.mail.boxes.length : undefined }, { id: 'connect', label: 'اتصال در موبایل و وب‌میل' }, ...(chief ? [{ id: 'domain', label: 'دامنه، سرویس و سیاست‌ها' }] : [])]} />}>
      {tab === 'inbox' && <Client boxes={boxes} />}
      {tab === 'accounts' && <Accounts />}
      {tab === 'connect' && <Connect />}
      {tab === 'domain' && chief && <Domain />}
    </Page>
  )
}

// ───────────────────────── صندوق‌ها ─────────────────────────
function Client({ boxes }: { boxes: Mailbox[] }) {
  const d = useDB(); const me = currentUser()
  const own = boxes.filter((b) => b.ownerId === me?.id); const shared = boxes.filter((b) => b.kind !== 'personal'); const watch = boxes.filter((b) => isOversight(b, me?.id))
  const [boxId, setBoxId] = useState(() => [...own, ...shared].find((b) => unreadOf(d, b.id) > 0)?.id ?? own[0]?.id ?? boxes[0]?.id ?? ''); const [folder, setFolder] = useState<MailFolder>('inbox')
  const [q, setQ] = useState(''); const [only, setOnly] = useState<'all' | 'unread' | 'star' | 'attach'>('all'); const [openId, setOpenId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const box = boxes.find((b) => b.id === boxId); const perm = box ? permFor(box, me?.id) : null
  if (!boxes.length) return <Card><EmptyState icon={<MailIcon size={22} />} title="هنوز صندوق ایمیلی برای شما ساخته نشده است." desc="مدیر کل از «حساب‌ها و دسترسی» برایتان ایمیل سازمانی می‌سازد یا به یک صندوق مشترک دسترسی می‌دهد." /></Card>
  const list = d.mail.messages.filter((m) => m.box === boxId && m.folder === folder)
    .filter((m) => only === 'all' || (only === 'unread' ? !m.read : only === 'star' ? m.starred : m.attachments.length > 0))
    .filter((m) => !q || `${m.subject} ${m.body} ${m.from.name} ${m.from.email} ${m.to.join(' ')}`.includes(q))
    .sort((a, b) => b.at.localeCompare(a.at))
  const open = d.mail.messages.find((m) => m.id === openId && m.box === boxId)
  const pick = (b: Mailbox) => { setBoxId(b.id); setFolder('inbox'); setOpenId(null); if (isOversight(b, me?.id) && d.mail.policy.logOversight) logOversight(b) }
  const upd = (id: string, fn: (m: MailMessage) => void, action?: string) => mutate((x) => { const m = x.mail.messages.find((y) => y.id === id); if (m) fn(m) }, action ? { action, target: box?.address ?? '' } : undefined)
  const openMsg = (m: MailMessage) => { setOpenId(m.id); if (!m.read) upd(m.id, (x) => { x.read = true }) }
  const canSend = perm === 'send' || perm === 'manage'
  const newDraft = (patch: Partial<Draft> = {}): Draft => ({ from: canSend ? boxId : (boxes.find((b) => ['send', 'manage'].includes(permFor(b, me?.id) ?? ''))?.id ?? boxId), to: '', cc: '', bcc: '', showBcc: false, subject: '', body: '', attachments: [], sig: true, ...patch })
  const quote = (m: MailMessage) => `\n\n— در ${jdate(m.at)}، ${m.from.name} <${m.from.email}> نوشت:\n${m.body.split('\n').map((l) => `> ${l}`).join('\n')}`
  const reply = (m: MailMessage, all = false) => { const mine = box?.address ?? ''; setDraft(newDraft({ to: m.folder === 'sent' ? m.to.join('، ') : m.from.email, cc: all ? [...m.to, ...m.cc].filter((e) => e !== mine && e !== m.from.email).join('، ') : '', subject: /^پاسخ:/.test(m.subject) ? m.subject : `پاسخ: ${m.subject}`, body: quote(m), replyOf: m.thread })) }
  const forward = (m: MailMessage) => setDraft(newDraft({ subject: `هدایت: ${m.subject}`, body: `\n\n— پیام هدایت‌شده —\nاز: ${m.from.name} <${m.from.email}>\nتاریخ: ${jdate(m.at)}\nموضوع: ${m.subject}\n\n${m.body}`, attachments: m.attachments }))
  const move = (m: MailMessage, to: MailFolder, label: string) => { upd(m.id, (x) => { x.folder = to }, label); setOpenId(null); toast(`${label} انجام شد.`, { undo: () => upd(m.id, (x) => { x.folder = m.folder }) }) }
  const destroy = async (m: MailMessage) => { if (!(await confirm({ title: 'حذف همیشگی ایمیل؟', body: `«${m.subject}» برای همیشه از ${box?.address} پاک می‌شود و برگشت‌پذیر نیست.`, confirm: 'حذف همیشگی', danger: true }))) return; mutate((x) => { x.mail.messages = x.mail.messages.filter((y) => y.id !== m.id) }, { action: 'حذف همیشگی ایمیل', target: `${box?.address} · ${m.subject}` }); setOpenId(null) }
  const count = (f: MailFolder) => d.mail.messages.filter((m) => m.box === boxId && m.folder === f && (f === 'inbox' || f === 'drafts' ? (f === 'drafts' || !m.read) : false)).length
  const BoxBtn = ({ b }: { b: Mailbox }) => <button type="button" onClick={() => pick(b)} className={cx('flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-right text-12 transition-colors', b.id === boxId ? 'bg-brand-tint text-brand' : 'hover:bg-surface-2')}>
    <AtSign size={14} className="shrink-0" /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{b.name}</span><span className="ltr block truncate text-right text-11 text-t3">{b.address}</span></span>{b.status === 'suspended' && <Badge tone="warning" dot={false}>معلق</Badge>}{unreadOf(d, b.id) > 0 && <span className="rounded-full bg-brand px-1.5 text-11 font-semibold text-white">{fa(unreadOf(d, b.id))}</span>}</button>
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 lg:hidden">
        <div className="flex gap-2"><div className="min-w-0 flex-1"><Select value={boxId} onChange={(v) => { const b = boxes.find((x) => x.id === v); if (b) pick(b) }} options={boxes.map((b) => [b.id, `${b.name} · ${b.address}${unreadOf(d, b.id) ? ` (${fa(unreadOf(d, b.id))})` : ''}`] as [string, string])} other={false} /></div><Button variant="primary" aria-label="نوشتن ایمیل" icon={<PenSquare size={15} />} onClick={() => setDraft(newDraft())} /></div>
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">{FOLDERS.map(([f, l]) => <button key={f} type="button" onClick={() => { setFolder(f); setOpenId(null) }} className={cx('shrink-0 rounded-full border px-3 py-1 text-12', folder === f ? 'border-brand bg-brand-tint text-brand' : 'border-line text-t2')}>{l}</button>)}</div>
      </div>
      <div className="grid gap-3 lg:grid-cols-[250px_minmax(0,380px)_minmax(0,1fr)]">
        <Card pad={false} className="hidden h-fit lg:block">
          <div className="p-3"><Button variant="primary" className="w-full" icon={<PenSquare size={15} />} disabled={!boxes.some((b) => ['send', 'manage'].includes(permFor(b, me?.id) ?? ''))} onClick={() => setDraft(newDraft())}>نوشتن ایمیل</Button></div>
          <div className="space-y-3 px-2 pb-3">
            {own.length > 0 && <div><p className="px-2 pb-1 text-11 font-semibold text-t3">صندوق من</p>{own.map((b) => <BoxBtn key={b.id} b={b} />)}</div>}
            {shared.length > 0 && <div><p className="px-2 pb-1 text-11 font-semibold text-t3">صندوق‌های مشترک</p>{shared.map((b) => <BoxBtn key={b.id} b={b} />)}</div>}
            {watch.length > 0 && <div><p className="flex items-center gap-1 px-2 pb-1 text-11 font-semibold text-t3"><Eye size={12} />صندوق اعضا (نظارت مدیر کل)</p>{watch.map((b) => <BoxBtn key={b.id} b={b} />)}</div>}
            {box && <div className="border-t border-line pt-2"><p className="px-2 pb-1 text-11 font-semibold text-t3">پوشه‌ها</p>{FOLDERS.map(([f, l]) => <button key={f} type="button" onClick={() => { setFolder(f); setOpenId(null) }} className={cx('flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-12', folder === f ? 'bg-surface-2 font-semibold text-t1' : 'text-t2 hover:bg-surface-2')}><span>{l}</span>{count(f) > 0 && <span className="text-11 text-t3">{fa(count(f))}</span>}</button>)}</div>}
          </div>
        </Card>
        <Card pad={false} className={cx('lg:min-h-[560px]', open && 'hidden lg:block')}>
          <div className="space-y-2 border-b border-line p-3">
            <div className="relative"><Search size={14} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-t3" /><Input className="w-full pr-8" placeholder="جست‌وجو در موضوع، متن و فرستنده" value={q} onChange={(e) => setQ(e.target.value)} aria-label="جست‌وجوی ایمیل" /></div>
            <Segmented size="sm" value={only} onChange={setOnly} options={[['all', 'همه'], ['unread', 'خوانده‌نشده'], ['star', 'ستاره‌دار'], ['attach', 'پیوست‌دار']]} />
          </div>
          {box && isOversight(box, me?.id) && <p className="flex items-center gap-1.5 border-b border-line bg-warning-bg px-3 py-2 text-11 text-warning"><Eye size={13} />صندوق شخصی {box.name} را به‌عنوان مدیر کل می‌بینید؛ این مشاهده در لاگ ممیزی ثبت شد.</p>}
          {list.length === 0 ? <EmptyState icon={<Inbox size={20} />} title={q || only !== 'all' ? 'ایمیلی با این فیلتر پیدا نشد.' : 'این پوشه خالی است.'} /> : (
            <ul className="divide-y divide-line">{list.map((m) => (
              <li key={m.id}><button type="button" onClick={() => openMsg(m)} className={cx('block w-full px-3 py-2.5 text-right transition-colors', m.id === openId ? 'bg-brand-tint/60' : 'hover:bg-surface-2')}>
                <div className="flex items-center gap-2"><span className={cx('min-w-0 flex-1 truncate text-13', !m.read ? 'font-bold text-t1' : 'text-t2')}>{folder === 'sent' || folder === 'drafts' ? `به: ${m.to.join('، ') || '—'}` : m.from.name}</span>{m.attachments.length > 0 && <Paperclip size={12} className="text-t3" />}{m.starred && <Star size={12} className="fill-warning text-warning" />}<span className="shrink-0 text-11 text-t3">{rel(m.at)}</span></div>
                <div className={cx('mt-0.5 truncate text-12', !m.read ? 'font-semibold text-t1' : 'text-t2')}>{m.subject || '(بدون موضوع)'}</div>
                <div className="mt-0.5 truncate text-11 text-t3">{m.body.replace(/\n/g, ' ')}</div>
                {m.label && <span className="mt-1 inline-block"><Badge dot={false}>{m.label}</Badge></span>}
              </button></li>))}</ul>
          )}
        </Card>
        <Card className={cx('lg:min-h-[560px]', !open && 'hidden lg:block')}>
          {!open ? <EmptyState icon={<MailIcon size={22} />} title="ایمیلی را از فهرست انتخاب کنید." desc={box ? `${box.address} · ${PERM_LABEL[perm ?? 'read']}` : undefined} /> : (
            <article className="space-y-4">
              <div className="flex flex-wrap items-start gap-2">
                <h2 className="min-w-0 flex-1 text-16 font-bold leading-7">{open.subject || '(بدون موضوع)'}</h2>
                <Button size="sm" variant="ghost" aria-label={open.starred ? 'برداشتن ستاره' : 'ستاره‌دار کردن'} icon={<Star size={15} className={open.starred ? 'fill-warning text-warning' : ''} />} onClick={() => upd(open.id, (x) => { x.starred = !x.starred })} />
                <Button size="sm" variant="ghost" aria-label="بستن" icon={<X size={15} />} onClick={() => setOpenId(null)} />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-surface-2 px-3 py-2 text-12">
                <span><span className="text-t3">از: </span><b>{open.from.name}</b> <span className="ltr text-t2">&lt;{open.from.email}&gt;</span></span>
                <span><span className="text-t3">به: </span><span className="ltr">{open.to.join(', ')}</span></span>
                {open.cc.length > 0 && <span><span className="text-t3">رونوشت: </span><span className="ltr">{open.cc.join(', ')}</span></span>}
                <span className="text-t3">{jdate(open.at)}</span>
                {open.sentBy && <span className="text-t3">ارسال توسط {d.team.find((u) => u.id === open.sentBy)?.name}</span>}
              </div>
              <div className="whitespace-pre-line text-14 leading-8 text-t1">{open.body}</div>
              {open.attachments.length > 0 && <div><p className="mb-2 text-12 font-semibold">{fa(open.attachments.length)} پیوست</p><ul className="flex flex-wrap gap-2">{open.attachments.map((a, i) => (
                <li key={i}><a href={a.data || undefined} download={a.name} onClick={(e) => { if (!a.data) { e.preventDefault(); toast('در نسخهٔ نمایشی، این پیوست نمونه است و فایل واقعی ندارد.') } }} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-12 hover:border-brand/50"><Paperclip size={13} className="text-t3" /><span className="ltr max-w-48 truncate">{a.name}</span><span className="text-t3">{kb(a.size)}</span></a></li>))}</ul></div>}
              <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                <Button size="sm" icon={<Reply size={14} />} disabled={!canSend} onClick={() => reply(open)}>پاسخ</Button>
                <Button size="sm" icon={<ReplyAll size={14} />} disabled={!canSend} onClick={() => reply(open, true)}>پاسخ به همه</Button>
                <Button size="sm" icon={<Forward size={14} />} disabled={!canSend} onClick={() => forward(open)}>هدایت</Button>
                <span className="flex-1" />
                {open.folder !== 'archive' && <Button size="sm" variant="ghost" icon={<Archive size={14} />} disabled={!perm || perm === 'read'} onClick={() => move(open, 'archive', 'بایگانی ایمیل')}>بایگانی</Button>}
                {open.folder === 'inbox' && <Button size="sm" variant="ghost" disabled={!perm || perm === 'read'} onClick={() => move(open, 'spam', 'انتقال به هرزنامه')}>هرزنامه</Button>}
                <Button size="sm" variant="ghost" onClick={() => { upd(open.id, (x) => { x.read = false }); setOpenId(null) }}>خوانده‌نشده</Button>
                {open.folder === 'trash' ? <Button size="sm" variant="danger" icon={<Trash2 size={14} />} disabled={perm !== 'manage'} onClick={() => destroy(open)}>حذف همیشگی</Button>
                  : <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} disabled={!perm || perm === 'read'} onClick={() => move(open, 'trash', 'انتقال به سطل زباله')}>حذف</Button>}
                {open.folder === 'drafts' && <Button size="sm" variant="primary" onClick={() => setDraft({ id: open.id, from: open.box, to: open.to.join('، '), cc: open.cc.join('، '), bcc: '', showBcc: false, subject: open.subject, body: open.body, attachments: open.attachments, sig: false })}>ادامهٔ نوشتن</Button>}
              </div>
              {perm === 'read' && <p className="text-11 text-t3">دسترسی شما به این صندوق «فقط خواندن» است؛ برای پاسخ از مدیر کل دسترسی «خواندن و پاسخ» بگیرید.</p>}
            </article>
          )}
        </Card>
      </div>
      {draft && <Compose draft={draft} setDraft={setDraft} boxes={boxes} />}
    </div>
  )
}
const unreadOf = (d: DB, id: string) => d.mail.messages.filter((m) => m.box === id && m.folder === 'inbox' && !m.read).length

function Compose({ draft, setDraft, boxes }: { draft: Draft; setDraft: (d: Draft | null) => void; boxes: Mailbox[] }) {
  const d = useDB(); const me = currentUser(); const file = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState(false)
  const senders = boxes.filter((b) => ['send', 'manage'].includes(permFor(b, me?.id) ?? '') && b.status === 'active' && (b.kind !== 'system' || isChief()))
  const from = d.mail.boxes.find((b) => b.id === draft.from) ?? senders[0]
  const set = (p: Partial<Draft>) => setDraft({ ...draft, ...p })
  const maxB = d.mail.policy.maxAttachMB * 1048576; const total = draft.attachments.reduce((a, x) => a + x.size, 0)
  const internal = d.mail.boxes.map((b) => b.address)
  const addFiles = async (files: FileList | null) => {
    if (!files) return; const out: MailAttachment[] = []
    for (const f of Array.from(files)) {
      if (total + out.reduce((a, x) => a + x.size, 0) + f.size > maxB) { toast(`حجم پیوست‌ها از ${fa(d.mail.policy.maxAttachMB)} مگابایت بیشتر می‌شود؛ «${f.name}» اضافه نشد. فایل بزرگ را با لینک ابری بفرستید.`, { tone: 'err' }); continue }
      const data = f.size <= 1.5 * 1048576 ? await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(f) }) : undefined
      out.push({ name: f.name, size: f.size, type: f.type || 'application/octet-stream', data })
    }
    set({ attachments: [...draft.attachments, ...out] })
  }
  const body = () => (draft.sig && from?.signature ? `${draft.body.trimEnd()}\n\n--\n${from.signature}` : draft.body)
  const save = () => {
    if (!from) return
    const m: MailMessage = { id: draft.id ?? uid('ml'), box: from.id, folder: 'drafts', thread: draft.replyOf ?? uid('th'), from: { name: from.name, email: from.address }, to: split(draft.to), cc: split(draft.cc), bcc: split(draft.bcc), subject: draft.subject, body: draft.body, at: new Date().toISOString(), read: true, starred: false, attachments: draft.attachments, sentBy: me?.id }
    mutate((x) => { x.mail.messages = [m, ...x.mail.messages.filter((y) => y.id !== m.id)] }); toast('پیش‌نویس ذخیره شد.'); setDraft(null)
  }
  const send = async () => {
    if (!from) return toast('صندوقی با اجازهٔ ارسال ندارید.', { tone: 'err' })
    const to = split(draft.to), cc = split(draft.cc), bcc = split(draft.bcc); const all = [...to, ...cc, ...bcc]
    if (!to.length) return toast('دست‌کم یک گیرنده بنویسید.', { tone: 'err' })
    const bad = all.find((e) => !EMAIL.test(e)); if (bad) return toast(`آدرس «${bad}» درست نیست.`, { tone: 'err' })
    if (!draft.subject.trim() && !(await confirm({ title: 'ارسال بدون موضوع؟', body: 'ایمیل بدون موضوع احتمال رفتن به هرزنامه را بالا می‌برد.', confirm: 'ارسال بدون موضوع' }))) return
    const outside = all.filter((e) => !e.endsWith(`@${d.mail.domain}`)); if (outside.length && draft.attachments.length && !(await confirm({ title: 'ارسال پیوست به بیرون از سازمان', body: `${fa(draft.attachments.length)} پیوست برای ${fa(outside.length)} گیرندهٔ بیرونی (${outside.slice(0, 3).join('، ')}) فرستاده می‌شود. مطمئنید اطلاعات محرمانه در آن نیست؟`, confirm: 'ارسال' }))) return
    setBusy(true)
    try { await fakeCall(true, 700) } catch { setBusy(false); return toast('سرور ایمیل پاسخ نداد؛ ایمیل در پیش‌نویس نگه داشته شد. دوباره تلاش کنید.', { tone: 'err' }) }
    const now = new Date().toISOString(); const thread = draft.replyOf ?? uid('th'); const text = body()
    mutate((x) => {
      if (draft.id) x.mail.messages = x.mail.messages.filter((y) => y.id !== draft.id)
      x.mail.messages.unshift({ id: uid('ml'), box: from.id, folder: 'sent', thread, from: { name: from.name, email: from.address }, to, cc, bcc, subject: draft.subject, body: text, at: now, read: true, starred: false, attachments: draft.attachments, sentBy: me?.id })
      // تحویل داخلی: گیرنده‌های @ghanimat.com (و نام‌های مستعار) همان لحظه در صندوقشان دریافت می‌کنند
      for (const e of all) { const b = x.mail.boxes.find((y) => y.address === e || y.aliases.includes(e)); if (!b || b.id === from.id || b.status !== 'active') continue
        x.mail.messages.unshift({ id: uid('ml'), box: b.id, folder: 'inbox', thread, from: { name: from.name, email: from.address }, to, cc, subject: draft.subject, body: text, at: now, read: false, starred: false, attachments: draft.attachments }) }
    }, { action: 'ارسال ایمیل', target: `${from.address} → ${to.join('، ')}`, after: draft.subject || '(بدون موضوع)' })
    setBusy(false); setDraft(null); toast(`ایمیل از ${from.address} ارسال شد.`)
  }
  return (
    <Modal open wide onClose={() => setDraft(null)} title={draft.subject ? `ایمیل: ${draft.subject}` : 'ایمیل تازه'}
      footer={<div className="flex w-full flex-wrap items-center gap-2"><Button variant="primary" icon={<Send size={14} />} loading={busy} onClick={send}>ارسال</Button><Button onClick={save}>ذخیرهٔ پیش‌نویس</Button><span className="flex-1" /><Button variant="ghost" onClick={() => setDraft(null)}>انصراف</Button></div>}>
      <div className="space-y-3">
        <Field label="از صندوق"><Select value={from?.id ?? ''} onChange={(v) => set({ from: v })} options={senders.map((b) => [b.id, `${b.name} · ${b.address}`] as [string, string])} other={false} /></Field>
        <datalist id="mail-internal">{internal.map((a) => <option key={a} value={a} />)}</datalist>
        <Field label="به" help="چند آدرس را با ویرگول جدا کنید؛ آدرس‌های داخلی غنیمت پیشنهاد می‌شوند."><div className="flex gap-2"><Input list="mail-internal" className="ltr flex-1 text-left" value={draft.to} onChange={(e) => set({ to: e.target.value })} placeholder="name@example.com" />{!draft.showBcc && <Button size="sm" variant="ghost" onClick={() => set({ showBcc: true })}>رونوشت مخفی</Button>}</div></Field>
        <Field label="رونوشت (CC)"><Input list="mail-internal" className="ltr w-full text-left" value={draft.cc} onChange={(e) => set({ cc: e.target.value })} /></Field>
        {draft.showBcc && <Field label="رونوشت مخفی (BCC)"><Input className="ltr w-full text-left" value={draft.bcc} onChange={(e) => set({ bcc: e.target.value })} /></Field>}
        <Field label="موضوع"><Input className="w-full" value={draft.subject} onChange={(e) => set({ subject: e.target.value })} /></Field>
        <Field label="متن"><Textarea rows={9} className="w-full leading-7" value={draft.body} onChange={(e) => set({ body: e.target.value })} /></Field>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={file} type="file" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
          <Button size="sm" icon={<Paperclip size={14} />} onClick={() => file.current?.click()}>پیوست فایل</Button>
          <span className="text-11 text-t3">حداکثر {fa(d.mail.policy.maxAttachMB)} مگابایت{total ? ` · ${kb(total)} استفاده شده` : ''}</span>
          <span className="flex-1" />{from?.signature && <Toggle on={draft.sig} onChange={(v) => set({ sig: v })} text="افزودن امضای صندوق" />}
        </div>
        {draft.attachments.length > 0 && <ul className="flex flex-wrap gap-2">{draft.attachments.map((a, i) => <li key={i} className="flex items-center gap-2 rounded-xl border border-line px-3 py-1.5 text-12"><Paperclip size={12} className="text-t3" /><span className="ltr max-w-44 truncate">{a.name}</span><span className="text-t3">{kb(a.size)}</span><button type="button" aria-label={`حذف ${a.name}`} onClick={() => set({ attachments: draft.attachments.filter((_, j) => j !== i) })} className="text-t3 hover:text-danger"><X size={13} /></button></li>)}</ul>}
      </div>
    </Modal>
  )
}

// ───────────────────────── حساب‌ها و دسترسی ─────────────────────────
type Edit = { id?: string; kind: Mailbox['kind']; owner: string; local: string; name: string; members: Mailbox['members']; quotaMB: number; forwardTo: string; autoOn: boolean; autoText: string; signature: string; aliases: string }
function Accounts() {
  const d = useDB(); const me = currentUser(); const chief = isChief(); const M = d.mail
  const [edit, setEdit] = useState<Edit | null>(null); const [secret, setSecret] = useState<{ addr: string; pass: string } | null>(null)
  const visible = chief ? M.boxes : M.boxes.filter((b) => permFor(b, me?.id))
  const noBox = d.team.filter((u) => !M.boxes.some((b) => b.ownerId === u.id))
  const pass = () => Array.from({ length: 14 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#%'[Math.floor(Math.random() * 59)]).join('')
  const createFor = (userId: string) => { const u = d.team.find((x) => x.id === userId); setEdit({ kind: 'personal', owner: userId, local: LATIN[userId] ?? '', name: u?.name ?? '', members: [], quotaMB: 5120, forwardTo: '', autoOn: false, autoText: '', signature: `${u?.name ?? ''}\n${ROLES[u?.role ?? '']?.label ?? ''} · فروشگاه غنیمت\nghanimat.com`, aliases: '' }) }
  const editBox = (b: Mailbox) => setEdit({ id: b.id, kind: b.kind, owner: b.ownerId ?? '', local: b.address.split('@')[0], name: b.name, members: b.members, quotaMB: b.quotaMB, forwardTo: b.forwardTo ?? '', autoOn: !!b.autoReply?.on, autoText: b.autoReply?.text ?? '', signature: b.signature, aliases: b.aliases.join('، ') })
  const save = async () => {
    if (!edit) return; const local = edit.local.trim().toLowerCase()
    if (!/^[a-z0-9][a-z0-9._-]{1,30}$/.test(local)) return toast('بخش اول آدرس فقط حروف انگلیسی کوچک، عدد، نقطه و خط تیره (۲ تا ۳۱ نویسه).', { tone: 'err' })
    const address = `${local}@${M.domain}`
    if (M.boxes.some((b) => b.id !== edit.id && (b.address === address || b.aliases.includes(address)))) return toast(`${address} قبلاً ساخته شده است.`, { tone: 'err' })
    if (!edit.name.trim()) return toast('نام نمایشی صندوق را بنویسید.', { tone: 'err' })
    if (edit.forwardTo && !EMAIL.test(edit.forwardTo)) return toast('آدرس هدایت خودکار درست نیست.', { tone: 'err' })
    if (edit.forwardTo && M.policy.forbidForwardOutside && !edit.forwardTo.endsWith(`@${M.domain}`)) return toast('طبق سیاست سازمان، هدایت خودکار به بیرون از دامنهٔ غنیمت بسته است.', { tone: 'err' })
    const aliases = split(edit.aliases).map((a) => (a.includes('@') ? a : `${a}@${M.domain}`))
    const patch = { address, name: edit.name.trim(), members: edit.kind === 'personal' ? [] : edit.members, quotaMB: edit.quotaMB, forwardTo: edit.forwardTo || undefined, autoReply: { on: edit.autoOn, text: edit.autoText }, signature: edit.signature, aliases }
    if (edit.id) { mutate((x) => { Object.assign(x.mail.boxes.find((b) => b.id === edit.id)!, patch) }, { action: 'ویرایش صندوق ایمیل', target: address }); toast('تنظیمات صندوق ذخیره شد.'); setEdit(null); return }
    try { await fakeCall(true, 600) } catch { return toast('سرویس ایمیل پاسخ نداد؛ صندوق ساخته نشد. دوباره تلاش کنید.', { tone: 'err' }) }
    const p = pass()
    mutate((x) => { x.mail.boxes.push({ id: uid('mb-'), kind: edit.kind, ownerId: edit.kind === 'personal' ? edit.owner : undefined, status: 'active', usedMB: 0, appPasswords: 0, created: new Date().toISOString(), ...patch }) }, { action: 'ساخت صندوق ایمیل', target: address, after: edit.kind === 'personal' ? `برای ${d.team.find((u) => u.id === edit.owner)?.name}` : 'صندوق مشترک' })
    if (edit.kind === 'personal') notify('ایمیل سازمانی شما ساخته شد', `${address} آماده است. رمز اولیه را از مدیر کل بگیرید و در اولین ورود عوض کنید.`, '/admin/mail?tab=connect', 'سازمان', 'success')
    setEdit(null); setSecret({ addr: address, pass: p })
  }
  const setStatus = async (b: Mailbox, status: Mailbox['status']) => {
    if (status === 'suspended' && !(await confirm({ title: `تعلیق ${b.address}؟`, body: 'ورود و ارسال از این صندوق بسته می‌شود؛ ایمیل‌های رسیده نگه داشته می‌شود و با فعال‌سازی دوباره در دسترس است. برای عضوی که همکاری‌اش تمام شده، به‌جای حذف تعلیق کنید.', confirm: 'تعلیق', danger: true }))) return
    mutate((x) => { x.mail.boxes.find((y) => y.id === b.id)!.status = status }, { action: status === 'suspended' ? 'تعلیق صندوق ایمیل' : 'فعال‌سازی صندوق ایمیل', target: b.address })
  }
  const reset = async (b: Mailbox) => { if (!(await confirm({ title: `رمز تازه برای ${b.address}`, body: 'رمز فعلی و همهٔ رمزهای برنامه (موبایل و Outlook) باطل می‌شود و صاحب صندوق باید دوباره وارد شود.', confirm: 'ساخت رمز تازه' }))) return; const p = pass(); mutate((x) => { const y = x.mail.boxes.find((z) => z.id === b.id)!; y.appPasswords = 0 }, { action: 'بازنشانی رمز ایمیل', target: b.address }); setSecret({ addr: b.address, pass: p }) }
  const remove = async (b: Mailbox) => { if (!(await confirm({ title: `حذف ${b.address}؟`, body: `${fa(M.messages.filter((m) => m.box === b.id).length)} ایمیل این صندوق طبق سیاست نگهداری (${fa(M.policy.retentionDays)} روز) در بایگانی سرور می‌ماند و بعد پاک می‌شود. آدرس تا آن زمان به کس دیگری داده نمی‌شود.`, confirm: 'حذف صندوق', danger: true }))) return
    mutate((x) => { x.mail.boxes = x.mail.boxes.filter((y) => y.id !== b.id); x.mail.messages = x.mail.messages.filter((m) => m.box !== b.id) }, { action: 'حذف صندوق ایمیل', target: b.address }); toast('صندوق حذف شد.') }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KPI featured label="صندوق فعال" value={fa(M.boxes.filter((b) => b.status === 'active').length)} note={`${fa(M.boxes.filter((b) => b.kind === 'shared').length)} مشترک`} />
        <KPI label="عضو بدون ایمیل" value={fa(noBox.length)} tone={noBox.length ? 'warning' : 'success'} />
        <KPI label="فضای استفاده‌شده" value={`${num(M.boxes.reduce((a, b) => a + b.usedMB, 0) / 1024)} گیگابایت`} note={`از ${num(M.boxes.reduce((a, b) => a + b.quotaMB, 0) / 1024)} گیگابایت`} />
        <KPI label="صندوق معلق" value={fa(M.boxes.filter((b) => b.status === 'suspended').length)} />
      </div>
      {chief && <Card title="ساخت ایمیل سازمانی">
        <p className="mb-3 text-12 text-t2">ایمیل شخصی برای هر عضو تیم، یا صندوق مشترک برای یک کار مثل info@، support@ و sales@ که چند نفر با سطح دسترسی جدا به آن پاسخ می‌دهند.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" icon={<Plus size={14} />} onClick={() => setEdit({ kind: 'shared', owner: '', local: '', name: '', members: [{ userId: me?.id ?? 'u1', perm: 'manage' }], quotaMB: 10240, forwardTo: '', autoOn: false, autoText: '', signature: 'تیم غنیمت\nghanimat.com · ۰۲۱-۸۲۸۰۶۰۷۴', aliases: '' })}>صندوق مشترک تازه</Button>
          {noBox.map((u) => <Button key={u.id} size="sm" icon={<Plus size={13} />} onClick={() => createFor(u.id)}>ایمیل برای {u.name}</Button>)}
          {!noBox.length && <span className="text-12 text-t2">همهٔ اعضای تیم ایمیل سازمانی دارند.</span>}
        </div>
      </Card>}
      <Card pad={false} title="صندوق‌ها">
        <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-13">
          <thead><tr className="border-b border-line text-right text-11 text-t3"><th className="px-4 py-2 font-medium">آدرس</th><th className="px-2 py-2 font-medium">نوع و دسترسی</th><th className="px-2 py-2 font-medium">فضا</th><th className="px-2 py-2 font-medium">آخرین ورود</th><th className="px-2 py-2 font-medium">وضعیت</th><th className="px-4 py-2" /></tr></thead>
          <tbody className="divide-y divide-line">{visible.map((b) => { const p = permFor(b, me?.id); return (
            <tr key={b.id} className="align-top">
              <td className="px-4 py-3"><div className="font-medium">{b.name}</div><div className="ltr text-right text-12 text-t2">{b.address}</div>{b.aliases.length > 0 && <div className="ltr text-right text-11 text-t3">مستعار: {b.aliases.join(', ')}</div>}</td>
              <td className="px-2 py-3">{b.kind === 'personal' ? <span>شخصی · {d.team.find((u) => u.id === b.ownerId)?.name}</span> : b.kind === 'system' ? <span>ارسال خودکار سیستم</span> : <div className="space-y-0.5">{b.members.map((m) => <div key={m.userId} className="text-12">{d.team.find((u) => u.id === m.userId)?.name} <span className="text-t3">· {PERM_LABEL[m.perm]}</span></div>)}</div>}</td>
              <td className="w-40 px-2 py-3"><Progress value={Math.round((b.usedMB / b.quotaMB) * 100)} tone={b.usedMB / b.quotaMB > 0.85 ? 'danger' : 'brand'} /><div className="mt-1 text-11 text-t3">{num(b.usedMB)} از {num(b.quotaMB)} مگابایت</div></td>
              <td className="px-2 py-3 text-12 text-t2">{b.lastLogin ? rel(b.lastLogin) : '—'}{b.appPasswords > 0 && <div className="text-11 text-t3">{fa(b.appPasswords)} اپ متصل</div>}</td>
              <td className="px-2 py-3"><Badge tone={b.status === 'active' ? 'success' : 'warning'}>{b.status === 'active' ? 'فعال' : 'معلق'}</Badge></td>
              <td className="px-4 py-3"><div className="flex flex-wrap justify-end gap-1">
                {p === 'manage' && <Button size="sm" onClick={() => editBox(b)}>تنظیمات</Button>}
                {chief && <Button size="sm" variant="ghost" icon={<KeyRound size={13} />} onClick={() => reset(b)}>رمز تازه</Button>}
                {chief && (b.status === 'active' ? <Button size="sm" variant="ghost" icon={<PauseCircle size={13} />} onClick={() => setStatus(b, 'suspended')}>تعلیق</Button> : <Button size="sm" variant="ghost" icon={<PlayCircle size={13} />} onClick={() => setStatus(b, 'active')}>فعال‌سازی</Button>)}
                {chief && b.kind !== 'system' && <Button size="sm" variant="ghost" aria-label={`حذف ${b.address}`} icon={<Trash2 size={13} />} onClick={() => remove(b)} />}
              </div></td>
            </tr>) })}</tbody>
        </table></div>
      </Card>
      {edit && <Modal open wide onClose={() => setEdit(null)} title={edit.id ? `تنظیمات ${edit.local}@${M.domain}` : edit.kind === 'personal' ? `ایمیل سازمانی برای ${d.team.find((u) => u.id === edit.owner)?.name}` : 'صندوق مشترک تازه'}
        footer={<div className="flex gap-2"><Button variant="primary" onClick={save}>{edit.id ? 'ذخیره' : 'ساخت صندوق'}</Button><Button variant="ghost" onClick={() => setEdit(null)}>انصراف</Button></div>}>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="آدرس ایمیل" help={edit.id ? 'تغییر آدرس، آدرس قبلی را به نام مستعار تبدیل نمی‌کند؛ اگر لازم است آن را در «نام مستعار» بنویسید.' : 'فقط حروف انگلیسی کوچک، عدد، نقطه و خط تیره'}><div className="ltr flex items-center gap-1"><Input className="flex-1 text-left" value={edit.local} onChange={(e) => setEdit({ ...edit, local: e.target.value })} placeholder="yasin" /><span className="text-13 text-t2">@{M.domain}</span></div></Field>
            <Field label="نام نمایشی" help="گیرنده این نام را کنار آدرس می‌بیند"><Input className="w-full" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          </div>
          {edit.kind !== 'personal' && <Field label="اعضا و سطح دسترسی" help="«فقط خواندن» برای پایش، «خواندن و پاسخ» برای کارشناس، «مدیریت کامل» برای تنظیمات و حذف">
            <ul className="space-y-1.5">{edit.members.map((m, i) => <li key={i} className="flex items-center gap-2"><div className="flex-1"><Select value={m.userId} onChange={(v) => setEdit({ ...edit, members: edit.members.map((x, j) => (j === i ? { ...x, userId: v } : x)) })} options={d.team.map((u) => [u.id, `${u.name} · ${ROLES[u.role]?.label ?? ''}`] as [string, string])} other={false} /></div><div className="w-44"><Select value={m.perm} onChange={(v) => setEdit({ ...edit, members: edit.members.map((x, j) => (j === i ? { ...x, perm: v as MailPerm } : x)) })} options={Object.entries(PERM_LABEL) as [string, string][]} other={false} /></div><Button size="sm" variant="ghost" aria-label="حذف عضو" icon={<X size={13} />} onClick={() => setEdit({ ...edit, members: edit.members.filter((_, j) => j !== i) })} /></li>)}</ul>
            <Button size="sm" className="mt-2" icon={<Plus size={13} />} onClick={() => setEdit({ ...edit, members: [...edit.members, { userId: d.team.find((u) => !edit.members.some((m) => m.userId === u.id))?.id ?? 'u1', perm: 'send' }] })}>افزودن عضو</Button>
          </Field>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="سهمیهٔ فضا"><Select value={String(edit.quotaMB)} onChange={(v) => setEdit({ ...edit, quotaMB: +v })} options={[['2048', '۲ گیگابایت'], ['5120', '۵ گیگابایت'], ['10240', '۱۰ گیگابایت'], ['25600', '۲۵ گیگابایت']]} other={false} /></Field>
            <Field label="نام مستعار" help="مثلاً hello؛ ایمیل‌های این آدرس هم به همین صندوق می‌آید"><Input className="ltr w-full text-left" value={edit.aliases} onChange={(e) => setEdit({ ...edit, aliases: e.target.value })} placeholder="hello, contact" /></Field>
          </div>
          <Field label="هدایت خودکار (اختیاری)" help={M.policy.forbidForwardOutside ? 'فقط به آدرس‌های @ghanimat.com مجاز است.' : undefined}><Input className="ltr w-full text-left" value={edit.forwardTo} onChange={(e) => setEdit({ ...edit, forwardTo: e.target.value })} placeholder={`behshad@${M.domain}`} /></Field>
          <Field label="پاسخ خودکار"><Toggle on={edit.autoOn} onChange={(v) => setEdit({ ...edit, autoOn: v })} text={edit.autoOn ? 'روشن' : 'خاموش'} />{edit.autoOn && <Textarea rows={3} className="mt-2 w-full" value={edit.autoText} onChange={(e) => setEdit({ ...edit, autoText: e.target.value })} placeholder="پیام شما رسید…" />}</Field>
          <Field label="امضا"><Textarea rows={3} className="w-full" value={edit.signature} onChange={(e) => setEdit({ ...edit, signature: e.target.value })} /></Field>
        </div>
      </Modal>}
      {secret && <Modal open onClose={() => setSecret(null)} title="رمز اولیهٔ صندوق" footer={<Button variant="primary" onClick={() => setSecret(null)}>رمز را تحویل دادم</Button>}>
        <div className="space-y-3 text-13"><p>این رمز فقط همین یک بار نمایش داده می‌شود. آن را حضوری یا از پیام‌رسان امن به صاحب صندوق بدهید؛ در اولین ورود باید عوض شود{M.policy.require2FA ? ' و تأیید دومرحله‌ای فعال شود' : ''}.</p>
          <div className="ltr flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 font-mono"><span className="flex-1">{secret.addr}</span></div>
          <div className="ltr flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 font-mono"><span className="flex-1 select-all">{secret.pass}</span><Button size="sm" onClick={() => { copyText(secret.pass); toast('رمز کپی شد.') }}>کپی</Button></div></div>
      </Modal>}
    </div>
  )
}

// ───────────────────────── اتصال در موبایل و وب‌میل ─────────────────────────
function Connect() {
  const d = useDB(); const me = currentUser(); const M = d.mail; const mine = M.boxes.filter((b) => b.ownerId === me?.id || b.members.some((m) => m.userId === me?.id))
  const [app, setApp] = useState<string | null>(null)
  const newApp = (b: Mailbox) => { const p = Array.from({ length: 16 }, () => 'abcdefghijkmnpqrstuvwxyz'[Math.floor(Math.random() * 24)]).join('').replace(/(.{4})(?!$)/g, '$1-'); mutate((x) => { x.mail.boxes.find((y) => y.id === b.id)!.appPasswords++ }, { action: 'ساخت رمز برنامه برای ایمیل', target: b.address }); setApp(p) }
  const rows: [string, string][] = [['آدرس وب‌میل', M.provider.webmail], ['سرور دریافت (IMAP)', M.provider.imap], ['سرور ارسال (SMTP)', M.provider.smtp], ['نام کاربری', 'آدرس کامل ایمیل'], ['رمز', 'رمز صندوق یا «رمز برنامه»']]
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title={<span className="flex items-center gap-2"><Inbox size={15} />۱. داخل پنل غنیمت</span>}><p className="text-13 leading-7 text-t2">از منوی «ایمیل سازمانی» صندوق شخصی و صندوق‌های مشترکی که به شما داده شده را می‌بینید، می‌نویسید و پیوست می‌فرستید. بدون نیاز به ورود جداگانه.</p></Card>
      <Card title={<span className="flex items-center gap-2"><MailIcon size={15} />۲. وب‌میل در مرورگر</span>}><p className="text-13 leading-7 text-t2">برای اعضایی که به پنل دسترسی ندارند (اپراتور، شریک شعبه): نشانی زیر را باز کنید و با آدرس کامل و رمز وارد شوید.</p><p className="ltr mt-2 rounded-lg bg-surface-2 px-3 py-2 text-left font-mono text-12">{M.provider.webmail}</p></Card>
      <Card title={<span className="flex items-center gap-2"><Smartphone size={15} />۳. اپ ایمیل موبایل و Outlook</span>}><p className="text-13 leading-7 text-t2">در Gmail، Outlook یا Mail آیفون «افزودن حساب ← سایر (IMAP)» را بزنید. اگر تأیید دومرحله‌ای روشن است، به‌جای رمز اصلی «رمز برنامه» بسازید.</p></Card>
      <Card className="lg:col-span-2" title="تنظیمات اتصال">
        <ul className="divide-y divide-line">{rows.map(([k, v]) => <li key={k} className="flex items-center gap-3 py-2 text-13"><span className="w-40 text-t2">{k}</span><span className="ltr flex-1 text-left font-mono text-12">{v}</span><Button size="sm" variant="ghost" onClick={() => { copyText(v); toast('کپی شد.') }}>کپی</Button></li>)}</ul>
        <p className="mt-3 text-11 text-t3">رکورد autodiscover روی دامنه تنظیم شده؛ بیشتر اپ‌ها با وارد کردن آدرس و رمز، بقیه را خودکار پیدا می‌کنند.</p>
      </Card>
      <Card title="رمز برنامه برای صندوق‌های من">
        {mine.length === 0 ? <p className="text-13 text-t2">صندوقی به نام شما ثبت نشده است.</p> : <ul className="space-y-2">{mine.map((b) => <li key={b.id} className="flex items-center gap-2 text-12"><span className="ltr min-w-0 flex-1 truncate text-left">{b.address}</span><Button size="sm" icon={<KeyRound size={13} />} disabled={b.status !== 'active'} onClick={() => newApp(b)}>رمز برنامه</Button></li>)}</ul>}
        {app && <div className="mt-3 rounded-xl border border-brand/30 bg-brand-tint/40 p-3 text-12"><p className="mb-1">این رمز فقط یک بار نمایش داده می‌شود:</p><p className="ltr select-all font-mono text-14 font-bold">{app}</p><Button size="sm" className="mt-2" onClick={() => { copyText(app); toast('کپی شد.') }}>کپی</Button></div>}
        <p className="mt-3 flex items-start gap-1 text-11 text-t3"><ShieldCheck size={12} className="mt-0.5 shrink-0" />با «رمز تازه» از سوی مدیر کل، همهٔ رمزهای برنامه باطل می‌شود.</p>
      </Card>
    </div>
  )
}

// ───────────────────────── دامنه، سرویس و سیاست‌ها ─────────────────────────
function Domain() {
  const d = useDB(); const M = d.mail; const [busy, setBusy] = useState(false)
  const pol = (fn: (p: DB['mail']['policy']) => void, action: string) => mutate((x) => fn(x.mail.policy), { action, target: 'سیاست ایمیل سازمانی' })
  const test = async () => { setBusy(true); try { await fakeCall(true, 900); mutate((x) => { x.mail.provider.connected = true; x.mail.provider.lastSync = new Date().toISOString() }); toast('اتصال به سرور ایمیل برقرار است؛ IMAP و SMTP پاسخ دادند.') } catch { mutate((x) => { x.mail.provider.connected = false }); toast('سرور ایمیل پاسخ نداد. وضعیت سرور و گواهی SSL را در «زیرساخت» بررسی کنید.', { tone: 'err' }) } setBusy(false) }
  const bad = M.dns.filter((r) => !r.ok)
  const health = useMemo(() => Math.round((M.dns.filter((r) => r.ok).length / M.dns.length) * 100), [M.dns])
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="سرویس ایمیل" actions={<Button size="sm" loading={busy} onClick={test}>آزمایش اتصال</Button>}>
          <ul className="space-y-2 text-13">{([['سرویس', M.provider.name], ['سرور', M.provider.host], ['وب‌میل', M.provider.webmail], ['آخرین همگام‌سازی', rel(M.provider.lastSync)]] as [string, string][]).map(([k, v]) => <li key={k} className="flex gap-3"><span className="w-32 text-t2">{k}</span><span className="ltr flex-1 text-left">{v}</span></li>)}</ul>
          <div className="mt-3"><Badge tone={M.provider.connected ? 'success' : 'danger'}>{M.provider.connected ? 'متصل' : 'قطع'}</Badge></div>
        </Card>
        <Card title="سلامت تحویل ایمیل">
          <p className="mb-2 text-12 text-t2">رکوردهای DNS تعیین می‌کند ایمیل غنیمت به صندوق ورودی گیرنده برسد، نه هرزنامه.</p>
          <Progress value={health} tone={bad.length ? 'warning' : 'success'} />
          <p className="mt-2 text-12 text-t2">{bad.length ? `${fa(bad.length)} رکورد کامل نیست: ${bad.map((r) => r.label ?? r.type).join('، ')}. تا تکمیل، احتمال رفتن ایمیل‌ها به هرزنامهٔ Gmail بیشتر است.` : 'همهٔ رکوردها درست است.'}</p>
        </Card>
      </div>
      <Card pad={false} title={`رکوردهای DNS دامنهٔ ${M.domain}`}>
        <ul className="divide-y divide-line">{M.dns.map((r, i) => <li key={i} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-12"><Badge dot={false}>{r.label ?? r.type}</Badge><span className="ltr w-36 font-mono text-t2">{r.type} · {r.host}</span><span className="ltr min-w-0 flex-1 truncate text-left font-mono">{r.value}</span><Badge tone={r.ok ? 'success' : 'warning'}>{r.ok ? 'درست' : 'تنظیم نشده'}</Badge><Button size="sm" variant="ghost" onClick={() => { copyText(r.value); toast('مقدار رکورد کپی شد.') }}>کپی</Button>{!r.ok && <Button size="sm" onClick={() => mutate((x) => { x.mail.dns[i].ok = true }, { action: 'تأیید رکورد DNS ایمیل', target: r.label ?? r.type })}>بررسی دوباره</Button>}</li>)}</ul>
      </Card>
      <Card title="سیاست‌های ایمیل سازمانی">
        <div className="space-y-3 text-13">
          <div><Toggle on disabled onChange={() => {}} text="ثبت هر مشاهدهٔ صندوق شخصی اعضا توسط مدیر کل در لاگ ممیزی (همیشه روشن)" /></div>
          <div><Toggle on={M.policy.notifyOwner} onChange={(v) => pol((p) => { p.notifyOwner = v }, v ? 'اطلاع به صاحب صندوق هنگام نظارت' : 'قطع اطلاع نظارت')} text="به صاحب صندوق هم خبر داده شود که صندوقش مشاهده شد" /></div>
          <div><Toggle on={M.policy.forbidForwardOutside} onChange={(v) => pol((p) => { p.forbidForwardOutside = v }, 'تغییر سیاست هدایت خودکار')} text="هدایت خودکار به بیرون از دامنهٔ غنیمت بسته باشد" /></div>
          <div><Toggle on={M.policy.require2FA} onChange={(v) => pol((p) => { p.require2FA = v }, 'تغییر الزام تأیید دومرحله‌ای ایمیل')} text="تأیید دومرحله‌ای برای همهٔ صندوق‌ها اجباری باشد" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="مدت نگهداری ایمیل صندوق‌های حذف‌شده"><Select value={String(M.policy.retentionDays)} onChange={(v) => pol((p) => { p.retentionDays = +v }, 'تغییر مدت نگهداری ایمیل')} options={[['180', '۶ ماه'], ['365', '۱ سال'], ['730', '۲ سال'], ['1825', '۵ سال']]} other={false} /></Field>
            <Field label="حداکثر حجم پیوست"><Select value={String(M.policy.maxAttachMB)} onChange={(v) => pol((p) => { p.maxAttachMB = +v }, 'تغییر سقف پیوست ایمیل')} options={[['10', '۱۰ مگابایت'], ['25', '۲۵ مگابایت'], ['50', '۵۰ مگابایت']]} other={false} /></Field>
          </div>
          <p className="rounded-xl bg-surface-2 px-3 py-2 text-12 leading-6 text-t2">ایمیل سازمانی متعلق به غنیمت است و برای کار استفاده می‌شود. این موضوع و امکان نظارت مدیر کل باید در قرارداد همکاری هر عضو نوشته و امضا شود («پرسنل، قرارداد و حقوق»).</p>
        </div>
      </Card>
    </div>
  )
}
