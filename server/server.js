require("dotenv").config();
console.log("Groq Key Loaded:", process.env.GROQ_API_KEY ? "YES" : "NO");

const express = require("express");
const cors = require("cors");
const Groq = require("groq-sdk");

const app = express();
const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

app.use(cors());
app.use(express.json());

// Health check
app.get("/", (req, res) => {
    res.send("Server is running!");
});

// Chat endpoint
app.post("/api/chat", async (req, res) => {
    const userMessage = req.body.message;

    if (!userMessage) {
        return res.status(400).json({ reply: "Message cannot be empty." });
    }

    try {
        const completion = await groq.chat.completions.create({
            // ✅ UPDATED: Use the new model instead of deprecated llama3-8b-8192
            model: "llama-3.1-8b-instant",
            messages: [
                {
                    role: "system",
                    content: "You are a helpful AI chatbot for students."
                },
                {
                    role: "user",
                    content: userMessage
                }
            ]
        });

        const reply = completion.choices[0].message.content;
        res.json({ reply });

    } catch (error) {
        console.error("Groq API Error:", error);
        res.status(500).json({
            reply: "❌ AI service is temporarily unavailable."
        });
    }
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
