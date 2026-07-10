// State Management
const state = {
    sessions: [],          // array of { id, title, messages: [], pinned: boolean }
    activeSessionId: null, // id of currently active session
    theme: 'light',
    serverUrl: 'http://localhost:5000',
    isGenerating: false,
    selectedModel: 'llama-8b', // 'llama-8b' | 'llama-70b' | 'mixtral-8x7b' | 'gemma-9b'
    webSearchActive: false,    // toggle for real-time web search
    settings: {
        systemPrompt: `You are a helpful, professional, and knowledgeable AI assistant. Knowledge cutoff: December 2023. Current date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}. Help the user to the best of your abilities.`,
        temperature: 0.7
    },
    imageAttachment: null // base64 representation of attached image
};

// Global Abort Controller for request cancellation
let activeAbortController = null;

// DOM Elements
const appContainer = document.getElementById('appContainer');
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const hamburgerMenu = document.getElementById('hamburgerMenu');
const collapseSidebarBtn = document.getElementById('collapseSidebarBtn');
const historyList = document.getElementById('historyList');
const pinnedList = document.getElementById('pinnedList');
const pinnedSection = document.getElementById('pinnedSection');
const recentSectionTitle = document.getElementById('recentSectionTitle');
const currentChatTitle = document.getElementById('currentChatTitle');
const currentChatTitleInput = document.getElementById('currentChatTitleInput');
const editTitleBtn = document.getElementById('editTitleBtn');
const currentChatModelBadge = document.getElementById('currentChatModelBadge');
const messagesContainer = document.getElementById('messagesContainer');
const welcomeContainer = document.getElementById('welcomeContainer');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const stopBtn = document.getElementById('stopBtn');
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const themeLabel = document.getElementById('themeLabel');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const messageCount = document.getElementById('messageCount');
const clearBtn = document.getElementById('clearBtn');
const infoBtn = document.getElementById('infoBtn');
const newChatBtn = document.getElementById('newChatBtn');
const exportBtn = document.getElementById('exportBtn');
const searchInput = document.getElementById('searchInput');
const toastContainer = document.getElementById('toastContainer');

// Model Selector Elements
const modelSelectorBtn = document.getElementById('modelSelectorBtn');
const selectedModelLabel = document.getElementById('selectedModelLabel');
const modelDropdown = document.getElementById('modelDropdown');

// Image Attachment Elements
const attachmentBtn = document.getElementById('attachmentBtn');
const imageInput = document.getElementById('imageInput');
const attachmentPreviewContainer = document.getElementById('attachmentPreviewContainer');
const attachmentThumb = document.getElementById('attachmentThumb');
const attachmentRemoveBtn = document.getElementById('attachmentRemoveBtn');

// Settings Modal Elements
const settingsModal = document.getElementById('settingsModal');
const settingsCloseBtn = document.getElementById('settingsCloseBtn');
const settingsCancelBtn = document.getElementById('settingsCancelBtn');
const settingsSaveBtn = document.getElementById('settingsSaveBtn');
const systemPromptInput = document.getElementById('systemPromptInput');
const temperatureInput = document.getElementById('temperatureInput');
const temperatureVal = document.getElementById('temperatureVal');
const clearAllChatsBtn = document.getElementById('clearAllChatsBtn');
const settingsBtn = document.getElementById('settingsBtn');

// Custom Modal Elements
const customModal = document.getElementById('customModal');
const modalCloseBtn = document.getElementById('modalCloseBtn');

// Map of model IDs to Display Names
const modelNames = {
    'llama-8b': 'Llama 3.1 8B',
    'llama-70b': 'Llama 3.3 70B',
    'mixtral-8x7b': 'Mixtral 8x7B',
    'gemma-9b': 'Gemma 2 9B'
};

// ==========================================================================
// Marked.js & Highlight.js Configuration
// ==========================================================================
if (typeof marked !== 'undefined') {
    const renderer = new marked.Renderer();
    
    // Custom Code Block Renderer with Copy Button
    renderer.code = function({ text, lang }) {
        const language = lang || 'plaintext';
        let highlighted = text;
        
        if (typeof hljs !== 'undefined') {
            try {
                if (hljs.getLanguage(language)) {
                    highlighted = hljs.highlight(text, { language }).value;
                } else {
                    highlighted = hljs.highlightAuto(text).value;
                }
            } catch (err) {
                console.error("Highlighting error:", err);
            }
        }
        
        return `
            <div class="code-block-container">
                <div class="code-block-header">
                    <span class="code-block-lang">${language}</span>
                    <button class="code-block-copy" onclick="copyCodeSnippet(this)">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                        <span>Copy</span>
                    </button>
                </div>
                <pre><code class="hljs language-${language}">${highlighted}</code></pre>
            </div>
        `;
    };
    
    marked.use({ renderer });
}

// ==========================================================================
// Custom Modals System
// ==========================================================================
function showModal({ title, body, buttons }) {
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');
    const modalFooter = document.getElementById('modalFooter');
    
    modalTitle.textContent = title;
    modalBody.innerHTML = body;
    modalFooter.innerHTML = '';
    
    buttons.forEach(btn => {
        const button = document.createElement('button');
        button.className = `modal-btn ${btn.type || 'secondary'}`;
        button.textContent = btn.text;
        button.onclick = () => {
            closeModal();
            if (btn.onClick) btn.onClick();
        };
        modalFooter.appendChild(button);
    });
    
    customModal.classList.add('show');
    customModal.setAttribute('aria-hidden', 'false');
}

function closeModal() {
    customModal.classList.remove('show');
    customModal.setAttribute('aria-hidden', 'true');
}

