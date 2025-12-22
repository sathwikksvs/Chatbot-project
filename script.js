// State Management
const state = {
    messages: [],
    theme: 'light',
    serverUrl: 'http://localhost:5000',
    messageCount: 0
};

// DOM Elements
const messagesContainer = document.getElementById('messagesContainer');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const themeLabel = document.getElementById('themeLabel');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const messageCount = document.getElementById('messageCount');
const clearBtn = document.getElementById('clearBtn');
const infoBtn = document.getElementById('infoBtn');

// Get Bot Response
async function getBotResponse(userMsg) {
    try {
        const response = await fetch(`${state.serverUrl}/api/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ message: userMsg })
        });

        if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();
        return data.reply || "I'm having trouble responding right now.";
        
    } catch (error) {
        console.error('AI Error:', error);
        
        if (error.message.includes('Failed to fetch')) {
            return "❌ Cannot connect to server!\n\nMake sure your backend is running:\n1. Navigate to your server folder\n2. Run: node server.js\n3. Server should start on port 5000";
        }
        
        return `❌ Error: ${error.message}`;
    }
}

// Send Message
async function sendMessage() {
    const msg = userInput.value.trim();
    if (!msg) return;

    sendBtn.disabled = true;
    userInput.disabled = true;

    addMessage(msg, 'user');
    userInput.value = '';

    showTyping();
    const botReply = await getBotResponse(msg);
    removeTyping();

    addMessage(botReply, 'bot');

    sendBtn.disabled = false;
    userInput.disabled = false;
    userInput.focus();

    updateMessageCount();
}

// Add Message to UI
function addMessage(text, sender) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = sender === 'bot' ? '🤖' : '👤';

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    bubble.textContent = text;

    const time = document.createElement('div');
    time.className = 'message-time';
    time.textContent = getCurrentTime();

    contentDiv.appendChild(bubble);
    contentDiv.appendChild(time);

    messageDiv.appendChild(avatar);
    messageDiv.appendChild(contentDiv);

    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    state.messages.push({ text, sender, time: getCurrentTime() });
}

// Get Current Time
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

// Typing Indicator
function showTyping() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message bot';
    typingDiv.id = 'typingIndicator';

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = '🤖';

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';

    const indicator = document.createElement('div');
    indicator.className = 'typing-indicator';
    indicator.innerHTML = '<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>';

    contentDiv.appendChild(indicator);
    typingDiv.appendChild(avatar);
    typingDiv.appendChild(contentDiv);

    messagesContainer.appendChild(typingDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function removeTyping() {
    const typing = document.getElementById('typingIndicator');
    if (typing) typing.remove();
}

// Theme Toggle
themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    
    if (document.body.classList.contains('dark')) {
        themeIcon.textContent = '☀️';
        themeLabel.textContent = 'Light Mode';
        state.theme = 'dark';
    } else {
        themeIcon.textContent = '🌙';
        themeLabel.textContent = 'Dark Mode';
        state.theme = 'light';
    }
});

// Clear Chat
clearBtn.addEventListener('click', () => {
    if (confirm('Are you sure you want to clear all messages?')) {
        messagesContainer.innerHTML = '';
        state.messages = [];
        state.messageCount = 0;
        updateMessageCount();
        
        // Add welcome message back
        addMessage("Hello! I'm your AI assistant. I'm here to help answer your questions, provide information, and assist with various tasks. How can I help you today?", 'bot');
    }
});

// Info Button
infoBtn.addEventListener('click', () => {
    alert('AI Chatbot v2.0\n\nPowered by Groq AI (Llama 3.1)\nCreated with ❤️\n\nFeatures:\n• Real-time AI responses\n• Dark/Light mode\n• Message history\n• Modern UI');
});

// Update Message Count
function updateMessageCount() {
    const userMessages = state.messages.filter(m => m.sender === 'user').length;
    messageCount.textContent = `${userMessages} Message${userMessages !== 1 ? 's' : ''}`;
}

// Check Server
async function checkServer() {
    try {
        const response = await fetch(`${state.serverUrl}/`, {
            signal: AbortSignal.timeout(3000)
        });
        
        if (response.ok) {
            statusDot.classList.add('online');
            statusText.textContent = 'Connected';
            console.log('✅ Server connected!');
        }
    } catch (error) {
        statusDot.classList.remove('online');
        statusText.textContent = 'Disconnected';
        console.error('❌ Server offline');
    }
}

// Event Listeners
sendBtn.addEventListener('click', sendMessage);

userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

// Initialize
window.onload = () => {
    const initialTime = document.getElementById('initialTime');
    if (initialTime) {
        initialTime.textContent = getCurrentTime();
    }
    
    checkServer();
    userInput.focus();
};