(() => {
const siteRoot = new URL('../', document.currentScript.src);
const localStyles = document.createElement('link');
localStyles.rel = 'stylesheet';
localStyles.href = new URL('css/n8n-chat.css', siteRoot).href;
document.head.append(localStyles);

let chatLoading = false;
let chatReady = false;

function addMessage(list, text, links, kind) {
    const message = document.createElement('div');
    message.className = `gct-chat-message ${kind}`;
    const copy = document.createElement('p');
    copy.textContent = text;
    message.append(copy);

    if (links?.length) {
        const linkList = document.createElement('div');
        linkList.className = 'gct-chat-links';
        links.forEach(({ label, path }) => {
            const link = document.createElement('a');
            link.href = new URL(path, siteRoot).href;
            link.textContent = label;
            linkList.append(link);
        });
        message.append(linkList);
    }

    list.append(message);
    list.scrollTop = list.scrollHeight;
}

function offlineAnswer(question) {
    if (/admission|apply|eligib|application/i.test(question)) {
        return {
            text: 'Admission details and current notices are available on the local admissions page.',
            links: [{ label: 'Admissions', path: 'admissions.html' }]
        };
    }
    if (/program|course|diploma|\bdae\b/i.test(question)) {
        return {
            text: 'Browse the college’s diploma programs and department information here.',
            links: [{ label: 'Programs', path: 'programs.html' }]
        };
    }
    if (/sport|team|match|schedule|fixture/i.test(question)) {
        return {
            text: 'The Sports pages include local team information and match schedules.',
            links: [
                { label: 'Sports', path: 'gct-sports/index.html' },
                { label: 'Schedule', path: 'gct-sports/schedule.html' }
            ]
        };
    }
    if (/library|book|catalog|catalogue/i.test(question)) {
        return {
            text: 'Open the local GCT Library page for its available services and resources.',
            links: [{ label: 'Library', path: 'gct-library/index.html' }]
        };
    }
    if (/contact|address|phone|email|location/i.test(question)) {
        return {
            text: 'The college is on College Road, Sahiwal, Punjab. Contact details are listed here.',
            links: [{ label: 'Contact', path: 'contact.html' }]
        };
    }
    return {
        text: 'The n8n assistant needs internet access. Offline, I can help you find admissions, programs, sports, library, or contact information.',
        links: []
    };
}

function showOfflineChat() {
    if (document.querySelector('.gct-offline-chat')) return;

    const widget = document.createElement('aside');
    widget.className = 'gct-offline-chat';
    widget.innerHTML = `
        <button class="gct-chat-toggle" type="button" aria-expanded="false" aria-label="Open offline assistant">Ask GCT</button>
        <section class="gct-chat-panel" aria-label="Offline GCT assistant" hidden>
            <header><strong>GCT Assistant</strong><span>Offline help</span></header>
            <div class="gct-chat-log" aria-live="polite"></div>
            <form class="gct-chat-form">
                <label class="visually-hidden" for="gct-chat-input">Ask a question</label>
                <input id="gct-chat-input" type="text" placeholder="Ask about the college..." autocomplete="off" required>
                <button type="submit" aria-label="Send question">Send</button>
            </form>
        </section>`;
    document.body.append(widget);

    const toggle = widget.querySelector('.gct-chat-toggle');
    const panel = widget.querySelector('.gct-chat-panel');
    const log = widget.querySelector('.gct-chat-log');
    const form = widget.querySelector('.gct-chat-form');
    const input = widget.querySelector('#gct-chat-input');

    addMessage(log, 'I’m offline, but I can point you to college information saved on this device.', [], 'assistant');
    toggle.addEventListener('click', () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute('aria-expanded', String(!panel.hidden));
        if (!panel.hidden) input.focus();
    });
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const question = input.value.trim();
        if (!question) return;
        addMessage(log, question, [], 'user');
        const answer = offlineAnswer(question);
        addMessage(log, answer.text, answer.links, 'assistant');
        input.value = '';
    });
}

async function initializeChat() {
    if (chatLoading || chatReady || !navigator.onLine || window.location.protocol === 'file:') return;
    chatLoading = true;

    try {
        const chatStyles = document.createElement('link');
        chatStyles.rel = 'stylesheet';
        chatStyles.href = 'https://cdn.jsdelivr.net/npm/@n8n/chat/dist/style.css';
        document.head.append(chatStyles);

        const { createChat } = await import('https://cdn.jsdelivr.net/npm/@n8n/chat/dist/chat.bundle.es.js');
        createChat({
            webhookUrl: 'https://d-lab.app.n8n.cloud/webhook/a3a4f1fe-a079-401c-92dd-0ec64bf4c8f7/chat',
            mode: 'window',
            initialMessages: ['Welcome to the GCT Library. What can I help you find?'],
            i18n: {
                en: {
                    title: 'GCT Library Assistant',
                    subtitle: 'Ask about library services and resources.',
                    inputPlaceholder: 'Type your question...'
                }
            }
        });
        chatReady = true;
        document.querySelector('.gct-offline-chat')?.remove();
    } catch (error) {
        showOfflineChat();
        console.error('Unable to load the GCT cloud assistant; showing offline help.', error);
    } finally {
        chatLoading = false;
    }
}

showOfflineChat();
window.addEventListener('online', initializeChat);
window.addEventListener('offline', showOfflineChat);
initializeChat();
})();