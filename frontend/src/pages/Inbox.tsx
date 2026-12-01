import { FaSearch } from "react-icons/fa";

export default function Inbox() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Inbox</h1>
      <p className="text-gray-500 mb-8">Manage all your incoming conversations in one place.</p>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm">
        <div className="p-4 border-b border-gray-100 flex items-center gap-3">
          <FaSearch className="text-gray-400" />
          <input type="text" placeholder="Search messages..." className="w-full outline-none text-gray-700" />
        </div>
        
        <div className="flex flex-col items-center justify-center py-20 text-gray-500">
          <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
            <FaSearch className="text-2xl text-gray-300" />
          </div>
          <p className="text-lg font-medium text-gray-900">No messages yet</p>
          <p className="text-sm mt-1">Connect a channel to start receiving conversations.</p>
        </div>
      </div>
    </div>
  );
}