modalCloseBtn.addEventListener('click', closeModal);
window.addEventListener('click', (e) => {
    if (e.target === customModal) closeModal();
    if (e.target === settingsModal) closeSettings();
});

// ==========================================================================
// Toast Notification System
// ==========================================================================
function showToast(message, type = 'info') {
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span class="toast-icon">${icons[type] || icons.info}</span><span>${message}</span>`;
    
    toastContainer.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('removing');
        toast.addEventListener('animationend', () => toast.remove());
    }, 3000);
}

// ==========================================================================
// LocalStorage & Session Management
// ==========================================================================
function loadAppState() {
    // 1. Theme
    const savedTheme = localStorage.getItem('theme') || 'light';
    setTheme(savedTheme);
    
    // 2. Settings
    const savedSettings = localStorage.getItem('settings');
    if (savedSettings) {
        try {
            const parsed = JSON.parse(savedSettings);
            if (parsed.systemPrompt === "You are a helpful, professional, and knowledgeable AI assistant. Help the user to the best of your abilities.") {
                delete parsed.systemPrompt;
            }
            state.settings = { ...state.settings, ...parsed };
        } catch (e) {
            console.error("Error loading settings:", e);
        }
    }
    
    // 3. Selected Model
    const savedModel = localStorage.getItem('selectedModel');
    if (savedModel && modelNames[savedModel]) {
        state.selectedModel = savedModel;
    }
    updateModelSelectorUI();

    // 4. Chat Sessions
    const savedSessions = localStorage.getItem('sessions');
    if (savedSessions) {
        try {
            state.sessions = JSON.parse(savedSessions);
        } catch (e) {
            console.error("Error loading chat history:", e);
            state.sessions = [];
        }
    }
    
    const activeSessionId = localStorage.getItem('activeSessionId');
    if (activeSessionId && state.sessions.some(s => s.id === activeSessionId)) {
        state.activeSessionId = activeSessionId;
    } else if (state.sessions.length > 0) {
        state.activeSessionId = state.sessions[0].id;
    } else {
        createNewSession();
    }
    
    renderSidebarSessions();
    renderActiveSessionMessages();
}

function saveAppState() {
    localStorage.setItem('sessions', JSON.stringify(state.sessions));
    localStorage.setItem('activeSessionId', state.activeSessionId);
    localStorage.setItem('selectedModel', state.selectedModel);
    localStorage.setItem('settings', JSON.stringify(state.settings));
}

function createNewSession() {
    const id = Date.now().toString();
    const newSession = {
        id,
        title: "New Chat",
        messages: [],
        pinned: false
    };
    state.sessions.unshift(newSession);
    state.activeSessionId = id;
    saveAppState();
    
    renderSidebarSessions();
    renderActiveSessionMessages();
    userInput.focus();
}

function getActiveSession() {
    return state.sessions.find(s => s.id === state.activeSessionId);
}

function updateActiveSessionTitle(firstMsgText) {
    const activeSession = getActiveSession();
    if (activeSession && activeSession.title === "New Chat") {
        const title = firstMsgText.length > 24 ? firstMsgText.substring(0, 22) + "..." : firstMsgText;
        activeSession.title = title;
        currentChatTitle.textContent = title;
        saveAppState();
        renderSidebarSessions();
    }
}

// ==========================================================================
// Render Logic (Recent vs Pinned Chats)
// ==========================================================================
function renderSidebarSessions(filterQuery = '') {
    historyList.innerHTML = '';
    pinnedList.innerHTML = '';
    
    const query = filterQuery.toLowerCase().trim();
    const filtered = query
        ? state.sessions.filter(s => s.title.toLowerCase().includes(query))
        : state.sessions;
        
    const pinnedChats = filtered.filter(s => s.pinned);
    const recentChats = filtered.filter(s => !s.pinned);
    
    // Render Pinned chats
    if (pinnedChats.length > 0) {
        pinnedSection.classList.remove('hidden');
        recentSectionTitle.textContent = "Recent Chats";
        pinnedChats.forEach(session => {
            pinnedList.appendChild(createSidebarItem(session));
        });
    } else {
        pinnedSection.classList.add('hidden');
        recentSectionTitle.textContent = "Conversations";
    }
    
    // Render Recent chats
    if (recentChats.length === 0 && pinnedChats.length === 0) {
        const emptyText = document.createElement('div');
        emptyText.className = 'info-item';
        emptyText.style.padding = '8px';
        emptyText.style.justifyContent = 'center';
        emptyText.textContent = query ? 'No matching chats' : 'No chats found';
        historyList.appendChild(emptyText);
    } else {
        recentChats.forEach(session => {
            historyList.appendChild(createSidebarItem(session));
        });
    }
}

function createSidebarItem(session) {
    const item = document.createElement('div');
    item.className = `history-item ${session.id === state.activeSessionId ? 'active' : ''}`;
    
    const titleWrap = document.createElement('div');
    titleWrap.className = 'history-title-wrap';
    titleWrap.onclick = () => switchSession(session.id);
    
    const chatIcon = document.createElement('span');
    chatIcon.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>`;
    
    const text = document.createElement('span');
    text.className = 'history-title-text';
    text.textContent = session.title;
    
    titleWrap.appendChild(chatIcon);
    titleWrap.appendChild(text);
    
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'history-actions-wrap';
    
    // Pin/Unpin action button
    const pinBtn = document.createElement('button');
    pinBtn.className = 'history-action-btn';
    pinBtn.title = session.pinned ? 'Unpin chat' : 'Pin chat';
    pinBtn.ariaLabel = pinBtn.title;
    pinBtn.innerHTML = session.pinned 
        ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/></svg>`
        : `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`; // pin placeholder
    
    // If not pinned, use custom SVG layout for visual clarity
    if (!session.pinned) {
        pinBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-.44-1.24l-2.06-2.58A2 2 0 0 1 16 10.18V5a4 4 0 0 0-8 0v5.18c0 .41-.12.82-.36 1.14l-2.06 2.58A2 2 0 0 0 5 15.24V17z"></path></svg>`;
    }
    
    pinBtn.onclick = (e) => {
        e.stopPropagation();
        togglePinSession(session.id);
    };
    
    const delBtn = document.createElement('button');
    delBtn.className = 'history-action-btn del-btn';
    delBtn.title = 'Delete chat';
    delBtn.ariaLabel = `Delete chat ${session.title}`;
    delBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;
    delBtn.onclick = (e) => {
        e.stopPropagation();
        confirmDeleteSession(session.id, session.title);
    };
    
    actionsWrap.appendChild(pinBtn);
    actionsWrap.appendChild(delBtn);
    
    item.appendChild(titleWrap);
    item.appendChild(actionsWrap);
    
    return item;
}

