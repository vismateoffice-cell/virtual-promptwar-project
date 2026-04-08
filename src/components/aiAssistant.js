import { NVIDIA_CONFIG } from '../ai/aiConfig.js';
import { showToast }    from '../utils/toast.js';

// ==============================================================
// AI STADIUM ASSISTANT — "VPW Scout" (NVIDIA Gemma-powered)
// ==============================================================

let isOpen = false;
let messages = [{ role: "system", content: NVIDIA_CONFIG.systemPrompt }];

export function initAIAssistant() {
  const root = document.createElement('div');
  root.id = 'ai-assistant-root';
  document.body.appendChild(root);
  
  root.innerHTML = buildHTML();
  attachListeners();
}

function buildHTML() {
  return `
    <!-- Floating Bubble -->
    <div id="ai-bubble" class="ai-bubble-floating animate-in">
      <div class="ai-bubble-inner">
        <span class="ai-glow-pulse"></span>
        <span class="ai-icon">🤖</span>
      </div>
      <div class="ai-bubble-label">VPW Scout AI</div>
    </div>

    <!-- Chat Modal -->
    <div id="ai-modal" class="ai-chat-modal hidden">
      <div class="ai-chat-header">
        <div style="display:flex; align-items:center; gap:12px">
          <div class="ai-avatar-mini">🤖</div>
          <div>
            <h4 class="ai-chat-title">VPW Scout Assistant</h4>
            <p class="ai-chat-status">● Online · Powered by NVIDIA</p>
          </div>
        </div>
        <button id="ai-close" class="ai-close-btn">✕</button>
      </div>

      <div id="ai-messages" class="ai-messages-container">
        <div class="ai-msg bot">
          Hello! I'm the VPW Scout. 🏏 Need help picking the best seat or want to know more about the stadium?
        </div>
      </div>

      <div class="ai-chat-input-area">
        <input type="text" id="ai-input" placeholder="Ask about VIP tickets, match info..." autocomplete="off">
        <button id="ai-send" class="ai-send-btn">
          <svg width="20" height="20" viewbox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"></path></svg>
        </button>
      </div>
    </div>
  `;
}

function attachListeners() {
  const bubble = document.getElementById('ai-bubble');
  const modal  = document.getElementById('ai-modal');
  const close  = document.getElementById('ai-close');
  const input  = document.getElementById('ai-input');
  const send   = document.getElementById('ai-send');

  bubble?.addEventListener('click', () => toggleChat(true));
  close?.addEventListener('click',  () => toggleChat(false));
  
  send?.addEventListener('click', () => handleUserInput());
  input?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleUserInput();
  });
}

function toggleChat(open) {
  isOpen = open;
  const modal = document.getElementById('ai-modal');
  const bubble = document.getElementById('ai-bubble');
  
  if (open) {
    modal?.classList.remove('hidden');
    modal?.classList.add('animate-up');
    bubble?.classList.add('hidden');
    document.getElementById('ai-input')?.focus();
  } else {
    modal?.classList.add('hidden');
    bubble?.classList.remove('hidden');
  }
}

async function handleUserInput() {
  const input = document.getElementById('ai-input');
  const text  = input?.value.trim();
  if (!text) return;

  // Add user message
  appendMessage('user', text);
  input.value = '';
  
  // Call NVIDIA AI
  await callAI(text);
}

function appendMessage(role, content) {
  const container = document.getElementById('ai-messages');
  if (!container) return;

  const msg = document.createElement('div');
  msg.className = `ai-msg ${role}`;
  msg.textContent = content;
  container.appendChild(msg);
  container.scrollTop = container.scrollHeight;
  
  if (role !== 'system') {
    messages.push({ role, content });
  }
}

async function callAI(query) {
  const container = document.getElementById('ai-messages');
  const typing = document.createElement('div');
  typing.className = 'ai-msg bot typing';
  typing.textContent = 'Thinking...';
  container?.appendChild(typing);
  container.scrollTop = container.scrollHeight;

  try {
    const response = await fetch(NVIDIA_CONFIG.invokeUrl, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${NVIDIA_CONFIG.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: NVIDIA_CONFIG.model,
        messages: messages,
        max_tokens: 4096,
        temperature: 0.7,
        top_p: 0.9,
        stream: false
      })
    });

    if (!response.ok) throw new Error("AI Invoke Failed");

    const data = await response.json();
    const reply = data.choices[0]?.message?.content || "I'm sorry, I couldn't process that.";
    
    typing.remove();
    appendMessage('bot', reply);
    
  } catch (err) {
    console.error(err);
    typing.remove();
    appendMessage('bot', "Connectivity issue. Please check your API key / internet.");
  }
}
