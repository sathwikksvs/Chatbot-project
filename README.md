# ChatLlama — Premium AI Assistant

A premium ChatGPT-style AI chatbot powered by Groq's Llama 3.1 8B Instant model, featuring real-time SSE streaming, markdown rendering, syntax highlighting, and a beautiful responsive interface.

## Features

- **Real-time SSE Streaming** — Responses stream in token-by-token with a live typing indicator
- **ChatGPT-Style Interface** — Modern, fluid UI with sidebar chat management
- **Markdown Rendering** — Full markdown support with syntax-highlighted code blocks (Highlight.js)
- **Conversation Manager** — Create, switch, search, delete, and export chat sessions
- **Dark / Light Theme** — Toggle with persistence via localStorage
- **Regenerate Response** — Re-generate any bot response with one click
- **Chat Export** — Download any conversation as a Markdown file
- **Toast Notifications** — Sleek feedback for copy, export, delete, and error events
- **Chat Search** — Filter your chat history from the sidebar
- **Keyboard Shortcuts** — Power-user key bindings for fast navigation
- **Mobile Responsive** — Collapsible sidebar with hamburger menu and overlay
- **Copy Code & Messages** — One-click copy for code blocks and full messages
- **Custom Modal System** — Confirm dialogs for destructive actions
- **Server Status Indicator** — Live connection dot with auto-retry

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Enter` | Send message |
| `Shift+Enter` | New line |
| `Escape` | Close modals / Stop generation |
| `Ctrl+Shift+N` | New chat |
| `Ctrl+Shift+S` | Toggle sidebar |
| `Ctrl+Shift+E` | Export chat as Markdown |

## Setup

1. **Clone the repository:**
```bash
git clone https://github.com/sathwikksvs/ChatBot-project.git
cd ChatBot-project
```

2. **Install server dependencies:**
```bash
cd server
npm install
```

3. **Configure your API key:**  
   Edit `server/.env` and replace the placeholder with your Groq API key from [console.groq.com](https://console.groq.com/):
```
GROQ_API_KEY=your_actual_api_key_here
PORT=5000
```

4. **Start the backend server:**
```bash
npm start
```

5. **Open the frontend:**  
   Open `index.html` in your browser using Live Server (port 5500) or any static file server.

## Tech Stack

- **Frontend:** HTML5, CSS3 (custom properties, glassmorphism), Vanilla JavaScript
- **Backend:** Node.js, Express 5, Groq SDK
- **Libraries:** Marked.js (Markdown), Highlight.js (Syntax Highlighting)
- **AI Model:** Llama 3.1 8B Instant via Groq API
- **Security:** CORS whitelist, express-rate-limit (60 req/min)
