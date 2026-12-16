export function bookingError(error: unknown): string {
  const e = (error && typeof error === 'object' ? error : {}) as {code?:string;message?:string};
  const code = typeof e.code === 'string' && /^[A-Z0-9]{5,12}$/.test(e.code) ? e.code : '';
  const reference = code ? ` (رمز الخطأ: ${code})` : '';
  if(e.message?.includes('SLOT_UNAVAILABLE') || code === '23505' && !/phone/i.test(e.message || '')) return 'تم حجز هذا التوقيت للتو. اختر وقتًا آخر من المواعيد المتاحة.';
  if(e.message?.includes('SERVICE_NOT_FOUND')) return 'هذه الخدمة لم تعد متاحة. اختر خدمة أخرى.';
  if(e.message?.includes('INVALID_PHONE')) return 'أدخل رقم الهاتف بصيغته الدولية، مثل +201012345678.';
  if(e.message?.includes('INVALID_NAME')) return 'أدخل الاسم الكامل من ٣ إلى ١٦٠ حرفًا.';
  if(code === 'PGRST202' || code === '42501') return 'خدمة الحجز غير مفعّلة لهذا الطلب. أرسل رمز الخطأ لمسؤول الموقع.' + reference;
  if(code === 'PGRST203') return 'إعدادات خدمة الحجز تحتاج تحديثًا. أرسل رمز الخطأ لمسؤول الموقع.' + reference;
  if(code) return 'لم يتم تأكيد الحجز بسبب خطأ في خدمة الحجز. بياناتك ما زالت محفوظة في النموذج؛ أرسل رمز الخطأ لمسؤول الموقع.' + reference;
  if(/fetch|network|load failed/i.test(e.message || '')) return 'تعذر الاتصال بخدمة الحجز. تحقق من اتصال الإنترنت. إذا لم يصلك تأكيد، لا تعتبر الموعد محجوزًا.';
  if(error instanceof Error && e.message) return e.message;
  return 'لم يصل تأكيد الحجز. تحقق من حالة الموعد قبل إعادة المحاولة.';
}
