import { useState } from "react";
import { FaWhatsapp, FaInstagram, FaFacebookMessenger, FaTiktok, FaEnvelope } from "react-icons/fa";

const CHANNELS = [
  { id: "whatsapp", name: "WhatsApp", icon: <FaWhatsapp className="text-3xl text-white" />, color: "bg-[#25D366]", connected: false },
  { id: "instagram", name: "Instagram", icon: <FaInstagram className="text-3xl text-white" />, color: "bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-500", connected: false },
  { id: "messenger", name: "Messenger", icon: <FaFacebookMessenger className="text-3xl text-white" />, color: "bg-[#0084FF]", connected: false },
  { id: "tiktok", name: "TikTok", icon: <FaTiktok className="text-3xl text-white" />, color: "bg-black", connected: false },
  { id: "email", name: "Email", icon: <FaEnvelope className="text-3xl text-white" />, color: "bg-red-500", connected: false },
];

export default function Channels() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Channels</h1>
      <p className="text-gray-500 mb-8">Connect your communication platforms to Auralink.</p>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {CHANNELS.map((c) => (
          <div key={c.id} className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm flex flex-col items-center text-center">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 ${c.color}`}>
              {c.icon}
            </div>
            <h3 className="text-lg font-semibold text-gray-900">{c.name}</h3>
            <p className="text-xs text-gray-500 mb-4 mt-1">Not connected</p>
            <button className="w-full py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors mt-auto">
              Connect
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
