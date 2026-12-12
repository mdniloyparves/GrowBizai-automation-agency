import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Check,
  Copy,
  FileText,
  Lock,
  MessageSquarePlus,
  PanelLeft,
  PanelRight,
  Pencil,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DEFAULT_PUBLIC_ASSISTANTS } from '../data/catalogDefaults';
import { useAuth } from '../context/AuthContext';
import {
  addAssistantKnowledge,
  createAssistantChat,
  deleteAssistant,
  deleteAssistantChat,
  deleteAssistantKnowledge,
  ensureAssistantExistsForChat,
  fetchAssistantKnowledge,
  fetchAssistants,
  fetchChatMessages,
  fetchUserAssistantChats,
  getOrCreateUserAIQuota,
  incrementUserAIQuotaUsage,
  saveAssistant,
  saveChatMessage,
  updateAssistantChatMeta,
} from '../services/firestoreService';
import {
  SCHEMA_LIMITS,
  type Assistant,
  type AssistantChat,
  type AssistantKnowledge,
  type AssistantMessage,
  type UserAIQuota,
} from '../types/domain';

export function AiAssistantPage() {
  const { profile, isAdmin } = useAuth();

  const [publicTemplates, setPublicTemplates] = useState<Assistant[]>(DEFAULT_PUBLIC_ASSISTANTS);
  const [customAssistants, setCustomAssistants] = useState<Assistant[]>([]);
  const [chats, setChats] = useState<AssistantChat[]>([]);
  const [activeAssistant, setActiveAssistant] = useState<Assistant>(DEFAULT_PUBLIC_ASSISTANTS[0]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [knowledgeItems, setKnowledgeItems] = useState<AssistantKnowledge[]>([]);
  const [quota, setQuota] = useState<UserAIQuota | null>(null);

  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [promptInput, setPromptInput] = useState('');
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null);

  // Mobile/Responsive sidebars
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  // Right panel: custom instructions & knowledge input
  const [instructionsDraft, setInstructionsDraft] = useState('');
  const [savingInstructions, setSavingInstructions] = useState(false);
  const [knowTitle, setKnowTitle] = useState('');
  const [knowText, setKnowText] = useState('');
  const [savingKnowledge, setSavingKnowledge] = useState(false);

  // Create / Edit custom assistant modal
  const [assistantModalOpen, setAssistantModalOpen] = useState(false);
  const [editingAssistantId, setEditingAssistantId] = useState<string | null>(null);
  const [assistantForm, setAssistantForm] = useState({
    name: '',
    role_title: '',
    system_prompt: '',
    welcome_message: '',
  });
  const [savingAssistant, setSavingAssistant] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const loadWorkspace = useCallback(async () => {
    if (!profile) return;
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const [asstRes, chatList, userQuota] = await Promise.all([
        fetchAssistants(profile.uid),
        fetchUserAssistantChats(profile.uid),
        getOrCreateUserAIQuota(profile),
      ]);
      setPublicTemplates(asstRes.publicTemplates);
      setCustomAssistants(asstRes.customAssistants);
      setChats(chatList);
      setQuota(userQuota);

      const allAvailable = [...asstRes.customAssistants, ...asstRes.publicTemplates];
      if (allAvailable.length > 0) {
        setActiveAssistant((prev) => {
          const matched = allAvailable.find((a) => a.id === prev.id);
          return matched ?? asstRes.publicTemplates[0] ?? allAvailable[0];
        });
      }
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to initialize AI Assistant workspace.',
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, [profile]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (!profile) return;
    const syncQuota = () => {
      void getOrCreateUserAIQuota(profile)
        .then((fresh) => setQuota(fresh))
        .catch(() => {
          // ignore background focus sync errors
        });
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncQuota();
    };
    window.addEventListener('focus', syncQuota);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', syncQuota);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [profile]);

  const loadKnowledgeForAssistant = useCallback(
    async (assistantId: string) => {
      if (!profile) return;
      try {
        const docs = await fetchAssistantKnowledge(assistantId, profile.uid, isAdmin);
        setKnowledgeItems(docs);
      } catch {
        setKnowledgeItems([]);
      }
    },
    [profile, isAdmin],
  );

  useEffect(() => {
    setInstructionsDraft(activeAssistant.system_prompt);
    void loadKnowledgeForAssistant(activeAssistant.id);
  }, [activeAssistant, loadKnowledgeForAssistant]);

  const selectChatThread = async (chat: AssistantChat) => {
    if (!profile) return;
    setActiveChatId(chat.id);
    setLoadingMessages(true);
    setWorkspaceError(null);

    const allAssistants = [...customAssistants, ...publicTemplates];
    const matchedAssistant = allAssistants.find((a) => a.id === chat.assistant_id);
    if (matchedAssistant) {
      setActiveAssistant(matchedAssistant);
    }

    try {
      const chatMsgs = await fetchChatMessages(chat.id, profile.uid);
      setMessages(chatMsgs);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to load chat history.');
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleSelectAssistant = (assistant: Assistant) => {
    setActiveAssistant(assistant);
    setActiveChatId(null);
    setMessages([]);
    setStreamingText('');
    setWorkspaceError(null);
  };

  const handleNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
    setStreamingText('');
    setWorkspaceError(null);
  };

  const handleDeleteChat = async (chatId: string) => {
    if (!profile) return;
    try {
      await deleteAssistantChat(chatId, profile.uid);
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (activeChatId === chatId) {
        setActiveChatId(null);
        setMessages([]);
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to delete conversation.');
    }
  };

  const openNewCustomAssistant = () => {
    setEditingAssistantId(null);
    setAssistantForm({
      name: '',
      role_title: 'Personal AI Strategist',
      system_prompt:
        'You are my dedicated GrowBizAI personal assistant. Give direct, actionable recommendations tailored to my business goals.',
      welcome_message: 'Ready to collaborate! What are we working on today?',
    });
    setAssistantModalOpen(true);
  };

  const openEditCustomAssistant = (asst: Assistant) => {
    setEditingAssistantId(asst.id);
    setAssistantForm({
      name: asst.name,
      role_title: asst.role_title,
      system_prompt: asst.system_prompt,
      welcome_message: asst.welcome_message,
    });
    setAssistantModalOpen(true);
  };

  const handleCloneTemplateToCustom = async (source: Assistant): Promise<Assistant | null> => {
    if (!profile) return null;
    try {
      const cloned = await saveAssistant(
        {
          name: `${source.name} (Custom)`,
          role_title: source.role_title,
          system_prompt: source.system_prompt,
          welcome_message: source.welcome_message,
          is_public_template: false,
        },
        profile.uid,
        false,
        false,
      );
      setCustomAssistants((prev) => [cloned, ...prev]);
      setActiveAssistant(cloned);
      setActiveChatId(null);
      setMessages([]);
      setWorkspaceNotice(`Created customizable copy "${cloned.name}".`);
      return cloned;
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to clone template.');
      return null;
    }
  };

  const handleSaveCustomAssistant = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingAssistant(true);
    setWorkspaceError(null);
    try {
      const saved = await saveAssistant(
        {
          id: editingAssistantId ?? undefined,
          name: assistantForm.name,
          role_title: assistantForm.role_title,
          system_prompt: assistantForm.system_prompt,
          welcome_message: assistantForm.welcome_message,
          is_public_template: false,
        },
        profile.uid,
        Boolean(editingAssistantId),
        false,
      );
      setCustomAssistants((prev) =>
        editingAssistantId
          ? prev.map((a) => (a.id === saved.id ? saved : a))
          : [saved, ...prev],
      );
      setActiveAssistant(saved);
      setAssistantModalOpen(false);
      setWorkspaceNotice(`Saved custom assistant "${saved.name}".`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to save custom assistant.');
    } finally {
      setSavingAssistant(false);
    }
  };

  const handleDeleteCustomAssistant = async (asst: Assistant) => {
    try {
      await deleteAssistant(asst.id);
      setCustomAssistants((prev) => prev.filter((a) => a.id !== asst.id));
      if (activeAssistant.id === asst.id) {
        const fallback = publicTemplates[0] ?? DEFAULT_PUBLIC_ASSISTANTS[0];
        setActiveAssistant(fallback);
        setActiveChatId(null);
        setMessages([]);
      }
      setWorkspaceNotice(`Deleted assistant "${asst.name}".`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to delete assistant.');
    }
  };

  const canEditActiveInstructions =
    Boolean(profile) &&
    ((!activeAssistant.is_public_template && activeAssistant.user_id === profile?.uid) || isAdmin);

  const handleSaveInstructions = async () => {
    if (!profile || !canEditActiveInstructions) return;
    setSavingInstructions(true);
    setWorkspaceError(null);
    try {
      const ensured = await ensureAssistantExistsForChat(activeAssistant, profile.uid, isAdmin);
      const updated = await saveAssistant(
        {
          id: ensured.id,
          name: ensured.name,
          role_title: ensured.role_title,
          system_prompt: instructionsDraft,
          welcome_message: ensured.welcome_message,
          is_public_template: ensured.is_public_template,
        },
        profile.uid,
        true,
        isAdmin,
      );
      setActiveAssistant(updated);
      if (updated.is_public_template) {
        setPublicTemplates((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      } else {
        setCustomAssistants((prev) =>
          prev.some((a) => a.id === updated.id)
            ? prev.map((a) => (a.id === updated.id ? updated : a))
            : [updated, ...prev],
        );
      }
      setWorkspaceNotice('Custom instructions saved.');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to update instructions.');
    } finally {
      setSavingInstructions(false);
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setKnowTitle(file.name.slice(0, SCHEMA_LIMITS.KNOWLEDGE_TITLE_MAX));
      setKnowText(text.slice(0, SCHEMA_LIMITS.KNOWLEDGE_CONTENT_MAX));
      setWorkspaceNotice(`Loaded "${file.name}". Review and click Add to Knowledge Base.`);
    } catch {
      setWorkspaceError('Could not read selected file. Use UTF-8 .txt, .md, .csv, or .json files.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddKnowledge = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (!knowTitle.trim() || !knowText.trim()) return;

    setSavingKnowledge(true);
    setWorkspaceError(null);
    try {
      let targetAssistant = activeAssistant;
      if (targetAssistant.is_public_template && !isAdmin) {
        const cloned = await handleCloneTemplateToCustom(targetAssistant);
        if (!cloned) return;
        targetAssistant = cloned;
      } else {
        targetAssistant = await ensureAssistantExistsForChat(targetAssistant, profile.uid, isAdmin);
        setActiveAssistant(targetAssistant);
      }

      const created = await addAssistantKnowledge({
        assistant_id: targetAssistant.id,
        user_id: profile.uid,
        is_public: isAdmin && targetAssistant.is_public_template,
        title: knowTitle.trim(),
        content_text: knowText.trim(),
      });
      setKnowledgeItems((prev) => [created, ...prev]);
      setKnowTitle('');
      setKnowText('');
      setWorkspaceNotice(`Added "${created.title}" to Knowledge Base.`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to save knowledge item.');
    } finally {
      setSavingKnowledge(false);
    }
  };

  const handleDeleteKnowledge = async (item: AssistantKnowledge) => {
    try {
      await deleteAssistantKnowledge(item.id);
      setKnowledgeItems((prev) => prev.filter((k) => k.id !== item.id));
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to delete knowledge item.');
    }
  };

  const quotaBlockedReason = useMemo(() => {
    if (!quota) return null;
    if (!quota.is_enabled) {
      return 'AI Assistant access has been paused for your account by the workspace administrator.';
    }
    if (quota.messages_used >= quota.monthly_limit) {
      return `You have reached your monthly ${quota.plan_tier} tier limit (${quota.messages_used} / ${quota.monthly_limit} messages).`;
    }
    return null;
  }, [quota]);

  const knowledgeContextString = useMemo(() => {
    if (knowledgeItems.length === 0) return '';
    return knowledgeItems
      .map((k, idx) => `[Document ${idx + 1}: ${k.title}]\n${k.content_text}`)
      .join('\n\n---\n\n')
      .slice(0, 32000);
  }, [knowledgeItems]);

  const handleSendMessage = async (overridePrompt?: string) => {
    if (!profile || isStreaming) return;
    const text = (overridePrompt ?? promptInput).trim();
    if (!text) return;

    // 1. Always fetch latest UserAIQuota before sending so Admin quota/access updates sync immediately
    const currentQuota = await getOrCreateUserAIQuota(profile);
    setQuota(currentQuota);

    if (!currentQuota.is_enabled || currentQuota.messages_used >= currentQuota.monthly_limit) {
      setWorkspaceError(
        !currentQuota.is_enabled
          ? 'AI Assistant access is disabled for this account. Please contact GrowBizAI support.'
          : `Monthly message quota reached (${currentQuota.messages_used}/${currentQuota.monthly_limit}). Upgrade your plan or contact GrowBizAI.`,
      );
      return;
    }

    setWorkspaceError(null);
    setPromptInput('');
    setIsStreaming(true);
    setStreamingText('');

    try {
      // 2. Ensure assistant record is persisted in Firestore
      const persistedAssistant = await ensureAssistantExistsForChat(
        activeAssistant,
        profile.uid,
        isAdmin,
      );
      if (persistedAssistant.id !== activeAssistant.id) {
        setActiveAssistant(persistedAssistant);
        if (!persistedAssistant.is_public_template) {
          setCustomAssistants((prev) =>
            prev.some((a) => a.id === persistedAssistant.id)
              ? prev
              : [persistedAssistant, ...prev],
          );
        }
      }

      // 3. Create or reuse AssistantChat
      let currentChatId = activeChatId;
      const derivedTitle = text.slice(0, 60) + (text.length > 60 ? '...' : '');
      if (!currentChatId) {
        const createdChat = await createAssistantChat({
          user_id: profile.uid,
          assistant_id: persistedAssistant.id,
          assistant_name: persistedAssistant.name,
          title: derivedTitle,
        });
        currentChatId = createdChat.id;
        setActiveChatId(createdChat.id);
        setChats((prev) => [createdChat, ...prev]);
      }

      // 4. Persist user message
      const savedUserMsg = await saveChatMessage({
        chat_id: currentChatId,
        user_id: profile.uid,
        sender: 'user',
        text,
      });

      const nextHistory = [...messages, savedUserMsg];
      setMessages(nextHistory);

      // 5. Call server-side Gemini streaming endpoint
      const response = await fetch('/api/ai-assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assistantName: persistedAssistant.name,
          roleTitle: persistedAssistant.role_title,
          systemPrompt: canEditActiveInstructions
            ? instructionsDraft
            : persistedAssistant.system_prompt,
          knowledgeContext: knowledgeContextString,
          messages: nextHistory.map((m) => ({
            sender: m.sender,
            text: m.text,
          })),
        }),
      });

      if (!response.ok || !response.body) {
        let errorMessage = 'AI streaming request failed.';
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson?.error) errorMessage = errJson.error;
        } catch {
          // ignore JSON parse error
        }
        throw new Error(errorMessage);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const event of events) {
          const dataLine = event
            .split('\n')
            .find((line) => line.startsWith('data:'));
          if (!dataLine) continue;
          const jsonStr = dataLine.slice(5).trim();
          if (!jsonStr) continue;
          const parsed = JSON.parse(jsonStr) as {
            text?: string;
            done?: boolean;
            error?: string;
          };
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.text) {
            accumulated += parsed.text;
            setStreamingText(accumulated);
          }
        }
      }

      const finalAiText = accumulated.trim() || 'I could not generate a response for that prompt.';

      // 6. Save AI reply, update chat metadata, and increment quota
      const savedAiMsg = await saveChatMessage({
        chat_id: currentChatId,
        user_id: profile.uid,
        sender: 'ai',
        text: finalAiText,
      });

      setMessages((prev) => [...prev, savedAiMsg]);
      setStreamingText('');

      const updatedQuota = await incrementUserAIQuotaUsage(
        profile.uid,
        profile.email,
        profile.displayName,
      );
      setQuota(updatedQuota);

      await updateAssistantChatMeta(currentChatId, {
        assistant_name: persistedAssistant.name,
      });
      setChats((prev) =>
        prev
          .map((c) => (c.id === currentChatId ? { ...c, updated_at: new Date() } : c))
          .sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime()),
      );
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to complete AI response.');
    } finally {
      setIsStreaming(false);
    }
  };

  const quotaPct =
    quota && quota.monthly_limit > 0
      ? Math.min(100, Math.round((quota.messages_used / quota.monthly_limit) * 100))
      : 100;

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6">
      {/* Top Workspace Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-4 border-b border-[#10B981]/20">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setLeftOpen((p) => !p)}
            aria-label="Toggle assistants and chat history sidebar"
            className="p-2 rounded-lg border border-slate-800 bg-[#091229] text-[#10B981] hover:border-[#FBBF24]/50 hover:text-[#FBBF24] transition-colors"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FBBF24]" />
              <h1 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight">
                GrowBizAI <span className="text-[#10B981]">Assistant Workspace</span>
              </h1>
            </div>
            <p className="text-xs text-[#94A3B8]">
              Switch between curated agency templates, custom assistants, and private knowledge bases.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {quota && (
            <div className="hidden sm:flex items-center gap-3 px-3.5 py-1.5 rounded-lg bg-[#091229] border border-[#10B981]/25 text-xs">
              <span className="font-semibold text-[#FBBF24]">{quota.plan_tier}</span>
              <span className="text-slate-600">|</span>
              <span className="font-mono tabular-nums text-white">
                {quota.messages_used} / {quota.monthly_limit} msgs
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setRightOpen((p) => !p)}
            aria-label="Toggle instructions and knowledge base panel"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-800 bg-[#091229] text-[#FBBF24] hover:border-[#10B981]/50 transition-colors"
          >
            <PanelRight className="w-4 h-4" />
            <span className="hidden sm:inline">Context &amp; KB</span>
          </button>
        </div>
      </div>

      {workspaceError && (
        <div className="mb-4 p-3.5 rounded-lg bg-rose-950/30 border border-rose-900/60 text-xs text-rose-300 flex items-center justify-between gap-4">
          <span>{workspaceError}</span>
          <button
            type="button"
            onClick={() => setWorkspaceError(null)}
            className="text-rose-200 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {workspaceNotice && (
        <div className="mb-4 p-3.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-xs text-[#10B981] flex items-center justify-between gap-4">
          <span>{workspaceNotice}</span>
          <button
            type="button"
            onClick={() => setWorkspaceNotice(null)}
            className="text-emerald-200 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3-Column SaaS Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-h-[72vh]">
        {/* Column 1: Left Sidebar */}
        {leftOpen && (
          <aside className="lg:col-span-3 glass-card rounded-xl border border-[#10B981]/20 p-4 flex flex-col gap-5 max-h-[78vh] overflow-y-auto">
            <button
              type="button"
              onClick={handleNewChat}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold btn-gold-glow rounded-lg shrink-0"
            >
              <MessageSquarePlus className="w-4 h-4" />
              New Chat
            </button>

            {/* User Quota Status Card */}
            {quota && (
              <div className="p-3 rounded-lg bg-[#060B19]/90 border border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">
                    Tier: <strong className="text-[#FBBF24]">{quota.plan_tier}</strong>
                  </span>
                  <span className="font-mono tabular-nums text-white">
                    {quota.messages_used}/{quota.monthly_limit}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      quotaPct >= 95
                        ? 'bg-rose-500'
                        : 'bg-gradient-to-r from-[#10B981] to-[#FBBF24]'
                    }`}
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
                {quotaBlockedReason && (
                  <p className="text-[11px] text-[#FBBF24] leading-snug">
                    Limit reached or paused —{' '}
                    <Link to="/pricing" className="underline text-[#10B981]">
                      Upgrade
                    </Link>
                  </p>
                )}
              </div>
            )}

            {/* Public Templates */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
                Public Templates
              </p>
              <div className="space-y-1.5">
                {publicTemplates.map((tpl) => {
                  const selected = activeAssistant.id === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectAssistant(tpl)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                        selected
                          ? 'bg-[#10B981]/15 border-[#10B981]/60 text-white'
                          : 'bg-[#060B19]/60 border-slate-800/70 text-slate-300 hover:border-[#FBBF24]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">{tpl.name}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />}
                      </div>
                      <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">{tpl.role_title}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Assistants */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FBBF24]">
                  Custom Assistants
                </p>
                <button
                  type="button"
                  onClick={openNewCustomAssistant}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#10B981] hover:text-[#FBBF24] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create
                </button>
              </div>
              {customAssistants.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-1">
                  No custom assistants yet. Create one or clone a template.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {customAssistants.map((asst) => {
                    const selected = activeAssistant.id === asst.id;
                    return (
                      <div
                        key={asst.id}
                        className={`flex items-center justify-between gap-1.5 p-2 rounded-lg border transition-colors ${
                          selected
                            ? 'bg-[#FBBF24]/10 border-[#FBBF24]/60 text-white'
                            : 'bg-[#060B19]/60 border-slate-800/70 text-slate-300 hover:border-[#10B981]/40'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectAssistant(asst)}
                          className="flex-1 text-left min-w-0"
                        >
                          <p className="text-xs font-semibold truncate">{asst.name}</p>
                          <p className="text-[11px] text-[#94A3B8] truncate">{asst.role_title}</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditCustomAssistant(asst)}
                          aria-label={`Edit ${asst.name}`}
                          className="p-1 text-[#94A3B8] hover:text-[#FBBF24]"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCustomAssistant(asst)}
                          aria-label={`Delete ${asst.name}`}
                          className="p-1 text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Chat History */}
            <div className="space-y-2 pt-2 border-t border-slate-800/80">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Chat History
              </p>
              {loadingWorkspace ? (
                <p className="text-xs text-slate-500">Loading threads...</p>
              ) : chats.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No previous conversations yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {chats.map((chat) => {
                    const isCurrent = activeChatId === chat.id;
                    return (
                      <div
                        key={chat.id}
                        className={`flex items-center justify-between gap-1.5 p-2 rounded-lg border transition-colors ${
                          isCurrent
                            ? 'bg-white/10 border-[#10B981]/50 text-white'
                            : 'bg-[#060B19]/50 border-slate-800/60 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void selectChatThread(chat)}
                          className="flex-1 text-left min-w-0"
                        >
                          <p className="text-xs font-medium truncate">{chat.title}</p>
                          <p className="text-[10px] text-[#94A3B8] truncate">
                            {chat.assistant_name}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteChat(chat.id)}
                          aria-label={`Delete chat ${chat.title}`}
                          className="p-1 text-slate-500 hover:text-rose-400 shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Column 2: Center Streaming AI Chat */}
        <section
          className={`${
            leftOpen && rightOpen
              ? 'lg:col-span-6'
              : leftOpen || rightOpen
                ? 'lg:col-span-9'
                : 'lg:col-span-12'
          } glass-card rounded-xl border border-[#10B981]/25 flex flex-col max-h-[78vh] overflow-hidden`}
        >
          {/* Active Assistant Header */}
          <div className="px-5 py-3.5 border-b border-slate-800/80 bg-[#091229]/70 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-[#10B981]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-sm sm:text-base font-bold text-white truncate">
                    {activeAssistant.name}
                  </h2>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border shrink-0 ${
                      activeAssistant.is_public_template
                        ? 'text-[#FBBF24] border-[#FBBF24]/40 bg-[#FBBF24]/10'
                        : 'text-[#10B981] border-[#10B981]/40 bg-[#10B981]/10'
                    }`}
                  >
                    {activeAssistant.is_public_template ? 'Template' : 'Custom'}
                  </span>
                </div>
                <p className="text-xs text-[#94A3B8] truncate">{activeAssistant.role_title}</p>
              </div>
            </div>

            {knowledgeItems.length > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[#10B981] shrink-0">
                <BookOpen className="w-3.5 h-3.5" />
                {knowledgeItems.length} KB {knowledgeItems.length === 1 ? 'doc' : 'docs'} active
              </span>
            )}
          </div>

          {/* Conversation Stream */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {loadingMessages ? (
              <div className="space-y-3">
                <div className="h-16 rounded-xl bg-slate-800/40 animate-pulse" />
                <div className="h-24 rounded-xl bg-slate-800/40 animate-pulse w-4/5" />
              </div>
            ) : messages.length === 0 && !streamingText ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto py-10 space-y-4">
                <div className="w-12 h-12 rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/40 flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-[#FBBF24]" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    {activeAssistant.name}
                  </h3>
                  <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                    {activeAssistant.welcome_message}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full pt-2">
                  {[
                    'Summarize my priorities for this week into an action plan.',
                    'Draft a concise client onboarding checklist using our workflow.',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      disabled={Boolean(quotaBlockedReason) || isStreaming}
                      onClick={() => void handleSendMessage(sample)}
                      className="text-left p-3 rounded-lg bg-[#060B19]/80 border border-slate-800 hover:border-[#10B981]/50 text-xs text-slate-300 hover:text-white transition-colors disabled:opacity-50"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        msg.sender === 'user'
                          ? 'bg-[#10B981]/15 border border-[#10B981]/40 text-white'
                          : 'bg-[#091229]/95 border border-slate-800/90 text-slate-200'
                      }`}
                    >
                      {msg.sender === 'ai' && (
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FBBF24] mb-1.5">
                          <Bot className="w-3.5 h-3.5" />
                          <span>{activeAssistant.name}</span>
                        </div>
                      )}
                      {msg.text}
                    </div>
                  </div>
                ))}

                {streamingText && (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap bg-[#091229]/95 border border-[#FBBF24]/40 text-slate-100">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FBBF24] mb-1.5">
                        <Bot className="w-3.5 h-3.5 animate-pulse" />
                        <span>{activeAssistant.name} · Generating</span>
                      </div>
                      {streamingText}
                      <span className="inline-block w-2 h-4 ml-1 bg-[#10B981] animate-pulse align-middle" />
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quota Upgrade Banner or Composer */}
          <div className="p-4 border-t border-slate-800/80 bg-[#060B19]/90">
            {quotaBlockedReason ? (
              <div className="p-4 rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-[#FBBF24] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-white">AI Message Quota Alert</p>
                    <p className="text-xs text-slate-300 mt-0.5">{quotaBlockedReason}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to="/pricing"
                    className="px-3.5 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
                  >
                    Upgrade Plan
                  </Link>
                  <Link
                    to="/contact"
                    className="px-3.5 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
                  >
                    Contact Agency
                  </Link>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendMessage();
                }}
                className="flex items-end gap-2.5"
              >
                <textarea
                  rows={2}
                  value={promptInput}
                  disabled={isStreaming}
                  onChange={(e) => setPromptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  placeholder={`Message ${activeAssistant.name}... (Enter to send, Shift+Enter for new line)`}
                  className="flex-1 px-3.5 py-2.5 text-sm input-obsidian rounded-xl resize-none"
                />
                <button
                  type="submit"
                  disabled={isStreaming || !promptInput.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-semibold btn-primary-glow disabled:opacity-45 rounded-xl shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>{isStreaming ? 'Streaming...' : 'Send'}</span>
                </button>
              </form>
            )}
          </div>
        </section>

        {/* Column 3: Right Panel — Custom Instructions & Knowledge Base */}
        {rightOpen && (
          <aside className="lg:col-span-3 glass-card rounded-xl border border-[#FBBF24]/20 p-4 flex flex-col gap-5 max-h-[78vh] overflow-y-auto">
            {/* Custom Instructions */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#FBBF24] uppercase tracking-wider">
                  Custom Instructions
                </p>
                {!canEditActiveInstructions && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-[#94A3B8]">
                    <Lock className="w-3 h-3" />
                    Template
                  </span>
                )}
              </div>

              <textarea
                rows={5}
                maxLength={SCHEMA_LIMITS.SYSTEM_PROMPT_MAX}
                readOnly={!canEditActiveInstructions}
                value={instructionsDraft}
                onChange={(e) => setInstructionsDraft(e.target.value)}
                className="w-full px-3 py-2 text-xs input-obsidian rounded-lg leading-relaxed"
              />

              {canEditActiveInstructions ? (
                <button
                  type="button"
                  disabled={savingInstructions}
                  onClick={() => void handleSaveInstructions()}
                  className="w-full py-2 text-xs font-semibold btn-primary-glow disabled:opacity-50 rounded-lg"
                >
                  {savingInstructions ? 'Saving Instructions...' : 'Save Instructions'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleCloneTemplateToCustom(activeAssistant)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold btn-secondary-glass rounded-lg"
                >
                  <Copy className="w-3.5 h-3.5 text-[#10B981]" />
                  Clone as Custom Assistant to Edit
                </button>
              )}
            </div>

            {/* Knowledge Base Input & Documents */}
            <div className="space-y-3 pt-4 border-t border-slate-800/80">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#10B981] uppercase tracking-wider">
                  Knowledge Base
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FBBF24] hover:text-amber-200 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Import File
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.csv,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>

              <form onSubmit={handleAddKnowledge} className="space-y-2.5">
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.KNOWLEDGE_TITLE_MAX}
                  value={knowTitle}
                  onChange={(e) => setKnowTitle(e.target.value)}
                  placeholder="Document title (e.g. Company SOP)"
                  className="w-full px-3 py-2 text-xs input-obsidian rounded-lg"
                />
                <textarea
                  rows={4}
                  required
                  maxLength={SCHEMA_LIMITS.KNOWLEDGE_CONTENT_MAX}
                  value={knowText}
                  onChange={(e) => setKnowText(e.target.value)}
                  placeholder="Paste reference notes, policies, pricing sheets, or import a .txt/.md file..."
                  className="w-full px-3 py-2 text-xs input-obsidian rounded-lg"
                />
                <button
                  type="submit"
                  disabled={savingKnowledge || !knowTitle.trim() || !knowText.trim()}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold btn-gold-glow disabled:opacity-45 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {savingKnowledge ? 'Attaching...' : 'Add to Knowledge Base'}
                </button>
              </form>

              {/* Attached Documents */}
              <div className="space-y-2 pt-2">
                {knowledgeItems.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">
                    No knowledge documents attached to this assistant yet.
                  </p>
                ) : (
                  knowledgeItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-lg bg-[#060B19]/80 border border-slate-800/80 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                          <p className="text-xs font-medium text-white truncate">{item.title}</p>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] line-clamp-2 mt-1">
                          {item.content_text}
                        </p>
                      </div>
                      {(isAdmin || (!item.is_public && item.user_id === profile?.uid)) && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteKnowledge(item)}
                          aria-label={`Remove ${item.title}`}
                          className="p-1 text-slate-500 hover:text-rose-400 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Custom Assistant Create / Edit Modal */}
      {assistantModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg glass-modal rounded-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingAssistantId ? 'Edit Custom Assistant' : 'Create Custom Assistant'}
              </h2>
              <button
                type="button"
                onClick={() => setAssistantModalOpen(false)}
                className="p-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-white/5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomAssistant} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Assistant Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={SCHEMA_LIMITS.ASSISTANT_NAME_MAX}
                    value={assistantForm.name}
                    onChange={(e) => setAssistantForm({ ...assistantForm, name: e.target.value })}
                    placeholder="My Sales Closer"
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Role Title *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={SCHEMA_LIMITS.ASSISTANT_ROLE_MAX}
                    value={assistantForm.role_title}
                    onChange={(e) =>
                      setAssistantForm({ ...assistantForm, role_title: e.target.value })
                    }
                    placeholder="B2B Outreach Specialist"
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Custom Instructions (System Prompt) *
                </label>
                <textarea
                  rows={5}
                  required
                  minLength={5}
                  maxLength={SCHEMA_LIMITS.SYSTEM_PROMPT_MAX}
                  value={assistantForm.system_prompt}
                  onChange={(e) =>
                    setAssistantForm({ ...assistantForm, system_prompt: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Welcome Message *
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={1}
                  maxLength={SCHEMA_LIMITS.WELCOME_MESSAGE_MAX}
                  value={assistantForm.welcome_message}
                  onChange={(e) =>
                    setAssistantForm({ ...assistantForm, welcome_message: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAssistantModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAssistant}
                  className="px-5 py-2 text-xs font-semibold btn-primary-glow disabled:opacity-50 rounded-lg"
                >
                  {savingAssistant ? 'Saving...' : 'Save Assistant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
