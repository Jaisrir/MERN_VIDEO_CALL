import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Loader2,
  LogOut,
  MessageSquareDashed,
  MessageSquareText,
  Search,
  SendHorizontal,
  Users,
  Video,
  Wifi,
  WifiOff,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import Avatar from "../components/Avatar";
import VideoCall from "../components/VideoCall";
import IncomingCallModal from "../components/IncomingCallModal";
import GroupCallModal from "../components/GroupCallModal";
import IncomingGroupCallPopup from "../components/IncomingGroupCallPopup";

const formatMessageTime = (isoString) => {
  if (!isoString) return "";
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(isoString));
  } catch {
    return "";
  }
};

const formatDateLabel = (isoString) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
  }).format(date);
};

export default function ChatDashboard() {
  const { user, logout } = useAuth();
  const { socket, onlineUsers, isConnected } = useSocket();

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState("");
  const [unreadCounts, setUnreadCounts] = useState({});

  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);

  // Video call state
  const [incomingCall, setIncomingCall] = useState(null);
  const [incomingGroupCall, setIncomingGroupCall] = useState(null);
  const [groupCallModalOpen, setGroupCallModalOpen] = useState(false);
  const [activeCall, setActiveCall] = useState(null); // { roomId, peerId, peerName, roomName, status, isGroup }
  const [toast, setToast] = useState("");

  const messagesEndRef = useRef(null);
  const selectedUserRef = useRef(null);
  const activeCallRef = useRef(null);
  const toastTimerRef = useRef(null);

  selectedUserRef.current = selectedUser;
  activeCallRef.current = activeCall;

  const showToast = useCallback((text) => {
    setToast(text);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast("");
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const onlineSet = useMemo(() => new Set(onlineUsers.map(String)), [onlineUsers]);

  // Fetch all other users
  useEffect(() => {
    let active = true;
    const fetchUsers = async () => {
      setUsersLoading(true);
      setUsersError("");
      try {
        const { data } = await api.get("/api/users");
        if (active) {
          setUsers(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (active) {
          setUsersError(err.response?.data?.message || "Failed to load users.");
        }
      } finally {
        if (active) setUsersLoading(false);
      }
    };

    fetchUsers();
    return () => {
      active = false;
    };
  }, []);

  // Fetch message history when selectedUser changes
  useEffect(() => {
    if (!selectedUser?._id) {
      setMessages([]);
      setMessagesError("");
      return;
    }

    let active = true;
    const fetchMessages = async () => {
      setMessagesLoading(true);
      setMessagesError("");
      try {
        const { data } = await api.get(`/api/messages/${selectedUser._id}`);
        if (active) {
          setMessages(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (active) {
          setMessagesError(
            err.response?.data?.message || "Failed to load chat history."
          );
        }
      } finally {
        if (active) setMessagesLoading(false);
      }
    };

    fetchMessages();
    setUnreadCounts((prev) => {
      if (!prev[selectedUser._id]) return prev;
      const next = { ...prev };
      delete next[selectedUser._id];
      return next;
    });

    return () => {
      active = false;
    };
  }, [selectedUser?._id]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, selectedUser?._id]);

  // Wire up Socket.io real-time chat & video call signaling events
  useEffect(() => {
    if (!socket) return;

    const handleReceiveMessage = (incomingMsg) => {
      if (!incomingMsg) return;
      const senderId = String(incomingMsg.senderId);
      const currentSelectedId = selectedUserRef.current?._id
        ? String(selectedUserRef.current._id)
        : null;

      if (currentSelectedId && senderId === currentSelectedId) {
        setMessages((prev) => {
          if (incomingMsg._id && prev.some((m) => m._id === incomingMsg._id)) {
            return prev;
          }
          return [...prev, incomingMsg];
        });
      } else {
        setUnreadCounts((prev) => ({
          ...prev,
          [senderId]: (prev[senderId] || 0) + 1,
        }));
      }
    };

    const handleIncomingCall = (payload) => {
      if (!payload?.roomId || !payload?.from) return;
      // If already in a call, auto-reject busy
      if (activeCallRef.current) {
        socket.emit("reject-call", { to: payload.from });
        return;
      }
      setIncomingCall({
        from: String(payload.from),
        callerName: payload.callerName || "Unknown Caller",
        roomId: payload.roomId,
      });
    };

    const handleCallAccepted = () => {
      setActiveCall((prev) => (prev ? { ...prev, status: "connected" } : prev));
    };

    const handleCallRejected = () => {
      if (activeCallRef.current?.isGroup) return;
      setActiveCall(null);
      showToast("Call was declined.");
    };

    const handleCallEnded = () => {
      setIncomingCall(null);
      if (activeCallRef.current?.isGroup) return;
      setActiveCall(null);
      showToast("Call ended.");
    };

    const handleCallUnavailable = () => {
      if (activeCallRef.current?.isGroup) return;
      setActiveCall(null);
      showToast("User is currently offline.");
    };

    const handleIncomingGroupCall = (payload) => {
      if (!payload?.roomId) return;
      // Don't interrupt if user is already inside this exact room
      if (activeCallRef.current?.roomId === payload.roomId) return;
      setIncomingGroupCall({
        roomId: String(payload.roomId),
        roomName: payload.roomName || "Group Video Call",
        callerId: payload.callerId ? String(payload.callerId) : "",
        callerName: payload.callerName || "Someone",
      });
    };

    socket.on("receive-message", handleReceiveMessage);
    socket.on("incoming-call", handleIncomingCall);
    socket.on("incoming-group-call", handleIncomingGroupCall);
    socket.on("call-accepted", handleCallAccepted);
    socket.on("call-rejected", handleCallRejected);
    socket.on("call-ended", handleCallEnded);
    socket.on("call-unavailable", handleCallUnavailable);

    return () => {
      socket.off("receive-message", handleReceiveMessage);
      socket.off("incoming-call", handleIncomingCall);
      socket.off("incoming-group-call", handleIncomingGroupCall);
      socket.off("call-accepted", handleCallAccepted);
      socket.off("call-rejected", handleCallRejected);
      socket.off("call-ended", handleCallEnded);
      socket.off("call-unavailable", handleCallUnavailable);
    };
  }, [socket, showToast]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    const trimmed = messageText.trim();
    if (!trimmed || !selectedUser || !socket || sending) return;

    setSending(true);
    setMessageText("");

    socket.emit(
      "send-message",
      {
        receiverId: selectedUser._id,
        text: trimmed,
      },
      (response) => {
        setSending(false);
        if (response?.ok && response.message) {
          setMessages((prev) => {
            if (prev.some((m) => m._id === response.message._id)) return prev;
            return [...prev, response.message];
          });
        } else {
          setMessageText(trimmed);
          showToast(response?.error || "Failed to send message.");
        }
      }
    );
  };

  const handleStartCall = () => {
    if (!selectedUser || !user || !socket) return;

    if (!onlineSet.has(String(selectedUser._id))) {
      showToast(`${selectedUser.username} is offline right now.`);
      return;
    }

    const roomId = [String(user._id), String(selectedUser._id)].sort().join("_");

    socket.emit("call-user", {
      to: selectedUser._id,
      from: user._id,
      callerName: user.username,
      roomId,
    });

    setActiveCall({
      roomId,
      peerId: String(selectedUser._id),
      peerName: selectedUser.username,
      status: "calling",
      isGroup: false,
    });
  };

  const handleAcceptCall = () => {
    if (!incomingCall || !socket) return;

    socket.emit("accept-call", {
      to: incomingCall.from,
      roomId: incomingCall.roomId,
    });

    setActiveCall({
      roomId: incomingCall.roomId,
      peerId: incomingCall.from,
      peerName: incomingCall.callerName,
      status: "connected",
      isGroup: false,
    });
    setIncomingCall(null);
  };

  const handleRejectCall = () => {
    if (!incomingCall || !socket) {
      setIncomingCall(null);
      return;
    }
    socket.emit("reject-call", { to: incomingCall.from });
    setIncomingCall(null);
  };

  const handleStartGroupCall = ({ roomId, roomName, invitedUserIds }) => {
    if (!user || !socket || !roomId) return;

    if (Array.isArray(invitedUserIds) && invitedUserIds.length > 0) {
      socket.emit("start-group-call", {
        roomId,
        roomName,
        callerId: user._id,
        callerName: user.username,
        invitedUserIds,
      });
    }

    setGroupCallModalOpen(false);
    setActiveCall({
      roomId,
      roomName,
      peerId: null,
      peerName: roomName,
      status: "connected",
      isGroup: true,
    });
  };

  const handleJoinGroupRoom = ({ roomId, roomName }) => {
    if (!roomId) return;
    setGroupCallModalOpen(false);
    setIncomingGroupCall(null);
    setActiveCall({
      roomId,
      roomName: roomName || "Group Video Call",
      peerId: null,
      peerName: roomName || "Group Video Call",
      status: "connected",
      isGroup: true,
    });
  };

  const handleJoinIncomingGroupCall = () => {
    if (!incomingGroupCall) return;
    handleJoinGroupRoom({
      roomId: incomingGroupCall.roomId,
      roomName: incomingGroupCall.roomName,
    });
  };

  const handleDeclineIncomingGroupCall = () => {
    setIncomingGroupCall(null);
  };

  const handleEndCall = useCallback(() => {
    const current = activeCallRef.current;
    // Only emit 1-on-1 end-call when leaving a 1-on-1 call; group rooms stay open
    if (current && !current.isGroup && current.peerId && socket) {
      socket.emit("end-call", { to: current.peerId });
    }
    setActiveCall(null);
  }, [socket]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? users.filter(
          (u) =>
            u.username?.toLowerCase().includes(q) ||
            u.email?.toLowerCase().includes(q)
        )
      : users;

    // Sort online users to the top, then alphabetically
    return [...list].sort((a, b) => {
      const aOnline = onlineSet.has(String(a._id)) ? 1 : 0;
      const bOnline = onlineSet.has(String(b._id)) ? 1 : 0;
      if (bOnline !== aOnline) return bOnline - aOnline;
      return (a.username || "").localeCompare(b.username || "");
    });
  }, [users, searchQuery, onlineSet]);

  const isSelectedOnline = selectedUser
    ? onlineSet.has(String(selectedUser._id))
    : false;

  const onlineCount = useMemo(
    () => users.filter((u) => onlineSet.has(String(u._id))).length,
    [users, onlineSet]
  );

  // Group messages with date labels
  const messagesWithDates = useMemo(() => {
    const items = [];
    let lastDate = "";
    for (const msg of messages) {
      const dateKey = msg.createdAt ? new Date(msg.createdAt).toDateString() : "";
      if (dateKey && dateKey !== lastDate) {
        items.push({ type: "date", id: `date-${dateKey}`, label: formatDateLabel(msg.createdAt) });
        lastDate = dateKey;
      }
      items.push({ type: "message", id: msg._id || `${msg.senderId}-${msg.createdAt}`, data: msg });
    }
    return items;
  }, [messages]);

  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-[#0b0d12] text-slate-100">
      {/* Subtle toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-xl border border-slate-700 bg-[#1c212e]/95 px-4 py-2.5 text-sm font-medium text-slate-100 shadow-2xl backdrop-blur"
        >
          {toast}
        </div>
      )}

      {/* Left Sidebar */}
      <aside
        className={`${
          selectedUser ? "hidden md:flex" : "flex"
        } w-full flex-col border-r border-slate-800/90 bg-[#11141c] md:w-80 lg:w-[340px]`}
      >
        {/* App Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/20">
              <MessageSquareText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-white">PulseChat</p>
              <p className="flex items-center gap-1 text-[11px] text-slate-400">
                {isConnected ? (
                  <>
                    <Wifi className="h-3 w-3 text-emerald-400" />
                    <span className="text-emerald-400">Live</span>
                    <span className="text-slate-600">•</span>
                    <span>{onlineCount} online</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3 text-amber-400" />
                    <span className="text-amber-400">Connecting…</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setGroupCallModalOpen(true)}
            title="Start or join a group video call"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600/20 px-2.5 py-2 text-xs font-semibold text-indigo-300 ring-1 ring-indigo-500/35 transition hover:bg-indigo-600 hover:text-white hover:ring-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Group Call</span>
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-slate-800/60 p-3">
          <label htmlFor="user-search" className="sr-only">
            Search users
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="user-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search people…"
              className="w-full rounded-xl border border-slate-800 bg-[#0b0d12] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500/80 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        {/* Users List */}
        <div className="flex-1 overflow-y-auto px-2 py-2">
          <div className="mb-1.5 flex items-center gap-1.5 px-2.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <Users className="h-3.5 w-3.5" />
            <span>Direct Messages</span>
          </div>

          {usersLoading ? (
            <div className="flex items-center justify-center py-12 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : usersError ? (
            <p className="px-3 py-6 text-center text-xs text-rose-300">
              {usersError}
            </p>
          ) : filteredUsers.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-slate-300">No users found</p>
              <p className="mt-1 text-xs text-slate-500">
                {searchQuery
                  ? "Try a different search term."
                  : "Register another account to start chatting."}
              </p>
            </div>
          ) : (
            <ul className="space-y-1" role="list">
              {filteredUsers.map((person) => {
                const id = String(person._id);
                const isOnline = onlineSet.has(id);
                const isSelected = selectedUser && String(selectedUser._id) === id;
                const unread = unreadCounts[id] || 0;

                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => setSelectedUser(person)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                        isSelected
                          ? "bg-indigo-600/20 text-white ring-1 ring-indigo-500/40"
                          : "text-slate-200 hover:bg-[#1c212e]"
                      }`}
                    >
                      <Avatar
                        name={person.username}
                        avatar={person.avatar}
                        size="md"
                        isOnline={isOnline}
                        showStatus
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium">
                            {person.username}
                          </span>
                          {unread > 0 && (
                            <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-indigo-500 px-1.5 py-0.5 text-[11px] font-bold text-white">
                              {unread}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-400">
                          {isOnline ? (
                            <span className="text-emerald-400">Online</span>
                          ) : (
                            "Offline"
                          )}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Logged-in User Footer */}
        <div className="border-t border-slate-800/80 bg-[#0d1017] p-3">
          <div className="flex items-center gap-3">
            <Avatar
              name={user?.username}
              avatar={user?.avatar}
              size="md"
              isOnline={isConnected}
              showStatus
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {user?.username}
              </p>
              <p className="truncate text-xs text-slate-400">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Log out"
              aria-label="Log out"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-[#161a24] text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Right Chat Panel */}
      <main
        className={`${
          selectedUser ? "flex" : "hidden md:flex"
        } flex-1 flex-col bg-[#0b0d12]`}
      >
        {!selectedUser ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-800 bg-[#11141c] text-indigo-400 shadow-lg">
              <MessageSquareDashed className="h-8 w-8" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-white">
              Select a conversation
            </h1>
            <p className="mt-2 max-w-sm text-sm text-slate-400">
              Choose anyone from the sidebar to send instant messages or launch a
              1-on-1 HD video call.
            </p>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <header className="flex items-center justify-between border-b border-slate-800/90 bg-[#11141c]/95 px-4 py-3 backdrop-blur sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  aria-label="Back to users list"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-300 transition hover:bg-[#1c212e] hover:text-white md:hidden"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <Avatar
                  name={selectedUser.username}
                  avatar={selectedUser.avatar}
                  size="md"
                  isOnline={isSelectedOnline}
                  showStatus
                />
                <div className="min-w-0">
                  <h1 className="truncate text-sm font-semibold text-white sm:text-base">
                    {selectedUser.username}
                  </h1>
                  <p className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span
                      className={`inline-block h-1.5 w-1.5 rounded-full ${
                        isSelectedOnline ? "bg-emerald-400" : "bg-slate-500"
                      }`}
                    />
                    {isSelectedOnline ? "Online" : "Offline"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleStartCall}
                disabled={!isSelectedOnline}
                title={
                  isSelectedOnline
                    ? `Start video call with ${selectedUser.username}`
                    : `${selectedUser.username} is offline`
                }
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none sm:text-sm"
              >
                <Video className="h-4 w-4" />
                <span className="hidden sm:inline">Video Call</span>
              </button>
            </header>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
              {messagesLoading ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : messagesError ? (
                <div className="flex h-full items-center justify-center">
                  <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                    {messagesError}
                  </p>
                </div>
              ) : messagesWithDates.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <Avatar
                    name={selectedUser.username}
                    avatar={selectedUser.avatar}
                    size="lg"
                  />
                  <p className="mt-4 text-base font-medium text-white">
                    Say hello to {selectedUser.username}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    No messages yet. Start the conversation below.
                  </p>
                </div>
              ) : (
                <div className="mx-auto flex max-w-4xl flex-col gap-2">
                  {messagesWithDates.map((item) => {
                    if (item.type === "date") {
                      return (
                        <div key={item.id} className="my-3 flex justify-center">
                          <span className="rounded-full border border-slate-800 bg-[#161a24] px-3 py-1 text-[11px] font-medium text-slate-400">
                            {item.label}
                          </span>
                        </div>
                      );
                    }

                    const msg = item.data;
                    const isMine = String(msg.senderId) === String(user?._id);

                    return (
                      <div
                        key={item.id}
                        className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 shadow-sm sm:max-w-[70%] ${
                            isMine
                              ? "rounded-br-md bg-indigo-600 text-white"
                              : "rounded-bl-md border border-slate-800 bg-[#161a24] text-slate-100"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                            {msg.text}
                          </p>
                          <p
                            className={`mt-1 text-right text-[10px] ${
                              isMine ? "text-indigo-200/80" : "text-slate-400"
                            }`}
                          >
                            {formatMessageTime(msg.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Message Input Bar */}
            <form
              onSubmit={handleSendMessage}
              className="border-t border-slate-800/90 bg-[#11141c] px-4 py-3 sm:px-5"
            >
              <div className="mx-auto flex max-w-4xl items-center gap-2.5">
                <label htmlFor="chat-message-input" className="sr-only">
                  Message {selectedUser.username}
                </label>
                <input
                  id="chat-message-input"
                  type="text"
                  autoComplete="off"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder={`Message ${selectedUser.username}…`}
                  className="flex-1 rounded-xl border border-slate-700/80 bg-[#0b0d12] px-4 py-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="submit"
                  disabled={!messageText.trim() || sending || !isConnected}
                  aria-label="Send message"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <SendHorizontal className="h-4 w-4" />
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </main>

      {/* Incoming 1-on-1 Call Modal */}
      <IncomingCallModal
        incomingCall={incomingCall}
        onAccept={handleAcceptCall}
        onReject={handleRejectCall}
      />

      {/* Incoming Group Call Invite Popup */}
      <IncomingGroupCallPopup
        invite={incomingGroupCall}
        onJoin={handleJoinIncomingGroupCall}
        onDecline={handleDeclineIncomingGroupCall}
      />

      {/* Create / Join Group Call Modal */}
      <GroupCallModal
        isOpen={groupCallModalOpen}
        users={users}
        onlineSet={onlineSet}
        onClose={() => setGroupCallModalOpen(false)}
        onStartGroupCall={handleStartGroupCall}
        onJoinRoom={handleJoinGroupRoom}
      />

      {/* Active Video Call Modal (1-on-1 or Group) */}
      {activeCall && user && (
        <VideoCall
          roomId={activeCall.roomId}
          currentUser={user}
          peerName={activeCall.peerName}
          roomName={activeCall.roomName}
          callStatus={activeCall.status}
          isGroup={Boolean(activeCall.isGroup)}
          onClose={handleEndCall}
        />
      )}
    </div>
  );
}
