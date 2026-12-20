import { useEffect, useRef } from "react";
import { Phone, PhoneOff, Video } from "lucide-react";
import Avatar from "./Avatar";

export default function IncomingCallModal({ incomingCall, onAccept, onReject }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (incomingCall && !dialog.open) {
      dialog.showModal();
    } else if (!incomingCall && dialog.open) {
      dialog.close();
    }
  }, [incomingCall]);

  const handleCancel = (e) => {
    e.preventDefault();
    onReject();
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="none"
      onCancel={handleCancel}
      aria-labelledby="incoming-call-title"
      className="m-auto w-[min(92vw,360px)] rounded-2xl border border-slate-700/80 bg-[#161a24] p-0 text-slate-100 shadow-2xl"
    >
      {incomingCall && (
        <div className="flex flex-col items-center px-6 py-8 text-center">
          <div className="relative mb-5">
            <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/25" />
            <Avatar name={incomingCall.callerName} size="xl" />
            <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#161a24] bg-emerald-500 text-white shadow-lg">
              <Video className="h-4 w-4" />
            </span>
          </div>

          <p className="text-xs font-medium uppercase tracking-[0.18em] text-emerald-400">
            Incoming Video Call
          </p>
          <h1
            id="incoming-call-title"
            className="mt-2 text-2xl font-semibold tracking-tight text-white"
          >
            {incomingCall.callerName}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            is inviting you to a video call…
          </p>

          <div className="mt-8 flex w-full items-center justify-center gap-4">
            <button
              type="button"
              onClick={onReject}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
            >
              <PhoneOff className="h-4 w-4" />
              Reject
            </button>
            <button
              type="button"
              autoFocus
              onClick={onAccept}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              <Phone className="h-4 w-4" />
              Accept
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
