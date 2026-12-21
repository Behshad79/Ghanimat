# ۰۶ · قرارداد API و فهرست عملیات

پروتوتایپ بک‌اند ندارد. این سند می‌گوید سرور چه چیزی باید فراهم کند.

## اصول

1. **REST با JSON**، پیشوند `/api/v1`، احراز هویت با توکن حامل (JWT کوتاه‌عمر + refresh) پس از ورود با کد یکبارمصرف پیامکی.
2. **هر مجموعه در `04-data-model.md` یک منبع (resource) است**: `GET /api/v1/{collection}` با صفحه‌بندی (`page`، `size`)، مرتب‌سازی (`sort`)، جست‌وجو (`q`) و فیلتر وضعیت (`status` با کدهای `05-statuses-and-rules.md`)؛ `GET/PATCH/DELETE /api/v1/{collection}/{id}` و `POST /api/v1/{collection}`.
3. **هر عملیات دامنه یک endpoint فعل‌دار است** نه یک PATCH خام؛ مثلاً `POST /api/v1/orders/{id}/cancel` با بدنهٔ `{ reasonCode, reasonText }`. فهرست کامل عملیات‌ها پایین همین سند است (438 فراخوانی در کد، هر کدام با خط دقیق).
4. **دسترسی سمت سرور** با همان شناسه‌های ماژول `03-screens-and-routes.md` و جدول مجوز عملیات (`perms`: `allow` / `approve` / `deny`). عملیات نیازمند تأیید یک ردیف در `approvals` می‌سازد.
5. **لاگ ممیزی** برای همهٔ عملیات نوشتنی: کاربر، عملیات، هدف، مقدار قبل و بعد، زمان، IP. ساختار ردیف همان `audit` در دادهٔ نمونه.
6. **حذف نرم**: حذف به `trash` می‌رود و قابل بازگردانی است.
7. **رویدادها**: تغییر وضعیت سفارش، مرسوله، پرداخت و موجودی یک رویداد منتشر می‌کند (برای وب‌هوک‌ها `hub.webhooks`، پیامک‌ها `delivery`/`nudges` و ربات تلگرام `remote`).
8. **زمان‌ها** ISO-8601 با منطقهٔ تهران؛ نمایش شمسی فقط در کلاینت. **مبالغ** عدد صحیح به تومان.

- اسکیمای ماشینی: **`openapi.yaml`** (قابل باز کردن در Swagger UI، Postman، Stoplight یا تولید کد کلاینت با openapi-generator).
- دادهٔ نمونهٔ کامل برای seed پایگاه‌داده و تست: **`sample-db.json`**.

## فهرست عملیات نوشتنی به تفکیک فایل

