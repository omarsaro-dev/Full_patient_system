import { describe, expect, it } from 'vitest';
import { validatePhone, normalizePhone, validateRecord, emptyData, friendlyError, type Appointment, type Patient } from './model';

describe('international patient phone numbers', () => {
  it('normalizes Arabic and Persian digits, spacing and punctuation', () => {
    expect(validatePhone(' +٢٠ (١٠) ١٢٣٤-٥٦٧٨ ')).toBe('+201012345678');
    expect(normalizePhone('+۹۶۶ ۵۰ ۱۲۳ ۴۵۶۷')).toBe('+966501234567');
  });
  it.each(['01012345678', '201012345678', '+0123456789', '+1234', '+1234567890123456', '+2010abc5678', '20+1012345678'])('rejects invalid E.164 input %s', value => {
    expect(() => validatePhone(value)).toThrow();
  });
  it('blocks normalized duplicate numbers but permits updating the same patient', () => {
    const data = { ...emptyData, patients: [{ id: 'p1', phone: '+201012345678' } as Patient] };
    const input = { full_name: 'أحمد', phone: '+20 1012345678' };
    expect(() => validateRecord('patients', { ...input }, data)).toThrow('مسجل بالفعل');
    expect(validateRecord('patients', { ...input }, data, 'p1').phone).toBe('+201012345678');
  });
});
describe('appointment conflicts', () => {
  const booked = { id: 'a1', appointment_date: '2026-12-15', appointment_time: '10:00:00', status: 'confirmed' } as Appointment;
  const input = { patient_id: 'p2', appointment_date: '2026-12-15', appointment_time: '10:00', status: 'confirmed' };
  it('blocks the same slot across patients and normalizes seconds', () => {
    expect(() => validateRecord('appointments', { ...input }, { ...emptyData, appointments: [booked] })).toThrow('محجوز');
  });
  it('allows editing the same appointment, another date, or a cancelled slot', () => {
    expect(() => validateRecord('appointments', { ...input }, { ...emptyData, appointments: [booked] }, 'a1')).not.toThrow();
    expect(() => validateRecord('appointments', { ...input, appointment_date: '2026-12-16' }, { ...emptyData, appointments: [booked] })).not.toThrow();
    expect(() => validateRecord('appointments', { ...input }, { ...emptyData, appointments: [{ ...booked, status: 'cancelled' }] })).not.toThrow();
  });
  it('does not allow a completed slot to be rebooked', () => {
    expect(() => validateRecord('appointments', { ...input }, { ...emptyData, appointments: [{ ...booked, status: 'completed' }] })).toThrow();
  });
});
describe('service and visit integrity', () => {
  it('rejects negative and nonfinite prices, permits a zero price', () => {
    for (const price of [-1, NaN, Infinity]) expect(() => validateRecord('services', { name: 'كشف', price }, emptyData)).toThrow();
    expect(() => validateRecord('services', { name: 'كشف', price: 0 }, emptyData)).not.toThrow();
  });
  it('requires a patient, diagnosis and treatment for visits', () => {
    expect(() => validateRecord('visits', { patient_id: 'p1', visit_date: '2026-12-15', diagnosis: 'تشخيص', treatment: '  ' }, emptyData)).toThrow();
  });
  it('translates database errors for concurrent duplicate submissions and related records', () => {
    expect(friendlyError({ code: '23505' })).toContain('محجوز');
    expect(friendlyError({ code: '23503' })).toContain('مرتبط');
  });
});
