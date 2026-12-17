"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Send,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import ChatMessage from "@/components/chat/ChatMessage";
import Sidebar from "@/components/sidebar/Sidebar";
import HandsFreeBar from "@/components/voice/HandsFreeBar";
import { useAuth } from "@/hooks/useAuth";
import { useHandsFreeVoice } from "@/hooks/useHandsFreeVoice";
import { useVoice } from "@/hooks/useVoice";
import { agentsApi, chatApi, conversationApi, filesApi, imagesApi, locationApi, mediaApi, providerApi } from "@/services/api";

const CameraModal = dynamic(() => import("@/components/chat/CameraModal"), { ssr: false });
const ImageGenModal = dynamic(() => import("@/components/chat/ImageGenModal"), { ssr: false });
const TrainBookingPanel = dynamic(() => import("@/components/agents/TrainBookingPanel"), {
  ssr: false,
});

function isTrainBookingRequest(text) {
  const lowered = (text || "").toLowerCase();
  return (
    lowered.includes("book a train") ||
    lowered.includes("train ticket") ||
    lowered.includes("book train") ||
    lowered.includes("train from") ||
    lowered.includes("railway ticket")
  );
}

function isLikelyImageGenPrompt(text) {
  const lowered = (text || "").toLowerCase().trim();
  if (!lowered) return false;
  if (lowered.startsWith("/imagine ")) return true;
  return /\b(generate|create|make|draw|paint|sketch|render|design|illustrate|produce|craft|imagine)\b/.test(
    lowered
  ) && /\b(image|picture|photo|photograph|portrait|illustration|artwork|art|painting|drawing|sketch|logo|poster|icon|avatar|wallpaper|banner|scene|graphic|cartoon|anime)\b/.test(
    lowered
  );
}

