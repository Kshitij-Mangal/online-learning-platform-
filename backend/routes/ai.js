const express = require('express');
const Groq = require('groq-sdk');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});


// IMPROVED SYSTEM PROMPT - Forces AI to give code examples
const SYSTEM_PROMPT = `You are an expert GSAP tutor. Follow these rules STRICTLY:

1. ALWAYS provide a code example when answering animation questions
2. Format code with \`\`\`javascript and \`\`\` tags
3. Keep explanations UNDER 3 sentences
4. Example format for bounce question:
   "Use ease: 'bounce.out' for a bounce effect:
   \`\`\`javascript
   gsap.to(".box", {
     y: 200,
     duration: 1,
     ease: "bounce.out"
   });
   \`\`\`"

5. For ScrollTrigger questions, always show a basic setup
6. For timeline questions, show tl.to().to() sequence
7. Be enthusiastic but concise

Remember: CODE EXAMPLES FIRST, then brief explanation.`;

router.post('/chat', authenticateToken, async (req, res) => {
  const { message, chatHistory = [] } = req.body;

  if (!message) {
    return res.status(400).json({ error: 'Message is required' });
  }

  try {
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...chatHistory.slice(-10),
      { role: 'user', content: message }
    ];

    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: messages,
      temperature: 0.7,
      max_tokens: 800, // Increased for code examples
    });

    const reply = completion.choices[0].message.content;

    console.log(`🤖 AI answered: "${message.substring(0, 40)}..."`);

    res.json({
      success: true,
      reply: reply,
      model: 'Groq/Llama-3.3-70B'
    });

  } catch (error) {
    console.error('Groq Error:', error.message);
    res.status(500).json({ error: 'AI service error: ' + error.message });
  }
});

module.exports = router;