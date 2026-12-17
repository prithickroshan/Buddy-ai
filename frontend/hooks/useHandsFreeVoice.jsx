"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { voicesApi } from "@/services/api";
import {
  classifyUtterance,
  isEndSessionCommand,
  isInterruptionCommand,
  isSegmentLikelyIncomplete,
  mergeSpeechSegments,
} from "@/services/voiceSegmentation";

export const VOICE_STATES = {
  DISABLED: "disabled",
  STANDBY: "standby",
  WAKE_WORD_DETECTED: "wake_word_detected",
  LISTENING: "listening",
  SPEECH_SEGMENT_PROCESSING: "speech_segment_processing",
  WAITING_FOR_CONTINUATION: "waiting_for_continuation",
  GENERATING_RESPONSE: "generating_response",
  SPEAKING: "speaking",
  INTERRUPTED: "interrupted",
  SESSION_PAUSED: "session_paused",
  SESSION_ENDED: "session_ended",
  ERROR: "error",
};

const WAKE_PHRASES = ["hey buddy", "hey, buddy", "hey buddie", "a buddy"];

function containsWakePhrase(transcript) {
  const normalized = (transcript || "")
    .toLowerCase()
    .replace(/[^\w\s,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return WAKE_PHRASES.some((phrase) => normalized.includes(phrase));
}

export function useHandsFreeVoice({
  voiceName = "",
  voiceSpeed = 1.0,
  voiceMode = "standard",
  customVoiceId = null,
  continuousConversation = true,
  shortSilenceMs = 1400,
  responseDelayMs = 2200,
  inactivityReminderSec = 150,
  onCommand,
  onCancelGeneration,
} = {}) {
  const [voiceState, setVoiceState] = useState(VOICE_STATES.DISABLED);
  const [handsFreeEnabled, setHandsFreeEnabled] = useState(false);
  const [muted, setMuted] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [supported, setSupported] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [lastHeard, setLastHeard] = useState("");
  const [sessionActive, setSessionActive] = useState(false);

  const enabledRef = useRef(false);
  const mutedRef = useRef(false);
  const stateRef = useRef(VOICE_STATES.DISABLED);
  const streamRef = useRef(null);
  const recognitionRef = useRef(null);
  const onCommandRef = useRef(onCommand);
  const onCancelRef = useRef(onCancelGeneration);
  const processingLockRef = useRef(false);
  const lastCommandRef = useRef({ text: "", at: 0 });
  const lastUserTopicRef = useRef("");
  const segmentBufferRef = useRef([]);
  const silenceTimerRef = useRef(null);
  const inactivityTimerRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const voicesRef = useRef([]);
  const customAudioRef = useRef(null);

  useEffect(() => {
    onCommandRef.current = onCommand;
  }, [onCommand]);

  useEffect(() => {
    onCancelRef.current = onCancelGeneration;
  }, [onCancelGeneration]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hasRec = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    const hasMic = Boolean(navigator.mediaDevices?.getUserMedia);
    setSupported(hasRec && hasMic);

    if ("speechSynthesis" in window) {
      const load = () => {
        voicesRef.current = window.speechSynthesis.getVoices() || [];
      };
      load();
      window.speechSynthesis.onvoiceschanged = load;
    }
  }, []);

  const setSyncedState = useCallback((next) => {
    stateRef.current = next;
    setVoiceState(next);
  }, []);

  const clearVoiceTimers = useCallback(() => {
    clearTimeout(silenceTimerRef.current);
    clearTimeout(inactivityTimerRef.current);
    clearTimeout(reconnectTimerRef.current);
  }, []);

  const stopRecognition = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
  }, []);

  const stopMediaStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      streamRef.current = null;
    }
    setMicActive(false);
  }, []);

  const speakAsync = useCallback(
    async (text) => {
      if (customAudioRef.current) {
        customAudioRef.current.pause();
        customAudioRef.current = null;
      }
      if (voiceMode === "custom" && customVoiceId && text) {
        try {
          const blob = await voicesApi.speakBlob(customVoiceId, text);
          await new Promise((resolve) => {
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            customAudioRef.current = audio;
            audio.onended = () => {
              URL.revokeObjectURL(url);
              customAudioRef.current = null;
              resolve();
            };
            audio.onerror = () => {
              URL.revokeObjectURL(url);
              customAudioRef.current = null;
              resolve();
            };
            audio.play().catch(() => resolve());
          });
          return;
        } catch {
          // Fallback to browser TTS
        }
      }

      await new Promise((resolve) => {
        if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) {
          resolve();
          return;
        }
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = voiceSpeed || 1.0;
        if (voiceName) {
          const match = voicesRef.current.find((v) => v.name === voiceName);
          if (match) utterance.voice = match;
        }
        utterance.onend = () => resolve();
        utterance.onerror = () => resolve();
        window.speechSynthesis.speak(utterance);
      });
    },
    [customVoiceId, voiceMode, voiceName, voiceSpeed]
  );

  const startStandbyRef = useRef(null);
  const startConversationListeningRef = useRef(null);

  const endConversation = useCallback(
    async (speakFarewell = true) => {
      clearVoiceTimers();
      stopRecognition();
      segmentBufferRef.current = [];
      processingLockRef.current = false;
      setSessionActive(false);
      onCancelRef.current?.();

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      if (!enabledRef.current) {
        setSyncedState(VOICE_STATES.DISABLED);
        return;
      }

      setSyncedState(VOICE_STATES.SESSION_ENDED);
      if (speakFarewell && !mutedRef.current) {
        await speakAsync("Okay! I'll be here when you need me.");
      }
      if (enabledRef.current && !mutedRef.current) {
        startStandbyRef.current?.();
      }
    },
    [clearVoiceTimers, setSyncedState, speakAsync, stopRecognition]
  );

  const flushBufferedSegments = useCallback(() => {
    const combined = mergeSpeechSegments(segmentBufferRef.current);
    segmentBufferRef.current = [];
    if (!combined) {
      if (enabledRef.current && !mutedRef.current) {
        startConversationListeningRef.current?.();
      }
      return;
    }

    if (isEndSessionCommand(combined)) {
      endConversation(true);
      return;
    }

    const now = Date.now();
    if (
      processingLockRef.current ||
      (lastCommandRef.current.text === combined && now - lastCommandRef.current.at < 2500)
    ) {
      return;
    }

    processingLockRef.current = true;
    lastCommandRef.current = { text: combined, at: now };
    stopRecognition();
    clearVoiceTimers();
    setSyncedState(VOICE_STATES.GENERATING_RESPONSE);

    const classification = classifyUtterance(combined, lastUserTopicRef.current);
    lastUserTopicRef.current = combined;

    Promise.resolve(
      onCommandRef.current?.(combined, { topicShift: classification.topicShift })
    ).finally(() => {
      processingLockRef.current = false;
    });
  }, [clearVoiceTimers, endConversation, setSyncedState, stopRecognition]);

  const resetInactivityTimer = useCallback(() => {
    clearTimeout(inactivityTimerRef.current);
    const ms = Math.max(30, inactivityReminderSec || 150) * 1000;
    inactivityTimerRef.current = setTimeout(async () => {
      if (!enabledRef.current || mutedRef.current) return;
      if (
        stateRef.current !== VOICE_STATES.LISTENING &&
        stateRef.current !== VOICE_STATES.WAITING_FOR_CONTINUATION
      ) {
        return;
      }
      stopRecognition();
      setSyncedState(VOICE_STATES.SPEAKING);
      await speakAsync("Are you still there? Would you like to continue?");
      if (!enabledRef.current || mutedRef.current) return;
      setSyncedState(VOICE_STATES.SESSION_PAUSED);
    }, ms);
  }, [inactivityReminderSec, setSyncedState, speakAsync, stopRecognition]);

  const startConversationListening = useCallback(() => {
    if (!enabledRef.current || mutedRef.current) return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    stopRecognition();
    clearTimeout(silenceTimerRef.current);
    setSessionActive(true);
    setSyncedState(VOICE_STATES.LISTENING);
    resetInactivityTimer();

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onresult = (event) => {
        if (!enabledRef.current || mutedRef.current) return;
        if (
          stateRef.current !== VOICE_STATES.LISTENING &&
          stateRef.current !== VOICE_STATES.WAITING_FOR_CONTINUATION &&
          stateRef.current !== VOICE_STATES.SPEECH_SEGMENT_PROCESSING
        ) {
          return;
        }

        resetInactivityTimer();

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = (result?.[0]?.transcript || "").trim();
          if (!text) continue;
          setLastHeard(text);

          if (result.isFinal) {
            if (isEndSessionCommand(text)) {
              endConversation(true);
              return;
            }
            segmentBufferRef.current.push(text);
            setSyncedState(VOICE_STATES.SPEECH_SEGMENT_PROCESSING);

            clearTimeout(silenceTimerRef.current);
            const incomplete = isSegmentLikelyIncomplete(text);
            if (incomplete) {
              setSyncedState(VOICE_STATES.WAITING_FOR_CONTINUATION);
              silenceTimerRef.current = setTimeout(
                flushBufferedSegments,
                Math.max(1800, responseDelayMs || 2200)
              );
            } else {
              silenceTimerRef.current = setTimeout(
                flushBufferedSegments,
                Math.max(900, shortSilenceMs || 1400)
              );
            }
          } else {
            clearTimeout(silenceTimerRef.current);
          }
        }
      };

      rec.onerror = (event) => {
        if (!enabledRef.current || mutedRef.current) return;
        if (event.error === "no-speech" || event.error === "aborted") {
          return;
        }
        if (event.error === "not-allowed") {
          setErrorMessage("Microphone permission denied.");
          setSyncedState(VOICE_STATES.ERROR);
        }
      };

      rec.onend = () => {
        if (
          enabledRef.current &&
          !mutedRef.current &&
          (stateRef.current === VOICE_STATES.LISTENING ||
            stateRef.current === VOICE_STATES.WAITING_FOR_CONTINUATION)
        ) {
          clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = setTimeout(() => {
            if (
              enabledRef.current &&
              !mutedRef.current &&
              (stateRef.current === VOICE_STATES.LISTENING ||
                stateRef.current === VOICE_STATES.WAITING_FOR_CONTINUATION)
            ) {
              startConversationListening();
            }
          }, 250);
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setErrorMessage("Could not continue voice session.");
      setSyncedState(VOICE_STATES.ERROR);
    }
  }, [
    endConversation,
    flushBufferedSegments,
    resetInactivityTimer,
    responseDelayMs,
    setSyncedState,
    shortSilenceMs,
    stopRecognition,
  ]);

  useEffect(() => {
    startConversationListeningRef.current = startConversationListening;
  }, [startConversationListening]);

  const startStandbyListener = useCallback(() => {
    if (!enabledRef.current || mutedRef.current) return;
    if (typeof window === "undefined") return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    clearVoiceTimers();
    stopRecognition();
    setSessionActive(false);
    setSyncedState(VOICE_STATES.STANDBY);

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onresult = (event) => {
        if (!enabledRef.current || mutedRef.current || stateRef.current !== VOICE_STATES.STANDBY) {
          return;
        }
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const transcript = event.results[i]?.[0]?.transcript || "";
          if (containsWakePhrase(transcript)) {
            stopRecognition();
            setSyncedState(VOICE_STATES.WAKE_WORD_DETECTED);
            setLastHeard('Wake word "Hey Buddy" detected');
            speakAsync("Yes! I'm listening.").then(() => {
              if (enabledRef.current && !mutedRef.current) {
                startConversationListening();
              }
            });
            break;
          }
        }
      };

      rec.onerror = (event) => {
        if (!enabledRef.current || mutedRef.current) return;
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setErrorMessage("Microphone permission denied.");
          setSyncedState(VOICE_STATES.ERROR);
          enabledRef.current = false;
          setHandsFreeEnabled(false);
          stopMediaStream();
          return;
        }
        if (event.error === "audio-capture") {
          setErrorMessage("Microphone disconnected. Attempting recovery...");
          setSyncedState(VOICE_STATES.ERROR);
        }
      };

      rec.onend = () => {
        if (
          enabledRef.current &&
          !mutedRef.current &&
          stateRef.current === VOICE_STATES.STANDBY
        ) {
          clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = setTimeout(() => {
            if (enabledRef.current && !mutedRef.current && stateRef.current === VOICE_STATES.STANDBY) {
              startStandbyListener();
            }
          }, 300);
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setErrorMessage("Unable to start wake-word listener.");
      setSyncedState(VOICE_STATES.ERROR);
    }
  }, [clearVoiceTimers, setSyncedState, speakAsync, startConversationListening, stopMediaStream, stopRecognition]);

  useEffect(() => {
    startStandbyRef.current = startStandbyListener;
  }, [startStandbyListener]);

  const startInterruptionListener = useCallback(() => {
    if (!enabledRef.current || mutedRef.current) return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    stopRecognition();
    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      rec.onresult = (event) => {
        if (stateRef.current !== VOICE_STATES.SPEAKING) return;
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const text = (event.results[i]?.[0]?.transcript || "").trim();
          if (isEndSessionCommand(text)) {
            endConversation(true);
            return;
          }
          if (isInterruptionCommand(text)) {
            if (typeof window !== "undefined" && "speechSynthesis" in window) {
              window.speechSynthesis.cancel();
            }
            onCancelRef.current?.();
            stopRecognition();
            setSyncedState(VOICE_STATES.INTERRUPTED);
            setLastHeard(`Interrupted: "${text}"`);
            startConversationListening();
            return;
          }
        }
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {}
  }, [endConversation, setSyncedState, startConversationListening, stopRecognition]);

  const acquireMicAndStart = useCallback(async () => {
    setErrorMessage("");
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorMessage("Microphone access is not supported in this browser.");
      setSyncedState(VOICE_STATES.ERROR);
      return false;
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMessage("Speech recognition is not supported in this browser. Use Chrome or Edge.");
      setSyncedState(VOICE_STATES.ERROR);
      return false;
    }

    try {
      stopMediaStream();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setMicActive(true);

      const [track] = stream.getAudioTracks();
      if (track) {
        track.enabled = !mutedRef.current;
        track.onended = () => {
          setMicActive(false);
          if (enabledRef.current) {
            setErrorMessage("Microphone disconnected. Reconnecting...");
            setSyncedState(VOICE_STATES.ERROR);
            clearTimeout(reconnectTimerRef.current);
            reconnectTimerRef.current = setTimeout(() => {
              if (enabledRef.current) acquireMicAndStart();
            }, 2000);
          }
        };
      }

      startStandbyListener();
      return true;
    } catch (err) {
      const msg =
        err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError"
          ? "Microphone permission denied. Please allow microphone access to use Hands-Free Mode."
          : "Could not access microphone. Please check your audio device.";
      setErrorMessage(msg);
      setSyncedState(VOICE_STATES.ERROR);
      enabledRef.current = false;
      setHandsFreeEnabled(false);
      return false;
    }
  }, [setSyncedState, startStandbyListener, stopMediaStream]);

  const enableHandsFree = useCallback(async () => {
    enabledRef.current = true;
    mutedRef.current = false;
    setMuted(false);
    setHandsFreeEnabled(true);
    return acquireMicAndStart();
  }, [acquireMicAndStart]);

  const disableHandsFree = useCallback(() => {
    enabledRef.current = false;
    mutedRef.current = false;
    processingLockRef.current = false;
    segmentBufferRef.current = [];
    setSessionActive(false);
    clearVoiceTimers();
    setHandsFreeEnabled(false);
    setMuted(false);
    setErrorMessage("");
    stopRecognition();
    stopMediaStream();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSyncedState(VOICE_STATES.DISABLED);
  }, [clearVoiceTimers, setSyncedState, stopMediaStream, stopRecognition]);

  const toggleMute = useCallback(() => {
    if (!enabledRef.current) return;
    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);

    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }

    if (nextMuted) {
      stopRecognition();
      clearVoiceTimers();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setSyncedState(VOICE_STATES.SESSION_PAUSED);
    } else if (sessionActive) {
      startConversationListening();
    } else {
      startStandbyListener();
    }
  }, [
    clearVoiceTimers,
    sessionActive,
    setSyncedState,
    startConversationListening,
    startStandbyListener,
    stopRecognition,
  ]);

  const speakResponseAndContinue = useCallback(
    async (text) => {
      if (!enabledRef.current) return;
      if (mutedRef.current || !text) {
        if (!mutedRef.current) {
          if (continuousConversation) startConversationListening();
          else startStandbyListener();
        }
        return;
      }

      setSyncedState(VOICE_STATES.SPEAKING);
      startInterruptionListener();
      await speakAsync(text);
      stopRecognition();

      if (!enabledRef.current || mutedRef.current) return;
      if (stateRef.current === VOICE_STATES.SPEAKING) {
        if (continuousConversation) {
          startConversationListening();
        } else {
          startStandbyListener();
        }
      }
    },
    [
      continuousConversation,
      setSyncedState,
      speakAsync,
      startConversationListening,
      startInterruptionListener,
      startStandbyListener,
      stopRecognition,
    ]
  );

  const interruptSpeaking = useCallback(() => {
    if (customAudioRef.current) {
      customAudioRef.current.pause();
      customAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    onCancelRef.current?.();
    stopRecognition();
    if (!enabledRef.current) {
      setSyncedState(VOICE_STATES.DISABLED);
      return;
    }
    setSyncedState(VOICE_STATES.INTERRUPTED);
    if (!mutedRef.current) {
      if (continuousConversation || sessionActive) {
        startConversationListening();
      } else {
        startStandbyListener();
      }
    }
  }, [
    continuousConversation,
    sessionActive,
    setSyncedState,
    startConversationListening,
    startStandbyListener,
    stopRecognition,
  ]);

  useEffect(() => {
    return () => {
      enabledRef.current = false;
      clearVoiceTimers();
      stopRecognition();
      stopMediaStream();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [clearVoiceTimers, stopMediaStream, stopRecognition]);

  return {
    voiceState,
    handsFreeEnabled,
    sessionActive,
    muted,
    micActive,
    supported,
    errorMessage,
    lastHeard,
    enableHandsFree,
    disableHandsFree,
    endConversation,
    resumeConversation: startConversationListening,
    toggleMute,
    speakResponseAndContinue,
    interruptSpeaking,
  };
}