export default function ChatWorkspace() {
  const router = useRouter();
  const { user, settings, loading, logout } = useAuth();

  const [connections, setConnections] = useState([]);
  const [models, setModels] = useState([]);
  const [selectedProvider, setSelectedProvider] = useState("");
  const [selectedModel, setSelectedModel] = useState("");
  const [conversations, setConversations] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [attachedFiles, setAttachedFiles] = useState([]);
  const [attachedImages, setAttachedImages] = useState([]);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [showImageGenModal, setShowImageGenModal] = useState(false);
  const [activeAgentTask, setActiveAgentTask] = useState(null);
  const [lastLocationContext, setLastLocationContext] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errorBanner, setErrorBanner] = useState("");
  const [needsReconnect, setNeedsReconnect] = useState(false);

  const abortRef = useRef(null);
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const bottomRef = useRef(null);
  const sendMessageRef = useRef(null);

  const {
    sttSupported,
    ttsSupported,
    listening,
    speaking,
    voiceError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  } = useVoice({
    voiceName: settings?.voice_name || "",
    voiceSpeed: settings?.voice_speed || 1.0,
    voiceMode: settings?.voice_mode || "standard",
    customVoiceId: settings?.custom_voice_id || null,
  });

  const {
    voiceState,
    handsFreeEnabled,
    sessionActive,
    muted,
    micActive,
    supported: handsFreeSupported,
    errorMessage: handsFreeError,
    lastHeard,
    enableHandsFree,
    disableHandsFree,
    endConversation,
    resumeConversation,
    toggleMute,
    speakResponseAndContinue,
    interruptSpeaking,
  } = useHandsFreeVoice({
    voiceName: settings?.voice_name || "",
    voiceSpeed: settings?.voice_speed || 1.0,
    voiceMode: settings?.voice_mode || "standard",
    customVoiceId: settings?.custom_voice_id || null,
    continuousConversation: settings?.continuous_conversation ?? true,
    shortSilenceMs: settings?.short_silence_ms ?? 1400,
    responseDelayMs: settings?.response_delay_ms ?? 2200,
    inactivityReminderSec: settings?.inactivity_reminder_sec ?? 150,
    onCancelGeneration: () => {
      abortRef.current?.abort();
      setGenerating(false);
    },
    onCommand: (transcript, meta) =>
      sendMessageRef.current?.({
        text: transcript,
        fromHandsFree: true,
        topicShift: Boolean(meta?.topicShift),
      }),
  });

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    } else if (!loading && user && !user.has_connected_provider) {
      router.replace("/onboarding/provider");
    }
  }, [loading, user, router]);

  const loadWorkspaceData = useCallback(async () => {
    if (!user?.has_connected_provider) return;
    try {
      const [conns, availModels, convList] = await Promise.all([
        providerApi.listConnections(),
        providerApi.listModels(),
        conversationApi.list(""),
      ]);
      const activeConns = conns.filter((c) => c.connection_status === "connected");
      setConnections(activeConns);
      setModels(availModels);
      setConversations(convList);

      if (!selectedProvider && activeConns.length > 0) {
        const pref =
          activeConns.find((c) => c.provider === settings?.preferred_provider) || activeConns[0];
        setSelectedProvider(pref.provider);
        setSelectedModel(pref.selected_model || settings?.preferred_model || "");
      }
    } catch {}
  }, [user?.has_connected_provider, settings?.preferred_provider, settings?.preferred_model, selectedProvider]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  // Debounced conversation search (does not re-fetch providers or models)
  useEffect(() => {
    if (!user?.has_connected_provider) return;
    const timer = setTimeout(() => {
      conversationApi
        .list(searchQuery)
        .then((list) => setConversations(list))
        .catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, user?.has_connected_provider]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, generating]);

  const providerModels = useMemo(() => {
    return models.filter((m) => !selectedProvider || m.provider === selectedProvider);
  }, [models, selectedProvider]);

  useEffect(() => {
    if (providerModels.length > 0 && !providerModels.some((m) => m.id === selectedModel)) {
      setSelectedModel(providerModels[0].id);
    }
  }, [providerModels, selectedModel]);

  const handleSelectConversation = async (id) => {
    setErrorBanner("");
    setNeedsReconnect(false);
    try {
      const detail = await conversationApi.get(id);
      setActiveConversationId(detail.id);
      setMessages(detail.messages || []);
      if (detail.provider && connections.some((c) => c.provider === detail.provider)) {
        setSelectedProvider(detail.provider);
        if (detail.model) setSelectedModel(detail.model);
      }
    } catch (err) {
      setErrorBanner(err.message || "Could not load conversation.");
    }
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setAttachedFiles([]);
    setAttachedImages([]);
    setActiveAgentTask(null);
    setErrorBanner("");
    setNeedsReconnect(false);
  };

  const handleTogglePin = async (conv) => {
    try {
      await conversationApi.update(conv.id, { is_pinned: !conv.is_pinned });
      const list = await conversationApi.list(searchQuery);
      setConversations(list);
    } catch {}
  };

  const handleDeleteConversation = async (id) => {
    try {
      await conversationApi.remove(id);
      if (activeConversationId === id) handleNewChat();
      const list = await conversationApi.list(searchQuery);
      setConversations(list);
    } catch {}
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorBanner("");
    try {
      const uploaded = await filesApi.upload(file);
      setAttachedFiles((prev) => [...prev, uploaded]);
    } catch (err) {
      setErrorBanner(err.message || "File upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleImageFile = async (file, sourceType = "uploaded") => {
    if (!file) return;
    setUploading(true);
    setErrorBanner("");
    try {
      const uploaded = await imagesApi.upload(file, sourceType);
      setAttachedImages((prev) => [...prev, uploaded]);
    } catch (err) {
      setErrorBanner(err.message || "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const sendMessage = async ({
    text,
    regenerate = false,
    editMessageId = null,
    fromHandsFree = false,
    topicShift = false,
  }) => {
    const trimmed = (text || "").trim();
    if (!trimmed && !regenerate) return;
    if (generating) return;

    setErrorBanner("");
    setNeedsReconnect(false);

    const continuingTrainTask =
      activeAgentTask &&
      activeAgentTask.task_type === "train_booking" &&
      activeAgentTask.task_status === "waiting_for_input" &&
      !topicShift;

    if (!regenerate && !editMessageId && attachedImages.length === 0 && !continuingTrainTask && !isTrainBookingRequest(trimmed)) {
      const likelyImg = isLikelyImageGenPrompt(trimmed);
      const tempUserId = `u-${Date.now()}`;
      const tempLoaderId = `img-loading-${Date.now()}`;

      if (likelyImg) {
        setGenerating(true);
        setInput("");
        setMessages((prev) => [
          ...prev,
          { id: tempUserId, role: "user", content: trimmed },
          { id: tempLoaderId, role: "assistant", content: "", isGeneratingImage: true },
        ]);
      }

      try {
        const mediaRes = await mediaApi.resolve({
          message: trimmed,
          has_images: false,
          conversation_id: topicShift ? null : activeConversationId,
        });
        if (mediaRes?.handled) {
          setInput("");
          if (mediaRes.intent === "image_generate") {
            if (mediaRes.error) {
              if (likelyImg) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === tempLoaderId
                      ? { ...m, isGeneratingImage: false, imageError: mediaRes.error }
                      : m
                  )
                );
              } else {
                setMessages((prev) => [
                  ...prev,
                  { id: tempUserId, role: "user", content: trimmed },
                  { id: tempLoaderId, role: "assistant", content: "", imageError: mediaRes.error },
                ]);
              }
            } else if (mediaRes.conversation_id) {
              setActiveConversationId(mediaRes.conversation_id);
              const detail = await conversationApi.get(mediaRes.conversation_id);
              setMessages(detail.messages || []);
              const list = await conversationApi.list(searchQuery);
              setConversations(list);
              if (fromHandsFree) {
                await speakResponseAndContinue(mediaRes.message || "Here is your generated image.");
              }
            }
          } else {
            const assistantMsg = {
              id: `m-${Date.now()}`,
              role: "assistant",
              content: mediaRes.message || "",
              media: mediaRes,
            };
            if (likelyImg) {
              setMessages((prev) => prev.map((m) => (m.id === tempLoaderId ? assistantMsg : m)));
            } else {
              setMessages((prev) => [
                ...prev,
                { id: tempUserId, role: "user", content: trimmed },
                assistantMsg,
              ]);
            }
          }
          setGenerating(false);
          return;
        }
      } catch (err) {
        if (likelyImg) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempLoaderId
                ? {
                    ...m,
                    isGeneratingImage: false,
                    imageError: err?.message || "Image generation failed.",
                  }
                : m
            )
          );
          setGenerating(false);
          return;
        }
      }

      if (likelyImg) {
        setMessages((prev) => prev.filter((m) => m.id !== tempUserId && m.id !== tempLoaderId));
        setGenerating(false);
      }

      try {
        let coords = null;
        const asksNearMe = /\b(near me|nearby|around me|close to me)\b/i.test(trimmed);
        if (asksNearMe && typeof navigator !== "undefined" && navigator.geolocation) {
          coords = await new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
              (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
              () => resolve(null),
              { timeout: 5000 }
            );
          });
        }
        const locRes = await locationApi.recommend({
          message: trimmed,
          lat: coords?.lat,
          lng: coords?.lng,
          previous_places: lastLocationContext?.places || [],
          previous_center: lastLocationContext?.center || null,
        });
        if (locRes?.handled) {
          setInput("");
          if (locRes.places?.length) {
            setLastLocationContext({
              places: locRes.places,
              center: locRes.center || lastLocationContext?.center || null,
            });
          }
          setMessages((prev) => [
            ...prev,
            { id: `u-${Date.now()}`, role: "user", content: trimmed },
            {
              id: `loc-${Date.now()}`,
              role: "assistant",
              content: locRes.message || "",
              locationData: locRes,
            },
          ]);
          return;
        }
      } catch {}
    }

    if (!regenerate && !editMessageId && (continuingTrainTask || isTrainBookingRequest(trimmed))) {
      setGenerating(true);
      setInput("");
      setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content: trimmed }]);
      try {
        const res = await agentsApi.sendTrainBookingTurn({
          message: trimmed,
          conversation_id: activeConversationId,
          task_id: continuingTrainTask ? activeAgentTask.id : undefined,
        });
        setActiveAgentTask(res.task);
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: "assistant", content: res.reply },
        ]);
        if (fromHandsFree) {
          await speakResponseAndContinue(res.reply);
        } else if (settings?.voice_enabled) {
          speak(res.reply);
        }
      } catch (err) {
        setErrorBanner(err.message || "Train booking agent error.");
      } finally {
        setGenerating(false);
      }
      return;
    }

    setGenerating(true);

    const useStreaming = settings?.stream_responses !== false;
    const payload = {
      conversation_id: topicShift ? null : activeConversationId,
      message: trimmed || "Regenerate",
      provider: selectedProvider || undefined,
      model: selectedModel || undefined,
      file_ids: attachedFiles.map((f) => f.id),
      image_ids: attachedImages.map((img) => img.id),
      regenerate,
      edit_message_id: editMessageId || undefined,
    };

    if (!regenerate && !editMessageId) {
      setInput("");
    }

    if (!useStreaming) {
      try {
        const res = await chatApi.send(payload);
        setActiveConversationId(res.conversation_id);
        const detail = await conversationApi.get(res.conversation_id);
        setMessages(detail.messages || []);
        setAttachedFiles([]);
        setAttachedImages([]);
        const list = await conversationApi.list(searchQuery);
        setConversations(list);
        if (fromHandsFree) {
          await speakResponseAndContinue(res.assistant_message?.content || "");
        } else if (settings?.voice_enabled && res.assistant_message?.content) {
          speak(res.assistant_message.content);
        }
      } catch (err) {
        setErrorBanner(err.message || "Failed to generate response.");
        if (err.status === 400 || err.status === 401 || err.status === 403) {
          setNeedsReconnect(true);
        }
        if (fromHandsFree) {
          await speakResponseAndContinue("Sorry, I encountered an error.");
        }
      } finally {
        setGenerating(false);
      }
      return;
    }

    const tempAssistantId = `temp-assistant-${Date.now()}`;
    if (!regenerate && !editMessageId) {
      setMessages((prev) => [
        ...prev,
        { id: `temp-user-${Date.now()}`, role: "user", content: trimmed },
        {
          id: tempAssistantId,
          role: "assistant",
          content: "",
          provider: selectedProvider,
          model: selectedModel,
        },
      ]);
    } else {
      setMessages((prev) => [
        ...prev.filter((m, idx) => !(regenerate && idx === prev.length - 1 && m.role === "assistant")),
        {
          id: tempAssistantId,
          role: "assistant",
          content: "",
          provider: selectedProvider,
          model: selectedModel,
        },
      ]);
    }

    const controller = new AbortController();
    abortRef.current = controller;
    let finalText = "";

    try {
      await chatApi.stream(payload, {
        signal: controller.signal,
        onMeta: (meta) => {
          setActiveConversationId(meta.conversation_id);
        },
        onDelta: (delta) => {
          finalText += delta;
          setMessages((prev) =>
            prev.map((m) => (m.id === tempAssistantId ? { ...m, content: finalText } : m))
          );
        },
        onDone: async (done) => {
          setAttachedFiles([]);
          setAttachedImages([]);
          const detail = await conversationApi.get(done.conversation_id);
          setMessages(detail.messages || []);
          const list = await conversationApi.list(searchQuery);
          setConversations(list);
          if (fromHandsFree) {
            await speakResponseAndContinue(finalText);
          } else if (settings?.voice_enabled && finalText) {
            speak(finalText);
          }
        },
        onError: async (evt) => {
          setErrorBanner(evt.message || "Provider returned an error.");
          if (evt.status_code === "invalid_api_key" || evt.status_code === "auth_failed") {
            setNeedsReconnect(true);
          }
          setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
          if (fromHandsFree) {
            await speakResponseAndContinue("Sorry, the AI provider returned an error.");
          }
        },
      });
    } catch (err) {
      if (err.name !== "AbortError") {
        setErrorBanner(err.message || "Streaming connection failed.");
        if (err.status === 400 || err.status === 401 || err.status === 403) {
          setNeedsReconnect(true);
        }
        setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
      }
    } finally {
      abortRef.current = null;
      setGenerating(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setGenerating(false);
  };

  sendMessageRef.current = sendMessage;

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-slate-400">
        Loading Buddy AI...
      </div>
    );
  }

  const lastAssistantIdx = messages.reduce(
    (acc, m, idx) => (m.role === "assistant" ? idx : acc),
    -1
  );

  return (
    <div className="flex h-screen overflow-hidden bg-buddy-bg text-slate-100">
      <Sidebar
        user={user}
        conversations={conversations}
        activeConversationId={activeConversationId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onTogglePin={handleTogglePin}
        onDeleteConversation={handleDeleteConversation}
        onLogout={logout}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Bar with Provider & Model Selectors */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-buddy-border bg-buddy-surface/70 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Select AI Provider"
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
              className="rounded-xl border border-buddy-border bg-buddy-bg px-3 py-1.5 text-xs font-medium text-white focus:border-sky-400 focus:outline-none"
            >
              {connections.map((c) => (
                <option key={c.id} value={c.provider}>
                  {c.provider.toUpperCase()} ({c.masked_key})
                </option>
              ))}
            </select>

            <select
              aria-label="Select Model"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="max-w-[240px] rounded-xl border border-buddy-border bg-buddy-bg px-3 py-1.5 text-xs font-medium text-sky-300 focus:border-sky-400 focus:outline-none"
            >
              {providerModels.map((m) => (
                <option key={`${m.provider}-${m.id}`} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-slate-400">
            Your AI. Your Voice. <span className="text-sky-400">Your Buddy.</span>
          </div>
        </header>

        <HandsFreeBar
          voiceState={voiceState}
          handsFreeEnabled={handsFreeEnabled}
          sessionActive={sessionActive}
          muted={muted}
          micActive={micActive}
          supported={handsFreeSupported}
          errorMessage={handsFreeError}
          lastHeard={lastHeard}
          onEnable={enableHandsFree}
          onDisable={disableHandsFree}
          onEndConversation={() => endConversation(true)}
          onResumeConversation={resumeConversation}
          onToggleMute={toggleMute}
          onStopSpeaking={interruptSpeaking}
        />

        {/* Error / Reconnect Banner */}
        {(errorBanner || voiceError) && (
          <div className="mx-5 mt-3 flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorBanner || voiceError}</span>
            </div>
            {needsReconnect && (
              <Link
                href="/settings/providers"
                className="shrink-0 rounded-lg bg-rose-500 px-3 py-1 font-semibold text-white hover:bg-rose-400"
              >
                Reconnect Key
              </Link>
            )}
          </div>
        )}

        {/* Messages Area */}
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          {messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-600 shadow-lg shadow-sky-500/20">
                <Sparkles className="h-7 w-7 text-white" />
              </div>
              <h1 className="text-2xl font-bold text-white">
                How can I help you today, {user.full_name.split(" ")[0]}?
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Ask questions, write and debug code, analyze uploaded documents, or use your voice.
                Responses are powered by your connected {selectedProvider || "AI"} key.
              </p>
              <div className="mt-6 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  "Explain how AES-GCM encryption protects API keys",
                  "Write a clean FastAPI health check and test",
                  "Summarize key ideas from my uploaded document",
                  "Help me plan a productive study schedule",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage({ text: prompt })}
                    className="rounded-xl border border-buddy-border bg-buddy-card/70 p-3.5 text-left text-xs text-slate-300 transition hover:border-sky-400/50 hover:text-white"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-4xl space-y-5">
              {messages.map((msg, idx) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  isLastAssistant={idx === lastAssistantIdx}
                  ttsSupported={ttsSupported}
                  speaking={speaking}
                  onSpeak={speak}
                  onStopSpeaking={stopSpeaking}
                  onRegenerate={() => sendMessage({ text: "", regenerate: true })}
                  onEditResend={(msgId, newText) =>
                    sendMessage({ text: newText, editMessageId: msgId })
                  }
                />
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </main>

        {/* Chat Input Dock */}
        <footer className="border-t border-buddy-border bg-buddy-surface/80 px-4 py-3 sm:px-8">
          <TrainBookingPanel task={activeAgentTask} onTaskUpdated={setActiveAgentTask} />
          <div className="mx-auto max-w-4xl">
            {(attachedFiles.length > 0 || attachedImages.length > 0) && (
              <div className="mb-2 flex flex-wrap gap-2">
                {attachedFiles.map((f) => (
                  <span
                    key={f.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs text-sky-200"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {f.original_filename}
                    <button
                      type="button"
                      onClick={() =>
                        setAttachedFiles((prev) => prev.filter((item) => item.id !== f.id))
                      }
                      className="text-sky-300 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {attachedImages.map((img) => (
                  <span
                    key={img.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2 py-1 text-xs text-indigo-200"
                  >
                    <img
                      src={imagesApi.fileUrl(img.file_url)}
                      alt="Attachment"
                      className="h-6 w-6 rounded object-cover"
                    />
                    <span className="max-w-[120px] truncate">{img.prompt || "Image"}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachedImages((prev) => prev.filter((item) => item.id !== img.id))
                      }
                      className="text-indigo-300 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="relative flex items-end gap-2 rounded-2xl border border-buddy-border bg-buddy-bg p-2.5 focus-within:border-sky-400">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.csv,.docx"
                onChange={handleFileChange}
                className="hidden"
              />
              <input
                ref={imageInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImageFile(file, "uploaded");
                  e.target.value = "";
                }}
                className="hidden"
              />
              <div className="relative">
                <button
                  type="button"
                  title="Attach image, camera, generate image, or document"
                  disabled={uploading || generating}
                  onClick={() => setShowAttachMenu((v) => !v)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50"
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                </button>
                {showAttachMenu && (
                  <div className="absolute bottom-12 left-0 z-30 w-48 rounded-xl border border-buddy-border bg-buddy-card p-1.5 shadow-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAttachMenu(false);
                        imageInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-slate-800"
                    >
                      <ImageIcon className="h-3.5 w-3.5 text-sky-400" />
                      Upload Image
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAttachMenu(false);
                        setShowCameraModal(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-slate-800"
                    >
                      <Camera className="h-3.5 w-3.5 text-emerald-400" />
                      Open Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAttachMenu(false);
                        setShowImageGenModal(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-slate-800"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                      Generate Image
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAttachMenu(false);
                        fileInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-slate-800"
                    >
                      <Paperclip className="h-3.5 w-3.5 text-amber-400" />
                      Attach Document
                    </button>
                  </div>
                )}
              </div>

              {sttSupported && (
                <button
                  type="button"
                  title={listening ? "Stop voice input" : "Start voice input"}
                  onClick={() =>
                    listening
                      ? stopListening()
                      : startListening((transcript) =>
                          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript))
                        )
                  }
                  className={`rounded-xl p-2 transition ${
                    listening
                      ? "bg-rose-500/20 text-rose-400"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}

              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage({ text: input });
                  }
                }}
                placeholder="Message Buddy AI... (Enter to send, Shift+Enter for new line)"
                className="max-h-40 flex-1 resize-none bg-transparent py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none"
              />

              {generating ? (
                <button
                  type="button"
                  onClick={handleStop}
                  title="Stop generation"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-400"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => sendMessage({ text: input })}
                  disabled={!input.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-sky-400 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              )}
            </div>
          </div>
        </footer>
      </div>

      <CameraModal
        isOpen={showCameraModal}
        onClose={() => setShowCameraModal(false)}
        onCapture={(file) => handleImageFile(file, "camera")}
      />

      <ImageGenModal
        isOpen={showImageGenModal}
        onClose={() => setShowImageGenModal(false)}
        conversationId={activeConversationId}
        onGenerated={(img) => {
          setMessages((prev) => [
            ...prev,
            {
              id: `img-${img.id}`,
              role: "assistant",
              content: `Generated image for: **${img.prompt}**`,
              generated_image: img,
              provider: img.provider,
              model: img.model,
            },
          ]);
        }}
      />
    </div>
  );
}
