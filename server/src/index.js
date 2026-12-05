import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createBackendContainer } from './config/container.js';
import { createApp } from './adapters/inbound/http/createApp.js';

const envPath = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const { config, storyService, familyService, authService, narrationService, authVerifier, signedFileReader } = createBackendContainer({
  env: process.env,
});
const app = createApp({
  storyService,
  familyService,
  authService,
  narrationService,
  authVerifier,
  signedFileReader,
  corsOrigin: config.corsOrigin,
});

app.listen(config.port, () => {
  console.log(`Litale backend listening on http://localhost:${config.port} (storage=${config.storageMode}, auth=${config.authMode}, pictures=${config.pictures}, speech=${config.speech}, story=${config.storyModel}, tts=${config.ttsMode}, safety=${config.safety})`);
  if (config.authMode === 'dev') {
    console.warn('AUTH_MODE=dev: no login, every request uses the test family. For local development only.');
  }
});
