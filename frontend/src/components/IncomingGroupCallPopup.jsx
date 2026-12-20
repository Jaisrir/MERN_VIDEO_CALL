import { Phone, PhoneOff, Users } from "lucide-react";

export default function IncomingGroupCallPopup({
  invite,
  onJoin,
  onDecline,
}) {
  if (!invite) return null;

  return (
    <div
      role="alertdialog"
      aria-labelledby="incoming-group-call-title"
      className="fixed right-4 top-4 z-50 w-[min(92vw,360px)] rounded-2xl border border-indigo-500/40 bg-[#161a24]/95 p-4 text-slate-100 shadow-2xl shadow-black/50 backdrop-blur"
    >
      <div className="flex items-start gap-3">
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          <span className="absolute inset-0 animate-ping rounded-xl bg-emerald-500/20" />
          <Users className="relative h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-400">
            Group Call Invite
          </p>
          <h2
            id="incoming-group-call-title"
            className="mt-0.5 text-sm font-semibold leading-snug text-white"
          >
            {invite.callerName} invited you to {invite.roomName}
          </h2>
          <p className="mt-1 truncate font-mono text-[11px] text-slate-400">
            ID: {invite.roomId}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2.5">
        <button
          type="button"
          onClick={onDecline}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#1c212e] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-rose-500/50 hover:bg-rose-600/20 hover:text-rose-200"
        >
          <PhoneOff className="h-3.5 w-3.5" />
          Decline
        </button>
        <button
          type="button"
          onClick={onJoin}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          <Phone className="h-3.5 w-3.5" />
          Join
        </button>
      </div>
    </div>
  );
}
