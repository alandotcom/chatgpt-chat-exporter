import { buildChatGPTMarkdownExport, downloadMarkdown } from '../../extension/chatgpt/export-markdown.js';

export default defineContentScript({
    matches: ['https://chat.openai.com/*', 'https://chatgpt.com/*'],
    runAt: 'document_idle',
    main() {
        chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
            if (!message || message.type !== 'CHATGPT_EXPORT_MARKDOWN') return;

            try {
                const result = buildChatGPTMarkdownExport();
                downloadMarkdown({ markdown: result.markdown, filename: result.filename });
                sendResponse({ ok: true, filename: result.filename, messageCount: result.messageCount });
            } catch (error) {
                sendResponse({ ok: false, error: error?.message || String(error) });
            }
        });
    },
});
