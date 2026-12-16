import { expect,it } from 'vitest';
import { telegramBookingLink } from './telegram';
const id='00000000-0000-4000-8000-000000000001';
it('only links real confirmed appointment references to a configured Telegram username',()=>{
  expect(telegramBookingLink('@basma_demo_bot',id,false)).toBe(`https://t.me/basma_demo_bot?start=${id}`);
  expect(telegramBookingLink('basma_demo_bot',id,true)).toBeNull();
  expect(telegramBookingLink(undefined,id,false)).toBeNull();
  expect(telegramBookingLink('bot?start=other',id,false)).toBeNull();
  expect(telegramBookingLink('basma_demo_bot','DEMO-123',false)).toBeNull();
});
