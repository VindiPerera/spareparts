import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.jsx'],
            refresh: true,
        }),
        react(),
        tailwindcss(),
    ],
    // Windows 7 stops at Chrome 109 / Firefox ESR 115.
    build: {
        target: ['chrome109', 'firefox115'],
        cssTarget: ['chrome109', 'firefox115'],
    },
    css: {
        transformer: 'lightningcss',
        lightningcss: { targets: { chrome: 109 << 16, firefox: 115 << 16 } },
    },
    server: {
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
