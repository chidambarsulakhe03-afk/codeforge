import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import hljs from 'highlight.js/lib/core';
import python from 'highlight.js/lib/languages/python';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import java from 'highlight.js/lib/languages/java';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import sql from 'highlight.js/lib/languages/sql';
import json from 'highlight.js/lib/languages/json';
import bash from 'highlight.js/lib/languages/bash';
import go from 'highlight.js/lib/languages/go';
import rust from 'highlight.js/lib/languages/rust';
import {
  ArrowDown, Check, ChevronDown, Code2, Copy, Download,
  FileCode2, FileText, History, Menu, MessageSquare, Moon,
  MoreHorizontal, Plus, Search, Send, Settings2, Sparkles, Sun,
  Trash2, WandSparkles, X, Zap,
} from 'lucide-react';
import { apiRequest, streamChat } from './services/api';
import { loadConversations, saveConversations } from './services/localChatStore';

const LANGUAGES = ['Auto', 'Python', 'JavaScript', 'Java', 'C', 'C++', 'HTML', 'CSS', 'SQL'];
const ALLOWED_EXTENSIONS = /\.(txt|md|py|js|jsx|ts|tsx|java|c|h|cpp|hpp|html|css|sql|json|xml|yml|yaml|sh|go|rs)$/i;
hljs.registerLanguage('python', python);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('java', java);
hljs.registerLanguage('c', c);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('css', css);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('json', json);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('go', go);
hljs.registerLanguage('rust', rust);
const SUGGESTIONS = [
  { icon: Code2, title: 'Build something', prompt: 'Write a Python function to validate an email address. Include a few examples.' },
  { icon: WandSparkles, title: 'Fix a bug', prompt: 'Help me debug this code. I will paste the code and error below:' },
  { icon: Zap, title: 'Solve a challenge', prompt: 'Explain an efficient approach to solve the two-sum problem.' },
  { icon: FileCode2, title: 'Explain code', prompt: 'Explain this code step by step. I will paste it below:' },
];

