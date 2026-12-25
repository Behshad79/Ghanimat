import { Badge } from './base'
import { fa } from '../lib/fa'
import { smsMax } from '../lib/sms'

/** طول پیامک با بلندترین مقدار متغیرها: تا ۷۰ نویسه یک پیامک، تا ۱۳۴ نویسه دو پیامک؛ بلندتر هشدار می‌گیرد */
export function SmsLen({ text }: { text: string }) {
  const { max, flex, room, parts } = smsMax(text)
  if (flex && room < 5) return <Badge tone="warning" dot={false}>برای «{flex}» جا نمانده؛ متن را کوتاه کنید</Badge>
  return <Badge tone={parts === 1 ? 'success' : parts === 2 ? 'info' : 'warning'} dot={false}>{parts === 1 ? 'یک' : parts === 2 ? 'دو' : fa(parts)} پیامک؛ {flex ? `«${flex}» تا ${fa(room)} نویسه` : `حداکثر ${fa(max)} از ${fa(parts === 1 ? 70 : parts === 2 ? 134 : parts * 67)}`}</Badge>
}
