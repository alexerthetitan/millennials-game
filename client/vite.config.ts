import { defineConfig } from 'vite';
import { downloadList } from '../scripts/download-list.ts';

// M-181: the built page knows which files the whole game is on a phone (client/download.ts). Not in `npm run dev`.
export default defineConfig({ plugins: [downloadList()] });
