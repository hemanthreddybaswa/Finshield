import {defineConfig} from 'vite'
import tailwind from '@tailwindcss/vite'
export default defineConfig({
  plugins:[tailwind()],
  server:{proxy:Object.fromEntries(['/history','/sensitivity','/monte-carlo','/optimize','/risk-ranking','/network','/banks','/intervention','/simulate','/health','/docs','/openapi.json'].map(path=>[path,'http://127.0.0.1:8000']))},
  build:{rollupOptions:{output:{entryFileNames:'assets/app.js',assetFileNames:'assets/[name][extname]'}}}
})
