/**
 * DawamuOS — Dawamu AI Chatbot
 *
 * Built-in conversational AI assistant following the Dawamu AI Response
 * Behaviour Specification:
 * - Natural, concise, helpful multi-turn conversation with active context
 * - Clean Markdown formatting (headings, lists, code blocks, tables, links)
 * - Verified Live Web source citations opening directly in Safe Browser
 * - Honest connection status, loading indicators, error recovery, and persistence
 */

import { EduGuardClient } from '../services/eduguardClient.js';

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function isSafeHttpUrl(url) {
  return /^https?:\/\/[^\s<>"]+$/i.test(String(url || '').trim());
}

/**
 * Lightweight, XSS-safe Markdown renderer tailored for Dawamu AI chat responses.
 * Supports headings, paragraphs, bold/italic, inline code, fenced code blocks,
 * bullet & numbered lists, blockquotes, tables, and safe clickable links.
 */
function renderInlineMarkdown(escapedText) {
  const codeTokens = [];
  let text = escapedText.replace(/`([^`\n]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code class="dawamu-inline-code">${code}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  // Markdown links: [label](https://...)
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
    const cleanUrl = url.replace(/&amp;/g, '&');
    if (!isSafeHttpUrl(cleanUrl)) return label;
    return `<a href="${esc(cleanUrl)}" class="dawamu-md-link" data-external-url="${esc(cleanUrl)}" rel="noopener noreferrer">${label}</a>`;
  });

  // Bold and italic
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');

  // Restore inline code tokens
  text = text.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)] || '');
  return text;
}

function renderMarkdown(rawMd) {
  const src = String(rawMd || '').replace(/\r\n/g, '\n');
  if (!src.trim()) return '';

  // Extract fenced code blocks first so their contents stay untouched
  const blocks = [];
  const withPlaceholders = src.replace(/```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const idx = blocks.length;
    const cleanLang = (lang || 'code').trim().toLowerCase();
    const trimmedCode = code.replace(/\n$/, '');
    blocks.push(
      `<div class="dawamu-code-block">` +
        `<div class="dawamu-code-header">` +
          `<span>${esc(cleanLang)}</span>` +
          `<button type="button" class="dawamu-copy-code-btn" data-code="${esc(trimmedCode)}"><i class="far fa-copy"></i> Copy</button>` +
        `</div>` +
        `<pre><code>${esc(trimmedCode)}</code></pre>` +
      `</div>`
    );
    return `\n\u0000BLOCK${idx}\u0000\n`;
  });

  const lines = withPlaceholders.split('\n');
  const html = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block placeholder
    const blockMatch = trimmed.match(/^\u0000BLOCK(\d+)\u0000$/);
    if (blockMatch) {
      html.push(blocks[Number(blockMatch[1])] || '');
      i++;
      continue;
    }

    // Headings (#, ##, ###)
    const headMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headMatch) {
      const level = headMatch[1].length;
      const tag = level === 1 ? 'h3' : (level === 2 ? 'h4' : 'h5');
      html.push(`<${tag} class="dawamu-md-h${level}">${renderInlineMarkdown(esc(headMatch[2]))}</${tag}>`);
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(renderInlineMarkdown(esc(lines[i].trim().slice(2))));
        i++;
      }
      html.push(`<blockquote class="dawamu-md-quote">${quoteLines.join('<br>')}</blockquote>`);
      continue;
    }

    // Markdown Table (header | separator | rows)
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])
    ) {
      const parseRow = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const headers = parseRow(lines[i]);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      html.push(
        `<div class="dawamu-md-table-wrap"><table class="dawamu-md-table">` +
          `<thead><tr>${headers.map((h) => `<th>${renderInlineMarkdown(esc(h))}</th>`).join('')}</tr></thead>` +
          `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${renderInlineMarkdown(esc(c))}</td>`).join('')}</tr>`).join('')}</tbody>` +
        `</table></div>`
      );
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInlineMarkdown(esc(lines[i].trim().replace(/^[-*•]\s+/, '')))}</li>`);
        i++;
      }
      html.push(`<ul class="dawamu-md-ul">${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInlineMarkdown(esc(lines[i].trim().replace(/^\d+\.\s+/, '')))}</li>`);
        i++;
      }
      html.push(`<ol class="dawamu-md-ol">${items.join('')}</ol>`);
      continue;
    }

    // Paragraph (coalesce consecutive plain lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\u0000BLOCK\d+\u0000$/.test(lines[i].trim()) &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('> ') &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(renderInlineMarkdown(esc(lines[i].trim())));
      i++;
    }
    if (paraLines.length) {
      html.push(`<p class="dawamu-md-p">${paraLines.join('<br>')}</p>`);
    }
  }

  return html.join('');
}

