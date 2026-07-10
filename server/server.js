require("dotenv").config();

// Secure key status print
console.log("Groq API Key Status:", process.env.GROQ_API_KEY ? "CONFIGURED" : "NOT CONFIGURED");

const express = require("express");
const cors = require("cors");
const Groq = require("groq-sdk");
const rateLimit = require("express-rate-limit");

const app = express();

// Initialize Groq SDK
const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY || ""
});

// Allowed local origins for CORS
const allowedOrigins = [
    "http://localhost:5000",
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
];

app.use(cors({
    origin: (origin, callback) => {
        // Allow local file paths (origin is null/undefined) and allowed local servers
        if (!origin || origin === "null" || allowedOrigins.includes(origin) || origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1")) {
            callback(null, true);
        } else {
            callback(new Error("CORS policy restriction. Development access only."));
        }
    }
}));

app.use(express.json());

// API Rate Limiting - 60 requests per minute
const apiLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 60,
    message: { reply: "❌ Too many requests. Please slow down and try again later." },
    standardHeaders: true,
    legacyHeaders: false,
});

app.use("/api/", apiLimiter);

// Health check
app.get("/", (req, res) => {
    res.send("AI Chatbot Server is running!");
});

// Help prepare message context
function prepareMessages(messages, singleMessage) {
    let apiMessages = [];

    if (Array.isArray(messages) && messages.length > 0) {
        apiMessages = [...messages];
    } else if (singleMessage && typeof singleMessage === "string") {
        apiMessages = [{ role: "user", content: singleMessage }];
    } else {
        return null;
    }

    // Ensure system prompt is present
    const hasSystemPrompt = apiMessages.some(msg => msg.role === "system");
    if (!hasSystemPrompt) {
        apiMessages.unshift({
            role: "system",
            content: "You are a helpful, professional, and knowledgeable AI assistant. Knowledge cutoff: December 2023. Current date: July 11, 2026. Help the user to the best of your abilities."
        });
    }

    // Sanitize: truncate user inputs to prevent overload (max 4000 characters per message)
    return apiMessages.map(msg => ({
        role: msg.role,
        content: typeof msg.content === "string" ? msg.content.substring(0, 4000) : ""
    }));
}

// Helper to map UI model to Groq API models
function getGroqModel(requestedModel) {
    const mapping = {
        "llama-8b": "llama-3.1-8b-instant",
        "llama-70b": "llama-3.3-70b-versatile",
        "mixtral-8x7b": "mixtral-8x7b-32768",
        "gemma-9b": "gemma-2-9b-it"
    };
    return mapping[requestedModel] || "llama-3.1-8b-instant";
}

// Clean URL helper: DuckDuckGo uses redirect links sometimes e.g. //duckduckgo.com/l/?uddg=...
function cleanUrl(rawUrl) {
    if (rawUrl.startsWith('//')) {
        rawUrl = 'https:' + rawUrl;
    }
    try {
        const urlObj = new URL(rawUrl);
        if (urlObj.hostname.includes('duckduckgo.com') && urlObj.searchParams.has('uddg')) {
            return decodeURIComponent(urlObj.searchParams.get('uddg'));
        }
    } catch (e) {}
    return rawUrl;
}

// Scrape search results from DuckDuckGo HTML search
async function searchWeb(query) {
    try {
        const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
        const response = await fetch(searchUrl, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            }
        });
        if (!response.ok) return [];
        const html = await response.text();
        
        const results = [];
        const regex = /<div class="result results_links results_links_deep web-result[\s\S]*?<h2 class="result__title">[\s\S]*?<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
        
        let match;
        let count = 0;
        while ((match = regex.exec(html)) !== null && count < 5) {
            const url = cleanUrl(match[1]);
            const title = match[2].replace(/<[^>]*>/g, '').trim();
            const snippet = match[3].replace(/<[^>]*>/g, '').trim();
            results.push({ url, title, snippet });
            count++;
        }
        return results;
    } catch (e) {
        console.error("Search scraping error:", e);
        return [];
    }
}

