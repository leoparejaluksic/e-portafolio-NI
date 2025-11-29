/* Minimal chat UI + backend-ready hooks
 - This script creates a floating chat UI and connects to a backend that proxies to your language model.
 - Remember: the backend endpoint debe ser tu función de Netlify.
*/
(function () {
  // 🔴 ANTES: const defaultEndpoint = '/api/assistant';
  // ✅ AHORA: apuntamos a la función de Netlify
  const defaultEndpoint = '/.netlify/functions/chat';

  // inject DOM if not present
  if (document.getElementById('chat-bubble')) return;

  const root = document.createElement('div');
  root.id = 'chat-bubble';
  root.innerHTML = `
    <button class="chat-button" id="chat-toggle" aria-label="Abrir chat">
      <svg class="chat-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    </button>
    <div id="chat-panel" role="dialog" aria-label="Chatbot">
      <div class="chat-header">
        <div style="display:flex;flex-direction:column">
          <div class="title">ChatBot</div>
          <div class="sub">¿En qué puedo ayudarte?</div>
        </div>
        <div style="margin-left:auto;display:flex;gap:8px;align-items:center">
          <button id="chat-clear" class="icon-btn" title="Limpiar" aria-label="Limpiar chat">🧹</button>
          <button id="chat-close" class="icon-btn" title="Cerrar" aria-label="Cerrar chat">✕</button>
        </div>
      </div>
      <div class="chat-body" id="chat-body" aria-live="polite"></div>

      <div class="chat-input">
        <input id="chat-input" placeholder="Escribe tu mensaje..." aria-label="Mensaje" />
        <button id="chat-send">Enviar</button>
      </div>
    </div>
  `;

  document.body.appendChild(root);

  // helpers
  const $ = sel => document.querySelector(sel);
  const panel = $('#chat-panel');
  const toggle = $('#chat-toggle');
  const closeBtn = $('#chat-close');
  const sendBtn = $('#chat-send');
  const input = $('#chat-input');
  const bodyChat = $('#chat-body');
  const clearBtn = $('#chat-clear');

  // state
  let isOpen = false;
  const chatState = { messages: [] }; // {role:'user'|'bot', text:'...'}

  function open() {
    panel.classList.add('open');
    isOpen = true;
    input.focus();
  }
  function close() {
    panel.classList.remove('open');
    isOpen = false;
  }

  function renderMessage(role, text) {
    const el = document.createElement('div');
    el.className = 'msg ' + (role === 'user' ? 'user' : 'bot');
    el.textContent = text;
    bodyChat.appendChild(el);
    bodyChat.scrollTop = bodyChat.scrollHeight;
  }

  function addUserMessage(text) {
    chatState.messages.push({ role: 'user', text });
    renderMessage('user', text);
  }
  function addBotMessage(text) {
    chatState.messages.push({ role: 'bot', text });
    renderMessage('bot', text);
  }

  toggle.addEventListener('click', () => { if (isOpen) close(); else open(); });
  closeBtn.addEventListener('click', close);
  clearBtn.addEventListener('click', () => {
    chatState.messages = [];
    bodyChat.innerHTML = '';
    input.focus();
    showToast('Chat limpiado');
  });

  function showError(msg) { addBotMessage('Error: ' + msg); }

  // 🔧 Esta función ahora envía el formato que espera tu backend (message + history)
  async function sendToModel(messages, endpoint) {
    const url = endpoint || defaultEndpoint;

    // último mensaje del usuario que acabamos de enviar
    const last = messages[messages.length - 1];
    const userMessage = last?.text || '';

    // construimos historial para el backend usando chatState
    const history = chatState.messages
      // solo convertimos mensajes anteriores, sin contar este "Pensando..." que acabamos de añadir
      .filter(m => m.role === 'user' || m.role === 'bot')
      .map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.text
      }));

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          history
        })
      });

      if (!res.ok) throw new Error('Status ' + res.status);
      const json = await res.json();
      // el backend devuelve { reply: '...' }
      const reply = json.reply || JSON.stringify(json);
      return reply;
    } catch (err) {
      console.error('Error contacting model backend', err);
      throw err;
    }
  }

  async function processSend() {
    const text = input.value.trim();
    if (!text) return;
    addUserMessage(text);
    input.value = '';
    // placeholder bot response while waiting
    addBotMessage('Pensando...');
    try {
      const reply = await sendToModel([{ role: 'user', text }]);
      // replace last 'Pensando...' message with actual reply
      const lastMsgEl = bodyChat.querySelector('.msg.bot:last-of-type');
      if (lastMsgEl) lastMsgEl.textContent = reply;
      // update state con la respuesta final
      chatState.messages.push({ role: 'bot', text: reply });
    } catch (e) {
      const lastMsgEl = bodyChat.querySelector('.msg.bot:last-of-type');
      if (lastMsgEl) lastMsgEl.textContent = 'No se pudo obtener respuesta. Intenta de nuevo más tarde.';
    }
  }

  sendBtn.addEventListener('click', processSend);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      processSend();
    }
  });

  // accesibilidad
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  // pequeño toast
  function showToast(text) {
    const t = document.createElement('div');
    t.style.position = 'fixed';
    t.style.right = '26px';
    t.style.bottom = '96px';
    t.style.padding = '8px 12px';
    t.style.background = 'rgba(0,0,0,0.6)';
    t.style.color = '#fff';
    t.style.borderRadius = '999px';
    t.style.fontSize = '0.86rem';
    t.style.zIndex = '10000';
    t.style.backdropFilter = 'blur(4px)';
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => {
      t.style.transition = 'opacity .25s ease';
      t.style.opacity = '0';
      setTimeout(() => t.remove(), 260);
    }, 1500);
  }

  // mensaje de bienvenida
  setTimeout(() => { addBotMessage('Hola 👋 Soy tu asistente. Escribe algo y pulsa Enviar.'); }, 400);

})();
