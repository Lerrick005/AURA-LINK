import { useState, useEffect } from "react";
import { FaWhatsapp, FaInstagram, FaFacebookMessenger, FaTiktok, FaEnvelope, FaBolt, FaCodeBranch, FaUser, FaBook, FaHeart } from "react-icons/fa";

// Reads the token from whichever storage shape AuthContext uses.
// Your Login/AuthContext stores the whole auth object under key "auth",
// so we look inside it for the token. Also tries legacy "token" key.
function getToken(): string | null {
  const legacy = localStorage.getItem("token");
  if (legacy) return legacy;

  const authRaw = localStorage.getItem("auth");
  if (authRaw) {
    try {
      const auth = JSON.parse(authRaw);
      return (
        auth?.token ||
        auth?.access_token ||
        auth?.tokens?.access_token ||
        null
      );
    } catch {
      return null;
    }
  }
  return null;
}

function ChannelCard({
  name,
  count,
  icon,
  color,
}: {
  name: string;
  count: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-4 shadow-sm w-64">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
        {icon}
      </div>
      <div>
        <div className="font-semibold text-gray-900">{name}</div>
        <div className="text-sm text-gray-500">{count}</div>
      </div>
      <div className="ml-auto w-3 h-3 rounded-full bg-gray-300" />
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState({ total: 0, completed: 0, failed: 0, escalated: 0 });

  useEffect(() => {
    const token = getToken();
    console.log("Token found:", token ? token.substring(0, 20) + "..." : "NONE");
    if (!token) return;

    fetch("http://127.0.0.1:8000/api/v1/runs?limit=100", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        console.log("API Response:", data.total, "runs");
        const runs = data.items || [];
        setStats({
          total: data.total || 0,
          completed: runs.filter((r: any) => r.status === "completed").length,
          failed: runs.filter((r: any) => r.status === "failed").length,
          escalated: runs.filter((r: any) => r.status === "escalated").length,
        });
      })
      .catch((err) => console.error("Failed to load runs:", err));
  }, []);

  return (
    <div className="p-8 relative min-h-screen">
      <div className="flex justify-between items-start mb-8 relative z-10">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Overview</h1>
          <p className="text-gray-500">Every channel, one AI teammate</p>
        </div>
        <div className="text-sm text-gray-500 bg-white px-4 py-2 rounded-lg border border-gray-200">
          Live • {stats.total} runs processed
        </div>
      </div>

      <div className="flex gap-12 relative z-10">
        {/* Left Column - Channels */}
        <div className="flex flex-col gap-6">
          <ChannelCard name="WhatsApp" count="0 msgs" icon={<FaWhatsapp />} color="bg-[#25D366] text-white" />
          <ChannelCard name="Instagram" count="0 msgs" icon={<FaInstagram />} color="bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-500 text-white" />
          <ChannelCard name="Messenger" count="0 msgs" icon={<FaFacebookMessenger />} color="bg-[#0084FF] text-white" />
          <ChannelCard name="TikTok" count="0 msgs" icon={<FaTiktok />} color="bg-black text-white" />
          <ChannelCard name="Email" count="0 msgs" icon={<FaEnvelope />} color="bg-red-500 text-white" />
        </div>

        {/* Center Column - AI Assistant Orb */}
        <div className="flex-1 max-w-md flex flex-col items-center">
          <div className="bg-[#0f172a] rounded-[2rem] p-8 w-full shadow-2xl relative overflow-hidden">
            <div className="text-center text-white/80 font-bold tracking-widest text-sm mb-8">
              AI ASSISTANT
            </div>

            <div className="w-48 h-48 mx-auto rounded-full bg-gradient-to-br from-blue-400 to-blue-700 shadow-[0_0_60px_rgba(59,130,246,0.5)] flex items-center justify-center">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                <div className="w-8 h-8 bg-white rounded-full" />
              </div>
            </div>

            <div className="mt-12 bg-black/40 rounded-xl p-6 text-sm font-mono border border-white/10">
              <div className="text-blue-400 mb-2">System: Auralink engine initialized.</div>
              <div className="text-emerald-400 mb-4">Status: Connected to backend.</div>
              <div className="text-gray-500 pt-4 border-t border-white/10">
                Processed {stats.total} tasks.
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - Stats */}
        <div className="flex flex-col gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 flex gap-4 items-center shadow-sm w-64">
            <div className="w-10 h-10 rounded-full bg-teal-50 flex items-center justify-center text-teal-600">
              <FaBolt />
            </div>
            <div>
              <div className="font-semibold text-gray-900">Completed</div>
              <div className="text-sm text-gray-500">{stats.completed} runs</div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-4 flex gap-4 items-center shadow-sm w-64">
            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
              <FaCodeBranch />
            </div>
            <div>
              <div className="font-semibold text-gray-900">Failed</div>
              <div className="text-sm text-gray-500">{stats.failed} runs</div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-4 flex gap-4 items-center shadow-sm w-64">
            <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center text-orange-600">
              <FaUser />
            </div>
            <div>
              <div className="font-semibold text-gray-900">Escalated</div>
              <div className="text-sm text-gray-500">{stats.escalated} runs</div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-4 flex gap-4 items-center shadow-sm w-64">
            <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center text-purple-600">
              <FaBook />
            </div>
            <div>
              <div className="font-semibold text-gray-900">Knowledge match</div>
              <div className="text-sm text-gray-500">0 tokens</div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-4 flex gap-4 items-center shadow-sm w-64">
            <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center text-red-600">
              <FaHeart />
            </div>
            <div>
              <div className="font-semibold text-gray-900">Sentiment watch</div>
              <div className="text-sm text-gray-500">Active</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}