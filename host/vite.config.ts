import { defineConfig } from 'vite';
import { layoutEndpoint } from '../scripts/layout-endpoint.ts';

// M-025: the F2 furniture editor saves through this dev-server-only endpoint (absent from `npm run build`).
export default defineConfig({ plugins: [layoutEndpoint()] });
