import { useEffect, useRef, useState } from "react";
import { ZegoUIKitPrebuilt } from "@zegocloud/zego-uikit-prebuilt";
import {
  AlertTriangle,
  Check,
  Copy,
  PhoneOff,
  Users,
  Video,
  X,
} from "lucide-react";
import { ZEGO_APP_ID, ZEGO_SERVER_SECRET } from "../config";

export default function VideoCall({
  roomId,
  currentUser,
  peerName,
  roomName,
  callStatus,
  isGroup = false,
  onClose,
}) {
  const dialogRef = useRef(null);
  const containerRef = useRef(null);
  const zegoRef = useRef(null);
  const closingRef = useRef(false);
  const copyTimerRef = useRef(null);

  const [configError, setConfigError] = useState("");
  const [copied, setCopied] = useState(false);

  // Open native modal dialog cleanly
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) {
        dialog.close();
      }
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Initialize ZegoUIKitPrebuilt room
  useEffect(() => {
    if (!roomId || !currentUser || !containerRef.current) return;

    const appID = Number(import.meta.env.VITE_ZEGO_APP_ID || ZEGO_APP_ID);
    const serverSecret =
      import.meta.env.VITE_ZEGO_SERVER_SECRET || ZEGO_SERVER_SECRET;

    if (!appID || Number.isNaN(appID) || !serverSecret) {
      setConfigError(
        "ZegoCloud credentials are missing. Add VITE_ZEGO_APP_ID and VITE_ZEGO_SERVER_SECRET to your frontend environment variables."
      );
      return;
    }

    setConfigError("");
    closingRef.current = false;

    let isCancelled = false;
    let instance = null;

    try {
      const kitToken = ZegoUIKitPrebuilt.generateKitTokenForTest(
        appID,
        serverSecret,
        roomId,
        String(currentUser._id),
        currentUser.username || "User"
      );

      if (isCancelled || !containerRef.current) return;

      instance = ZegoUIKitPrebuilt.create(kitToken);
      zegoRef.current = instance;

      const joinOptions = {
        container: containerRef.current,
        scenario: {
          mode: isGroup
            ? ZegoUIKitPrebuilt.GroupCall
            : ZegoUIKitPrebuilt.OneONoneCall,
        },
        showPreJoinView: false,
        showScreenSharingButton: true,
        showLeavingView: false,
        turnOnCameraWhenJoining: true,
        turnOnMicrophoneWhenJoining: true,
        ...(isGroup
          ? {
              showUserList: true,
              showTextChat: true,
            }
          : {}),
        onLeaveRoom: () => {
          if (!closingRef.current) {
            closingRef.current = true;
            onClose();
          }
        },
        // In 1-on-1 calls, leaving closes the peer too. In group calls, keep the room open.
        onUserLeave: () => {
          if (!isGroup && !closingRef.current) {
            closingRef.current = true;
            onClose();
          }
        },
      };

      instance.joinRoom(joinOptions);
    } catch (err) {
      console.error("Failed to start Zego video call:", err);
      setConfigError(
        "Unable to initialize video call. Check your ZegoCloud keys and camera permissions."
      );
    }

    return () => {
      isCancelled = true;
      if (zegoRef.current) {
        try {
          zegoRef.current.destroy();
        } catch {
          // Safe cleanup on unmount
        }
        zegoRef.current = null;
      }
    };
    // Intentionally tied to room, mode & currentUser identity so status updates don't recreate the room
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, isGroup, currentUser?._id, currentUser?.username]);

  const handleLeave = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (zegoRef.current) {
      try {
        zegoRef.current.destroy();
      } catch {
        // Ignore teardown errors
      }
      zegoRef.current = null;
    }
    onClose();
  };

  const handleCancel = (e) => {
    e.preventDefault();
    handleLeave();
  };

  const handleCopyRoomId = async () => {
    if (!roomId) return;
    try {
      await navigator.clipboard.writeText(roomId);
    } catch {
      // Fallback for non-HTTPS or older clipboard environments
      const textarea = document.createElement("textarea");
      textarea.value = roomId;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
      } catch {
        // Ignore
      }
      document.body.removeChild(textarea);
    }

    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  const titleText = isGroup
    ? roomName || "Group Video Call"
    : `Video Call with ${peerName}`;

  return (
    <dialog
      ref={dialogRef}
      closedby="none"
      onCancel={handleCancel}
      aria-labelledby="video-call-title"
      className="m-auto h-[min(92dvh,820px)] w-[min(96vw,1200px)] max-w-none overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0d1017] p-0 text-slate-100 shadow-2xl"
    >
      <div className="flex h-full flex-col">
        {/* Call Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#121620] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              {isGroup ? (
                <Users className="h-4 w-4" />
              ) : (
                <Video className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0">
              <h1
                id="video-call-title"
                className="truncate text-sm font-semibold text-white sm:text-base"
              >
                {titleText}
              </h1>
              <p className="flex items-center gap-1.5 text-xs text-slate-400">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    !isGroup && callStatus === "calling"
                      ? "animate-pulse bg-amber-400"
                      : "bg-emerald-400"
                  }`}
                />
                {isGroup
                  ? "Group call active"
                  : callStatus === "calling"
                    ? `Ringing ${peerName}…`
                    : "Connected"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isGroup && (
              <button
                type="button"
                onClick={handleCopyRoomId}
                title={`Copy Room ID: ${roomId}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/90 bg-[#1a202c] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500/50 hover:bg-[#232b3b] hover:text-white"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-indigo-400" />
                    <span className="hidden sm:inline">Copy Room ID</span>
                    <span className="sm:hidden">Copy ID</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleLeave}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 sm:text-sm"
            >
              <PhoneOff className="h-4 w-4" />
              <span>{isGroup ? "Leave Call" : "End Call"}</span>
            </button>
          </div>
        </div>

        {/* Zego Call Viewport */}
        <div className="relative flex-1 overflow-hidden bg-[#0a0c11]">
          {configError ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                <AlertTriangle className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-semibold text-white">
                Video Call Configuration Needed
              </h2>
              <p className="mt-2 max-w-md text-sm text-slate-400">
                {configError}
              </p>
              <button
                type="button"
                onClick={handleLeave}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
                Return to Chat
              </button>
            </div>
          ) : (
            <div ref={containerRef} className="zego-call-container h-full w-full" />
          )}
        </div>
      </div>
    </dialog>
  );
}
