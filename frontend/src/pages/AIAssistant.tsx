import { useState, useRef, useEffect, useCallback } from "react";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

// Minimal typing for the Web Speech API (not in default TS lib)
type SpeechRecognitionType = {
  new (): {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((event: any) => void) | null;
    onerror: ((event: any) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
    abort: () => void;
  };
};

function getToken(): string | null {
  const legacy = localStorage.getItem("token");
  if (legacy) return legacy;
  const authRaw = localStorage.getItem("auth");
  if (authRaw) {
    try {
      const auth = JSON.parse(authRaw);
      return auth?.token || auth?.access_token || auth?.tokens?.access_token || null;
    } catch {
      return null;
    }
  }
  return null;
}

export default function AIAssistant() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [isStarted, setIsStarted] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const voiceSupported =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
  const ttsSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);

  // Speak text using the browser's built-in TTS
  const speak = useCallback(
    (text: string) => {
      if (!ttsSupported) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [ttsSupported]
  );

  // Send text to the backend and speak the reply
  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isThinking) return;

      const token = getToken();
      if (!token) {
        setError("Not logged in. Please refresh and log in again.");
        return;
      }

      const userMessage: Message = {
        role: "user",
        content: text,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMessage]);
      setInput("");
      setIsThinking(true);
      setError(null);

      try {
        const res = await fetch("http://127.0.0.1:8000/api/v1/assistant/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ message: text }),
        });

        if (!res.ok) {
          const errBody = await res.text();
          throw new Error(`HTTP ${res.status}: ${errBody.slice(0, 200)}`);
        }

        const data = await res.json();
        const reply =
          data.reply || data.response || data.message || "No response received.";

        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: reply, timestamp: new Date() },
        ]);
        speak(reply);
      } catch (err) {
        console.error("Chat error:", err);
        setError(err instanceof Error ? err.message : "Failed to send message");
      } finally {
        setIsThinking(false);
      }
    },
    [isThinking, speak]
  );

  // Start listening with the browser's SpeechRecognition API
  const startListening = useCallback(() => {
    if (!voiceSupported || isListening) return;

    const SR: SpeechRecognitionType =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SR();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;

    let finalTranscript = "";

    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interim += transcript;
        }
      }
      setInput(finalTranscript || interim);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error:", event.error);
      setIsListening(false);
      if (event.error === "not-allowed") {
        setError("Microphone access denied. Please allow it in your browser.");
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      const text = finalTranscript.trim();
      if (text) {
        sendMessage(text);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }, [voiceSupported, isListening, sendMessage]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  // One-click start: open the conversation and immediately listen
  const startConversation = () => {
    setIsStarted(true);
    setError(null);
    // Small delay so the UI renders before the mic permission prompt
    setTimeout(() => {
      if (voiceSupported) startListening();
      else inputRef.current?.focus();
    }, 200);
  };

  // Cleanup speech on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort?.();
      if (ttsSupported) window.speechSynthesis.cancel();
    };
  }, [ttsSupported]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  // ── Welcome screen ──
  if (!isStarted) {
    return (
      <div className="min-h-screen bg-[#0a0f1e] flex flex-col items-center justify-center p-8">
        <div className="text-center mb-12">
          <div className="text-white/60 font-bold tracking-[0.3em] text-xs mb-3">
            AURALINK AI ASSISTANT
          </div>
          <h1 className="text-4xl font-semibold text-white mb-3">
            Your AI teammate is ready
          </h1>
          <p className="text-gray-400 max-w-md">
            Tap the orb, speak, and the AI will answer out loud. You can also
            type if you prefer.
          </p>
        </div>

        <button
          onClick={startConversation}
          className="group relative w-56 h-56 rounded-full bg-gradient-to-br from-blue-400 to-blue-700 shadow-[0_0_80px_rgba(59,130,246,0.6)] hover:shadow-[0_0_120px_rgba(59,130,246,0.9)] transition-all duration-300 flex items-center justify-center"
        >
          <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
            <div className="w-12 h-12 bg-white rounded-full animate-pulse" />
          </div>
        </button>

        <p className="text-gray-500 text-sm mt-8">
          Tap the orb to begin {voiceSupported ? "— microphone will open" : ""}
        </p>

        {!voiceSupported && (
          <p className="text-yellow-500/70 text-xs mt-2 max-w-md text-center">
            Voice input needs Chrome, Edge, or Safari. You can still type below.
          </p>
        )}
      </div>
    );
  }

  // ── Chat screen ──
  const statusText = isListening
    ? "Listening..."
    : isThinking
    ? "Thinking..."
    : isSpeaking
    ? "Speaking..."
    : "Ready";

  const statusColor = isListening
    ? "text-blue-400"
    : isThinking
    ? "text-yellow-400"
    : isSpeaking
    ? "text-purple-400"
    : "text-emerald-400";

  return (
    <div className="min-h-screen bg-[#0a0f1e] flex flex-col">
      {/* Header */}
      <div className="border-b border-white/10 px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-blue-700 shadow-[0_0_20px_rgba(59,130,246,0.5)] ${
              isListening || isSpeaking ? "animate-pulse" : ""
            }`}
          />
          <div>
            <div className="text-white font-medium text-sm">Auralink Assistant</div>
            <div className={`text-xs ${statusColor}`}>{statusText}</div>
          </div>
        </div>
        <button
          onClick={() => {
            setMessages([]);
            setIsStarted(false);
            if (ttsSupported) window.speechSynthesis.cancel();
            recognitionRef.current?.abort?.();
          }}
          className="text-gray-400 hover:text-white text-sm transition-colors"
        >
          New conversation
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.length === 0 && (
            <div className="text-center text-gray-500 py-12">
              <p>
                {isListening
                  ? "Listening... speak your question."
                  : "Speak or type your first message below."}
              </p>
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-5 py-3 ${
                  msg.role === "user"
                    ? "bg-blue-600 text-white"
                    : "bg-white/5 text-gray-100 border border-white/10"
                }`}
              >
                {msg.role === "assistant" && (
                  <div className="text-[10px] font-bold tracking-widest text-blue-400 mb-1">
                    AI ASSISTANT
                  </div>
                )}
                <div className="whitespace-pre-wrap leading-relaxed text-sm">
                  {msg.content}
                </div>
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex justify-start">
              <div className="bg-white/5 border border-white/10 rounded-2xl px-5 py-3">
                <div className="text-[10px] font-bold tracking-widest text-blue-400 mb-1">
                  AI ASSISTANT
                </div>
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-2xl px-5 py-3 text-red-300 text-sm">
              {error}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className="border-t border-white/10 px-8 py-4">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto flex gap-3 items-center">
          {/* Mic button */}
          <button
            type="button"
            onClick={isListening ? stopListening : startListening}
            disabled={!voiceSupported || isThinking}
            title={voiceSupported ? "Voice input" : "Voice not supported in this browser"}
            className={`p-3 rounded-xl transition-colors disabled:opacity-40 ${
              isListening
                ? "bg-red-600 hover:bg-red-500 text-white animate-pulse"
                : "bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10"
            }`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z" />
            </svg>
          </button>

          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isListening
                ? "Listening... speak now"
                : "Type or tap the mic to speak..."
            }
            disabled={isThinking}
            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none focus:border-blue-500/50 transition-colors disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={!input.trim() || isThinking}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-colors"
          >
            {isThinking ? "..." : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}