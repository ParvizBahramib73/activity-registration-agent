import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests',testMatch:'browser.spec.mjs',workers:1,timeout:30000,use:{browserName:'chromium',headless:true},webServer:{command:'node scripts/preview.mjs',url:'http://127.0.0.1:8787/health',reuseExistingServer:false,timeout:15000}});
