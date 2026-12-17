import { installFullText } from './shared/ui/fullText'
import { createRoot } from 'react-dom/client'
import { HashRouter, MemoryRouter } from 'react-router-dom'
import './styles.css'
import { App } from './App'
import { applyTheme } from './shared/lib/store'

applyTheme()
// زیردامنهٔ غنی‌یاب (ghaniyab.ghanimat.com): مستقیم به دستیار خرید می‌رود؛ ورود همان حساب پنل است
const gyFocus = /^ghaniyab\./.test(location.hostname) || !!(window as { __GY_FOCUS?: boolean }).__GY_FOCUS
if (gyFocus) {
  sessionStorage.setItem('gy-focus', '1')
  if (!/^#\/ghaniyab/.test(location.hash)) location.hash = '#/ghaniyab'
}
// پیش‌نمایش میزبانی‌شده داخل قاب اجرا می‌شود و نشانی را نگه نمی‌دارد؛ آنجا مسیریاب درون‌حافظه‌ای استفاده می‌شود.
const Router = import.meta.env.VITE_ROUTER === 'memory' ? MemoryRouter : HashRouter
installFullText()
// در حالت درون‌حافظه‌ای، پیش‌نمایش غنی‌یاب از همان صفحهٔ دستیار خرید آغاز می‌شود
const start = gyFocus && import.meta.env.VITE_ROUTER === 'memory' ? { initialEntries: ['/ghaniyab'] } : {}
createRoot(document.getElementById('root')!).render(<Router {...start}><App /></Router>)
