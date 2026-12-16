export type Patient = { id: string; full_name: string; phone: string; birth_date: string | null; address: string; medical_history: string; allergies: string; notes: string; created_at: string };
export type Service = { id: string; name: string; price: number; created_at: string };
export type Appointment = { id: string; patient_id: string; patient_phone: string; service_id: string | null; appointment_date: string; appointment_time: string; status: 'confirmed' | 'completed' | 'cancelled'; notes: string; created_at: string };
export type Visit = { id: string; patient_id: string; visit_date: string; diagnosis: string; treatment: string; notes: string; created_at: string };
export type Data = { patients: Patient[]; services: Service[]; appointments: Appointment[]; visits: Visit[] };
export type Table = keyof Data;
export type Row = Patient | Service | Appointment | Visit;
export const emptyData: Data = { patients: [], services: [], appointments: [], visits: [] };
export const clinicTimezone = 'Africa/Cairo';
export function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: clinicTimezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
export function dateLabel(date: string, options?: Intl.DateTimeFormatOptions) { return new Intl.DateTimeFormat('ar-EG', options ?? { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(date + 'T12:00:00')); }
export function timeLabel(time: string) { const [h, m] = time.split(':').map(Number); return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'م' : 'ص'}`; }
export function normalizePhone(value: string) {
  return value.trim().replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[\s()\-]/g, '');
}
export function validatePhone(value: string) {
  const normalized = normalizePhone(value);
  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) throw new Error('أدخل رقم الهاتف بكود الدولة، مثل ‎+201012345678 (من ٨ إلى ١٥ رقمًا).');
  return normalized;
}
export function validateRecord(table: Table, record: Record<string, unknown>, data: Data, id?: string) {
  if (table === 'patients') {
    if (!String(record.full_name || '').trim()) throw new Error('يرجى إدخال اسم المريض.');
    record.phone = validatePhone(String(record.phone || ''));
    if (data.patients.some(p => p.id !== id && normalizePhone(p.phone) === record.phone)) throw new Error('رقم الهاتف مسجل بالفعل لمريض آخر.');
    if (record.birth_date && String(record.birth_date) > today()) throw new Error('تاريخ الميلاد لا يمكن أن يكون في المستقبل.');
  }
  if (table === 'services') {
    if (!String(record.name || '').trim()) throw new Error('يرجى إدخال اسم الخدمة.');
    if (!Number.isFinite(record.price) || Number(record.price) < 0) throw new Error('أدخل سعرًا صحيحًا لا يقل عن صفر.');
  }
  if (table === 'appointments') {
    if (!record.patient_id || !record.appointment_date || !record.appointment_time) throw new Error('اختر المريض وتاريخ ووقت الموعد.');
    if (record.status !== 'cancelled' && data.appointments.some(a => a.id !== id && a.status !== 'cancelled' && a.appointment_date === record.appointment_date && a.appointment_time.slice(0, 5) === String(record.appointment_time).slice(0, 5))) throw new Error('هذا التوقيت محجوز بالفعل. يرجى اختيار وقت آخر.');
  }
  if (table === 'visits' && (!record.patient_id || !record.visit_date || !String(record.diagnosis || '').trim() || !String(record.treatment || '').trim())) throw new Error('اختر المريض وأدخل تاريخ الزيارة والتشخيص والعلاج.');
  return record;
}
export function friendlyError(error: unknown) {
  const e = error as { message?: string; code?: string };
  if (e.code === '23505') return 'تعذر الحفظ: رقم الهاتف مسجل أو توقيت الموعد محجوز بالفعل.';
  if (e.code === '23503') return 'هذا السجل مرتبط بمواعيد أو زيارات. احذف السجلات المرتبطة أولًا.';
  if (e.code === '42501') return 'ليست لديك صلاحية الوصول. تأكد من إعداد صلاحيات إدارة العيادة.';
  if (e.code === 'PGRST205' || e.code === '42703') return 'بنية قاعدة البيانات لا تطابق التطبيق. راجع ملف Supabase SQL وتعريف الأعمدة.';
  if (/Email not confirmed/i.test(e.message || '')) return 'الحساب لسه متأكدش. أكد البريد من Supabase ثم حاول تاني.';
  if (/Invalid login credentials/i.test(e.message || '')) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  if (/fetch|network/i.test(e.message || '')) return 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وإعدادات Supabase.';
  return e.message || 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.';
}