// Helper to inject web search context
async function injectSearchContext(apiMessages, message, webSearch) {
    if (webSearch) {
        let latestQuery = "";
        if (message && typeof message === "string") {
            latestQuery = message;
        } else if (Array.isArray(apiMessages) && apiMessages.length > 0) {
            const lastUserMsg = [...apiMessages].reverse().find(m => m.role === "user");
            if (lastUserMsg) {
                latestQuery = lastUserMsg.content || "";
            }
        }
        
        if (latestQuery) {
            console.log("Searching the web for query:", latestQuery);
            const searchResults = await searchWeb(latestQuery);
            if (searchResults.length > 0) {
                const resultsText = searchResults.map((r, i) => `[${i + 1}] Title: "${r.title}"\nURL: ${r.url}\nSnippet: "${r.snippet}"`).join('\n\n');
                
                let systemMsg = apiMessages.find(m => m.role === "system");
                if (!systemMsg) {
                    systemMsg = {
                        role: "system",
                        content: "You are a helpful, professional, and knowledgeable AI assistant. Knowledge cutoff: December 2023. Current date: July 11, 2026. Help the user to the best of your abilities."
                    };
                    apiMessages.unshift(systemMsg);
                }
                systemMsg.content += `\n\n[Real-time Web Search Context]\nBelow are current search results for "${latestQuery}". Use them to answer questions, especially for events after your cutoff date. Cite sources in standard markdown link format, e.g. [Title](URL).\n\nWeb Search Results:\n${resultsText}`;
            }
        }
    }
}

// Chat API Endpoint (Non-streaming fallback)
app.post("/api/chat", async (req, res) => {
    const { message, messages, model, temperature, webSearch } = req.body;
    const apiMessages = prepareMessages(messages, message);

    if (!apiMessages) {
        return res.status(400).json({ reply: "Message cannot be empty." });
    }

    if (!process.env.GROQ_API_KEY) {
        return res.status(500).json({ reply: "❌ Groq API key is not configured on the server." });
    }

    const targetModel = getGroqModel(model);
    const targetTemp = typeof temperature === "number" ? temperature : 0.7;

    try {
        await injectSearchContext(apiMessages, message, webSearch);
        
        const completion = await groq.chat.completions.create({
            model: targetModel,
            messages: apiMessages,
            temperature: targetTemp,
            max_tokens: 1024,
        });

        const reply = completion.choices[0]?.message?.content || "I'm having trouble responding right now.";
        res.json({ reply });
    } catch (error) {
        console.error("Groq API Error:", error);
        res.status(500).json({
            reply: `❌ AI service error: ${error.message}`
        });
    }
});

// Chat API Endpoint (Streaming SSE)
app.post("/api/chat/stream", async (req, res) => {
    const { message, messages, model, temperature, webSearch } = req.body;
    const apiMessages = prepareMessages(messages, message);

    if (!apiMessages) {
        res.setHeader("Content-Type", "application/json");
        return res.status(400).json({ reply: "Message cannot be empty." });
    }

    if (!process.env.GROQ_API_KEY) {
        res.setHeader("Content-Type", "application/json");
        return res.status(500).json({ reply: "❌ Groq API key is not configured on the server." });
    }

    const targetModel = getGroqModel(model);
    const targetTemp = typeof temperature === "number" ? temperature : 0.7;

    // Set SSE Headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    try {
        await injectSearchContext(apiMessages, message, webSearch);
        
        const chatCompletion = await groq.chat.completions.create({
            model: targetModel,
            messages: apiMessages,
            temperature: targetTemp,
            max_tokens: 2048,
            stream: true,
        });

        for await (const chunk of chatCompletion) {
            const content = chunk.choices[0]?.delta?.content || "";
            if (content) {
                // Send SSE structured message chunk
                res.write(`data: ${JSON.stringify({ content })}\n\n`);
            }
        }
        res.write("data: [DONE]\n\n");
        res.end();
    } catch (error) {
        console.error("Groq Stream Error:", error);
        res.write(`data: ${JSON.stringify({ error: `❌ AI stream service encountered an error: ${error.message}` })}\n\n`);
        res.end();
    }
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});


