import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Trash2, Cpu, HelpCircle, Terminal } from 'lucide-react';

export default function AssistantView({ backendUrl, apiToken, showNotification }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am the AI DBA Assistant planning layer. You can ask me general MongoDB questions or supply performance queries for analysis.',
      meta: { time: new Date().toLocaleTimeString(), tools: [] }
    }
  ]);
  const [input, setInput] = useState('');
  const [context, setContext] = useState('');
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMsg = {
      role: 'user',
      text: input,
      meta: { time: new Date().toLocaleTimeString() }
    };

    setMessages(prev => [...prev, userMsg]);
    const questionText = input;
    setInput('');
    setLoading(true);

    try {
      const response = await fetch(`${backendUrl}/api/v1/assistant/ask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Token': apiToken
        },
        body: JSON.stringify({
          question: questionText,
          context: context.trim()
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to contact assistant: ${response.statusText}`);
      }

      const result = await response.json();
      
      const assistantMsg = {
        role: 'assistant',
        text: result.answer,
        meta: {
          time: new Date().toLocaleTimeString(),
          tools: result.used_tools || [],
          notes: result.notes || []
        }
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (err) {
      console.error(err);
      showNotification(err.message, 'error');
      setMessages(prev => [...prev, {
        role: 'assistant',
        text: `Error connecting to assistant: ${err.message}`,
        meta: { time: new Date().toLocaleTimeString(), error: true }
      }]);
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = () => {
    if (window.confirm('Clear conversation history?')) {
      setMessages([
        {
          role: 'assistant',
          text: 'Conversation history cleared. Ask me anything!',
          meta: { time: new Date().toLocaleTimeString() }
        }
      ]);
    }
  };

  return (
    <div className="split-pane">
      
      {/* Left Pane - Context Controller */}
      <div className="split-left card" style={{ maxWidth: '350px' }}>
        <div className="card-title">
          <Terminal size={18} /> Chat Context
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Supply additional environment parameters or database schemas to tailor the DBA recommendations.
        </p>
        <div className="form-group" style={{ flex: 1 }}>
          <label className="form-label">Context Document / Logs</label>
          <textarea
            className="form-textarea"
            value={context}
            onChange={(e) => setContext(e.target.value)}
            style={{ height: '300px', fontSize: '0.8rem' }}
            placeholder={`e.g.
Collection size: 5GB
Average write Ops: 250/sec
Indexes: _id, status
Recent query: db.orders.find({ status: "pending" })`}
          />
        </div>
        <button className="btn btn-secondary" onClick={() => setContext('')} style={{ alignSelf: 'flex-start' }}>
          Reset Context
        </button>
      </div>

      {/* Right Pane - Conversation Chat Box */}
      <div className="split-right chat-container">
        
        {/* Chat Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.5rem', borderBottom: '2px solid var(--border-solid)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Bot size={20} className="header-icon" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>AI Advisor Terminal</h3>
          </div>
          <button className="btn btn-secondary btn-icon-only" onClick={clearHistory} title="Clear conversation">
            <Trash2 size={14} />
          </button>
        </div>

        {/* Chat History area */}
        <div className="chat-history">
          {messages.map((msg, index) => {
            const isUser = msg.role === 'user';
            return (
              <div 
                key={index} 
                className={`chat-message ${isUser ? 'chat-message-user' : 'chat-message-assistant'}`}
                style={{
                  alignSelf: isUser ? 'flex-end' : 'flex-start',
                  border: msg.meta?.error ? '2px solid var(--status-high-border)' : undefined,
                  backgroundColor: msg.meta?.error ? 'var(--status-high-bg)' : undefined
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.15rem' }}>
                  {isUser ? <User size={12} style={{ color: '#BCDCCB' }} /> : <Bot size={12} style={{ color: 'var(--primary-mint)' }} />}
                  <span className="chat-meta">{isUser ? 'DBA Operator' : 'AI Assistant'} - {msg.meta?.time}</span>
                </div>
                <div style={{ fontSize: '0.9rem', whiteSpace: 'pre-wrap', lineHeight: '1.5' }}>
                  {msg.text}
                </div>
                
                {/* Metas / Tools */}
                {!isUser && msg.meta?.tools && msg.meta.tools.length > 0 && (
                  <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                    {msg.meta.tools.map((t, idx) => (
                      <span key={idx} className="badge badge-low" style={{ fontSize: '0.6rem', padding: '0.05rem 0.3rem' }}>
                        <Cpu size={8} style={{ marginRight: '2px' }} /> {t}
                      </span>
                    ))}
                  </div>
                )}

                {/* Metas / Notes */}
                {!isUser && msg.meta?.notes && msg.meta.notes.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.5rem', borderTop: '1px solid var(--border-solid)', paddingTop: '0.35rem' }}>
                    {msg.meta.notes.map((n, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        <HelpCircle size={10} style={{ flexShrink: 0, marginTop: '2px' }} />
                        <span>{n}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="chat-message chat-message-assistant" style={{ alignSelf: 'flex-start' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div className="spinner" style={{ width: '12px', height: '12px', borderWidth: '2px' }}></div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Gemini is planning execution...</span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Form */}
        <form onSubmit={handleSend} className="chat-input-area">
          <input
            type="text"
            className="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question (e.g. 'How do I optimize a search query on the movies collection?')"
            disabled={loading}
          />
          <button type="submit" className="btn btn-primary" disabled={loading || !input.trim()}>
            <Send size={14} /> Send
          </button>
        </form>

      </div>

    </div>
  );
}