function togglePinSession(id) {
    const session = state.sessions.find(s => s.id === id);
    if (session) {
        session.pinned = !session.pinned;
        saveAppState();
        renderSidebarSessions();
        showToast(session.pinned ? 'Chat pinned to top' : 'Chat unpinned', 'success');
    }
}

function switchSession(id) {
    if (state.isGenerating) {
        showModal({
            title: "Cannot Switch Chat",
            body: "Please wait for the response to finish generating, or stop it before switching chats.",
            buttons: [{ text: "OK", type: "primary" }]
        });
        return;
    }
    state.activeSessionId = id;
    saveAppState();
    renderSidebarSessions();
    renderActiveSessionMessages();
    
    // Close sidebar on mobile
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('show');
}

function confirmDeleteSession(id, title) {
    showModal({
        title: "Delete Chat?",
        body: `Are you sure you want to delete "${title}"? This action cannot be undone.`,
        buttons: [
            { text: "Cancel", type: "secondary" },
            { 
                text: "Delete", 
                type: "danger", 
                onClick: () => deleteSession(id) 
            }
        ]
    });
}

function deleteSession(id) {
    state.sessions = state.sessions.filter(s => s.id !== id);
    if (state.activeSessionId === id) {
        if (state.sessions.length > 0) {
            state.activeSessionId = state.sessions[0].id;
        } else {
            createNewSession();
            return;
        }
    }
    saveAppState();
    renderSidebarSessions();
    renderActiveSessionMessages();
    showToast('Conversation deleted', 'info');
}

function renderActiveSessionMessages() {
    const staticWelcome = welcomeContainer;
    messagesContainer.innerHTML = '';
    
    const activeSession = getActiveSession();
    if (!activeSession) return;
    
    currentChatTitle.textContent = activeSession.title;
    
    if (activeSession.messages.length === 0) {
        messagesContainer.appendChild(staticWelcome);
        staticWelcome.classList.remove('hidden');
        updateMessageCounter(0);
        return;
    }
    
    staticWelcome.classList.add('hidden');
    
    activeSession.messages.forEach(msg => {
        appendMessageToUI(msg.text, msg.sender, msg.time, false);
    });
    
    updateMessageCounter(activeSession.messages.filter(m => m.sender === 'user').length);
    scrollToBottom();
}

