import { supabase } from './supabase';
import { normalizePhone, today } from './model';
export type PublicService = { id: string; name: string; price: number };
export type Slot = { slot_time: string; is_available: boolean };
export type BookingReceipt = { appointment_id: string; full_name: string; phone: string; service_name: string; price: number; appointment_date: string; appointment_time: string };
export function addDays(date: string, days: number) { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); }
export const sampleServices: PublicService[] = [
  {id:'demo-exam',name:'كشف واستشارة',price:250}, {id:'demo-clean',name:'تنظيف وتلميع الأسنان',price:600},
  {id:'demo-filling',name:'حشو تجميلي',price:800}, {id:'demo-root',name:'علاج جذور الأسنان',price:1800},
  {id:'demo-white',name:'تبييض الأسنان',price:2500}, {id:'demo-extract',name:'خلع الأسنان',price:500},
];
export async function loadPublicServices() {
  if (!supabase) throw new Error('تعذر الاتصال بخدمة الحجز.');
  const { data, error } = await supabase.rpc('get_public_services');
  if (error) throw error;
  return (data || []) as PublicService[];
}
export async function loadSlots(date: string): Promise<Slot[]> {
  if (!supabase) throw new Error('تعذر الاتصال بخدمة الحجز.');
  const { data,error } = await supabase.rpc('get_public_available_slots',{p_date:date});
  if (error) throw error;
  return data || [];
}
export function demoSlots(date: string): Slot[] {
  if (new Date(date + 'T12:00:00').getDay() === 5) return [];
  const currentTime = new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date());
  return Array.from({length:20},(_,i) => { const t = `${String(10 + Math.floor(i/2)).padStart(2,'0')}:${i%2 ? '30' : '00'}`; return {slot_time:t,is_available: ![2,6,11,15].includes(i) && (date !== today() || t > currentTime)}; });
}
export async function submitPublicBooking(input: {name:string;phone:string;serviceId:string;date:string;time:string}): Promise<BookingReceipt> {
  if (!supabase) throw new Error('تعذر الاتصال بخدمة الحجز.');
  const {data,error} = await supabase.rpc('book_public_appointment',{p_full_name:input.name.trim(),p_phone:normalizePhone(input.phone),p_service_id:input.serviceId,p_appointment_date:input.date,p_appointment_time:input.time});
  if(error) throw error;
  if(!data?.appointment_id) throw new Error('لم يصل تأكيد الحجز. يرجى التواصل مع العيادة قبل المحاولة مجددًا.');
  return data;
}
export function bookingError(error: unknown) {
  const e = error as {code?:string;message?:string};
  if(e.code === '23505' || e.message?.includes('SLOT_UNAVAILABLE')) return 'تم حجز هذا التوقيت للتو. اختر وقتًا آخر من المواعيد المتاحة.';
  if(e.code === 'PGRST202' || e.code === '42501') return 'خدمة الحجز غير مفعّلة حاليًا. يمكنك استخدام تجربة الحجز التوضيحية.';
  if(e.message?.includes('SERVICE_NOT_FOUND')) return 'هذه الخدمة لم تعد متاحة. حدّث قائمة الخدمات واختر خدمة أخرى.';
  if(e.message?.includes('INVALID_PHONE')) return 'أدخل رقم الهاتف بصيغته الدولية، مثل +201012345678.';
  return e.message && !e.code ? e.message : 'تعذر إتمام الطلب. تحقق من اتصال الإنترنت وحاول مرة أخرى.';
}