function CodeBlock({ className, children, ...props }) {
  const [copied, setCopied] = useState(false);
  const code = String(children).replace(/\n$/, '');
  const language = /language-([\w+#-]+)/.exec(className || '')?.[1];
  const highlighted = language && hljs.getLanguage(language)
    ? hljs.highlight(code, { language }).value
    : hljs.highlightAuto(code).value;

  async function copy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="code-block">
      <div className="code-toolbar">
        <span>{language || 'code'}</span>
        <button className="icon-button code-copy" onClick={copy} aria-label="Copy code">
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre {...props}><code className={className} dangerouslySetInnerHTML={{ __html: highlighted }} /></pre>
    </div>
  );
}

function Markdown({ content }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        pre({ children }) {
          return <>{children}</>;
        },
        code({ className, children, ...props }) {
          return className
            ? <CodeBlock className={className} {...props}>{children}</CodeBlock>
            : <code className="inline-code" {...props}>{children}</code>;
        },
        a({ href, children, ...props }) {
          return <a href={href} target="_blank" rel="noreferrer" {...props}>{children}</a>;
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}

function BrandMark({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <div className="brand-icon"><Code2 size={compact ? 17 : 20} strokeWidth={2.2} /></div>
      <span>Code<span className="brand-accent">Forge</span></span>
    </div>
  );
}

function App() {
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [storageReady, setStorageReady] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState('Auto');
  const [attachments, setAttachments] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [search, setSearch] = useState('');
  const [theme, setTheme] = useState(() => localStorage.getItem('codeforge-theme') || 'dark');
  const [error, setError] = useState('');
  const [agent, setAgent] = useState('');
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [health, setHealth] = useState(null);
  const [menuId, setMenuId] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [renaming, setRenaming] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [languageMenu, setLanguageMenu] = useState(false);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const bottomRef = useRef(null);
  const conversationsRef = useRef([]);
  const activeIdRef = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('codeforge-theme', theme);
  }, [theme]);

  useEffect(() => {
    try {
      const saved = loadConversations().map((conversation) => ({
        ...conversation,
        messages: conversation.messages
          .filter((message) => !message.streaming)
          .map((message) => ({ ...message, streaming: false })),
      }));
      conversationsRef.current = saved;
      setConversations(saved);
      setStorageReady(true);
    } catch (storageError) {
      setError(`Could not load browser chat history: ${storageError.message}`);
    }
    apiRequest('/api/health').then(setHealth).catch(() => setHealth({ ollama: { available: false } }));
  }, []);

  function persistConversations(next) {
    saveConversations(next);
    conversationsRef.current = next;
    setConversations(next);
  }

  function persistMessages(conversationId, nextMessages, title, createdAt) {
    const updatedAt = new Date().toISOString();
    const existing = conversationsRef.current.find((item) => item.id === conversationId);
    const conversation = {
      ...existing,
      id: conversationId,
      title: title || existing?.title || 'New conversation',
      created_at: createdAt || existing?.created_at || updatedAt,
      updated_at: updatedAt,
      messages: nextMessages,
    };
    const next = [
      conversation,
      ...conversationsRef.current.filter((item) => item.id !== conversationId),
    ];
    persistConversations(next);
    if (activeIdRef.current === conversationId) setMessages(nextMessages);
    return conversation;
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: isSending ? 'smooth' : 'auto', block: 'end' });
  }, [messages, isSending]);

  useEffect(() => {
    function handleShortcut(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        startNewChat();
      }
    }
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  function openConversation(id) {
    const conversation = conversationsRef.current.find((item) => item.id === id);
    if (!conversation) {
      setError('That local conversation could not be found.');
      return;
    }
    activeIdRef.current = id;
    setActiveId(id);
    setMobileSidebar(false);
    setError('');
    setMessages(conversation.messages);
    const lastAgent = [...conversation.messages].reverse().find((message) => message.agent_type)?.agent_type;
    setAgent(lastAgent || '');
  }

  function startNewChat() {
    activeIdRef.current = null;
    setActiveId(null);
    setMessages([]);
    setAgent('');
    setError('');
    setMobileSidebar(false);
    inputRef.current?.focus();
  }

  async function sendMessage(text = input, options = {}) {
    const cleanText = text.trim();
    if ((!cleanText && attachments.length === 0) || isSending) return;
    if (!storageReady) {
      setError('Local chat storage is unavailable. Fix the browser storage issue and refresh CodeForge.');
      return;
    }
    const isRegeneration = Boolean(options.regenerate);
    setError('');
    setIsSending(true);
    let conversationId = activeId;
    let currentMessages = messages;
    let title;
    let createdAt;
    let assistantMessage;
    let attemptedMessages = currentMessages;
    try {
      if (!conversationId) {
        conversationId = crypto.randomUUID();
        createdAt = new Date().toISOString();
        title = (cleanText || 'Review attached files').replace(/\s+/g, ' ').slice(0, 56);
        activeIdRef.current = conversationId;
        setActiveId(conversationId);
        currentMessages = [];
      } else {
        const existing = conversationsRef.current.find((item) => item.id === conversationId);
        title = existing?.title || 'New conversation';
        createdAt = existing?.created_at;
      }
      const lastUserMessage = isRegeneration
        ? [...currentMessages].reverse().find((item) => item.role === 'user')
        : null;
      if (isRegeneration && !lastUserMessage) {
        throw new Error('There is no previous user message to regenerate.');
      }
      const attachedFiles = isRegeneration ? [] : attachments;
      const sentText = cleanText || 'Please review the attached file.';
      const attachmentText = attachedFiles.length
        ? `\n\nAttached file contents:\n${attachedFiles.map((file) => `--- ${file.name} ---\n${file.content}`).join('\n\n')}`
        : '';
      const userMessage = {
        id: crypto.randomUUID(),
        conversation_id: conversationId,
        role: 'user',
        content: isRegeneration ? lastUserMessage.content : `${sentText}${attachmentText}`,
        created_at: new Date().toISOString(),
      };
      assistantMessage = {
        id: crypto.randomUUID(),
        conversation_id: conversationId,
        role: 'assistant',
        content: '',
        agent_type: null,
        streaming: true,
        created_at: new Date().toISOString(),
      };
      const previousAssistant = isRegeneration
        ? [...currentMessages].reverse().find((item) => item.role === 'assistant')
        : null;
      const nextMessages = isRegeneration
        ? [...currentMessages.filter((item) => item.id !== previousAssistant?.id), assistantMessage]
        : [...currentMessages, userMessage, assistantMessage];
      attemptedMessages = nextMessages;
      persistMessages(conversationId, nextMessages, title, createdAt);
      if (!isRegeneration) {
        setInput('');
        if (inputRef.current) inputRef.current.style.height = 'auto';
      }
      const contextMessages = isRegeneration
        ? currentMessages.slice(0, currentMessages.indexOf(lastUserMessage))
        : currentMessages;
      const context = contextMessages.slice(-20).map(({ role, content }) => ({ role, content }));
      const completion = await streamChat({
        body: {
          message: isRegeneration ? lastUserMessage.content : sentText,
          language,
          attachments: attachedFiles,
          context,
        },
        onToken(chunk) {
          assistantMessage.content += chunk;
          if (activeIdRef.current === conversationId) {
            setMessages((existing) => existing.map((item) => item.id === assistantMessage.id
              ? { ...item, content: assistantMessage.content }
              : item));
          }
        },
      });
      setAgent(completion.agentType);
      const completedMessages = nextMessages.map((item) => item.id === assistantMessage.id
        ? { ...item, content: assistantMessage.content, agent_type: completion.agentType, streaming: false }
        : item);
      persistMessages(conversationId, completedMessages, title, createdAt);
      if (!isRegeneration) setAttachments([]);
    } catch (requestError) {
      if (!isRegeneration) setInput(cleanText);
      let errorMessage = requestError.message;
      if (conversationId) {
        try {
          const restoredMessages = isRegeneration
            ? currentMessages
            : attemptedMessages.filter((item) => item.id !== assistantMessage?.id);
          persistMessages(conversationId, restoredMessages, title, createdAt);
        } catch (storageError) {
          errorMessage = `${requestError.message} Could not save chat history: ${storageError.message}`;
        }
      }
      setError(errorMessage);
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  }

  async function regenerate() {
    if (isSending) return;
    const lastUser = [...messages].reverse().find((message) => message.role === 'user');
    if (!lastUser) return;
    await sendMessage(lastUser.content, { regenerate: true });
  }

  async function handleFiles(event) {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    const accepted = [];
    for (const file of selected.slice(0, 5 - attachments.length)) {
      if (!ALLOWED_EXTENSIONS.test(file.name)) {
        setError(`${file.name}: unsupported file type.`);
        continue;
      }
      if (file.size > 50000) {
        setError(`${file.name}: files must be smaller than 50 KB.`);
        continue;
      }
      accepted.push({ name: file.name, content: await file.text() });
    }
    setAttachments((existing) => [...existing, ...accepted].slice(0, 5));
  }

  async function renameConversation(id) {
    const title = renameValue.trim();
    if (!title) return;
    try {
      const conversation = conversationsRef.current.find((item) => item.id === id);
      if (!conversation) throw new Error('That local conversation could not be found.');
      persistConversations(conversationsRef.current.map((item) => item.id === id ? { ...item, title } : item));
      setRenaming(null);
      setMenuId(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteConversation(id) {
    if (!window.confirm('Delete this conversation and all its messages? This cannot be undone.')) return;
    try {
      persistConversations(conversationsRef.current.filter((item) => item.id !== id));
      if (activeId === id) startNewChat();
      setMenuId(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function exportChat() {
    if (!messages.length) return;
    const markdown = messages.map((message) => `## ${message.role === 'user' ? 'You' : 'CodeForge'}\n\n${message.content}`).join('\n\n---\n\n');
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${activeConversation?.title || 'codeforge-chat'}.md`.replace(/[<>:"/\\|?*]+/g, '-');
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const filteredConversations = useMemo(() => conversations.filter((conversation) =>
    conversation.title.toLowerCase().includes(search.toLowerCase().trim())), [conversations, search]);
  const activeConversation = conversations.find((conversation) => conversation.id === activeId);
  const profileName = 'Guest';
  const ollamaReady = Boolean(health?.ollama?.available && health.ollama.modelAvailable);
  const isEmpty = messages.length === 0;

  return (
    <div className="app-shell">
      {mobileSidebar && <button className="sidebar-backdrop" onClick={() => setMobileSidebar(false)} aria-label="Close menu" />}
      <aside className={`sidebar ${mobileSidebar ? 'sidebar-open' : ''}`}>
        <div className="sidebar-top">
          <BrandMark />
          <button className="icon-button mobile-close" onClick={() => setMobileSidebar(false)} aria-label="Close sidebar"><X size={18} /></button>
        </div>
        <button className="new-chat-button" onClick={startNewChat}>
          <Plus size={17} /> <span>New chat</span>          <kbd>Ctrl K</kbd>
        </button>
        <div className="sidebar-section-label"><span>Workspace</span></div>
        <div className="sidebar-search">
          <Search size={15} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" aria-label="Search conversations" />
          {search && <button className="search-clear" onClick={() => setSearch('')} aria-label="Clear search"><X size={13} /></button>}
        </div>
        <div className="history-heading"><History size={14} /><span>Recent</span></div>
        <nav className="conversation-list" aria-label="Recent conversations">
          {filteredConversations.map((conversation) => (
            <div className={`conversation-row ${activeId === conversation.id ? 'conversation-active' : ''}`} key={conversation.id}>
              {renaming === conversation.id ? (
                <form className="rename-form" onSubmit={(event) => { event.preventDefault(); renameConversation(conversation.id); }}>
                  <input value={renameValue} onChange={(event) => setRenameValue(event.target.value)} autoFocus maxLength={120} />
                  <button type="submit" aria-label="Save name"><Check size={14} /></button>
                </form>
              ) : (
                <>
                  <button className="conversation-select" onClick={() => openConversation(conversation.id)}>
                    <MessageSquare size={15} />
                    <span>{conversation.title}</span>
                  </button>
                  <button className="icon-button conversation-menu-trigger" onClick={() => setMenuId(menuId === conversation.id ? null : conversation.id)} aria-label="Conversation actions"><MoreHorizontal size={17} /></button>
                  {menuId === conversation.id && (
                    <div className="conversation-menu">
                      <button onClick={() => { setRenameValue(conversation.title); setRenaming(conversation.id); setMenuId(null); }}><Settings2 size={14} /> Rename</button>
                      <button className="danger-action" onClick={() => deleteConversation(conversation.id)}><Trash2 size={14} /> Delete</button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
          {filteredConversations.length === 0 && (
            <p className="history-empty">{search ? 'No matching conversations' : 'Your conversations will appear here'}</p>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className={`model-status ${ollamaReady ? '' : 'model-offline'}`}>
            <span className="status-dot" />
            <div><strong>{ollamaReady ? health.ollama.model : health?.ollama?.available ? 'Model not installed' : 'Ollama offline'}</strong><small>{ollamaReady ? 'Local model' : 'Open settings for setup'}</small></div>
            <ChevronDown size={14} />
          </div>
          <button className="settings-button" onClick={() => setSettingsOpen(true)}><Settings2 size={15} /><span>Settings</span></button>
          <div className="profile-row">
            <div className="avatar">{profileName.slice(0, 1).toUpperCase()}</div>
            <div className="profile-name"><strong>{profileName}</strong><small>Local guest</small></div>
          </div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setMobileSidebar(true)} aria-label="Open menu"><Menu size={19} /></button>
            <div className="workspace-title">
              <span>{activeConversation?.title || 'New conversation'}</span>
              <span className="topbar-divider">/</span>
              <span className="agent-label">{agent ? agent.replaceAll('_', ' ') : 'AI workspace'}</span>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="connection-indicator" title={ollamaReady ? 'Ollama model ready' : 'Ollama or configured model unavailable'}>
                <span className={`status-dot ${ollamaReady ? '' : 'status-dot-off'}`} />
                <span>{ollamaReady ? 'Connected' : 'Offline'}</span>
            </div>
            {messages.length > 0 && <button className="icon-button export-button" onClick={exportChat} aria-label="Export chat" title="Export chat"><Download size={17} /></button>}
            <button className="icon-button theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} title="Toggle theme">
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        <div className={`chat-scroll ${isEmpty ? 'chat-scroll-empty' : ''}`}>
          {error && (
            <div className="global-notice error-notice"><span>{error}</span><button className="icon-button" onClick={() => setError('')} aria-label="Dismiss error"><X size={15} /></button></div>
          )}
          {!ollamaReady && !isEmpty && (
            <div className="ollama-warning"><Zap size={15} /><span>{health?.ollama?.available ? 'The configured model is not installed. Run' : 'Ollama is not connected. Start Ollama, then run'} <code>ollama pull {health?.ollama?.model || 'qwen2.5-coder:3b'}</code> and retry.</span></div>
          )}
          {isEmpty ? (
            <section className="welcome">
              <div className="welcome-icon"><Sparkles size={24} /></div>
              <p className="eyebrow">Your AI coding partner</p>
              <h1>What are we<br /><span>building today?</span></h1>
              <p className="welcome-copy">From first draft to final fix, get thoughtful help at every step.</p>
              <div className="suggestion-grid">
                {SUGGESTIONS.map(({ icon: Icon, title, prompt }) => (
                  <button className="suggestion-card" key={title} onClick={() => { setInput(prompt); inputRef.current?.focus(); }}>
                    <div className="suggestion-icon"><Icon size={17} /></div>
                    <span>{title}</span>
                    <ArrowDown className="suggestion-arrow" size={14} />
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <section className="messages">
              {messages.map((message) => (
                <article className={`message message-${message.role}`} key={message.id}>
                  <div className={`message-avatar ${message.role === 'assistant' ? 'assistant-avatar' : ''}`}>
                    {message.role === 'user' ? profileName.slice(0, 1).toUpperCase() : <Code2 size={16} />}
                  </div>
                  <div className="message-content">
                    <div className="message-meta">
                      <strong>{message.role === 'user' ? profileName : 'CodeForge'}</strong>
                      {message.role === 'assistant' && message.agent_type && <span className="agent-chip">{message.agent_type.replaceAll('_', ' ')}</span>}
                      {message.streaming && <span className="typing-indicator"><i /><i /><i /></span>}
                    </div>
                    <div className="markdown-body">
                      {message.content ? <Markdown content={message.content} /> : message.streaming ? <span className="thinking-label">Thinking through your request…</span> : null}
                    </div>
                  </div>
                </article>
              ))}
              <div ref={bottomRef} />
            </section>
          )}
        </div>

        <div className="composer-wrap">
          {attachments.length > 0 && (
            <div className="attachment-list">
              {attachments.map((file, index) => (
                <div className="attachment-chip" key={`${file.name}-${index}`}><FileText size={14} /><span>{file.name}</span><button onClick={() => setAttachments((existing) => existing.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove ${file.name}`}><X size={13} /></button></div>
              ))}
            </div>
          )}
          <div className="composer">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                event.target.style.height = 'auto';
                event.target.style.height = `${Math.min(event.target.scrollHeight, 175)}px`;
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Ask CodeForge anything…"
              rows={1}
              disabled={isSending || !storageReady}
              aria-label="Message CodeForge"
            />
            <div className="composer-toolbar">
              <div className="composer-tools">
                <button className="composer-tool" onClick={() => fileRef.current?.click()} title="Attach code or text files" aria-label="Attach files"><Plus size={17} /></button>
                <input ref={fileRef} type="file" multiple accept=".txt,.md,.py,.js,.jsx,.ts,.tsx,.java,.c,.h,.cpp,.hpp,.html,.css,.sql,.json,.xml,.yml,.yaml,.sh,.go,.rs" hidden onChange={handleFiles} />
                <div className="language-picker">
                  <button className="language-trigger" onClick={() => setLanguageMenu(!languageMenu)}><Code2 size={14} /><span>{language}</span><ChevronDown size={13} /></button>
                  {languageMenu && (
                    <div className="language-menu">
                      {LANGUAGES.map((item) => <button key={item} className={language === item ? 'language-selected' : ''} onClick={() => { setLanguage(item); setLanguageMenu(false); }}>{item}{language === item && <Check size={13} />}</button>)}
                    </div>
                  )}
                </div>
                <span className="composer-hint">Shift + Enter for a new line</span>
              </div>
              <button className={`send-button ${isSending ? 'send-loading' : ''}`} onClick={() => isSending ? null : sendMessage()} disabled={isSending || !storageReady || (!input.trim() && attachments.length === 0)} aria-label={isSending ? 'Generating response' : 'Send message'}>
                {isSending ? <span className="spinner" /> : <Send size={16} />}
              </button>
            </div>
          </div>
          <p className="disclaimer">
            {agent && messages.length > 0 && !isSending && messages[messages.length - 1]?.role === 'assistant' && (
              <button className="regenerate-button" onClick={regenerate}><WandSparkles size={13} /> Regenerate response <span>·</span></button>
            )}
            CodeForge can make mistakes. Review generated code before using it.
          </p>
        </div>
      </main>
      {settingsOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSettingsOpen(false); }}>
          <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
            <div className="settings-heading">
              <div><p className="eyebrow">Workspace preferences</p><h2 id="settings-title">Settings</h2></div>
              <button className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="Close settings"><X size={17} /></button>
            </div>
            <div className="settings-row">
              <div><strong>Chat storage</strong><small>Saved on this browser only</small></div>
              <span className="settings-status settings-status-ready"><i />Local</span>
            </div>
            <p className="identity-note settings-identity-note">Clearing browser data removes local conversations. They are not synced to Supabase or other devices.</p>
            <div className="settings-row">
              <div><strong>Appearance</strong><small>Choose the look of your workspace</small></div>
              <button className="secondary-button settings-theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}{theme === 'dark' ? 'Light' : 'Dark'}
              </button>
            </div>
            <div className="settings-row">
              <div><strong>Ollama runtime</strong><small>{ollamaReady ? 'Connected and ready' : 'Not ready'}</small></div>
              <span className={`settings-status ${ollamaReady ? 'settings-status-ready' : ''}`}><i />{ollamaReady ? 'Ready' : 'Offline'}</span>
            </div>
            <div className="settings-model">
              <span>Model</span><code>{health?.ollama?.model || 'qwen2.5-coder:3b'}</code>
            </div>
            {!ollamaReady && (
              <div className="settings-help">
                <p>{health?.ollama?.available ? 'The Ollama service is reachable, but this model is not installed.' : 'Install Ollama for Windows and make sure its service is running.'}</p>
                <code>ollama pull {health?.ollama?.model || 'qwen2.5-coder:3b'}</code>
              </div>
            )}
            <button className="secondary-button refresh-health" onClick={() => apiRequest('/api/health').then(setHealth).catch((requestError) => setError(requestError.message))}>
              <Zap size={14} /> Recheck connection
            </button>
            <p className="settings-footnote">To change the Ollama model or endpoint, edit <code>OLLAMA_MODEL</code> or <code>OLLAMA_BASE_URL</code> in <code>D:\codeforge\.env</code>, then restart the API.</p>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
