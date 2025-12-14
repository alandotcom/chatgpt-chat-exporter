import { defineConfig } from 'wxt';

export default defineConfig({
    // This repo already has a `public/` folder for the website; don't ship it inside the extension build.
    // Point WXT at an extension-only public directory instead.
    publicDir: 'extension-public',
    manifest: {
        name: 'ChatGPT Chat Exporter',
        description: 'Export ChatGPT conversations to Markdown.',
        version: '0.1.0',
        permissions: ['tabs'],
    },
});
