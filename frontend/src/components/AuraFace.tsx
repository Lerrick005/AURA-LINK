import { useEffect, useState } from "react";

type FaceState = "idle" | "listening" | "thinking" | "speaking";

export default function AuraFace({ state = "idle", size = 220 }: { state?: FaceState; size?: number }) {
  const [pulse, setPulse] = useState(false);

  // Add a subtle breathing effect when idle
  useEffect(() => {
    if (state !== "idle") return;
    const interval = setInterval(() => setPulse(p => !p), 2000);
    return () => clearInterval(interval);
  }, [state]);

  const glow =
    state === "listening" ? "rgba(239,68,68,0.8)"   // Red
    : state === "thinking" ? "rgba(59,130,246,0.8)" // Blue
    : state === "speaking" ? "rgba(168,85,247,0.8)" // Purple
    : "rgba(59,130,246,0.4)";                       // Soft Blue

  const scale = state === "speaking" ? 1.05 : state === "listening" ? 1.02 : pulse ? 1.01 : 1;

  return (
    <div className="flex flex-col items-center justify-center" style={{ width: size, height: size }}>
      <div
        className="relative rounded-[2rem] overflow-hidden transition-all duration-300 flex items-center justify-center bg-[#0a0f1e]"
        style={{
          width: size,
          height: size,
          boxShadow: `0 0 80px ${glow}, inset 0 0 40px rgba(0,0,0,0.8)`,
          transform: `scale(${scale})`,
          border: `2px solid ${state === "idle" ? "rgba(255,255,255,0.1)" : glow}`
        }}
      >
        {/* The Image Asset */}
        <img
          src="/aura.png"
          alt="Aura AI"
          className="w-full h-full object-cover"
        />

        {/* Glowing Overlays for states */}
        {state === "listening" && (
          <div className="absolute inset-0 bg-red-500/20 animate-pulse pointer-events-none" />
        )}
        {state === "speaking" && (
          <div className="absolute inset-0 bg-purple-500/20 animate-pulse pointer-events-none" />
        )}
        
        {/* Thinking Ellipsis */}
        {state === "thinking" && (
          <div className="absolute bottom-6 flex gap-1 bg-black/60 px-3 py-1.5 rounded-full border border-white/10">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: "0ms" }} />
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: "150ms" }} />
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>
        )}
      </div>
    </div>
  );
}