### `src/admin/Login.tsx` — ماژول `admin`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ورود به پرتال شریک | [80](../../src/admin/Login.tsx#L80) |
### `src/admin/agents/Agents.tsx` — ماژول `agents`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| صدور کلید دسترسی ایجنت | [53](../../src/admin/agents/Agents.tsx#L53) |
| ابطال کلید ایجنت | [71](../../src/admin/agents/Agents.tsx#L71) |
| ذخیرهٔ دسترسی ایجنت | [89](../../src/admin/agents/Agents.tsx#L89) |
| دستور تازه به ایجنت | [116](../../src/admin/agents/Agents.tsx#L116) |
| اجرای کار ایجنت | [134](../../src/admin/agents/Agents.tsx#L134) |
| ذخیرهٔ دستورالعمل ایجنت | [169](../../src/admin/agents/Agents.tsx#L169) |
| اتوماسیون تازه | [192](../../src/admin/agents/Agents.tsx#L192) |
### `src/admin/analytics/Traffic.tsx` — ماژول `analytics`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ارسال جست‌وجوی بی‌نتیجه به تأمین | [51](../../src/admin/analytics/Traffic.tsx#L51) |
| افزودن مترادف جست‌وجو | [54](../../src/admin/analytics/Traffic.tsx#L54) |
| خروج از نشست از راه دور | [65](../../src/admin/analytics/Traffic.tsx#L65) |
| خروج از همهٔ نشست‌های دیگر | [73](../../src/admin/analytics/Traffic.tsx#L73) |
| حذف استوری | [86](../../src/admin/analytics/Traffic.tsx#L86) |
| ذخیرهٔ استوری | [86](../../src/admin/analytics/Traffic.tsx#L86) |
### `src/admin/blog/Blog.tsx` — ماژول `blog`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ساخت مقالهٔ تازه | [21](../../src/admin/blog/Blog.tsx#L21) |
| تغییر مقالهٔ ویژه | [41](../../src/admin/blog/Blog.tsx#L41) |
| تکثیر مقاله | [41](../../src/admin/blog/Blog.tsx#L41) |
| حذف مقاله | [41](../../src/admin/blog/Blog.tsx#L41) |
| تغییر مطالب ترند | [55](../../src/admin/blog/Blog.tsx#L55) |
| تغییر بخش صفحهٔ وبلاگ | [57](../../src/admin/blog/Blog.tsx#L57) |
| تغییر ویدیوی ویژه | [62](../../src/admin/blog/Blog.tsx#L62) |
| تأیید دیدگاه وبلاگ | [71](../../src/admin/blog/Blog.tsx#L71) |
| رد دیدگاه وبلاگ | [71](../../src/admin/blog/Blog.tsx#L71) |
| پاسخ به دیدگاه وبلاگ | [72](../../src/admin/blog/Blog.tsx#L72) |
| ساخت مقاله از جست‌وجوی بی‌نتیجه | [77](../../src/admin/blog/Blog.tsx#L77) |
| افزودن برچسب پرطرفدار | [77](../../src/admin/blog/Blog.tsx#L77) |
| حذف دسته | [88](../../src/admin/blog/Blog.tsx#L88) |
| افزودن دسته | [89](../../src/admin/blog/Blog.tsx#L89) |
| ذخیرهٔ ویدیو | [91](../../src/admin/blog/Blog.tsx#L91) |
| حذف ویدیو | [91](../../src/admin/blog/Blog.tsx#L91) |
| انتقال محتوا و حذف دسته | [106](../../src/admin/blog/Blog.tsx#L106) |
### `src/admin/builder/Builder.tsx` — ماژول `pages`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| انتشار صفحه‌ساز | [44](../../src/admin/builder/Builder.tsx#L44) |
### `src/admin/builder/BuilderTabs.tsx` — ماژول `pages`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تعویض بنر | [33](../../src/admin/builder/BuilderTabs.tsx#L33) |
| افزودن دسته | [80](../../src/admin/builder/BuilderTabs.tsx#L80) |
| جابه‌جایی دسته | [82](../../src/admin/builder/BuilderTabs.tsx#L82) |
| حذف دسته | [87](../../src/admin/builder/BuilderTabs.tsx#L87) |
| انتقال کالاها و حذف دسته | [89](../../src/admin/builder/BuilderTabs.tsx#L89) |
| افزودن نشان کارت | [103](../../src/admin/builder/BuilderTabs.tsx#L103) |
| حذف نشان کارت | [104](../../src/admin/builder/BuilderTabs.tsx#L104) |
| ساخت مقاله | [130](../../src/admin/builder/BuilderTabs.tsx#L130) |
| انتشار مقاله | [131](../../src/admin/builder/BuilderTabs.tsx#L131) |
| تغییر اشتراک خبرنامه | [161](../../src/admin/builder/BuilderTabs.tsx#L161) |
### `src/admin/catalog/BatchLedger.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| پیش‌ساخت صفحهٔ کالا از محموله | [76](../../src/admin/catalog/BatchLedger.tsx#L76) |
| افزودن محتوای اینستاگرام از محموله | [77](../../src/admin/catalog/BatchLedger.tsx#L77) |
| مقالهٔ معرفی از محموله | [78](../../src/admin/catalog/BatchLedger.tsx#L78) |
### `src/admin/catalog/BuyList.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| افزودن به لیست خرید | [33](../../src/admin/catalog/BuyList.tsx#L33) |
| حذف از لیست خرید | [56](../../src/admin/catalog/BuyList.tsx#L56) |
| ثبت سفارش خرید | [99](../../src/admin/catalog/BuyList.tsx#L99) |
### `src/admin/catalog/Catalog.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| کپی کالا | [41](../../src/admin/catalog/Catalog.tsx#L41) |
| انتقال کالا به سطل بازیافت | [46](../../src/admin/catalog/Catalog.tsx#L46) |
| تعدیل موجودی | [77](../../src/admin/catalog/Catalog.tsx#L77) |
| ویرایش واحد | [88](../../src/admin/catalog/Catalog.tsx#L88) |
| تغییر وضعیت فروش واحد | [121](../../src/admin/catalog/Catalog.tsx#L121) |
| انتقال واحد به سطل بازیافت | [123](../../src/admin/catalog/Catalog.tsx#L123) |
| انتشار گروهی | [163](../../src/admin/catalog/Catalog.tsx#L163) |
| توقف فروش گروهی | [164](../../src/admin/catalog/Catalog.tsx#L164) |
| حذف گروهی کالا | [166](../../src/admin/catalog/Catalog.tsx#L166) |
| چاپ برچسب کالا | [285](../../src/admin/catalog/Catalog.tsx#L285) |
| حذف دائمی | [306](../../src/admin/catalog/Catalog.tsx#L306) |
### `src/admin/catalog/Choices.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| افزودن مقدار تنوع | [99](../../src/admin/catalog/Choices.tsx#L99) |
| ساخت ویژگی تنوع | [102](../../src/admin/catalog/Choices.tsx#L102) |
### `src/admin/catalog/Competitors.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| به‌روزرسانی قیمت رقبا | [22](../../src/admin/catalog/Competitors.tsx#L22) |
| درخواست تغییر قیمت از رصد رقبا | [23](../../src/admin/catalog/Competitors.tsx#L23) |
| تغییر قیمت از رصد رقبا | [24](../../src/admin/catalog/Competitors.tsx#L24) |
### `src/admin/catalog/CsvImport.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ورود گروهی کالا از اکسل | [37](../../src/admin/catalog/CsvImport.tsx#L37) |
### `src/admin/catalog/DraftsTab.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| انتشار پیش‌نویس | [26](../../src/admin/catalog/DraftsTab.tsx#L26) |
| حذف پیش‌نویس | [27](../../src/admin/catalog/DraftsTab.tsx#L27) |
| دور ریختن فرم نیمه‌کاره | [36](../../src/admin/catalog/DraftsTab.tsx#L36) |
### `src/admin/catalog/Incoming.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| شروع پیش‌ساخت صفحهٔ کالای در راه | [42](../../src/admin/catalog/Incoming.tsx#L42) |
| سناریوی اینستاگرام برای کالای در راه | [45](../../src/admin/catalog/Incoming.tsx#L45) |
| مقالهٔ پیش از رسیدن | [46](../../src/admin/catalog/Incoming.tsx#L46) |
| حذف خرید در راه | [90](../../src/admin/catalog/Incoming.tsx#L90) |
| افزودن اقلام به خرید در راه | [107](../../src/admin/catalog/Incoming.tsx#L107) |
| رسید خرید در راه و انتشار | [139](../../src/admin/catalog/Incoming.tsx#L139) |
### `src/admin/catalog/LinkExtras.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| افزودن نظرات آمازون به کالا | [41](../../src/admin/catalog/LinkExtras.tsx#L41) |
### `src/admin/catalog/NewItemsQueue.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| واگذاری تکمیل کالای تازه | [38](../../src/admin/catalog/NewItemsQueue.tsx#L38) |
| انتشار کالای تازه از صف تکمیل | [39](../../src/admin/catalog/NewItemsQueue.tsx#L39) |
### `src/admin/catalog/PdpExtras.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ثبت قیمت فعلی در تاریخچه | [91](../../src/admin/catalog/PdpExtras.tsx#L91) |
| به‌روزرسانی قیمت با نرخ روز ارز | [124](../../src/admin/catalog/PdpExtras.tsx#L124) |
### `src/admin/catalog/Readiness.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر وضعیت محتوا | [75](../../src/admin/catalog/Readiness.tsx#L75) |
| افزودن به صف محتوا | [76](../../src/admin/catalog/Readiness.tsx#L76) |
### `src/admin/catalog/Repricing.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| بازقیمت‌گذاری با نرخ ارز | [53](../../src/admin/catalog/Repricing.tsx#L53) |
### `src/admin/catalog/VariableEditor.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| افزودن مقدار ویژگی | [43](../../src/admin/catalog/VariableEditor.tsx#L43) |
| ویرایش مقدار ویژگی سراسری | [47](../../src/admin/catalog/VariableEditor.tsx#L47) |
| حذف مقدار ویژگی سراسری | [55](../../src/admin/catalog/VariableEditor.tsx#L55) |
| تعدیل موجودی تنوع‌ها | [186](../../src/admin/catalog/VariableEditor.tsx#L186) |
### `src/admin/catalog/VariantMatrix.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ساخت تنوع‌های کالا | [37](../../src/admin/catalog/VariantMatrix.tsx#L37) |
### `src/admin/catalog/VariantProfit.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| به‌روزرسانی قیمت تنوع‌ها با نرخ روز | [67](../../src/admin/catalog/VariantProfit.tsx#L67) |
### `src/admin/catalog/Wizard.tsx` — ماژول `products`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| پیش‌ساخت صفحهٔ کالای در راه | [128](../../src/admin/catalog/Wizard.tsx#L128) |
| بارگذاری تصویر کالا | [175](../../src/admin/catalog/Wizard.tsx#L175) |
| افزودن ویژگی به قالب | [196](../../src/admin/catalog/Wizard.tsx#L196) |
| بارگذاری آیکون خط کارت | [411](../../src/admin/catalog/Wizard.tsx#L411) |
### `src/admin/customer/Customer360.tsx` — ماژول `customers`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر دستی امتیاز باشگاه | [128](../../src/admin/customer/Customer360.tsx#L128) |
### `src/admin/cx/Calls.tsx` — ماژول `cx`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر وضعیت کارشناس تلفن | [59](../../src/admin/cx/Calls.tsx#L59) |
| ویرایش منوی صوتی | [61](../../src/admin/cx/Calls.tsx#L61) |
| ویرایش صف منوی صوتی | [61](../../src/admin/cx/Calls.tsx#L61) |
| ویرایش پیغام خارج از ساعت | [63](../../src/admin/cx/Calls.tsx#L63) |
| ویرایش شمارهٔ تلفن ابری | [69](../../src/admin/cx/Calls.tsx#L69) |
| ثبت کلید API نواتل | [70](../../src/admin/cx/Calls.tsx#L70) |
| تنظیم اتصال نواتل | [83](../../src/admin/cx/Calls.tsx#L83) |
| اتصال تلفن ابری نواتل | [85](../../src/admin/cx/Calls.tsx#L85) |
| ساخت تیکت از تماس | [112](../../src/admin/cx/Calls.tsx#L112) |
### `src/admin/cx/CxSettings.tsx` — ماژول `cx`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ساخت مترادف از جست‌وجوی بی‌نتیجه | [48](../../src/admin/cx/CxSettings.tsx#L48) |
| تغییر کانال اعلان مشتری | [65](../../src/admin/cx/CxSettings.tsx#L65) |
### `src/admin/cx/Messaging.tsx` — ماژول `cx`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ارسال پیام دستی | [58](../../src/admin/cx/Messaging.tsx#L58) |
### `src/admin/cx/ReviewExtras.tsx` — ماژول `cx`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| بررسی گزارش دیدگاه: بدون مشکل | [29](../../src/admin/cx/ReviewExtras.tsx#L29) |
| حذف دیدگاه گزارش‌شده | [30](../../src/admin/cx/ReviewExtras.tsx#L30) |
| حذف پاسخ رسمی دیدگاه | [33](../../src/admin/cx/ReviewExtras.tsx#L33) |
| پاسخ رسمی به دیدگاه | [34](../../src/admin/cx/ReviewExtras.tsx#L34) |
| حذف پاسخ | [62](../../src/admin/cx/ReviewExtras.tsx#L62) |
| پاسخ کارشناس به پرسش | [64](../../src/admin/cx/ReviewExtras.tsx#L64) |
| پرسیدن از خریداران قبلی | [65](../../src/admin/cx/ReviewExtras.tsx#L65) |
### `src/admin/cx/TicketExtras.tsx` — ماژول `cx`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| درخواست اطلاعات بیشتر | [37](../../src/admin/cx/TicketExtras.tsx#L37) |
| پیشنهاد ثبت مرجوعی در تیکت | [54](../../src/admin/cx/TicketExtras.tsx#L54) |
| بستن تیکت به‌دلیل پاسخ ندادن مشتری | [79](../../src/admin/cx/TicketExtras.tsx#L79) |
### `src/admin/finance/Money.tsx` — ماژول `finance`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر دستی موعد تسویه | [56](../../src/admin/finance/Money.tsx#L56) |
| ثبت واریز سرویس پرداخت | [59](../../src/admin/finance/Money.tsx#L59) |
### `src/admin/finance/Treasury.tsx` — ماژول `finance`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تطبیق پیامک بانک با ردیف دفتر | [113](../../src/admin/finance/Treasury.tsx#L113) |
| حذف ردیف خزانه | [154](../../src/admin/finance/Treasury.tsx#L154) |
| خزانه: پیوست مستند | [163](../../src/admin/finance/Treasury.tsx#L163) |
| خزانه: ویرایش ردیف | [192](../../src/admin/finance/Treasury.tsx#L192) |
| پرداخت دورهٔ اشتراک | [232](../../src/admin/finance/Treasury.tsx#L232) |
| یادآوری پرداخت تکراری در برنامه‌ریزی | [233](../../src/admin/finance/Treasury.tsx#L233) |
| تغییر بودجهٔ دسته | [285](../../src/admin/finance/Treasury.tsx#L285) |
### `src/admin/inbound/Batches.tsx` — ماژول `inbound`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ساخت صفحهٔ کالا از محموله | [54](../../src/admin/inbound/Batches.tsx#L54) |
| سناریوی معرفی کالای در راه | [94](../../src/admin/inbound/Batches.tsx#L94) |
| به‌زودی کالای در راه | [94](../../src/admin/inbound/Batches.tsx#L94) |
| حذف قلم از محموله | [95](../../src/admin/inbound/Batches.tsx#L95) |
| ثبت پرداخت محموله | [123](../../src/admin/inbound/Batches.tsx#L123) |
| افزودن سریع کالا به محموله | [135](../../src/admin/inbound/Batches.tsx#L135) |
| ثبت تک‌کالا و موجودی | [251](../../src/admin/inbound/Batches.tsx#L251) |
| ویرایش جدولی محموله | [356](../../src/admin/inbound/Batches.tsx#L356) |
| رسید محموله در انبار ورودی | [386](../../src/admin/inbound/Batches.tsx#L386) |
### `src/admin/inbound/Control.tsx` — ماژول `inbound`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ازسرگیری شریک بعد از توقف فوری | [32](../../src/admin/inbound/Control.tsx#L32) |
| بازگشایی ارسال انبار | [50](../../src/admin/inbound/Control.tsx#L50) |
| توقف ارسال انبار | [51](../../src/admin/inbound/Control.tsx#L51) |
| توقف فوری شریک | [71](../../src/admin/inbound/Control.tsx#L71) |
### `src/admin/inbound/Funding.tsx` — ماژول `inbound`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تأیید تطبیق پول و کالای محموله | [61](../../src/admin/inbound/Funding.tsx#L61) |
| باز کردن دوبارهٔ تطبیق محموله | [62](../../src/admin/inbound/Funding.tsx#L62) |
| حذف دلیل اختلاف محموله | [78](../../src/admin/inbound/Funding.tsx#L78) |
| ثبت دلیل اختلاف پول و کالا | [86](../../src/admin/inbound/Funding.tsx#L86) |
### `src/admin/inbound/Inbound.tsx` — ماژول `inbound`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ساخت صفحهٔ کالا از صف | [46](../../src/admin/inbound/Inbound.tsx#L46) |
| انتشار کالای محموله | [61](../../src/admin/inbound/Inbound.tsx#L61) |
### `src/admin/inbound/Manifests.tsx` — ماژول `inbound`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ساخت حوالهٔ انتقال | [104](../../src/admin/inbound/Manifests.tsx#L104) |
| تحویل حواله در مقصد | [148](../../src/admin/inbound/Manifests.tsx#L148) |
### `src/admin/inbound/Preorders.tsx` — ماژول `inbound`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تخصیص پیش‌خریدها به محمولهٔ رسیده | [22](../../src/admin/inbound/Preorders.tsx#L22) |
| پیامک تأخیر به پیش‌خریدها | [23](../../src/admin/inbound/Preorders.tsx#L23) |
| توقف پیش‌فروش | [52](../../src/admin/inbound/Preorders.tsx#L52) |
| تنظیم پیش‌فروش | [60](../../src/admin/inbound/Preorders.tsx#L60) |
### `src/admin/inbound/Report.tsx` — ماژول `inbound`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ویرایش هدف فروش انبار | [51](../../src/admin/inbound/Report.tsx#L51) |
### `src/admin/inbound/Rfq.tsx` — ماژول `inbound`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| انتخاب تأمین‌کننده | [16](../../src/admin/inbound/Rfq.tsx#L16) |
| ثبت درخواست قیمت | [41](../../src/admin/inbound/Rfq.tsx#L41) |
| افزودن پیشنهاد قیمت | [46](../../src/admin/inbound/Rfq.tsx#L46) |
### `src/admin/inbound/ScanCheck.tsx` — ماژول `inbound`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ساخت صفحهٔ کالا از اسکن | [46](../../src/admin/inbound/ScanCheck.tsx#L46) |
| انتشار کالا از ایستگاه اسکن | [47](../../src/admin/inbound/ScanCheck.tsx#L47) |
### `src/admin/inbound/SupplyBits.tsx` — ماژول `inbound`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| افزودن فرصت خرید به لیست | [19](../../src/admin/inbound/SupplyBits.tsx#L19) |
| ثبت دستی نرخ ارز روز | [30](../../src/admin/inbound/SupplyBits.tsx#L30) |
### `src/admin/logistics/ZoneMap.tsx` — ماژول `shipping`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر شهرهای منطقهٔ ارسال | [21](../../src/admin/logistics/ZoneMap.tsx#L21) |
### `src/admin/mail/Mail.tsx` — ماژول `mail`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| مشاهدهٔ صندوق ایمیل عضو (نظارت مدیر کل) | [35](../../src/admin/mail/Mail.tsx#L35) |
| حذف همیشگی ایمیل | [82](../../src/admin/mail/Mail.tsx#L82) |
| ارسال ایمیل | [197](../../src/admin/mail/Mail.tsx#L197) |
| ویرایش صندوق ایمیل | [243](../../src/admin/mail/Mail.tsx#L243) |
| ساخت صندوق ایمیل | [246](../../src/admin/mail/Mail.tsx#L246) |
| بازنشانی رمز ایمیل | [254](../../src/admin/mail/Mail.tsx#L254) |
| حذف صندوق ایمیل | [256](../../src/admin/mail/Mail.tsx#L256) |
| ساخت رمز برنامه برای ایمیل | [325](../../src/admin/mail/Mail.tsx#L325) |
| تأیید رکورد DNS ایمیل | [366](../../src/admin/mail/Mail.tsx#L366) |
### `src/admin/media/Media.tsx` — ماژول `media`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| بارگذاری در کتابخانهٔ رسانه | [35](../../src/admin/media/Media.tsx#L35) |
| ویرایش تصویر | [71](../../src/admin/media/Media.tsx#L71) |
| حذف از کتابخانهٔ رسانه | [121](../../src/admin/media/Media.tsx#L121) |
| افزودن تصویر از کتابخانه به کالا | [143](../../src/admin/media/Media.tsx#L143) |
| نوشتن عنوان سئو با AI برای فایل‌های بدون عنوان | [159](../../src/admin/media/Media.tsx#L159) |
### `src/admin/merch/Merch.tsx` — ماژول `merch`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| حذف غنی‌آف از صف | [101](../../src/admin/merch/Merch.tsx#L101) |
| تغییر جایگاه نمایش کالا | [203](../../src/admin/merch/Merch.tsx#L203) |
### `src/admin/orders/Decision.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| اعلام کمبود تأمین به مشتری | [112](../../src/admin/orders/Decision.tsx#L112) |
### `src/admin/orders/DeliverConfirm.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ثبت تحویل به مشتری | [34](../../src/admin/orders/DeliverConfirm.tsx#L34) |
### `src/admin/orders/Handover.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| چاپ رسید تحویل به پیک | [62](../../src/admin/orders/Handover.tsx#L62) |
| ثبت رسید امضاشدهٔ تحویل به پیک | [116](../../src/admin/orders/Handover.tsx#L116) |
| ثبت عکس رسید تحویل به پیک | [151](../../src/admin/orders/Handover.tsx#L151) |
### `src/admin/orders/History.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| برگرداندن وضعیت مرسوله | [33](../../src/admin/orders/History.tsx#L33) |
### `src/admin/orders/Installments.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ویرایش زمان‌بندی اقساط سفارش | [50](../../src/admin/orders/Installments.tsx#L50) |
### `src/admin/orders/OrderEvents.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ارسال گزینه‌های جایگزین به مشتری | [34](../../src/admin/orders/OrderEvents.tsx#L34) |
| تغییر مقصد بازگشت وجه به کیف پول | [122](../../src/admin/orders/OrderEvents.tsx#L122) |
### `src/admin/orders/OrderTools.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ثبت سفارش دستی | [40](../../src/admin/orders/OrderTools.tsx#L40) |
| ویرایش سفارش | [131](../../src/admin/orders/OrderTools.tsx#L131) |
| ویرایش نشانی سفارش | [210](../../src/admin/orders/OrderTools.tsx#L210) |
| تماس تلفنی | [231](../../src/admin/orders/OrderTools.tsx#L231) |
### `src/admin/orders/PaymentInfo.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| استعلام وضعیت تراکنش از درگاه | [48](../../src/admin/orders/PaymentInfo.tsx#L48) |
### `src/admin/orders/PickupDesk.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تحویل حضوری با امضای فرم | [153](../../src/admin/orders/PickupDesk.tsx#L153) |
### `src/admin/orders/Progress.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ثبت مأمور ارسال و پلاک | [48](../../src/admin/orders/Progress.tsx#L48) |
| ثبت کد رهگیری پستی | [104](../../src/admin/orders/Progress.tsx#L104) |
| تغییر روش ارسال | [129](../../src/admin/orders/Progress.tsx#L129) |
### `src/admin/orders/Refunds.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| حذف پروندهٔ بازگشت وجه | [68](../../src/admin/orders/Refunds.tsx#L68) |
| واریز بازگشت وجه به کیف پول | [83](../../src/admin/orders/Refunds.tsx#L83) |
### `src/admin/orders/ReturnTools.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ثبت دستی مرجوعی | [72](../../src/admin/orders/ReturnTools.tsx#L72) |
| ثبت دستی درخواست گارانتی | [79](../../src/admin/orders/ReturnTools.tsx#L79) |
### `src/admin/orders/Tapin.tsx` — ماژول `orders`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ثبت مرسوله در تاپین | [43](../../src/admin/orders/Tapin.tsx#L43) |
### `src/admin/pages/Catalog.tsx` — ماژول `(چند ماژول)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تعریف بج کارت محصول | [36](../../src/admin/pages/Catalog.tsx#L36) |
| ساخت پیش‌نویس از لینک | [54](../../src/admin/pages/Catalog.tsx#L54) |
### `src/admin/pages/Home.tsx` — ماژول `(چند ماژول)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر ویجت‌های خانه | [37](../../src/admin/pages/Home.tsx#L37) |
| حذف ویجت سنجاق‌شده | [96](../../src/admin/pages/Home.tsx#L96) |
| باز کردن رخداد | [128](../../src/admin/pages/Home.tsx#L128) |
### `src/admin/pages/Insights.tsx` — ماژول `(چند ماژول)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| جابه‌جایی بلوک خانه | [35](../../src/admin/pages/Insights.tsx#L35) |
| ذخیرهٔ نوار بالا | [45](../../src/admin/pages/Insights.tsx#L45) |
| ساخت نسخهٔ تازهٔ متن حقوقی | [50](../../src/admin/pages/Insights.tsx#L50) |
| تأیید حقوقی متن | [50](../../src/admin/pages/Insights.tsx#L50) |
| نوشتن توضیح متا با AI | [65](../../src/admin/pages/Insights.tsx#L65) |
| رفع خطای سئو | [66](../../src/admin/pages/Insights.tsx#L66) |
| ساخت بریف محتوا | [68](../../src/admin/pages/Insights.tsx#L68) |
| ساخت کمپین | [89](../../src/admin/pages/Insights.tsx#L89) |
| اعمال نسخهٔ برنده | [111](../../src/admin/pages/Insights.tsx#L111) |
| افزودن ویجت به داشبورد | [132](../../src/admin/pages/Insights.tsx#L132) |
| زمان‌بندی گزارش | [132](../../src/admin/pages/Insights.tsx#L132) |
| تغییر سطح خودمختاری AI | [144](../../src/admin/pages/Insights.tsx#L144) |
### `src/admin/pages/Ops.tsx` — ماژول `(چند ماژول)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| اصلاح موجودی طبق سایت شریک | [89](../../src/admin/pages/Ops.tsx#L89) |
| بازنشستگی ارائه‌دهنده | [153](../../src/admin/pages/Ops.tsx#L153) |
| تست اتصال | [162](../../src/admin/pages/Ops.tsx#L162) |
| تغییر پیش‌فرض | [163](../../src/admin/pages/Ops.tsx#L163) |
| فعال‌سازی ارائه‌دهنده | [164](../../src/admin/pages/Ops.tsx#L164) |
| افزودن ارائه‌دهنده | [169](../../src/admin/pages/Ops.tsx#L169) |
| توقف موقت ارائه‌دهنده | [173](../../src/admin/pages/Ops.tsx#L173) |
| الحاق کد رهگیری با اسکن | [284](../../src/admin/pages/Ops.tsx#L284) |
| ثبت کد رهگیری از فایل باجه | [313](../../src/admin/pages/Ops.tsx#L313) |
### `src/admin/pages/Orders.tsx` — ماژول `(چند ماژول)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تخصیص سفارش به انباردار | [120](../../src/admin/pages/Orders.tsx#L120) |
| الحاق کد رهگیری | [141](../../src/admin/pages/Orders.tsx#L141) |
| ثبت پیک با لینک | [162](../../src/admin/pages/Orders.tsx#L162) |
| لغو مرسوله | [210](../../src/admin/pages/Orders.tsx#L210) |
| درخواست بازگشت وجه | [218](../../src/admin/pages/Orders.tsx#L218) |
| بازگشت وجه | [219](../../src/admin/pages/Orders.tsx#L219) |
| تأیید سفارش مشکوک | [282](../../src/admin/pages/Orders.tsx#L282) |
| یادداشت داخلی | [348](../../src/admin/pages/Orders.tsx#L348) |
| ساخت تیکت | [358](../../src/admin/pages/Orders.tsx#L358) |
### `src/admin/pages/Org.tsx` — ماژول `(چند ماژول)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر مجوز | [45](../../src/admin/pages/Org.tsx#L45) |
| درخواست تغییر قانون | [60](../../src/admin/pages/Org.tsx#L60) |
| تغییر قانون کسب‌وکار | [62](../../src/admin/pages/Org.tsx#L62) |
| تعریف پارامتر کسب‌وکار | [71](../../src/admin/pages/Org.tsx#L71) |
| ارسال پیامک آزمایشی | [99](../../src/admin/pages/Org.tsx#L99) |
| آزمایش زنجیرهٔ اعلان | [102](../../src/admin/pages/Org.tsx#L102) |
| ارسال گزارش وضعیت فنی | [127](../../src/admin/pages/Org.tsx#L127) |
### `src/admin/pages/People.tsx` — ماژول `(چند ماژول)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| شارژ کیف پول | [29](../../src/admin/pages/People.tsx#L29) |
| ساخت کمپین از بخش | [40](../../src/admin/pages/People.tsx#L40) |
| افزودن مدرک حقوقی | [48](../../src/admin/pages/People.tsx#L48) |
| تأیید حساب حقوقی | [50](../../src/admin/pages/People.tsx#L50) |
| درخواست تکمیل مدارک حقوقی | [50](../../src/admin/pages/People.tsx#L50) |
| رد حساب حقوقی | [50](../../src/admin/pages/People.tsx#L50) |
| اهدای کد تخفیف | [79](../../src/admin/pages/People.tsx#L79) |
| ورود به‌جای مشتری (فقط مشاهده) | [79](../../src/admin/pages/People.tsx#L79) |
| مسدودسازی مشتری | [79](../../src/admin/pages/People.tsx#L79) |
| ارجاع به شریک انبار | [113](../../src/admin/pages/People.tsx#L113) |
| تخصیص تیکت به من | [116](../../src/admin/pages/People.tsx#L116) |
| درخواست بارگذاری دوبارهٔ مدرک | [176](../../src/admin/pages/People.tsx#L176) |
### `src/admin/pages/Revenue.tsx` — ماژول `(چند ماژول)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر قیمت گروهی (مدیر کل) | [29](../../src/admin/pages/Revenue.tsx#L29) |
| درخواست تغییر قیمت گروهی | [30](../../src/admin/pages/Revenue.tsx#L30) |
| استعلام تراکنش | [68](../../src/admin/pages/Revenue.tsx#L68) |
| تأیید درخواست | [89](../../src/admin/pages/Revenue.tsx#L89) |
| رد درخواست | [89](../../src/admin/pages/Revenue.tsx#L89) |
| بازسازی فید کانال | [104](../../src/admin/pages/Revenue.tsx#L104) |
### `src/admin/pages/SellerSettings.tsx` — ماژول `(چند ماژول)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ویرایش اطلاعات فروشنده و انبارها | [44](../../src/admin/pages/SellerSettings.tsx#L44) |
### `src/admin/partner/Network.tsx` — ماژول `partners`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| برداشتن توقف | [34](../../src/admin/partner/Network.tsx#L34) |
| تنظیم ارسال سریع شعبه | [35](../../src/admin/partner/Network.tsx#L35) |
| ترتیب برداشت موجودی | [36](../../src/admin/partner/Network.tsx#L36) |
### `src/admin/partner/Partner.tsx` — ماژول `partners`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تحویل به پست و ثبت رهگیری (شریک) | [35](../../src/admin/partner/Partner.tsx#L35) |
| ثبت فروش حضوری در شعبه | [36](../../src/admin/partner/Partner.tsx#L36) |
| ثبت اختلاف تسویه | [102](../../src/admin/partner/Partner.tsx#L102) |
| اصلاح ناهماهنگی (شریک) | [122](../../src/admin/partner/Partner.tsx#L122) |
| اعلام «ندارم» پس از فروش (شریک) | [129](../../src/admin/partner/Partner.tsx#L129) |
| ارسال کالای جدید شریک برای تأیید | [132](../../src/admin/partner/Partner.tsx#L132) |
### `src/admin/partner/PartnerOps.tsx` — ماژول `partners`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| توضیح شعبه دربارهٔ نظر مشتری | [106](../../src/admin/partner/PartnerOps.tsx#L106) |
| ثبت کالای تازهٔ شعبه برای تأیید | [157](../../src/admin/partner/PartnerOps.tsx#L157) |
### `src/admin/partner/PartnersAdmin.tsx` — ماژول `partners`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| افزودن شعبه یا شریک فروش | [63](../../src/admin/partner/PartnersAdmin.tsx#L63) |
| تغییر مدل سرمایهٔ محموله | [100](../../src/admin/partner/PartnersAdmin.tsx#L100) |
| ثبت محمولهٔ شعبه | [116](../../src/admin/partner/PartnersAdmin.tsx#L116) |
### `src/admin/people/People.tsx` — ماژول `people`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ساخت پروندهٔ پرسنلی | [46](../../src/admin/people/People.tsx#L46) |
| تغییر نرخ حقوق و بیمه | [73](../../src/admin/people/People.tsx#L73) |
### `src/admin/people/Vault.tsx` — ماژول `people`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| انتقال سند به سطل بازیافت | [27](../../src/admin/people/Vault.tsx#L27) |
### `src/admin/planner/Planner.tsx` — ماژول `planner`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ارسال یادآوری | [48](../../src/admin/planner/Planner.tsx#L48) |
| حذف یادداشت | [96](../../src/admin/planner/Planner.tsx#L96) |
### `src/admin/print/BatchPrint.tsx` — ماژول `print`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| چاپ گروهی | [74](../../src/admin/print/BatchPrint.tsx#L74) |
### `src/admin/print/EditableDoc.tsx` — ماژول `print`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ویرایش دستی سند | [11](../../src/admin/print/EditableDoc.tsx#L11) |
| حذف ویرایش دستی سند | [16](../../src/admin/print/EditableDoc.tsx#L16) |
### `src/admin/print/PrintCenter.tsx` — ماژول `print`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| چاپ سند | [57](../../src/admin/print/PrintCenter.tsx#L57) |
| ذخیرهٔ قالب چاپ | [115](../../src/admin/print/PrintCenter.tsx#L115) |
| اعمال سبک روی همهٔ اسناد | [115](../../src/admin/print/PrintCenter.tsx#L115) |
| بازگردانی نسخهٔ قالب چاپ | [123](../../src/admin/print/PrintCenter.tsx#L123) |
### `src/admin/print/QuickPrint.tsx` — ماژول `print`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| چاپ رسید تحویل به پیک | [30](../../src/admin/print/QuickPrint.tsx#L30) |
| چاپ سند | [31](../../src/admin/print/QuickPrint.tsx#L31) |
### `src/admin/print/inserts.tsx` — ماژول `print`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ساخت کد تخفیف کارت خرید بعدی | [77](../../src/admin/print/inserts.tsx#L77) |
| چاپ اقلام داخل جعبه | [431](../../src/admin/print/inserts.tsx#L431) |
| اقلام داخل جعبه دوباره فعال شد | [446](../../src/admin/print/inserts.tsx#L446) |
| اقلام داخل جعبه برای این سفارش گذاشته نمی‌شود | [469](../../src/admin/print/inserts.tsx#L469) |
| بازگشت متن قلم داخل جعبه | [494](../../src/admin/print/inserts.tsx#L494) |
| تغییر شیوهٔ چاپ قلم داخل جعبه | [496](../../src/admin/print/inserts.tsx#L496) |
| تغییر رو و پشت قلم داخل جعبه | [497](../../src/admin/print/inserts.tsx#L497) |
| ویرایش آزاد قلم داخل جعبه | [506](../../src/admin/print/inserts.tsx#L506) |
| تغییر ابعاد چاپ قلم داخل جعبه | [567](../../src/admin/print/inserts.tsx#L567) |
### `src/admin/pro/CatalogPro.tsx` — ماژول `integrations`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تنظیم گروهی متاتگ | [30](../../src/admin/pro/CatalogPro.tsx#L30) |
| انتشار گروهی | [31](../../src/admin/pro/CatalogPro.tsx#L31) |
| ویرایش جدولی قیمت | [38](../../src/admin/pro/CatalogPro.tsx#L38) |
| تغییر کالای مشابه | [61](../../src/admin/pro/CatalogPro.tsx#L61) |
| ساخت باندل | [66](../../src/admin/pro/CatalogPro.tsx#L66) |
| حذف باندل | [67](../../src/admin/pro/CatalogPro.tsx#L67) |
| تعیین مسئول محتوا | [85](../../src/admin/pro/CatalogPro.tsx#L85) |
| اجرای پایپ‌لاین رسانه | [97](../../src/admin/pro/CatalogPro.tsx#L97) |
| ساخت Alt با AI | [106](../../src/admin/pro/CatalogPro.tsx#L106) |
| افزودن تصویر از کتابخانهٔ رسانه | [110](../../src/admin/pro/CatalogPro.tsx#L110) |
### `src/admin/pro/CouponForm.tsx` — ماژول `integrations`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ساخت کد تخفیف | [28](../../src/admin/pro/CouponForm.tsx#L28) |
### `src/admin/pro/Integrations.tsx` — ماژول `integrations`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر وضعیت وب‌هوک | [33](../../src/admin/pro/Integrations.tsx#L33) |
| حذف وب‌هوک | [34](../../src/admin/pro/Integrations.tsx#L34) |
| ارسال دوبارهٔ وب‌هوک | [36](../../src/admin/pro/Integrations.tsx#L36) |
| افزودن وب‌هوک | [42](../../src/admin/pro/Integrations.tsx#L42) |
| اتصال سرویس | [51](../../src/admin/pro/Integrations.tsx#L51) |
| قطع اتصال سرویس | [51](../../src/admin/pro/Integrations.tsx#L51) |
### `src/admin/pro/PriceWatch.tsx` — ماژول `integrations`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| هم‌قیمت شدن با رقیب | [47](../../src/admin/pro/PriceWatch.tsx#L47) |
### `src/admin/pro/Promotions.tsx` — ماژول `integrations`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| pct | [26](../../src/admin/pro/Promotions.tsx#L26) |
### `src/admin/pro/SeoPro.tsx` — ماژول `integrations`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ذخیرهٔ متای کالا | [24](../../src/admin/pro/SeoPro.tsx#L24) |
| ذخیرهٔ اسکیما و ایندکس | [60](../../src/admin/pro/SeoPro.tsx#L60) |
| ساخت صفحهٔ فرود سئو | [88](../../src/admin/pro/SeoPro.tsx#L88) |
### `src/admin/returns/Case.tsx` — ماژول `returns`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| نتیجهٔ بازرسی مرجوعی | [205](../../src/admin/returns/Case.tsx#L205) |
| تأیید بازگشت وجه | [241](../../src/admin/returns/Case.tsx#L241) |
| ارسال مجدد کالای ردشدهٔ مرجوعی | [267](../../src/admin/returns/Case.tsx#L267) |
| تعویض واحد گارانتی | [406](../../src/admin/returns/Case.tsx#L406) |
| دریافت واحد مرجوعی | [435](../../src/admin/returns/Case.tsx#L435) |
| بازگشت وجه | [463](../../src/admin/returns/Case.tsx#L463) |
### `src/admin/returns/Warranty.tsx` — ماژول `returns`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| صدور دستی گارانتی | [68](../../src/admin/returns/Warranty.tsx#L68) |
| چاپ سند | [234](../../src/admin/returns/Warranty.tsx#L234) |
### `src/admin/settings/FeedsApi.tsx` — ماژول `settings`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ابطال کلید API | [54](../../src/admin/settings/FeedsApi.tsx#L54) |
| ساخت کلید API | [70](../../src/admin/settings/FeedsApi.tsx#L70) |
### `src/admin/shared/PackPhotos.tsx` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ثبت عکس پیش از ارسال | [21](../../src/admin/shared/PackPhotos.tsx#L21) |
| حذف عکس پیش از ارسال | [33](../../src/admin/shared/PackPhotos.tsx#L33) |
### `src/admin/shell/Copilot.tsx` — ماژول `shell`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| کاهش قیمت گروهی ۵٪ | [25](../../src/admin/shell/Copilot.tsx#L25) |
| افزودن ویجت از دستیار | [29](../../src/admin/shell/Copilot.tsx#L29) |
### `src/admin/shell/Messenger.tsx` — ماژول `shell`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ساخت گروه پیام‌رسان | [139](../../src/admin/shell/Messenger.tsx#L139) |
### `src/admin/simple/Simple.tsx` — ماژول `ops`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| درخواست از مدیر | [102](../../src/admin/simple/Simple.tsx#L102) |
| تأیید سفارش (حالت سریع) | [127](../../src/admin/simple/Simple.tsx#L127) |
| لغو سفارش (حالت سریع) | [128](../../src/admin/simple/Simple.tsx#L128) |
| بسته آماده شد (حالت سریع) | [138](../../src/admin/simple/Simple.tsx#L138) |
| پاسخ به مشتری (حالت سریع) | [168](../../src/admin/simple/Simple.tsx#L168) |
| کاهش موجودی (حالت سریع) | [187](../../src/admin/simple/Simple.tsx#L187) |
| افزایش موجودی (حالت سریع) | [187](../../src/admin/simple/Simple.tsx#L187) |
| تغییر قیمت (حالت سریع) | [188](../../src/admin/simple/Simple.tsx#L188) |
| ثبت سفارش تلفنی (حالت سریع) | [207](../../src/admin/simple/Simple.tsx#L207) |
| دریافت مرجوعی (حالت سریع) | [232](../../src/admin/simple/Simple.tsx#L232) |
| مغایرت مرجوعی با عکس ارسال (حالت سریع) | [233](../../src/admin/simple/Simple.tsx#L233) |
| تأیید دیدگاه (حالت سریع) | [244](../../src/admin/simple/Simple.tsx#L244) |
| رد دیدگاه (حالت سریع) | [244](../../src/admin/simple/Simple.tsx#L244) |
### `src/admin/site/SiteEditor.tsx` — ماژول `site`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| انتشار تغییرات سایت | [66](../../src/admin/site/SiteEditor.tsx#L66) |
| دور ریختن پیش‌نویس سایت | [69](../../src/admin/site/SiteEditor.tsx#L69) |
| حذف بلوک صفحهٔ خانه | [107](../../src/admin/site/SiteEditor.tsx#L107) |
| افزودن بلوک صفحهٔ خانه | [110](../../src/admin/site/SiteEditor.tsx#L110) |
| بازگردانی نسخهٔ سایت به پیش‌نویس | [184](../../src/admin/site/SiteEditor.tsx#L184) |
### `src/admin/social/Social.tsx` — ماژول `social`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تطبیق خودکار کارت به کارت | [45](../../src/admin/social/Social.tsx#L45) |
| تأیید دستی کارت به کارت | [73](../../src/admin/social/Social.tsx#L73) |
| رد رسید کارت به کارت | [73](../../src/admin/social/Social.tsx#L73) |
| ثبت واریز بانکی | [80](../../src/admin/social/Social.tsx#L80) |
| تغییر روش اتصال کارت | [88](../../src/admin/social/Social.tsx#L88) |
| افزودن کارت بانکی | [92](../../src/admin/social/Social.tsx#L92) |
### `src/admin/stock/ExtSites.tsx` — ماژول `stock`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| اتصال سایت شریک | [117](../../src/admin/stock/ExtSites.tsx#L117) |
| ثبت سفارش سایت شریک در دفتر | [142](../../src/admin/stock/ExtSites.tsx#L142) |
| برگشت سفارش سایت شریک (لغو یا مرجوعی) | [145](../../src/admin/stock/ExtSites.tsx#L145) |
| همگام‌سازی سایت شریک | [150](../../src/admin/stock/ExtSites.tsx#L150) |
| ثبت فروش حضوری با اسکن | [202](../../src/admin/stock/ExtSites.tsx#L202) |
### `src/admin/stock/Inspect.tsx` — ماژول `stock`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر قیمت از استعلام اسکن | [30](../../src/admin/stock/Inspect.tsx#L30) |
| افزودن کالا به سفارش از استعلام اسکن | [82](../../src/admin/stock/Inspect.tsx#L82) |
### `src/admin/stock/OrderLedger.tsx` — ماژول `stock`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر کانال تسویهٔ سفارش | [18](../../src/admin/stock/OrderLedger.tsx#L18) |
### `src/admin/stock/Ownership.tsx` — ماژول `stock`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ورود گروهی کالای تازه (هنوز در سایت نیست) | [129](../../src/admin/stock/Ownership.tsx#L129) |
| ورود موجودی با مالک مشخص | [134](../../src/admin/stock/Ownership.tsx#L134) |
| انتقال موجودی بین انبارها | [191](../../src/admin/stock/Ownership.tsx#L191) |
| ثبت فروش خارج از سایت | [226](../../src/admin/stock/Ownership.tsx#L226) |
| ثبت پرداخت تسویه بین شرکا | [265](../../src/admin/stock/Ownership.tsx#L265) |
| تغییر قاعدهٔ کد تنوع | [284](../../src/admin/stock/Ownership.tsx#L284) |
| حذف بارکد اختصاصی | [291](../../src/admin/stock/Ownership.tsx#L291) |
| ثبت بارکد اختصاصی شریک | [292](../../src/admin/stock/Ownership.tsx#L292) |
| تغییر قرارداد سهم | [302](../../src/admin/stock/Ownership.tsx#L302) |
| تغییر قاعدهٔ اولویت برداشت | [308](../../src/admin/stock/Ownership.tsx#L308) |
| تغییر قاعدهٔ تخفیف در تسویه | [309](../../src/admin/stock/Ownership.tsx#L309) |
| تغییر قاعدهٔ کارمزد در تسویه | [310](../../src/admin/stock/Ownership.tsx#L310) |
| نگاشت کانال سفارش به کانال تسویه | [314](../../src/admin/stock/Ownership.tsx#L314) |
| افزودن انبار تازه | [320](../../src/admin/stock/Ownership.tsx#L320) |
| افزودن کانال فروش | [325](../../src/admin/stock/Ownership.tsx#L325) |
| تغییر مدل قرارداد سهم | [330](../../src/admin/stock/Ownership.tsx#L330) |
| افزودن قاعدهٔ زمان رسیدن پول | [341](../../src/admin/stock/Ownership.tsx#L341) |
| تغییر زمان رسیدن پول روش پرداخت | [365](../../src/admin/stock/Ownership.tsx#L365) |
| حذف قاعدهٔ زمان رسیدن پول | [370](../../src/admin/stock/Ownership.tsx#L370) |
| برگشت کالا به مالک | [398](../../src/admin/stock/Ownership.tsx#L398) |
### `src/admin/stock/Packing.tsx` — ماژول `stock`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تأیید بسته‌بندی با اسکن | [97](../../src/admin/stock/Packing.tsx#L97) |
### `src/admin/stock/Parties.tsx` — ماژول `stock`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| حذف شریک | [38](../../src/admin/stock/Parties.tsx#L38) |
| فعال‌سازی دوبارهٔ شریک | [42](../../src/admin/stock/Parties.tsx#L42) |
| ویرایش شریک | [87](../../src/admin/stock/Parties.tsx#L87) |
| غیرفعال‌سازی شریک | [141](../../src/admin/stock/Parties.tsx#L141) |
| پیوستن شریک تازه | [180](../../src/admin/stock/Parties.tsx#L180) |
| رد درخواست ویرایش شریک | [214](../../src/admin/stock/Parties.tsx#L214) |
### `src/admin/team/Access.tsx` — ماژول `team`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ویرایش نقش | [52](../../src/admin/team/Access.tsx#L52) |
| ساخت نقش تازه | [53](../../src/admin/team/Access.tsx#L53) |
| حذف نقش | [59](../../src/admin/team/Access.tsx#L59) |
| انتقال اعضا و حذف نقش | [86](../../src/admin/team/Access.tsx#L86) |
| تغییر نقش عضو | [110](../../src/admin/team/Access.tsx#L110) |
| برگرداندن دسترسی به نقش | [118](../../src/admin/team/Access.tsx#L118) |
| دعوت عضو تیم | [134](../../src/admin/team/Access.tsx#L134) |
### `src/admin/warehouse/PutAway.tsx` — ماژول `warehouse`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| جانمایی واحد در انبار | [55](../../src/admin/warehouse/PutAway.tsx#L55) |
### `src/admin/warehouse/WarehouseMap.tsx` — ماژول `warehouse`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| جابه‌جایی واحد در انبار | [39](../../src/admin/warehouse/WarehouseMap.tsx#L39) |
| حذف طبقهٔ انبار | [109](../../src/admin/warehouse/WarehouseMap.tsx#L109) |
| تغییر نام طبقهٔ انبار | [109](../../src/admin/warehouse/WarehouseMap.tsx#L109) |
| ساخت طبقهٔ انبار | [109](../../src/admin/warehouse/WarehouseMap.tsx#L109) |
| حذف قفسه | [114](../../src/admin/warehouse/WarehouseMap.tsx#L114) |
### `src/shared/data/agents.ts` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| پیش‌نویس پاسخ بر اساس دستورالعمل لحن و قوانین مرجوعی و ارجاع به کارشناس | [27](../../src/shared/data/agents.ts#L27) |
| خلاصهٔ دلایل ریسک و پیشنهاد «تأیید، تماس یا لغو» برای مدیر عملیات | [28](../../src/shared/data/agents.ts#L28) |
| پیشنهاد تعداد سفارش بر اساس فروش ۳۰ روز و زمان رسیدن | [29](../../src/shared/data/agents.ts#L29) |
| بازنویسی توضیح، عنوان سئو و برچسب‌ها؛ بدون دست زدن به قیمت، گرید و اصالت | [30](../../src/shared/data/agents.ts#L30) |
| پیامک یادآوری مهلت ارسال با قالب تأییدشده | [31](../../src/shared/data/agents.ts#L31) |
| خلاصهٔ دیروز: فروش، سود، سفارش‌های گیرکرده، تیکت‌های فوری و کارهای امروز | [32](../../src/shared/data/agents.ts#L32) |
| پیش‌نویس پاسخ محترمانه؛ دیدگاه منفی به کارشناس ارجاع می‌شود | [33](../../src/shared/data/agents.ts#L33) |
| پیامک یادآوری بدون کد تخفیف؛ کد تخفیف فقط با تأیید | [34](../../src/shared/data/agents.ts#L34) |
| پیش‌نویس پاسخ تیکت | [66](../../src/shared/data/agents.ts#L66) |
| خواندن سفارش‌های گیرکرده | [67](../../src/shared/data/agents.ts#L67) |
| ارسال پیامک یادآوری مرجوعی | [68](../../src/shared/data/agents.ts#L68) |
| تلاش برای تغییر قیمت | [69](../../src/shared/data/agents.ts#L69) |
| گزارش صبحگاهی | [70](../../src/shared/data/agents.ts#L70) |
### `src/shared/data/cx.ts` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| مترادف ساخته شد | [103](../../src/shared/data/cx.ts#L103) |
### `src/shared/data/promos.ts` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| freeship | [7](../../src/shared/data/promos.ts#L7) |
| cashback | [8](../../src/shared/data/promos.ts#L8) |
### `src/shared/data/seed.ts` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| تغییر وضعیت مرسوله | [343](../../src/shared/data/seed.ts#L343) |
| پیش‌نویس پاسخ تیکت | [344](../../src/shared/data/seed.ts#L344) |
| درخواست بازگشت وجه | [345](../../src/shared/data/seed.ts#L345) |
| مشاهدهٔ دادهٔ حساس | [346](../../src/shared/data/seed.ts#L346) |
| تغییر موجودی | [347](../../src/shared/data/seed.ts#L347) |
### `src/shared/lib/fx.ts` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| به‌روزرسانی نرخ روز ارز از API | [44](../../src/shared/lib/fx.ts#L44) |
### `src/shared/lib/store.ts` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| بازگردانی از سطل بازیافت | [160](../../src/shared/lib/store.ts#L160) |
### `src/shared/ui/base.tsx` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| درخواست از مدیر | [223](../../src/shared/ui/base.tsx#L223) |
| مشاهدهٔ دادهٔ حساس | [251](../../src/shared/ui/base.tsx#L251) |
### `src/shared/ui/entity.tsx` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| انتقال به سطل بازیافت | [39](../../src/shared/ui/entity.tsx#L39) |
### `src/shared/ui/exportDialog.tsx` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| خروجی گرفتن | [30](../../src/shared/ui/exportDialog.tsx#L30) |
### `src/shared/ui/reason.tsx` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| ویرایش دلیل | [41](../../src/shared/ui/reason.tsx#L41) |
### `src/shared/ui/table.tsx` — ماژول `(مشترک)`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| خروجی گرفتن | [102](../../src/shared/ui/table.tsx#L102) |
### `src/supplier/Products.tsx` — ماژول `supplier`

| عملیات (ثبت در لاگ ممیزی) | خط |
|---|---|
| درخواست ویرایش از پرتال شریک | [137](../../src/supplier/Products.tsx#L137) |