// ==========================================================================
// Messaging Flow (Send / Stream / Stop)
// ==========================================================================
async function sendMessage() {
    if (state.isGenerating) return;
    
    let text = userInput.value.trim();
    if (!text && !state.imageAttachment) return;
    
    const activeSession = getActiveSession();
    if (!activeSession) return;
    
    // If image is attached, append markdown inline image representation
    if (state.imageAttachment) {
        text += `\n\n![attached image](${state.imageAttachment})`;
    }
    
    // Clear composer inputs immediately
    userInput.value = '';
    userInput.style.height = 'auto';
    sendBtn.disabled = true;
    clearAttachment();
    
    // Hide welcome panel if visible
    welcomeContainer.classList.add('hidden');
    
    // Save User Message
    const msgTime = getCurrentTime();
    const userMsg = { text, sender: 'user', time: msgTime };
    activeSession.messages.push(userMsg);
    
    // Add to UI
    appendMessageToUI(text, 'user', msgTime, false);
    updateMessageCounter(activeSession.messages.filter(m => m.sender === 'user').length);
    updateActiveSessionTitle(text);
    saveAppState();
    
    // Setup Streaming Bot response
    showGeneratingState(true);
    
    // Prepare typing indicator container
    const botMsgTime = getCurrentTime();
    const botMessageDiv = document.createElement('div');
    botMessageDiv.className = 'message bot';
    
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = '🤖';
    
    const contentWrapper = document.createElement('div');
    contentWrapper.className = 'message-content-wrapper';
    
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble streaming-indicator';
    
    const typingIndicator = document.createElement('div');
    typingIndicator.className = 'typing-indicator';
    typingIndicator.innerHTML = '<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>';
    
    bubble.appendChild(typingIndicator);
    
    const meta = document.createElement('div');
    meta.className = 'message-meta';
    
    const timeEl = document.createElement('span');
    timeEl.className = 'message-time';
    timeEl.textContent = botMsgTime;
    
    meta.appendChild(timeEl);
    contentWrapper.appendChild(bubble);
    contentWrapper.appendChild(meta);
    botMessageDiv.appendChild(avatar);
    botMessageDiv.appendChild(contentWrapper);
    
    messagesContainer.appendChild(botMessageDiv);
    scrollToBottom();
    
    let botResponseText = '';
    activeAbortController = new AbortController();
    
    try {
        const payloadMessages = activeSession.messages.map(m => {
            // Strip base64 image tags so we don't send huge payloads to text-only API
            let cleanText = m.text;
            if (m.sender === 'user') {
                cleanText = cleanText.replace(/!\[attached image\]\(data:image\/[a-zA-Z+.-]+;base64,[^)]+\)/g, '[User attached an image]');
            }
            return {
                role: m.sender === 'bot' ? 'assistant' : 'user',
                content: cleanText
            };
        });
        
        // Inject Custom System Prompt if present
        if (state.settings.systemPrompt) {
            payloadMessages.unshift({
                role: 'system',
                content: state.settings.systemPrompt
            });
        }
        
        const response = await fetch(`${state.serverUrl}/api/chat/stream`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ 
                messages: payloadMessages,
                model: state.selectedModel,
                temperature: state.settings.temperature,
                webSearch: state.webSearchActive
            }),
            signal: activeAbortController.signal
        });
        
        if (!response.ok) {
            let errorText = `Server returned ${response.status}`;
            try {
                const errorJson = await response.json();
                errorText = errorJson.reply || errorJson.error || errorText;
            } catch (e) {
                try {
                    const bodyText = await response.text();
                    if (bodyText) errorText = bodyText.substring(0, 150);
                } catch (readErr) {}
            }
            throw new Error(errorText);
        }
        
        // Clear typing bounce dots
        bubble.innerHTML = '';
        
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            
            buffer += decoder.decode(value, { stream: true });
            const chunks = buffer.split('\n\n');
            buffer = chunks.pop();
            
            for (const chunk of chunks) {
                const cleaned = chunk.trim();
                if (!cleaned) continue;
                
                if (cleaned.startsWith('data: ')) {
                    const dataPayload = cleaned.slice(6);
                    if (dataPayload === '[DONE]') break;
                    
                    try {
                        const parsed = JSON.parse(dataPayload);
                        if (parsed.content) {
                            botResponseText += parsed.content;
                            bubble.innerHTML = typeof marked !== 'undefined' ? marked.parse(botResponseText) : botResponseText;
                            scrollToBottom();
                        } else if (parsed.error) {
                            throw new Error(parsed.error);
                        }
                    } catch (err) {
                        console.error("JSON parse chunk error:", err);
                        throw err;
                    }
                }
            }
        }
        
        // Finalize streaming
        bubble.classList.remove('streaming-indicator');
        
        // Add action buttons
        const actions = document.createElement('div');
        actions.className = 'message-actions';
        actions.innerHTML = `
            <button class="msg-action-btn" onclick="copyMessageText(this)">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                <span>Copy</span>
            </button>
            <button class="msg-action-btn regenerate-btn" onclick="regenerateLastResponse()">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
                <span>Regenerate</span>
            </button>
        `;
        meta.appendChild(actions);
        
        // Save Bot response
        activeSession.messages.push({
            text: botResponseText,
            sender: 'bot',
            time: botMsgTime
        });
        saveAppState();
        
    } catch (error) {
        console.error("Streaming error:", error);
        bubble.classList.remove('streaming-indicator');
        
        if (error.name === 'AbortError') {
            bubble.innerHTML += `<p><em>[Generation stopped by user]</em></p>`;
            activeSession.messages.push({
                text: botResponseText + "\n\n*[Generation stopped]*",
                sender: 'bot',
                time: botMsgTime
            });
            saveAppState();
        } else {
            let errorMsg = `❌ Error: ${error.message}`;
            if (error.message.includes('Failed to fetch')) {
                errorMsg = `❌ Connection lost to server. Verify server is running on port 5000.`;
            }
            
            if (botResponseText) {
                bubble.innerHTML += `<p style="color: #ef4444; margin-top: 10px;">${errorMsg}</p>`;
                activeSession.messages.push({
                    text: botResponseText + `\n\n${errorMsg}`,
                    sender: 'bot',
                    time: botMsgTime
                });
            } else {
                bubble.innerHTML = `<span style="color: #ef4444;">${errorMsg}</span>`;
                activeSession.messages.push({
                    text: errorMsg,
                    sender: 'bot',
                    time: botMsgTime
                });
            }
            saveAppState();
        }
    } finally {
        showGeneratingState(false);
        activeAbortController = null;
        userInput.focus();
    }
}

function stopGeneration() {
    if (activeAbortController) {
        activeAbortController.abort();
    }
}

function showGeneratingState(isGenerating) {
    state.isGenerating = isGenerating;
    if (isGenerating) {
        sendBtn.classList.add('hidden');
        stopBtn.classList.remove('hidden');
    } else {
        stopBtn.classList.add('hidden');
        sendBtn.classList.remove('hidden');
        handleInputChange();
    }
}

