import { describe, expect, it } from 'vitest';

import { environmentFor, environmentLabel } from './environment';

describe('environmentFor', () => {
  it('reads the environment from the host', () => {
    expect(environmentFor('localhost')).toBe('local');
    expect(environmentFor('127.0.0.1')).toBe('local');
    expect(environmentFor('my-mac.local')).toBe('local');
    expect(environmentFor('beta.apps.chatree.dev')).toBe('develop');
    expect(environmentFor('apps.chatree.dev')).toBe('production');
  });

  it('shows no badge in production', () => {
    expect(environmentLabel('local')).toBe('LOCAL');
    expect(environmentLabel('develop')).toBe('BETA');
    expect(environmentLabel('production')).toBeNull();
  });
});
