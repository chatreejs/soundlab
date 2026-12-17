/**
 * Dev and prod run the same image, so the environment comes from the host the
 * page is served from rather than from a build-time variable.
 */
export type AppEnvironment = 'local' | 'develop' | 'production';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

export const environmentFor = (hostname: string): AppEnvironment => {
  if (LOCAL_HOSTS.has(hostname) || hostname.endsWith('.local')) return 'local';
  if (hostname.startsWith('beta.')) return 'develop';
  return 'production';
};

/** The badge text, or null in production */
export const environmentLabel = (env: AppEnvironment): string | null => {
  switch (env) {
    case 'local':
      return 'LOCAL';
    case 'develop':
      return 'BETA';
    default:
      return null;
  }
};
