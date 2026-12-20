import { useEffect, useRef, useState } from "react";
import { ZegoUIKitPrebuilt } from "@zegocloud/zego-uikit-prebuilt";
import { AlertTriangle, PhoneOff, Video, X } from "lucide-react";
import { ZEGO_APP_ID, ZEGO_SERVER_SECRET } from "../config";

export default function VideoCall({
  roomId,
  currentUser,
  peerName,
  callStatus,
  onClose,
}) {
  const dialogRef = useRef(null);
  const containerRef = useRef(null);
  const zegoRef = useRef(null);
  const closingRef = useRef(false);
  const [configError, setConfigError] = useState("");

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
    };
  }, []);

  // Initialize ZegoUIKitPrebuilt room
  useEffect(() => {
    if (!roomId || !currentUser || !containerRef.current) return;

    const appID = Number(import.meta.env.VITE_ZEGO_APP_ID || ZEGO_APP_ID);
    const serverSecret = import.meta.env.VITE_ZEGO_SERVER_SECRET || ZEGO_SERVER_SECRET;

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

      instance.joinRoom({
        container: containerRef.current,
        scenario: {
          mode: ZegoUIKitPrebuilt.OneONoneCall,
        },
        showPreJoinView: false,
        showScreenSharingButton: true,
        showLeavingView: false,
        turnOnCameraWhenJoining: true,
        turnOnMicrophoneWhenJoining: true,
        onLeaveRoom: () => {
          if (!closingRef.current) {
            closingRef.current = true;
            onClose();
          }
        },
        onUserLeave: () => {
          if (!closingRef.current) {
            closingRef.current = true;
            onClose();
          }
        },
      });
    } catch (err) {
      console.error("Failed to start Zego video call:", err);
      setConfigError("Unable to initialize video call. Check your ZegoCloud keys and camera permissions.");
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
    // Intentionally tied to room & currentUser identity so callStatus updates don't re-create the room
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, currentUser?._id, currentUser?.username]);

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
        <div className="flex items-center justify-between border-b border-slate-800/90 bg-[#121620] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              <Video className="h-4 w-4" />
            </span>
            <div>
              <h1 id="video-call-title" className="text-sm font-semibold text-white sm:text-base">
                Video Call with {peerName}
              </h1>
              <p className="flex items-center gap-1.5 text-xs text-slate-400">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    callStatus === "calling"
                      ? "animate-pulse bg-amber-400"
                      : "bg-emerald-400"
                  }`}
                />
                {callStatus === "calling"
                  ? `Ringing ${peerName}…`
                  : "Connected"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLeave}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 sm:text-sm"
          >
            <PhoneOff className="h-4 w-4" />
            <span>End Call</span>
          </button>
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
              <p className="mt-2 max-w-md text-sm text-slate-400">{configError}</p>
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
