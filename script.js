// ============================================================
// STATE MANAGEMENT (Replaces localStorage - not supported in artifacts)
// ============================================================
const state = {
    chats: [],
    theme: 'light'
};

// ============================================================
// DOM ELEMENTS
// ============================================================
const chatBox = document.getElementById("chatBox");
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const toggleBtn = document.getElementById("themeToggle");
const statusIndicator = document.getElementById("status");

// ============================================================
// AI-POWERED RESPONSE FUNCTION (FIXED - Calls YOUR backend)
// ============================================================
async function getBotResponse(userMsg) {
    try {
        // ✅ FIXED: Call YOUR backend server, not Anthropic API directly
        const response = await fetch("http://localhost:5000/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: userMsg  // ✅ Your backend expects "message" field
            })
        });

        if (!response.ok) {
            throw new Error(`Server responded with status: ${response.status}`);
        }

        const data = await response.json();
        
        // ✅ Your backend returns { reply: "..." }
        if (data.reply) {
            return data.reply;
        } else {
            return "I'm having trouble responding right now. Please try again!";
        }
        
    } catch (error) {
        console.error("AI Error:", error);
        
        // Check if it's a connection error
        if (error.message.includes("Failed to fetch")) {
            return "❌ Cannot connect to server! Make sure your backend is running:\n\n1. Open terminal in your server folder\n2. Run: node server.js\n3. You should see: 'Server running on http://localhost:5000'";
        }
        
        return "❌ Error: " + error.message;
    }
}

// ============================================================
// SEND MESSAGE FUNCTION
// ============================================================
async function sendMessage() {
    const msg = userInput.value.trim();
    if (!msg) return;

    // Disable input while processing
    sendBtn.disabled = true;
    userInput.disabled = true;

    // Add user message to UI
    addMessage(msg, "user");
    state.chats.push({ text: msg, sender: 'user' });
    userInput.value = "";

    // Show typing indicator
    showTyping();

    // Get AI response
    const botReply = await getBotResponse(msg);
    removeTyping();

    // Add bot response to UI
    addMessage(botReply, "bot");
    state.chats.push({ text: botReply, sender: 'bot' });

    // Re-enable input
    sendBtn.disabled = false;
    userInput.disabled = false;
    userInput.focus();
}

// ============================================================
// ADD MESSAGE TO CHAT UI (WhatsApp Style)
// ============================================================
function addMessage(text, sender) {
    const msgDiv = document.createElement("div");
    msgDiv.classList.add("message", sender);

    const msgText = document.createElement("span");
    msgText.classList.add("msg-text");
    msgText.innerText = text;

    const time = document.createElement("span");
    time.classList.add("timestamp");
    time.innerText = getCurrentTime();

    msgDiv.appendChild(msgText);
    msgDiv.appendChild(time);
    
    chatBox.appendChild(msgDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
}

// ============================================================
// GET CURRENT TIME (12-hour format with am/pm - WhatsApp style)
// ============================================================
function getCurrentTime() {
    const now = new Date();
    let hours = now.getHours();
    let minutes = now.getMinutes();
    const ampm = hours >= 12 ? 'pm' : 'am';
    
    // Convert to 12-hour format
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 should be 12
    
    // Add leading zero to minutes if needed
    minutes = minutes < 10 ? '0' + minutes : minutes;
    
    return `${hours}:${minutes} ${ampm}`;
}

// ============================================================
// TYPING INDICATOR
// ============================================================
function showTyping() {
    const typingDiv = document.createElement("div");
    typingDiv.classList.add("message", "bot");
    typingDiv.id = "typing";
    typingDiv.innerText = "Typing...";
    chatBox.appendChild(typingDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function removeTyping() {
    const typingDiv = document.getElementById("typing");
    if (typingDiv) typingDiv.remove();
}

// ============================================================
// THEME TOGGLE (Light/Dark Mode)
// ============================================================
toggleBtn.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    if (document.body.classList.contains("dark")) {
        toggleBtn.innerText = "☀️";
        state.theme = 'dark';
    } else {
        toggleBtn.innerText = "🌙";
        state.theme = 'light';
    }
});

// ============================================================
// CHECK SERVER CONNECTION
// ============================================================
async function checkServer() {
    try {
        const response = await fetch("http://localhost:5000/");
        if (response.ok) {
            statusIndicator.textContent = "● Online";
            statusIndicator.classList.add("connected");
            console.log("✅ Connected to server!");
        }
    } catch (error) {
        statusIndicator.textContent = "● Offline";
        statusIndicator.classList.add("disconnected");
        console.error("❌ Server is not running! Please start it with: node server.js");
    }
}

// ============================================================
// EVENT LISTENERS
// ============================================================
sendBtn.addEventListener("click", sendMessage);

userInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") sendMessage();
});

// ============================================================
// PAGE LOAD
// ============================================================
window.onload = () => {
    // Set initial timestamp for welcome message
    const initialTime = document.getElementById('initialTime');
    if (initialTime) {
        initialTime.innerText = getCurrentTime();
    }

    // Check if server is running
    checkServer();
};