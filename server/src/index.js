import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createBackendContainer } from './config/container.js';
import { createApp } from './adapters/inbound/http/createApp.js';

const envPath = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const { config, storyService, familyService, characterService, authVerifier } = createBackendContainer({ env: process.env });
const app = createApp({ storyService, familyService, characterService, authVerifier, corsOrigin: config.corsOrigin });

app.listen(config.port, () => {
  console.log(`Litale backend listening on http://localhost:${config.port} (storage=${config.storageMode})`);
});
