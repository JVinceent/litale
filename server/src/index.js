import { existsSync } from 'node:fs';
import { createBackendContainer } from './config/container.js';
import { createApp } from './adapters/inbound/http/createApp.js';

if (existsSync('.env') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env');
}

const { config, storyService, authVerifier } = createBackendContainer({ env: process.env });
const app = createApp({ storyService, authVerifier, corsOrigin: config.corsOrigin });

app.listen(config.port, () => {
  console.log(`Litale backend listening on http://localhost:${config.port} (storage=${config.storageMode})`);
});
