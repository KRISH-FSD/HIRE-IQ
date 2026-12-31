import { loadEnv } from 'vite';

const { VITE_SOCKET_URL } = loadEnv('production', process.cwd());
if (!VITE_SOCKET_URL || !/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(VITE_SOCKET_URL)
    || new URL(VITE_SOCKET_URL).origin !== VITE_SOCKET_URL) {
  throw new Error('Set VITE_SOCKET_URL to the HTTPS Cloud Run origin without a trailing slash in FRONTEND/.env.production.local');
}
