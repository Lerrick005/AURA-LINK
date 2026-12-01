import { useState, useCallback, useEffect, useRef } from "react";

type VoiceState = "idle" | "listening" | "thinking" | "speaking";

function getToken(): string | null {
  const legacy = localStorage.getItem("token");
  if (legacy) return legacy;
  const authRaw = localStorage.getItem("auth");
  if (authRaw) {
    try {
      const auth = JSON.parse(authRaw);
      return auth?.token || auth?.access_token || auth?.tokens?.access_token || null;
    } catch { return null; }
  }
  return null;
}

export default function VoiceOrb({ size = 192 }: { size?: number }) {
  const [state, setState] = useState<VoiceState>("idle");
  const [transcript, setTranscript] = useState("");
  const [lastReply, setLastReply] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const shouldKeepListeningRef = useRef<boolean>(false);
  const isProcessingRef = useRef<boolean>(false); // Locks double-sends

  const voiceSupported =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
  const ttsSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  const speak = useCallback((text: string) => {
    if (!ttsSupported || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.0;
    u.onstart = () => setState("speaking");
    u.onend = () => {
      isProcessingRef.current = false; // Unlock when TTS finishes
      setState("idle");
      if (shouldKeepListeningRef.current) {
        setState("listening");
        restartListeningRef.current();
      }
    };
    u.onerror = () => {
      isProcessingRef.current = false;
      setState("idle");
      if (shouldKeepListeningRef.current) restartListeningRef.current();
    };
    window.speechSynthesis.speak(u);
  }, [ttsSupported]);

  const sendMessage = useCallback(async (text: string) => {
    if (isProcessingRef.current) return; // Block double-sends
    isProcessingRef.current = true;
    
    const token = getToken();
    if (!token) { setError("Not logged in"); setState("idle"); return; }
    
    setState("thinking");
    setTranscript(""); // Clear transcript immediately so it doesn't resend
    
    try {
      const res = await fetch("http://127.0.0.1:8000/api/v1/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: text }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const reply = data.reply || data.response || data.message || "";
      
      if (reply.trim()) {
        setLastReply(reply);
        speak(reply); // isProcessing unlocks in the TTS onend callback
      } else {
        isProcessingRef.current = false;
        setState("idle");
        if (shouldKeepListeningRef.current) restartListeningRef.current();
      }
    } catch (err) {
      console.error("Chat error:", err);
      setError(err instanceof Error ? err.message : "Failed");
      isProcessingRef.current = false;
      setState("idle");
    }
  }, [speak]);

  const restartListeningRef = useRef<() => void>(() => {});

  const restartListening = useCallback(() => {
    if (!shouldKeepListeningRef.current || !voiceSupported || isProcessingRef.current) return;
    
    // FIX: Stop old microphone instance before starting a new one
    try { recognitionRef.current?.abort?.(); } catch {}

    try {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recog = new SR();
      recog.lang = "en-US";
      recog.continuous = true;
      recog.interimResults = true;

      let finalText = "";

      recog.onresult = (event: any) => {
        if (isProcessingRef.current) return; // Ignore mic while AI is thinking/speaking
        
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += t;
          else interim += t;
        }
        
        setTranscript(finalText || interim);

        // When sentence is finalized, send it
        if (finalText.trim()) {
          const textToSend = finalText.trim();
          finalText = ""; // Clear local accumulator so it doesn't repeat
          try { recog.stop(); } catch {} // Pause mic while sending
          sendMessage(textToSend);
        }
      };

      recog.onerror = (event: any) => {
        if (event.error === "no-speech" && shouldKeepListeningRef.current) {
          setTimeout(() => restartListeningRef.current(), 300);
          return;
        }
        if (event.error === "not-allowed") {
          setError("Microphone access denied");
          shouldKeepListeningRef.current = false;
        }
        setState("idle");
      };

      recog.onend = () => {
        // Restart if we are idle and still supposed to be listening
        if (shouldKeepListeningRef.current && !isProcessingRef.current && (state !== "thinking" && state !== "speaking")) {
          setTimeout(() => restartListeningRef.current(), 250);
        }
      };

      recognitionRef.current = recog;
      recog.start();
      setState("listening");
      setError(null);
    } catch (e) {
      console.error("Failed to start recognition:", e);
      setState("idle");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceSupported, sendMessage, state]);

  useEffect(() => {
    restartListeningRef.current = restartListening;
  }, [restartListening]);

  const stopAll = useCallback(() => {
    shouldKeepListeningRef.current = false;
    isProcessingRef.current = false;
    try { recognitionRef.current?.abort?.(); } catch {}
    if (ttsSupported) window.speechSynthesis.cancel();
    setState("idle");
    setTranscript("");
    setLastReply("");
  }, [ttsSupported]);

  const handleOrbClick = useCallback(() => {
    if (state === "idle") {
      shouldKeepListeningRef.current = true;
      setTranscript("");
      setLastReply("");
      setError(null);
      restartListening();
    } else {
      stopAll();
    }
  }, [state, restartListening, stopAll]);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      try { recognitionRef.current?.abort?.(); } catch {}
      if (ttsSupported) window.speechSynthesis.cancel();
    };
  }, [ttsSupported]);

  const ring =
    state === "listening" ? "shadow-[0_0_100px_rgba(239,68,68,0.9)]"
    : state === "thinking" ? "shadow-[0_0_100px_rgba(59,130,246,0.9)]"
    : state === "speaking" ? "shadow-[0_0_100px_rgba(168,85,247,0.9)]"
    : "shadow-[0_0_60px_rgba(59,130,246,0.5)]";
  const pulse = state !== "idle" ? "animate-pulse" : "";

  return (
    <div className="flex flex-col items-center">
      <button
        onClick={handleOrbClick}
        className={`relative rounded-full bg-gradient-to-br from-blue-400 to-blue-700 ${ring} ${pulse} transition-all duration-300 flex items-center justify-center`}
        style={{ width: size, height: size }}
      >
        <div
          className="bg-white/20 rounded-full flex items-center justify-center"
          style={{ width: size * 0.33, height: size * 0.33 }}
        >
          {state === "listening" ? (
            <svg width={size * 0.18} height={size * 0.18} viewBox="0 0 24 24" fill="white">
              <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z" />
            </svg>
          ) : state === "thinking" ? (
            <div className="w-2 h-2 bg-white rounded-full animate-bounce" />
          ) : state === "speaking" ? (
            <svg width={size * 0.18} height={size * 0.18} viewBox="0 0 24 24" fill="white">
              <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05A4.5 4.5 0 0 0 16.5 12zM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06a9 9 0 0 0 0-17.54z" />
            </svg>
          ) : (
            <div className="w-3 h-3 bg-white rounded-full" />
          )}
        </div>
      </button>

      <div className="mt-4 text-sm text-gray-400 min-h-[20px] text-center">
        {state === "listening" && "Listening... (click orb to stop)"}
        {state === "thinking" && "Thinking..."}
        {state === "speaking" && "Speaking... (click orb to interrupt)"}
        {state === "idle" && "Click the orb to speak — stays on until you click again"}
      </div>

      {transcript && (
        <div className="mt-2 text-xs text-blue-300 max-w-md text-center italic">
          "{transcript}"
        </div>
      )}
      {lastReply && state !== "thinking" && (
        <div className="mt-2 text-xs text-gray-300 max-w-md text-center">
          {lastReply.length > 140 ? lastReply.slice(0, 140) + "..." : lastReply}
        </div>
      )}

      {error && <div className="mt-2 text-xs text-red-400">{error}</div>}
    </div>
  );
}
