import { describe,expect,it } from 'vitest';
import { bookingError } from './bookingErrors';
describe('public booking error reporting',()=>{
  it('shows safe database error codes without mislabeling them as network failures or leaking row details',()=>{
    const result=bookingError({code:'23502',message:'private patient data',details:'full row details'});
    expect(result).toContain('23502');
    expect(result).not.toMatch(/الإنترنت|private|full row/);
  });
  it('identifies RPC ambiguity, invalid input and booking conflicts',()=>{
    expect(bookingError({code:'PGRST203'})).toContain('PGRST203');
    expect(bookingError({code:'22023',message:'INVALID_PHONE'})).toContain('رقم الهاتف');
    expect(bookingError({code:'23505',message:'SLOT_UNAVAILABLE'})).toContain('توقيت');
  });
  it('only identifies a network failure when the error supports that conclusion',()=>{
    expect(bookingError(new TypeError('Failed to fetch'))).toContain('الإنترنت');
    expect(bookingError(null)).toContain('لم يصل تأكيد');
    expect(bookingError({code:'<private>',message:'sensitive'})).not.toContain('sensitive');
  });
});