// ==========================================================================
// UI Message Append Helpers
// ==========================================================================
function appendMessageToUI(text, sender, time, isStreaming = false) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;
    
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = sender === 'bot' ? '🤖' : '👤';
    
    const contentWrapper = document.createElement('div');
    contentWrapper.className = 'message-content-wrapper';
    
    const bubble = document.createElement('div');
    bubble.className = `message-bubble ${isStreaming ? 'streaming-indicator' : ''}`;
    
    if (sender === 'bot') {
        bubble.innerHTML = typeof marked !== 'undefined' ? marked.parse(text) : text;
    } else {
        // If user text contains markdown image previews, render them beautifully
        if (text.includes('![attached image]')) {
            bubble.innerHTML = typeof marked !== 'undefined' ? marked.parse(text) : text;
        } else {
            bubble.textContent = text;
        }
    }
    
    const meta = document.createElement('div');
    meta.className = 'message-meta';
    
    const timeEl = document.createElement('span');
    timeEl.className = 'message-time';
    timeEl.textContent = time;
    
    meta.appendChild(timeEl);
    
    if (sender === 'bot' && !isStreaming) {
        const actions = document.createElement('div');
        actions.className = 'message-actions';
        actions.innerHTML = `
            <button class="msg-action-btn" onclick="copyMessageText(this)">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                <span>Copy</span>
            </button>
            <button class="msg-action-btn regenerate-btn" onclick="regenerateLastResponse()">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
                <span>Regenerate</span>
            </button>
        `;
        meta.appendChild(actions);
    }
    
    contentWrapper.appendChild(bubble);
    contentWrapper.appendChild(meta);
    messageDiv.appendChild(avatar);
    messageDiv.appendChild(contentWrapper);
    
    messagesContainer.appendChild(messageDiv);
}

function getCurrentTime() {
    const now = new Date();
    let hours = now.getHours();
    let minutes = now.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    
    hours = hours % 12;
    hours = hours ? hours : 12;
    minutes = minutes < 10 ? '0' + minutes : minutes;
    
    return `${hours}:${minutes} ${ampm}`;
}

// Smart Auto Scroll UX
function scrollToBottom() {
    // Only auto scroll if user is within 200px of the container's bottom
    const threshold = 200;
    const isNearBottom = messagesContainer.scrollHeight - messagesContainer.scrollTop - messagesContainer.clientHeight < threshold;
    
    if (isNearBottom || state.isGenerating) {
        requestAnimationFrame(() => {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        });
    }
}

function updateMessageCounter(count) {
    messageCount.textContent = `${count} Message${count !== 1 ? 's' : ''}`;
}

// ==========================================================================
// Clipboard Operations
// ==========================================================================
window.copyCodeSnippet = function(button) {
    const pre = button.parentElement.nextElementSibling;
    const code = pre.querySelector('code');
    const textToCopy = code.innerText || code.textContent;
    
    navigator.clipboard.writeText(textToCopy).then(() => {
        const label = button.querySelector('span');
        const originalText = label.textContent;
        label.textContent = 'Copied!';
        button.style.color = '#10b981';
        showToast('Code copied to clipboard', 'success');
        
        setTimeout(() => {
            label.textContent = originalText;
            button.style.color = '';
        }, 2000);
    }).catch(err => {
        console.error("Clipboard copy error:", err);
        showToast('Failed to copy', 'error');
    });
};

window.copyMessageText = function(button) {
    const messageBubble = button.closest('.message-content-wrapper').querySelector('.message-bubble');
    
    // Extract textual content without HTML tags or inline image markers
    let textToCopy = messageBubble.innerText || messageBubble.textContent;
    // Strip user attached text labels if copy of plain text is requested
    textToCopy = textToCopy.replace(/!\[attached image\]\(data:[^)]+\)/g, '');
    
    navigator.clipboard.writeText(textToCopy).then(() => {
        const label = button.querySelector('span');
        const originalText = label.textContent;
        label.textContent = 'Copied!';
        button.style.color = '#10b981';
        showToast('Message copied to clipboard', 'success');
        
        setTimeout(() => {
            label.textContent = originalText;
            button.style.color = '';
        }, 2000);
    }).catch(err => {
        console.error("Clipboard copy error:", err);
        showToast('Failed to copy', 'error');
    });
};

// ==========================================================================
// Regenerate Last Response Flow
// ==========================================================================
window.regenerateLastResponse = function() {
    if (state.isGenerating) return;
    
    const activeSession = getActiveSession();
    if (!activeSession || activeSession.messages.length < 2) {
        showToast('Nothing to regenerate', 'info');
        return;
    }
    
    const lastMsg = activeSession.messages[activeSession.messages.length - 1];
    if (lastMsg.sender !== 'bot') {
        showToast('No bot response to regenerate', 'info');
        return;
    }
    
    activeSession.messages.pop();
    const lastUserMsg = activeSession.messages[activeSession.messages.length - 1];
    if (!lastUserMsg || lastUserMsg.sender !== 'user') {
        showToast('Cannot regenerate — no user message found', 'error');
        return;
    }
    
    saveAppState();
    renderActiveSessionMessages();
    showToast('Regenerating response...', 'info');
    triggerRegeneration();
};

