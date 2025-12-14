function formatDate(date = new Date()) {
    return date.toISOString().split('T')[0];
}

function cleanMarkdown(text) {
    return text
        .replace(/\\(?![\\*_`])/g, '\\\\')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
}

function sanitizeFilename(name) {
    return (name || '')
        .replace(/[<>:"/\\|?*]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function isSafeHref(href) {
    const trimmed = (href || '').trim();
    if (!trimmed) return false;
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('javascript:')) return false;
    if (lower.startsWith('data:')) return false;
    if (lower.startsWith('vbscript:')) return false;
    if (trimmed.startsWith('#')) return false;
    return true;
}

function processMessageContent(element) {
    const clone = element.cloneNode(true);

    clone
        .querySelectorAll('button, svg, [class*="copy"], [class*="edit"], [class*="regenerate"]')
        .forEach(el => el.remove());

    clone.querySelectorAll('pre').forEach(pre => {
        const code = pre.innerText.trim();
        const langMatch = pre.querySelector('code')?.className?.match(/language-([a-zA-Z0-9]+)/);
        const lang = langMatch ? langMatch[1] : '';
        const codeBlock = document.createTextNode(`\n\n\`\`\`${lang}\n${code}\n\`\`\`\n`);
        pre.parentNode.replaceChild(codeBlock, pre);
    });

    clone.querySelectorAll('img, canvas, video, audio').forEach(el => {
        let placeholder = '[Media]';
        if (el.tagName === 'IMG') placeholder = el.alt ? `[Image: ${el.alt}]` : '[Image]';
        if (el.tagName === 'CANVAS') placeholder = '[Canvas/Chart]';
        if (el.tagName === 'VIDEO') placeholder = '[Video]';
        if (el.tagName === 'AUDIO') placeholder = '[Audio]';
        el.parentNode.replaceChild(document.createTextNode(placeholder), el);
    });

    clone.querySelectorAll('a[href]').forEach(link => {
        if (link.closest('pre, code')) return;

        const href = (link.href || '').trim();
        if (!isSafeHref(href)) return;

        const text = link.textContent.replace(/\s+/g, ' ').trim() || href;
        const escapedText = text.replace(/\\/g, '\\\\').replace(/([\[\]])/g, '\\$1');
        const safeHref = href.replace(/\\/g, '%5C').replace(/\)/g, '%29');
        const markdown = `[${escapedText}](${safeHref})`;
        link.parentNode.replaceChild(document.createTextNode(markdown), link);
    });

    return cleanMarkdown(clone.innerText.trim());
}

function findMessages() {
    const selectors = [
        'div[data-message-author-role]',
        'article[data-testid*="conversation-turn"]',
        'div[data-testid="conversation-turn"]',
        '.group\\/conversation-turn',
        'div[class*="group"]:not([class*="group"] [class*="group"])',
    ];

    let messages = [];
    for (const selector of selectors) {
        messages = document.querySelectorAll(selector);
        if (messages.length > 0) break;
    }

    if (messages.length === 0) {
        const conversationContainer = document.querySelector('[role="main"], main, .conversation, [class*="conversation"]');
        if (conversationContainer) {
            messages = conversationContainer.querySelectorAll(':scope > div, :scope > article');
        }
    }

    const validMessages = Array.from(messages).filter(msg => {
        const text = msg.textContent.trim();
        if (text.length < 30) return false;
        if (text.length > 100000) return false;
        if (msg.querySelector('input[type="text"], textarea')) return false;
        if (msg.classList.contains('typing') || msg.classList.contains('loading')) return false;
        const meaningfulText = text.replace(/\s+/g, ' ').trim();
        if (meaningfulText.split(' ').length < 5) return false;
        return true;
    });

    const consolidatedMessages = [];
    const usedElements = new Set();
    validMessages.forEach(msg => {
        if (usedElements.has(msg)) return;
        const isNested = validMessages.some(other => other !== msg && other.contains(msg) && !usedElements.has(other));
        if (!isNested) {
            consolidatedMessages.push(msg);
            usedElements.add(msg);
        }
    });

    return consolidatedMessages;
}

