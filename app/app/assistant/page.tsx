'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { sendMessage, createConversation, listConversations, deleteConversation } from '@/lib/ai/api';
import type { AiConversation, AiMessage } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, Trash2, Plus, MessageSquare, X } from 'lucide-react';

export default function AssistantPage() {
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    const data = await listConversations();
    setConversations(data);
    if (data.length && !activeId) {
      setActiveId(data[0].id);
    }
  };

  const loadMessages = useCallback(async (conversationId: string) => {
    const conv = conversations.find(c => c.id === conversationId);
    if (conv) {
      // The listConversations API can embed messages when requested
      // For now we'll rely on the embedded ai_messages from the API
      // But since we're calling listConversations without include=messages,
      // we need to fetch messages separately or use a different approach
    }
  }, [conversations]);

  useEffect(() => {
    if (activeId) loadMessages(activeId);
  }, [activeId, loadMessages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleNewConversation = async () => {
    const conv = await createConversation({ title: 'New conversation' });
    setConversations([conv, ...conversations]);
    setActiveId(conv.id);
    setMessages([]);
  };

  const handleSend = async () => {
    if (!input.trim() || !activeId || loading) return;
    
    const userMessage: AiMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: input,
      created_at: new Date().toISOString(),
      owner_id: '',
      conversation_id: activeId,
      model: null,
      prompt_tokens: null,
      completion_tokens: null,
    };
    
    setMessages(prev => [...prev, userMessage]);
    const currentInput = input;
    setInput('');
    setLoading(true);
    abortRef.current = new AbortController();

    try {
      const response = await sendMessage({
        conversationId: activeId,
        messages: [...messages, userMessage].map(m => ({ role: m.role, content: m.content })),
        stream: true,
        onChunk: (chunk: string) => {
          setMessages(prev => {
            let lastIdx = -1;
            for (let i = prev.length - 1; i >= 0; i--) {
              if (prev[i].id.startsWith('temp-') && prev[i].role === 'assistant') {
                lastIdx = i;
                break;
              }
            }
            if (lastIdx >= 0) {
              const next = [...prev];
              next[lastIdx] = { ...next[lastIdx], content: next[lastIdx].content + chunk };
              return next;
            }
            return [...prev, { id: `temp-${Date.now()}`, role: 'assistant', content: chunk, created_at: new Date().toISOString(), owner_id: '', conversation_id: activeId, model: null, prompt_tokens: null, completion_tokens: null }];
          });
        },
      });
      
      // Replace temp message with final
      setMessages(prev => {
        let lastIdx = -1;
        for (let i = prev.length - 1; i >= 0; i--) {
          if (prev[i].id.startsWith('temp-') && prev[i].role === 'assistant') {
            lastIdx = i;
            break;
          }
        }
        if (lastIdx >= 0) {
          const next = [...prev];
          next[lastIdx] = { ...next[lastIdx], id: response.messageId ?? `msg-${Date.now()}` };
          return next;
        }
        return prev;
      });
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { 
        id: `err-${Date.now()}`, 
        role: 'assistant', 
        content: 'Error: Failed to get response', 
        created_at: new Date().toISOString(),
        owner_id: '',
        conversation_id: activeId,
        model: null,
        prompt_tokens: null,
        completion_tokens: null,
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleDeleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteConversation(id);
    setConversations(prev => prev.filter(c => c.id !== id));
    if (activeId === id) {
      const next = conversations.find(c => c.id !== id);
      setActiveId(next?.id ?? null);
      if (!next) setMessages([]);
    }
  };

  const activeConversation = conversations.find(c => c.id === activeId);

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <aside className={`flex flex-col w-72 border-r transition-all duration-200 ${sidebarOpen ? 'block' : 'hidden'} lg:block`}>
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">Conversations</h2>
          <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(!sidebarOpen)} className="lg:hidden">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <ScrollArea className="flex-1 p-2">
          <div className="space-y-1">
            {conversations.map(conv => (
              <div
                key={conv.id}
                onClick={() => setActiveId(conv.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-md cursor-pointer transition-colors ${
                  activeId === conv.id ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
                }`}
              >
                <MessageSquare className="h-4 w-4 flex-shrink-0" />
                <span className="truncate flex-1">{conv.title || 'Untitled'}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="opacity-0 hover:opacity-100 transition-opacity"
                  onClick={e => handleDeleteConversation(conv.id, e)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </ScrollArea>
        <div className="p-2 border-t">
          <Button className="w-full" onClick={handleNewConversation}>
            <Plus className="h-4 w-4 mr-2" />
            New Chat
          </Button>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)} className="lg:hidden">
              <MessageSquare className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="font-medium">{activeConversation?.title || 'Select a conversation'}</h1>
              <p className="text-sm text-muted-foreground">messages</p>
            </div>
          </div>
        </header>

        <ScrollArea className="flex-1 p-4">
          <div className="max-w-3xl mx-auto space-y-6">
            {messages.length === 0 ? (
              <div className="text-center text-muted-foreground py-12">
                <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Start a conversation with the AI assistant</p>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`flex-1 max-w-[80%] ${msg.role === 'user' ? 'text-right' : ''}`}>
                    <div
                      className={`inline-block px-4 py-2 rounded-2xl ${
                        msg.role === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(msg.created_at).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        <div className="border-t p-4">
          <div className="max-w-3xl mx-auto flex gap-2">
            <Input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              disabled={loading || !activeId}
              className="flex-1"
            />
            <Button onClick={handleSend} disabled={loading || !input.trim() || !activeId}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquare className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}