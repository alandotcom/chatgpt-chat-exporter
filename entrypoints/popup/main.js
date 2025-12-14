const statusEl = document.getElementById('status');
const exportBtn = document.getElementById('export');

function setStatus(text) {
    statusEl.textContent = text || '';
}

function isSupportedUrl(url) {
    if (!url) return false;
    return url.startsWith('https://chatgpt.com/') || url.startsWith('https://chat.openai.com/');
}

function queryTabs(queryInfo) {
    return new Promise((resolve, reject) => {
        chrome.tabs.query(queryInfo, tabs => {
            const err = chrome.runtime?.lastError;
            if (err) return reject(new Error(err.message));
            resolve(tabs);
        });
    });
}

function sendMessageToTab(tabId, message) {
    return new Promise((resolve, reject) => {
        chrome.tabs.sendMessage(tabId, message, response => {
            const err = chrome.runtime?.lastError;
            if (err) return reject(new Error(err.message));
            resolve(response);
        });
    });
}

async function getActiveTab() {
    const tabs = await queryTabs({ active: true, currentWindow: true });
    return tabs[0];
}

async function exportMarkdown() {
    exportBtn.disabled = true;
    setStatus('Exporting…');

    try {
        const tab = await getActiveTab();
        if (!tab?.id || !isSupportedUrl(tab.url)) {
            setStatus('Open a ChatGPT conversation tab first.');
            return;
        }

        const response = await sendMessageToTab(tab.id, { type: 'CHATGPT_EXPORT_MARKDOWN' });
        if (!response?.ok) {
            setStatus(response?.error || 'Export failed.');
            return;
        }

        setStatus(`Downloaded: ${response.filename}`);
    } catch (error) {
        const message = error?.message || String(error);
        if (message.includes('Receiving end does not exist')) {
            setStatus('Reload the ChatGPT tab, then try again.');
        } else {
            setStatus(message);
        }
    } finally {
        exportBtn.disabled = false;
    }
}

exportBtn.addEventListener('click', exportMarkdown);