const STARTER_PROMPTS = [
  'Explain photosynthesis in simple terms',
  'Help me solve x² - 5x + 6 = 0 step by step',
  'What is the difference between a list and a tuple in Python?'
];

export function createEduGuardApp(student = null, options = {}) {
  const root = document.createElement('div');
  root.className = 'dm-app-shell select-none';

  const currentStudent = student || {
    name: 'Student',
    admNo: '1001',
    grade: 'Form 1'
  };

  const client = new EduGuardClient(currentStudent);
  const historyKey = `dawamu_ai_chat_${currentStudent.admNo || 'guest'}`;

  let isBackendOnline = false;
  let isChecking = false;
  let isLoading = false;
  let messages = loadHistory();

  function loadHistory() {
    try {
      const raw = localStorage.getItem(historyKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.slice(-60);
      }
    } catch (_) {}
    return [];
  }

  function saveHistory() {
    try {
      localStorage.setItem(historyKey, JSON.stringify(messages.slice(-60)));
    } catch (_) {}
  }

  function openLinkInSafeBrowser(url) {
    if (!isSafeHttpUrl(url)) return;
    if (window.dawamuOS && typeof window.dawamuOS.openApp === 'function') {
      window.dawamuOS.openApp('browser', { url });
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  async function refreshConnection(showToast = false) {
    isChecking = true;
    renderHeaderStatus();
    isBackendOnline = await client.checkHealth();
    isChecking = false;
    renderHeaderStatus();
    if (showToast && window.dawamuDialogs?.toast) {
      window.dawamuDialogs.toast(
        isBackendOnline ? 'Dawamu AI connected.' : 'Dawamu AI backend is offline at http://127.0.0.1:8000.',
        isBackendOnline ? 'success' : 'info'
      );
    }
  }

  function renderHeaderStatus() {
    const btn = root.querySelector('#dawamu-chat-status-btn');
    if (!btn) return;
    btn.innerHTML = `
      <span class="w-2 h-2 rounded-full" style="background: ${isBackendOnline ? 'var(--dm-success)' : 'var(--dm-warning)'};"></span>
      <span>${isChecking ? 'Checking…' : (isBackendOnline ? 'Online' : 'Offline · Retry')}</span>
    `;
  }

  function renderMessages() {
    const listEl = root.querySelector('#dawamu-chat-messages');
    const clearBtn = root.querySelector('#dawamu-chat-clear');
    const sendBtn = root.querySelector('#dawamu-chat-send');
    const inputEl = root.querySelector('#dawamu-chat-input');

    if (clearBtn) {
      clearBtn.classList.toggle('hidden', messages.length === 0);
    }
    if (sendBtn) {
      sendBtn.disabled = isLoading;
      sendBtn.style.opacity = isLoading ? '0.6' : '1';
    }
    if (inputEl) {
      inputEl.disabled = isLoading;
    }

    if (!listEl) return;

    if (messages.length === 0 && !isLoading) {
      const firstName = (currentStudent.name || 'Student').split(' ')[0];
      listEl.innerHTML = `
        <div class="max-w-xl mx-auto my-auto py-10 text-center space-y-6">
          <div class="space-y-2">
            <div class="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center" style="background: var(--dm-accent-muted); border: 1px solid var(--dm-accent-border); color: var(--dm-accent);">
              <i class="fas fa-wand-magic-sparkles text-lg"></i>
            </div>
            <h2 class="text-lg font-semibold tracking-tight" style="color: var(--dm-text);">Hi ${esc(firstName)}, how can I help?</h2>
            <p class="text-xs max-w-md mx-auto leading-relaxed" style="color: var(--dm-text-secondary);">
              Ask a question, get clear explanations, or work through a problem together.
            </p>
          </div>

          <div class="flex flex-col gap-2 max-w-md mx-auto">
            ${STARTER_PROMPTS.map((prompt) => `
              <button type="button" class="dawamu-starter-btn dm-card dm-card-interactive px-4 py-3 text-left text-xs flex items-center justify-between gap-3" data-prompt="${esc(prompt)}">
                <span style="color: var(--dm-text);">${esc(prompt)}</span>
                <i class="fas fa-arrow-right text-[10px] shrink-0" style="color: var(--dm-accent);"></i>
              </button>
            `).join('')}
          </div>
        </div>
      `;

      listEl.querySelectorAll('.dawamu-starter-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const prompt = btn.getAttribute('data-prompt');
          if (prompt) sendMessage(prompt);
        });
      });
      return;
    }

    listEl.innerHTML = `
      <div class="max-w-2xl mx-auto w-full space-y-4">
        ${messages.map((msg, idx) => {
          if (msg.role === 'user') {
            return `
              <div class="flex justify-end">
                <div class="max-w-[82%] rounded-2xl px-4 py-3 text-xs leading-relaxed" style="background: var(--dm-surface); border: 1px solid var(--dm-accent-border); color: var(--dm-text);">
                  <div class="whitespace-pre-wrap selectable-text">${esc(msg.text)}</div>
                  <div class="text-[10px] font-mono text-right mt-1.5" style="color: var(--dm-text-muted);">${esc(msg.time)}</div>
                </div>
              </div>
            `;
          }

          if (msg.isError) {
            return `
              <div class="flex items-start gap-3">
                <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style="background: var(--dm-surface); border: 1px solid var(--dm-border-strong); color: var(--dm-warning);">
                  <i class="fas fa-circle-exclamation text-xs"></i>
                </div>
                <div class="max-w-[82%] dm-card p-4 space-y-2.5 text-xs">
                  <div class="font-semibold" style="color: var(--dm-text);">Couldn’t reach Dawamu AI</div>
                  <p class="leading-relaxed" style="color: var(--dm-text-secondary);">${esc(msg.text)}</p>
                  <div class="flex items-center justify-between pt-1">
                    <button type="button" class="dawamu-retry-btn dm-btn-primary py-1.5 px-3 text-[11px]" data-prompt="${esc(msg.originalPrompt || '')}">
                      <i class="fas fa-rotate-right text-[10px]"></i> Retry
                    </button>
                    <span class="text-[10px] font-mono" style="color: var(--dm-text-muted);">${esc(msg.time)}</span>
                  </div>
                </div>
              </div>
            `;
          }

          const sources = Array.isArray(msg.sources) ? msg.sources.filter((s) => s && isSafeHttpUrl(s.url)) : [];

          return `
            <div class="flex items-start gap-3">
              <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style="background: var(--dm-accent-muted); border: 1px solid var(--dm-accent-border); color: var(--dm-accent);">
                <i class="fas fa-wand-magic-sparkles text-xs"></i>
              </div>
              <div class="max-w-[82%] min-w-0 dm-card px-4 py-3 text-xs leading-relaxed space-y-2.5">
                <div class="dawamu-md selectable-text">${renderMarkdown(msg.text)}</div>
                ${sources.length ? `
                  <div class="pt-2 space-y-1.5" style="border-top: 1px solid var(--dm-border);">
                    <div class="text-[10px] font-medium flex items-center gap-1.5" style="color: var(--dm-text-muted);">
                      <i class="fas fa-globe text-[9px]" style="color: var(--dm-accent);"></i>
                      <span>Sources</span>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                      ${sources.map((s) => `
                        <a href="${esc(s.url)}" class="dawamu-source-chip" data-external-url="${esc(s.url)}" rel="noopener noreferrer" title="${esc(s.url)}">
                          <span class="truncate max-w-[190px]">${esc(s.title || s.url)}</span>
                          <i class="fas fa-arrow-up-right-from-square text-[8px] opacity-75"></i>
                        </a>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}
                <div class="flex items-center justify-between gap-3 pt-1" style="border-top: 1px solid var(--dm-border);">
                  <button type="button" class="dawamu-copy-btn dm-btn-ghost py-0.5 px-1.5 text-[10px]" data-idx="${idx}">
                    <i class="far fa-copy"></i> Copy
                  </button>
                  <span class="text-[10px] font-mono" style="color: var(--dm-text-muted);">${esc(msg.time)}</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}

        ${isLoading ? `
          <div class="flex items-start gap-3" id="dawamu-chat-loading">
            <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style="background: var(--dm-accent-muted); border: 1px solid var(--dm-accent-border); color: var(--dm-accent);">
              <i class="fas fa-circle-notch fa-spin text-xs"></i>
            </div>
            <div class="dm-card px-4 py-3 text-xs flex items-center gap-2" style="color: var(--dm-text-secondary);">
              <span>Dawamu AI is thinking…</span>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    listEl.querySelectorAll('.dawamu-retry-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prompt = btn.getAttribute('data-prompt');
        if (prompt) sendMessage(prompt);
      });
    });

    listEl.querySelectorAll('.dawamu-copy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        const m = messages[idx];
        if (m?.text && navigator.clipboard) {
          navigator.clipboard.writeText(m.text).catch(() => {});
          if (window.dawamuDialogs?.toast) window.dawamuDialogs.toast('Response copied', 'success');
        }
      });
    });

    listEl.querySelectorAll('.dawamu-copy-code-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.getAttribute('data-code') || '';
        if (code && navigator.clipboard) {
          navigator.clipboard.writeText(code).catch(() => {});
          if (window.dawamuDialogs?.toast) window.dawamuDialogs.toast('Code copied', 'success');
        }
      });
    });

    listEl.querySelectorAll('[data-external-url]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const url = link.getAttribute('data-external-url');
        if (url) openLinkInSafeBrowser(url);
      });
    });

    listEl.scrollTop = listEl.scrollHeight;
  }

  async function sendMessage(rawText) {
    const text = String(rawText || '').trim();
    if (!text || isLoading) return;

    // Capture active conversation context before appending current user message
    const conversationHistory = messages
      .filter((m) => !m.isError && m.text)
      .slice(-16)
      .map((m) => ({
        role: m.role === 'ai' ? 'assistant' : 'user',
        content: m.text
      }));

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    messages.push({ role: 'user', text, time: nowTime });
    saveHistory();

    isLoading = true;
    renderMessages();

    const res = await client.chat(text, conversationHistory, { useWeb: true });
    const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (res && res.ok) {
      isBackendOnline = true;
      messages.push({
        role: 'ai',
        text: res.reply || 'I could not generate a response for that message.',
        sources: res.usedLiveWeb ? (res.sources || []) : [],
        time: replyTime
      });
    } else {
      isBackendOnline = false;
      messages.push({
        role: 'ai',
        isError: true,
        originalPrompt: text,
        text: res?.error || 'The Dawamu AI server is currently unreachable. Please check your connection and try again.',
        time: replyTime
      });
    }

    isLoading = false;
    saveHistory();
    renderHeaderStatus();
    renderMessages();
    root.querySelector('#dawamu-chat-input')?.focus();
  }

  function renderShell() {
    root.innerHTML = `
      <!-- Header -->
      <header class="dm-app-header py-3">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style="background: var(--dm-accent-muted); border: 1px solid var(--dm-accent-border); color: var(--dm-accent);">
            <i class="fas fa-wand-magic-sparkles text-sm"></i>
          </div>
          <div>
            <h1 class="text-sm font-semibold tracking-tight" style="color: var(--dm-text);">Dawamu AI</h1>
            <p class="text-[11px]" style="color: var(--dm-text-secondary);">Conversational Assistant</p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button type="button" id="dawamu-chat-status-btn" class="dm-btn-secondary py-1.5 px-3 text-[11px]" title="Check Dawamu AI backend connection">
            <span class="w-2 h-2 rounded-full" style="background: var(--dm-warning);"></span>
            <span>Checking…</span>
          </button>
          <button type="button" id="dawamu-chat-clear" class="dm-btn-ghost py-1.5 px-2.5 text-xs ${messages.length === 0 ? 'hidden' : ''}" title="Start a new chat">
            <i class="fas fa-plus text-[10px]"></i> New Chat
          </button>
        </div>
      </header>

      <!-- Message History -->
      <main id="dawamu-chat-messages" class="flex-1 overflow-y-auto px-5 py-6 flex flex-col" style="background: var(--dm-bg);"></main>

      <!-- Message Composer -->
      <footer class="px-5 py-3.5 shrink-0" style="background: var(--dm-bg-deep); border-top: 1px solid var(--dm-border);">
        <form id="dawamu-chat-form" class="max-w-2xl mx-auto flex items-center gap-2.5">
          <input type="text" id="dawamu-chat-input" class="dm-input flex-1 py-2.5 px-4 text-xs" placeholder="Message Dawamu AI…" autocomplete="off">
          <button type="submit" id="dawamu-chat-send" class="dm-btn-primary px-4 py-2.5 text-xs shrink-0">
            <span>Send</span>
            <i class="fas fa-paper-plane text-[10px]"></i>
          </button>
        </form>
      </footer>
    `;

    root.querySelector('#dawamu-chat-status-btn')?.addEventListener('click', () => {
      refreshConnection(true);
    });

    root.querySelector('#dawamu-chat-clear')?.addEventListener('click', () => {
      messages = [];
      saveHistory();
      renderMessages();
      root.querySelector('#dawamu-chat-input')?.focus();
    });

    root.querySelector('#dawamu-chat-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = root.querySelector('#dawamu-chat-input');
      const val = input ? input.value.trim() : '';
      if (val && !isLoading) {
        input.value = '';
        sendMessage(val);
      }
    });

    renderMessages();
    refreshConnection(false);
  }

  root.__dawamuAppController = {
    loadFromOptions(opts = {}) {
      if (opts.prompt) {
        const input = root.querySelector('#dawamu-chat-input');
        if (input) {
          input.value = opts.prompt;
          input.focus();
        }
      }
    }
  };

  renderShell();
  if (options.prompt) {
    const input = root.querySelector('#dawamu-chat-input');
    if (input) input.value = options.prompt;
  }

  return root;
}