async function triggerRegeneration() {
    const activeSession = getActiveSession();
    if (!activeSession) return;
    
    welcomeContainer.classList.add('hidden');
    showGeneratingState(true);
    
    const botMsgTime = getCurrentTime();
    const botMessageDiv = document.createElement('div');
    botMessageDiv.className = 'message bot';
    
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = '🤖';
    
    const contentWrapper = document.createElement('div');
    contentWrapper.className = 'message-content-wrapper';
    
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble streaming-indicator';
    
    const typingIndicator = document.createElement('div');
    typingIndicator.className = 'typing-indicator';
    typingIndicator.innerHTML = '<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>';
    
    bubble.appendChild(typingIndicator);
    
    const meta = document.createElement('div');
    meta.className = 'message-meta';
    
    const timeEl = document.createElement('span');
    timeEl.className = 'message-time';
    timeEl.textContent = botMsgTime;
    
    meta.appendChild(timeEl);
    contentWrapper.appendChild(bubble);
    contentWrapper.appendChild(meta);
    botMessageDiv.appendChild(avatar);
    botMessageDiv.appendChild(contentWrapper);
    
    messagesContainer.appendChild(botMessageDiv);
    scrollToBottom();
    
    let botResponseText = '';
    activeAbortController = new AbortController();
    
    try {
        const payloadMessages = activeSession.messages.map(m => {
            let cleanText = m.text;
            if (m.sender === 'user') {
                cleanText = cleanText.replace(/!\[attached image\]\(data:image\/[a-zA-Z+.-]+;base64,[^)]+\)/g, '[User attached an image]');
            }
            return {
                role: m.sender === 'bot' ? 'assistant' : 'user',
                content: cleanText
            };
        });
        
        if (state.settings.systemPrompt) {
            payloadMessages.unshift({ role: 'system', content: state.settings.systemPrompt });
        }
        
        const response = await fetch(`${state.serverUrl}/api/chat/stream`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                messages: payloadMessages,
                model: state.selectedModel,
                temperature: state.settings.temperature,
                webSearch: state.webSearchActive
            }),
            signal: activeAbortController.signal
        });
        
        if (!response.ok) {
            let errorText = `Server returned ${response.status}`;
            try {
                const errorJson = await response.json();
                errorText = errorJson.reply || errorJson.error || errorText;
            } catch (e) {
                try { errorText = (await response.text()).substring(0, 150) || errorText; } catch (readErr) {}
            }
            throw new Error(errorText);
        }
        
        bubble.innerHTML = '';
        
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            
            buffer += decoder.decode(value, { stream: true });
            const chunks = buffer.split('\n\n');
            buffer = chunks.pop();
            
            for (const chunk of chunks) {
                const cleaned = chunk.trim();
                if (!cleaned) continue;
                
                if (cleaned.startsWith('data: ')) {
                    const dataPayload = cleaned.slice(6);
                    if (dataPayload === '[DONE]') break;
                    
                    try {
                        const parsed = JSON.parse(dataPayload);
                        if (parsed.content) {
                            botResponseText += parsed.content;
                            bubble.innerHTML = typeof marked !== 'undefined' ? marked.parse(botResponseText) : botResponseText;
                            scrollToBottom();
                        } else if (parsed.error) {
                            throw new Error(parsed.error);
                        }
                    } catch (err) {
                        console.error("JSON parse chunk error:", err);
                        throw err;
                    }
                }
            }
        }
        
        bubble.classList.remove('streaming-indicator');
        
        const actions = document.createElement('div');
        actions.className = 'message-actions';
        actions.innerHTML = `
            <button class="msg-action-btn" onclick="copyMessageText(this)">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                <span>Copy</span>
            </button>
            <button class="msg-action-btn regenerate-btn" onclick="regenerateLastResponse()">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
                <span>Regenerate</span>
            </button>
        `;
        meta.appendChild(actions);
        
        activeSession.messages.push({ text: botResponseText, sender: 'bot', time: botMsgTime });
        saveAppState();
        
    } catch (error) {
        console.error("Regeneration streaming error:", error);
        bubble.classList.remove('streaming-indicator');
        
        if (error.name === 'AbortError') {
            bubble.innerHTML += `<p><em>[Generation stopped by user]</em></p>`;
            activeSession.messages.push({ text: botResponseText + "\n\n*[Generation stopped]*", sender: 'bot', time: botMsgTime });
            saveAppState();
        } else {
            let errorMsg = `❌ Error: ${error.message}`;
            if (error.message.includes('Failed to fetch')) {
                errorMsg = `❌ Connection lost to server.`;
            }
            bubble.innerHTML = `<span style="color: #ef4444;">${errorMsg}</span>`;
            showToast('Regeneration failed', 'error');
        }
    } finally {
        showGeneratingState(false);
        activeAbortController = null;
        userInput.focus();
    }
}

// ==========================================================================
// Chat Export as Markdown
// ==========================================================================
function exportChatAsMarkdown() {
    const activeSession = getActiveSession();
    if (!activeSession || activeSession.messages.length === 0) {
        showToast('No messages to export', 'info');
        return;
    }
    
    let markdown = `# ${activeSession.title}\n\n`;
    markdown += `_Exported on ${new Date().toLocaleString()}_\n\n---\n\n`;
    
    activeSession.messages.forEach(msg => {
        const role = msg.sender === 'user' ? '**You**' : '**ChatLlama**';
        // Format text (clean up base64 codes for export clarity)
        let cleanText = msg.text;
        if (msg.sender === 'user') {
            cleanText = cleanText.replace(/!\[attached image\]\(data:[^)]+\)/g, '*[User uploaded an image]*');
        }
        markdown += `### ${role} _(${msg.time})_\n\n${cleanText}\n\n---\n\n`;
    });
    
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSession.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_chat.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showToast('Chat exported as Markdown', 'success');
}

// ==========================================================================
// Model Selector Dropdown logic
// ==========================================================================
function updateModelSelectorUI() {
    const displayName = modelNames[state.selectedModel] || 'Llama 3.1 8B';
    selectedModelLabel.textContent = displayName;
    currentChatModelBadge.textContent = displayName;
    
    // Update active checkmarks inside dropdown
    document.querySelectorAll('.model-dropdown-item').forEach(item => {
        if (item.dataset.model === state.selectedModel) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
}

modelSelectorBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isExpanded = modelDropdown.classList.contains('show');
    modelDropdown.classList.toggle('show');
    modelSelectorBtn.setAttribute('aria-expanded', !isExpanded);
});

document.querySelectorAll('.model-dropdown-item').forEach(item => {
    item.addEventListener('click', () => {
        state.selectedModel = item.dataset.model;
        updateModelSelectorUI();
        saveAppState();
        modelDropdown.classList.remove('show');
        modelSelectorBtn.setAttribute('aria-expanded', 'false');
        showToast(`Switched model to ${modelNames[state.selectedModel]}`, 'info');
    });
});

