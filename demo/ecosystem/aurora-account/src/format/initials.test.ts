import { describe, expect, it } from 'vitest';
import { initials } from './initials';

describe('initials', () => {
  it('takes the first letter of the first two names', () => {
    expect(initials('lia moraes dias')).toBe('LM');
  });
});
