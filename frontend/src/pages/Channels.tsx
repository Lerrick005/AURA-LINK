import { useState, useEffect } from "react";
import { FaWhatsapp, FaInstagram, FaFacebookMessenger, FaTiktok, FaEnvelope, FaBolt, FaCopy, FaCheck } from "react-icons/fa";

interface Workflow {
  id: string;
  name: string;
  description: string | null;
  status: string;
}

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

const PLATFORMS = [
  { id: "whatsapp", name: "WhatsApp", icon: <FaWhatsapp className="text-3xl text-white" />, color: "bg-[#25D366]", note: "Route Meta WhatsApp Business webhooks through Make.com or Zapier to Auralink." },
  { id: "instagram", name: "Instagram", icon: <FaInstagram className="text-3xl text-white" />, color: "bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-500", note: "Route Instagram Messaging via Make.com's Instagram Business module." },
  { id: "messenger", name: "Messenger", icon: <FaFacebookMessenger className="text-3xl text-white" />, color: "bg-[#0084FF]", note: "Route Messenger webhooks from Meta Developer Console." },
  { id: "tiktok", name: "TikTok", icon: <FaTiktok className="text-3xl text-white" />, color: "bg-black", note: "Route TikTok Business Messaging via an aggregator." },
  { id: "email", name: "Email", icon: <FaEnvelope className="text-3xl text-white" />, color: "bg-red-500", note: "Forward inbound email via SendGrid Inbound Parse or Mailgun." },
];

export default function Channels() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState<string>("");
  const [secret, setSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRotating, setIsRotating] = useState(false);

  const baseUrl = "http://127.0.0.1:8000";

  // Load workflows on mount
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    fetch(`${baseUrl}/api/v1/workflows`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : (data.items || []);
        setWorkflows(list);
        if (list.length > 0) setSelectedWorkflow(list[0].id);
      })
      .catch((err) => console.error("Failed to load workflows:", err));
  }, []);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  };

  const generateSecret = async () => {
    if (!selectedWorkflow) return;
    const token = getToken();
    if (!token) { setError("Not logged in"); return; }
    setIsRotating(true);
    setError(null);
    try {
      const res = await fetch(`${baseUrl}/api/v1/webhooks/workflows/${selectedWorkflow}/rotate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSecret(data.webhook_secret || data.secret || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate secret");
    } finally {
      setIsRotating(false);
    }
  };

  const webhookUrl = selectedWorkflow
    ? `${baseUrl}/api/v1/webhooks/workflows/${selectedWorkflow}`
    : "";

  return (
    <div className="p-8 max-w-6xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Channels</h1>
      <p className="text-gray-500 mb-8">
        Connect communication platforms to Auralink via inbound webhooks. Any platform that can POST JSON can drive your AI.
      </p>

      {/* Webhook setup panel */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm mb-8">
        <div className="flex items-center gap-2 mb-4">
          <FaBolt className="text-blue-600" />
          <h2 className="text-lg font-semibold text-gray-900">Inbound Webhook</h2>
          <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-medium">Live</span>
        </div>
        <p className="text-sm text-gray-600 mb-6">
          Point any platform (Make.com, Zapier, Meta Developer Console, SendGrid) at this URL. Every message creates a real run in Auralink.
        </p>

        {workflows.length === 0 ? (
          <div className="text-sm text-gray-500">
            No workflows yet. Create one on the Workflows page first.
          </div>
        ) : (
          <>
            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Target workflow
              </label>
              <select
                value={selectedWorkflow}
                onChange={(e) => { setSelectedWorkflow(e.target.value); setSecret(null); }}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 bg-white focus:border-blue-400 outline-none"
              >
                {workflows.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Webhook URL (POST)
              </label>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={webhookUrl}
                  className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-gray-700 bg-gray-50 font-mono text-xs"
                />
                <button
                  onClick={() => copyToClipboard(webhookUrl, "url")}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                >
                  {copied === "url" ? <><FaCheck /> Copied</> : <><FaCopy /> Copy</>}
                </button>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Signing secret
              </label>
              {secret ? (
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={secret}
                    className="flex-1 px-3 py-2 border border-green-200 rounded-lg text-gray-700 bg-green-50 font-mono text-xs"
                  />
                  <button
                    onClick={() => copyToClipboard(secret, "secret")}
                    className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                  >
                    {copied === "secret" ? <><FaCheck /> Copied</> : <><FaCopy /> Copy</>}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <button
                    onClick={generateSecret}
                    disabled={isRotating}
                    className="px-4 py-2 bg-gray-900 hover:bg-gray-800 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors"
                  >
                    {isRotating ? "Generating..." : "Generate new secret"}
                  </button>
                  <span className="text-xs text-gray-500">Shown only once — save it immediately.</span>
                </div>
              )}
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <div className="mt-6 pt-6 border-t border-gray-100 text-xs text-gray-500 space-y-1">
              <div><strong>How it works:</strong> your external platform POSTs JSON to the URL above with an <code className="bg-gray-100 px-1 rounded">X-Signature</code> header (HMAC-SHA256 of the body using the signing secret) and an <code className="bg-gray-100 px-1 rounded">X-Timestamp</code> header.</div>
              <div>Auralink verifies the signature, creates a run, and your AI processes the message. The response appears in Executions.</div>
            </div>
          </>
        )}
      </div>

      {/* Platform status cards */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-1">Platform integrations</h2>
        <p className="text-sm text-gray-500 mb-4">
          These require platform-specific OAuth (coming in Stage 5). Until then, use the webhook panel above to route messages through Make.com, Zapier, or any aggregator that already has these platforms approved.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {PLATFORMS.map((p) => (
          <div key={p.id} className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex flex-col">
            <div className="flex items-center gap-3 mb-3">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${p.color}`}>
                {p.icon}
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">{p.name}</h3>
                <div className="text-xs text-gray-400">Via webhook</div>
              </div>
            </div>
            <p className="text-xs text-gray-600 mb-4 flex-1">{p.note}</p>
            <div className="text-xs text-blue-600 font-medium">
              Use the webhook URL above →
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