// Close model dropdown on click elsewhere
window.addEventListener('click', () => {
    modelDropdown.classList.remove('show');
    modelSelectorBtn.setAttribute('aria-expanded', 'false');
});

// ==========================================================================
// Web Search Toggle
// ==========================================================================
const webSearchToggleBtn = document.getElementById('webSearchToggleBtn');

function updateWebSearchUI() {
    if (state.webSearchActive) {
        webSearchToggleBtn.classList.add('active');
        webSearchToggleBtn.setAttribute('aria-pressed', 'true');
    } else {
        webSearchToggleBtn.classList.remove('active');
        webSearchToggleBtn.setAttribute('aria-pressed', 'false');
    }
}

webSearchToggleBtn.addEventListener('click', () => {
    state.webSearchActive = !state.webSearchActive;
    updateWebSearchUI();
    localStorage.setItem('webSearchActive', state.webSearchActive);
    showToast(state.webSearchActive ? 'Web search enabled — responses will include latest data' : 'Web search disabled', 'info');
});

// Load saved web search state
const savedWebSearch = localStorage.getItem('webSearchActive');
if (savedWebSearch === 'true') {
    state.webSearchActive = true;
}
updateWebSearchUI();

// ==========================================================================
// Image Upload & Preview logic
// ==========================================================================
attachmentBtn.addEventListener('click', () => {
    imageInput.click();
});

imageInput.addEventListener('change', () => {
    const file = imageInput.files[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
        showToast('Please select an image file', 'error');
        imageInput.value = '';
        return;
    }
    
    const reader = new FileReader();
    reader.onload = (e) => {
        state.imageAttachment = e.target.result;
        attachmentThumb.src = e.target.result;
        attachmentPreviewContainer.classList.remove('hidden');
        userInput.focus();
        handleInputChange();
    };
    reader.readAsDataURL(file);
});

attachmentRemoveBtn.addEventListener('click', clearAttachment);

function clearAttachment() {
    imageInput.value = '';
    state.imageAttachment = null;
    attachmentPreviewContainer.classList.add('hidden');
    attachmentThumb.src = '';
    handleInputChange();
}

// ==========================================================================
// Title Edit Mode logic
// ==========================================================================
function startRenameTitle() {
    const activeSession = getActiveSession();
    if (!activeSession) return;
    
    currentChatTitleInput.value = activeSession.title;
    currentChatTitle.classList.add('hidden');
    editTitleBtn.classList.add('hidden');
    currentChatTitleInput.classList.remove('hidden');
    currentChatTitleInput.focus();
    currentChatTitleInput.select();
}

function finishRenameTitle() {
    const activeSession = getActiveSession();
    if (!activeSession) return;
    
    const newTitle = currentChatTitleInput.value.trim();
    if (newTitle && newTitle !== activeSession.title) {
        activeSession.title = newTitle;
        currentChatTitle.textContent = newTitle;
        saveAppState();
        renderSidebarSessions();
        showToast('Chat renamed', 'success');
    }
    
    currentChatTitle.classList.remove('hidden');
    editTitleBtn.classList.remove('hidden');
    currentChatTitleInput.classList.add('hidden');
}

function cancelRenameTitle() {
    currentChatTitle.classList.remove('hidden');
    editTitleBtn.classList.remove('hidden');
    currentChatTitleInput.classList.add('hidden');
}

currentChatTitle.addEventListener('click', startRenameTitle);
editTitleBtn.addEventListener('click', startRenameTitle);

currentChatTitleInput.addEventListener('blur', finishRenameTitle);
currentChatTitleInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        finishRenameTitle();
    } else if (e.key === 'Escape') {
        cancelRenameTitle();
    }
});

// ==========================================================================
// Settings Modal logic
// ==========================================================================
function openSettings() {
    systemPromptInput.value = state.settings.systemPrompt || '';
    temperatureInput.value = state.settings.temperature || 0.7;
    temperatureVal.textContent = state.settings.temperature || 0.7;
    
    settingsModal.classList.add('show');
    settingsModal.setAttribute('aria-hidden', 'false');
}

function closeSettings() {
    settingsModal.classList.remove('show');
    settingsModal.setAttribute('aria-hidden', 'true');
}

settingsBtn.addEventListener('click', openSettings);
settingsCloseBtn.addEventListener('click', closeSettings);
settingsCancelBtn.addEventListener('click', closeSettings);

temperatureInput.addEventListener('input', () => {
    temperatureVal.textContent = temperatureInput.value;
});

settingsSaveBtn.addEventListener('click', () => {
    state.settings.systemPrompt = systemPromptInput.value.trim();
    state.settings.temperature = parseFloat(temperatureInput.value);
    saveAppState();
    closeSettings();
    showToast('Settings saved successfully', 'success');
});

clearAllChatsBtn.addEventListener('click', () => {
    closeSettings();
    showModal({
        title: "Delete All Chats?",
        body: "Are you sure you want to clear your entire chat history? This will delete all conversations permanently.",
        buttons: [
            { text: "Cancel", type: "secondary" },
            { 
                text: "Delete All", 
                type: "danger", 
                onClick: () => {
                    state.sessions = [];
                    createNewSession();
                    showToast('All conversations deleted', 'info');
                } 
            }
        ]
    });
});

// ==========================================================================
// Theme Logic
// ==========================================================================
function setTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    
    if (theme === 'dark') {
        themeIcon.textContent = '☀️';
        themeLabel.textContent = 'Light Mode';
    } else {
        themeIcon.textContent = '🌙';
        themeLabel.textContent = 'Dark Mode';
    }
}

