import { describe, expect, it } from 'vitest';
import { getErrorDetail, getErrorDetailRaw, getErrorStatus } from './errorHandler';

describe('getErrorDetail', () => {
  it('returns a string detail from the response', () => {
    expect(getErrorDetail({ response: { data: { detail: 'Game file not found' } } })).toBe('Game file not found');
  });

  it('ignores validation-error arrays so callers fall back to their own message', () => {
    const err = { response: { data: { detail: [{ loc: ['body', 'level'], msg: 'too high' }] } } };
    expect(getErrorDetail(err)).toBeUndefined();
    expect(getErrorDetailRaw(err)).toEqual([{ loc: ['body', 'level'], msg: 'too high' }]);
  });

  it('handles errors without a response', () => {
    expect(getErrorDetail(new Error('Network Error'))).toBeUndefined();
    expect(getErrorDetail(null)).toBeUndefined();
    expect(getErrorDetail('boom')).toBeUndefined();
  });
});

describe('getErrorStatus', () => {
  it('reads the HTTP status', () => {
    expect(getErrorStatus({ response: { status: 404 } })).toBe(404);
    expect(getErrorStatus(new Error('x'))).toBeUndefined();
  });
});
