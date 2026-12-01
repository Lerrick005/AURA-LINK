import { useState, useCallback, useEffect, useRef } from "react";
import AuraFace from "./AuraFace";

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

function getUserDisplayName(): string {
  // Try to get name from auth blob if it's there
  const authRaw = localStorage.getItem("auth");
  if (authRaw) {
    try {
      const auth = JSON.parse(authRaw);
      if (auth.user?.email) {
        // Return the part before the @ as a name (e.g., admin@acme.com -> admin)
        return auth.user.email.split("@")[0];
      }
    } catch {}
  }
  // Fallback if not found
  return "there";
}

export default function VoiceOrb({ size = 192 }: { size?: number }) {
  const [state, setState] = useState<VoiceState>("idle");
  const [transcript, setTranscript] = useState("");
  const [lastReply, setLastReply] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const shouldKeepListeningRef = useRef<boolean>(false);
  const isProcessingRef = useRef<boolean>(false);
  const hasGreetedRef = useRef<boolean>(false); // Prevents repeating the greeting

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
      isProcessingRef.current = false;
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
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    
    const token = getToken();
    if (!token) { setError("Not logged in"); setState("idle"); return; }
    
    setState("thinking");
    setTranscript("");
    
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
        speak(reply);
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
    
    try { recognitionRef.current?.abort?.(); } catch {}

    try {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recog = new SR();
      recog.lang = "en-US";
      recog.continuous = true;
      recog.interimResults = true;

      let finalText = "";

      recog.onresult = (event: any) => {
        if (isProcessingRef.current) return;
        
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += t;
          else interim += t;
        }
        
        setTranscript(finalText || interim);

        if (finalText.trim()) {
          const textToSend = finalText.trim();
          finalText = "";
          try { recog.stop(); } catch {}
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
  }, [voiceSupported, sendMessage, state]);

  useEffect(() => {
    restartListeningRef.current = restartListening;
  }, [restartListening]);

  const handleOrbClick = useCallback(() => {
    if (state === "idle") {
      shouldKeepListeningRef.current = true;
      setTranscript("");
      setLastReply("");
      setError(null);
      
      // If this is the first time clicking, send an invisible prompt to greet the user
      if (!hasGreetedRef.current) {
        hasGreetedRef.current = true;
        const name = getUserDisplayName();
        sendMessage(`The user's name is ${name}. Please greet them warmly, introduce yourself as Aura, and ask how you can help. Keep it brief (1-2 sentences).`);
        return; // sendMessage will handle TTS and restart listening when done
      }

      restartListening();
    } else {
      // Stop everything
      shouldKeepListeningRef.current = false;
      isProcessingRef.current = false;
      try { recognitionRef.current?.abort?.(); } catch {}
      if (ttsSupported) window.speechSynthesis.cancel();
      setState("idle");
      setTranscript("");
      setLastReply("");
    }
  }, [state, restartListening, sendMessage, ttsSupported]);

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
        className={`relative rounded-full bg-transparent ${ring} ${pulse} transition-all duration-300 flex items-center justify-center`}
        style={{ width: size, height: size }}
      >
        <AuraFace state={state} size={size * 0.9} />
      </button>

      <div className="mt-4 text-sm text-gray-400 min-h-[20px] text-center">
        {state === "listening" && "Listening... (click orb to stop)"}
        {state === "thinking" && "Thinking..."}
        {state === "speaking" && "Speaking... (click orb to interrupt)"}
        {state === "idle" && (hasGreetedRef.current ? "Click the orb to speak — stays on until you click again" : "Click the orb to speak")}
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