themeToggle.addEventListener('click', () => {
    const nextTheme = state.theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
});

// ==========================================================================
// Quick Suggestion Injection
// ==========================================================================
window.setQuickPrompt = function(promptText) {
    userInput.value = promptText;
    userInput.focus();
    
    userInput.style.height = 'auto';
    userInput.style.height = userInput.scrollHeight + 'px';
    
    handleInputChange();
};

// ==========================================================================
// Sidebar Mobile Controls & Desktop Collapse logic
// ==========================================================================
hamburgerMenu.addEventListener('click', () => {
    // If desktop and collapsed, expand sidebar
    if (window.innerWidth > 768) {
        appContainer.classList.remove('sidebar-collapsed');
    } else {
        sidebar.classList.toggle('open');
        sidebarOverlay.classList.toggle('show');
        hamburgerMenu.setAttribute('aria-expanded', sidebar.classList.contains('open') ? 'true' : 'false');
    }
});

collapseSidebarBtn.addEventListener('click', () => {
    if (window.innerWidth > 768) {
        appContainer.classList.add('sidebar-collapsed');
    } else {
        sidebar.classList.remove('open');
        sidebarOverlay.classList.remove('show');
        hamburgerMenu.setAttribute('aria-expanded', 'false');
    }
});

sidebarOverlay.addEventListener('click', () => {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('show');
    hamburgerMenu.setAttribute('aria-expanded', 'false');
});

// ==========================================================================
// Input Event Listeners
// ==========================================================================
function handleInputChange() {
    const hasContent = userInput.value.trim().length > 0 || state.imageAttachment !== null;
    sendBtn.disabled = !hasContent || state.isGenerating;
}

userInput.addEventListener('input', () => {
    userInput.style.height = 'auto';
    userInput.style.height = userInput.scrollHeight + 'px';
    handleInputChange();
});

userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

sendBtn.addEventListener('click', sendMessage);
stopBtn.addEventListener('click', stopGeneration);

// ==========================================================================
// Global Action Controls (Clear, Info, New Chat)
// ==========================================================================
newChatBtn.addEventListener('click', () => {
    if (state.isGenerating) return;
    createNewSession();
});

clearBtn.addEventListener('click', () => {
    const activeSession = getActiveSession();
    if (!activeSession) return;
    
    showModal({
        title: "Clear Chat History?",
        body: "Are you sure you want to clear all messages in this conversation? This action is permanent.",
        buttons: [
            { text: "Cancel", type: "secondary" },
            { 
                text: "Clear", 
                type: "danger", 
                onClick: () => {
                    activeSession.messages = [];
                    saveAppState();
                    renderActiveSessionMessages();
                } 
            }
        ]
    });
});

infoBtn.addEventListener('click', () => {
    showModal({
        title: "About ChatLlama",
        body: `<strong>ChatLlama v4.0 — Premium AI Assistant</strong><br><br>
        • <strong>Engine:</strong> Powered by Groq Llama 3.1 8B Instant<br>
        • <strong>Features:</strong> Full SSE streaming, markdown output rendering, responsive layout, dark/light theme persistence, syntax highlighting, conversation manager.<br><br>
        <strong>Keyboard Shortcuts:</strong><br>
        • <code>Enter</code> — Send message<br>
        • <code>Shift+Enter</code> — New line<br>
        • <code>Escape</code> — Close modals / Stop generation<br>
        • <code>Ctrl+Shift+N</code> — New chat<br>
        • <code>Ctrl+Shift+S</code> — Toggle sidebar<br>
        • <code>Ctrl+Shift+E</code> — Export chat<br><br>
        Created with UI/UX excellence.`,
        buttons: [{ text: "Awesome", type: "primary" }]
    });
});

exportBtn.addEventListener('click', exportChatAsMarkdown);

// ==========================================================================
// Search Chat History
// ==========================================================================
searchInput.addEventListener('input', () => {
    renderSidebarSessions(searchInput.value);
});

// ==========================================================================
// Keyboard Shortcuts
// ==========================================================================
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (customModal.classList.contains('show')) {
            closeModal();
        } else if (settingsModal.classList.contains('show')) {
            closeSettings();
        } else if (state.isGenerating) {
            stopGeneration();
        }
    }
    
    if (e.ctrlKey && e.shiftKey && e.key === 'N') {
        e.preventDefault();
        if (!state.isGenerating) createNewSession();
    }
    
    if (e.ctrlKey && e.shiftKey && e.key === 'S') {
        e.preventDefault();
        // Toggle sidebar layout on desktop/mobile
        if (window.innerWidth > 768) {
            appContainer.classList.toggle('sidebar-collapsed');
        } else {
            sidebar.classList.toggle('open');
            sidebarOverlay.classList.toggle('show');
        }
    }
    
    if (e.ctrlKey && e.shiftKey && e.key === 'E') {
        e.preventDefault();
        exportChatAsMarkdown();
    }
});

// ==========================================================================
// Server Status & Initialization
// ==========================================================================
async function checkServer() {
    try {
        const response = await fetch(`${state.serverUrl}/`, {
            signal: AbortSignal.timeout(3000)
        });
        
        if (response.ok) {
            statusDot.className = 'status-dot-pulse online';
            statusText.textContent = 'Connected';
        } else {
            statusDot.className = 'status-dot-pulse';
            statusText.textContent = 'Disconnected';
        }
    } catch (error) {
        statusDot.className = 'status-dot-pulse';
        statusText.textContent = 'Offline';
    }
}

// Initial Loading
window.onload = () => {
    loadAppState();
    checkServer();
    setInterval(checkServer, 20000);
};