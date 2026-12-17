// غنی‌یاب پنلی جداست روی زیردامنهٔ ghaniyab.ghanimat.com، با همان حساب‌های پنل غنیمت.
// روی دامنهٔ واقعی، رفت‌وآمد بین دو پنل با نشانی کامل انجام می‌شود؛ در نسخهٔ نمایشی هر دو در یک برنامه‌اند و مسیر داخلی کافی است.
export const GY_HOST = 'ghaniyab.ghanimat.com'
/** همین الان روی زیردامنهٔ غنی‌یاب هستیم */
export const onGyHost = () => /^ghaniyab\./.test(location.hostname)
/** برنامه در حالت «فقط غنی‌یاب» باز شده (زیردامنه یا پیش‌نمایش مستقل) */
export const gyFocus = () => onGyHost() || sessionStorage.getItem('gy-focus') === '1'
/** روی دامنهٔ واقعی غنیمت (نه نسخهٔ نمایشی) */
const onRealDomain = () => /(^|\.)ghanimat\.com$/.test(location.hostname)
/** نشانی کامل غنی‌یاب برای باز کردن از داخل پنل؛ در نسخهٔ نمایشی null یعنی مسیر داخلی */
export const ghaniyabUrl = () => (onRealDomain() && !onGyHost() ? `https://${GY_HOST}/` : null)
/** نشانی کامل پنل غنیمت از داخل غنی‌یاب؛ null یعنی مسیر داخلی */
export const panelUrl = (path = '/admin') => (onGyHost() ? `${location.protocol}//${location.hostname.replace(/^ghaniyab\./, '')}/#${path}` : null)