function identifySender(messageElement, index, allMessages) {
    const authorRole = messageElement.getAttribute('data-message-author-role');
    if (authorRole) return authorRole === 'user' ? 'You' : 'ChatGPT';

    const avatars = messageElement.querySelectorAll('img');
    for (const avatar of avatars) {
        const alt = avatar.alt?.toLowerCase() || '';
        const src = avatar.src?.toLowerCase() || '';
        const classes = avatar.className?.toLowerCase() || '';

        if (alt.includes('user') || src.includes('user') || classes.includes('user')) return 'You';
        if (
            alt.includes('chatgpt') ||
            alt.includes('assistant') ||
            alt.includes('gpt') ||
            src.includes('assistant') ||
            src.includes('chatgpt') ||
            classes.includes('assistant')
        ) {
            return 'ChatGPT';
        }
    }

    const text = messageElement.textContent.toLowerCase();
    const textStart = text.substring(0, 200);
    if (textStart.match(/^(i understand|i can help|here's|i'll|let me|i'd be happy|certainly|of course)/)) return 'ChatGPT';
    if (textStart.match(/^(can you|please help|how do i|i need|i want|help me|could you)/)) return 'You';

    const hasCodeBlocks = messageElement.querySelectorAll('pre, code').length > 0;
    const hasLongText = messageElement.textContent.length > 200;
    const hasLists = messageElement.querySelectorAll('ul, ol, li').length > 0;
    if (hasCodeBlocks && hasLongText && hasLists) return 'ChatGPT';

    if (index > 0 && allMessages[index - 1]) {
        const prevText = allMessages[index - 1].textContent;
        const currentText = messageElement.textContent;
        if (prevText.length < 100 && currentText.length > 300) return 'ChatGPT';
        if (prevText.length > 300 && currentText.length < 100) return 'You';
    }

    return index % 2 === 0 ? 'You' : 'ChatGPT';
}

function extractConversationTitle() {
    const titleSelectors = [
        'h1:not([class*="hidden"])',
        '[class*="conversation-title"]',
        '[data-testid*="conversation-title"]',
        'title',
    ];

    for (const selector of titleSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            const title = element.textContent.trim();
            if (!['chatgpt', 'new chat', 'untitled', 'chat'].includes(title.toLowerCase())) {
                return title;
            }
        }
    }

    return 'Conversation with ChatGPT';
}

export function buildChatGPTMarkdownExport() {
    const messages = findMessages();
    if (messages.length === 0) {
        throw new Error('No messages found. The page structure may have changed, or the conversation has not loaded yet.');
    }

    const lines = [];
    const title = extractConversationTitle();
    const date = formatDate();
    const sourceUrl = window.location.href;
    const sourceHost = (() => {
        try {
            return new URL(sourceUrl).host;
        } catch {
            return 'chatgpt.com';
        }
    })();

    lines.push(`# ${title}\n`);
    lines.push(`**Date:** ${date}`);
    lines.push(`**Source:** [${sourceHost}](${sourceUrl})\n`);
    lines.push('---\n');

    const processedMessages = [];
    const seenContent = new Set();

    messages.forEach((messageElement, index) => {
        const sender = identifySender(messageElement, index, messages);
        const content = processMessageContent(messageElement);

        if (!content || content.trim().length < 30) return;

        const contentHash = content.substring(0, 100).replace(/\s+/g, ' ').trim();
        if (seenContent.has(contentHash)) return;
        seenContent.add(contentHash);

        processedMessages.push({ sender, content });
    });

    for (let i = 1; i < processedMessages.length; i++) {
        const current = processedMessages[i];
        const previous = processedMessages[i - 1];
        if (current.sender !== previous.sender) continue;

        const currentLength = current.content.length;
        const previousLength = previous.content.length;
        if (currentLength > previousLength * 2 && currentLength > 500) {
            current.sender = 'ChatGPT';
        } else if (previousLength > currentLength * 2 && previousLength > 500) {
            previous.sender = 'ChatGPT';
            current.sender = 'You';
        } else {
            current.sender = current.sender === 'You' ? 'ChatGPT' : 'You';
        }
    }

    processedMessages.forEach(({ sender, content }) => {
        lines.push(`### **${sender}**\n`);
        lines.push(content);
        lines.push('\n---\n');
    });

    const markdown = lines.join('\n');
    const docTitle = sanitizeFilename(document.title);
    const baseName = docTitle || sanitizeFilename(title) || 'ChatGPT Conversation';
    const filename = `${baseName} (${date}).md`;

    return { markdown, filename, messageCount: processedMessages.length, title, date };
}

export function downloadMarkdown({ markdown, filename }) {
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}
