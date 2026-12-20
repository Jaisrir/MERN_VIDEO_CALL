import { useEffect, useMemo, useRef, useState } from "react";
import { Check, LogIn, Users, Video, X } from "lucide-react";
import Avatar from "./Avatar";

export default function GroupCallModal({
  isOpen,
  users,
  onlineSet,
  onClose,
  onStartGroupCall,
  onJoinRoom,
}) {
  const dialogRef = useRef(null);
  const pointerDownOutsideRef = useRef(false);

  const [activeTab, setActiveTab] = useState("new"); // "new" | "join"
  const [roomName, setRoomName] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [joinRoomId, setJoinRoomId] = useState("");
  const [joinError, setJoinError] = useState("");

  // Sync modal open state with native <dialog>
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Reset transient state when closed
  useEffect(() => {
    if (!isOpen) {
      setJoinError("");
    }
  }, [isOpen]);

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      const aOnline = onlineSet.has(String(a._id)) ? 1 : 0;
      const bOnline = onlineSet.has(String(b._id)) ? 1 : 0;
      if (bOnline !== aOnline) return bOnline - aOnline;
      return (a.username || "").localeCompare(b.username || "");
    });
  }, [users, onlineSet]);

  const onlineUserIds = useMemo(
    () => sortedUsers.filter((u) => onlineSet.has(String(u._id))).map((u) => String(u._id)),
    [sortedUsers, onlineSet]
  );

  const toggleUser = (id) => {
    const strId = String(id);
    setSelectedIds((prev) =>
      prev.includes(strId) ? prev.filter((item) => item !== strId) : [...prev, strId]
    );
  };

  const handleSelectAllOnline = () => {
    if (onlineUserIds.length === 0) return;
    const allOnlineSelected = onlineUserIds.every((id) => selectedIds.includes(id));
    if (allOnlineSelected) {
      setSelectedIds((prev) => prev.filter((id) => !onlineUserIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...onlineUserIds])));
    }
  };

  const handleStart = (e) => {
    e.preventDefault();
    const roomId = `group_${Date.now()}`;
    const trimmedName = roomName.trim() || "Group Video Call";

    onStartGroupCall({
      roomId,
      roomName: trimmedName,
      invitedUserIds: selectedIds,
    });

    setRoomName("");
    setSelectedIds([]);
  };

  const handleJoin = (e) => {
    e.preventDefault();
    const trimmed = joinRoomId.trim();
    if (!trimmed) {
      setJoinError("Please enter or paste a valid Room ID.");
      return;
    }

    setJoinError("");
    setJoinRoomId("");
    onJoinRoom({ roomId: trimmed, roomName: "Group Video Call" });
  };

  // Fallback light-dismiss for browsers without <dialog closedby="any">
  const isPointerOutside = (e) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };

  const handlePointerDown = (e) => {
    pointerDownOutsideRef.current = isPointerOutside(e);
  };

  const handlePointerUp = (e) => {
    if (pointerDownOutsideRef.current && isPointerOutside(e)) {
      onClose();
    }
    pointerDownOutsideRef.current = false;
  };

  const handleCancel = (e) => {
    e.preventDefault();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      onCancel={handleCancel}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      aria-labelledby="group-call-modal-title"
      className="m-auto w-[min(94vw,460px)] overflow-hidden rounded-2xl border border-slate-700/80 bg-[#11141c] p-0 text-slate-100 shadow-2xl"
    >
      <div className="flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800/90 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              <Users className="h-4 w-4" />
            </span>
            <div>
              <h1
                id="group-call-modal-title"
                className="text-base font-semibold text-white"
              >
                Group Video Call
              </h1>
              <p className="text-xs text-slate-400">
                Start a new room or join with an ID
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close group call dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Group call options"
          className="grid grid-cols-2 gap-1.5 border-b border-slate-800/80 bg-[#0d1017] p-2"
        >
          <button
            type="button"
            role="tab"
            id="tab-new-group-call"
            aria-selected={activeTab === "new"}
            aria-controls="panel-new-group-call"
            onClick={() => setActiveTab("new")}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === "new"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
            }`}
          >
            <Video className="h-4 w-4" />
            <span>New Group Call</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-join-group-call"
            aria-selected={activeTab === "join"}
            aria-controls="panel-join-group-call"
            onClick={() => setActiveTab("join")}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === "join"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
            }`}
          >
            <LogIn className="h-4 w-4" />
            <span>Join by Room ID</span>
          </button>
        </div>

        {/* Tab Panels */}
        <div className="p-5">
          {activeTab === "new" ? (
            <form
              id="panel-new-group-call"
              role="tabpanel"
              aria-labelledby="tab-new-group-call"
              onSubmit={handleStart}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="group-room-name"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Room Name <span className="text-slate-500">(optional)</span>
                </label>
                <input
                  id="group-room-name"
                  type="text"
                  maxLength={60}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="e.g. Team Standup, Friday Hangout"
                  className="w-full rounded-xl border border-slate-700/90 bg-[#0b0d12] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300">
                    Invite people ({selectedIds.length} selected)
                  </span>
                  {onlineUserIds.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSelectAllOnline}
                      className="text-xs font-medium text-indigo-400 transition hover:text-indigo-300"
                    >
                      {onlineUserIds.every((id) => selectedIds.includes(id))
                        ? "Clear online"
                        : "Select all online"}
                    </button>
                  )}
                </div>

                {sortedUsers.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-[#0b0d12] px-4 py-6 text-center text-xs text-slate-400">
                    No other users found yet. You can still start a room and share
                    the Room ID.
                  </div>
                ) : (
                  <ul
                    className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-slate-800 bg-[#0b0d12] p-2"
                    role="list"
                  >
                    {sortedUsers.map((person) => {
                      const id = String(person._id);
                      const isOnline = onlineSet.has(id);
                      const isChecked = selectedIds.includes(id);

                      return (
                        <li key={id}>
                          <label
                            className={`flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 transition ${
                              isChecked
                                ? "bg-indigo-600/20 ring-1 ring-indigo-500/40"
                                : "hover:bg-[#161a24]"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleUser(id)}
                              className="sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                                isChecked
                                  ? "border-indigo-500 bg-indigo-500 text-white"
                                  : "border-slate-600 bg-transparent"
                              }`}
                            >
                              {isChecked && <Check className="h-3 w-3" />}
                            </span>
                            <Avatar
                              name={person.username}
                              avatar={person.avatar}
                              size="sm"
                              isOnline={isOnline}
                              showStatus
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-slate-100">
                                {person.username}
                              </p>
                              <p
                                className={`text-[11px] ${
                                  isOnline ? "text-emerald-400" : "text-slate-500"
                                }`}
                              >
                                {isOnline ? "Online" : "Offline"}
                              </p>
                            </div>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
              >
                <Video className="h-4 w-4" />
                <span>
                  Start Group Call
                  {selectedIds.length > 0 ? ` (${selectedIds.length} invited)` : ""}
                </span>
              </button>
            </form>
          ) : (
            <form
              id="panel-join-group-call"
              role="tabpanel"
              aria-labelledby="tab-join-group-call"
              onSubmit={handleJoin}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="join-room-id-input"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Room ID
                </label>
                <input
                  id="join-room-id-input"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={joinRoomId}
                  onChange={(e) => {
                    setJoinRoomId(e.target.value);
                    if (joinError) setJoinError("");
                  }}
                  placeholder="Paste room ID (e.g. group_1734700000000)"
                  className="w-full rounded-xl border border-slate-700/90 bg-[#0b0d12] px-3.5 py-2.5 font-mono text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
                {joinError && (
                  <p role="alert" className="mt-1.5 text-xs text-rose-400">
                    {joinError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              >
                <LogIn className="h-4 w-4" />
                <span>Join Room</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </dialog>
  );
}
