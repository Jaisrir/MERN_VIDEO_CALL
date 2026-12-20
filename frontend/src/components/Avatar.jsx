const GRADIENTS = [
  "from-indigo-500 to-violet-600",
  "from-emerald-500 to-teal-600",
  "from-sky-500 to-blue-600",
  "from-amber-500 to-orange-600",
  "from-rose-500 to-pink-600",
  "from-cyan-500 to-indigo-600",
  "from-fuchsia-500 to-purple-600",
];

const getGradient = (seed = "") => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % GRADIENTS.length;
  }
  return GRADIENTS[Math.abs(hash) % GRADIENTS.length];
};

const getInitials = (name = "", avatar = "") => {
  if (avatar && !avatar.startsWith("http") && avatar.length <= 2) {
    return avatar.toUpperCase();
  }
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return String(name).trim().slice(0, 2).toUpperCase() || "?";
};

const SIZE_CLASSES = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
  xl: "h-20 w-20 text-2xl",
};

const DOT_CLASSES = {
  sm: "h-2.5 w-2.5 border-[1.5px]",
  md: "h-3 w-3 border-2",
  lg: "h-3.5 w-3.5 border-2",
  xl: "h-4 w-4 border-2",
};

export default function Avatar({
  name,
  avatar,
  size = "md",
  isOnline,
  showStatus = false,
  className = "",
}) {
  const isImageUrl = typeof avatar === "string" && avatar.startsWith("http");
  const gradient = getGradient(name || avatar || "user");
  const initials = getInitials(name, avatar);

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {isImageUrl ? (
        <img
          src={avatar}
          alt={name || "User avatar"}
          className={`${SIZE_CLASSES[size]} rounded-full object-cover ring-1 ring-white/10`}
        />
      ) : (
        <div
          aria-hidden="true"
          className={`${SIZE_CLASSES[size]} flex items-center justify-center rounded-full bg-gradient-to-br ${gradient} font-semibold text-white shadow-inner ring-1 ring-white/10`}
        >
          {initials}
        </div>
      )}

      {showStatus && (
        <span
          title={isOnline ? "Online" : "Offline"}
          className={`absolute bottom-0 right-0 rounded-full border-[#11141c] ${DOT_CLASSES[size]} ${
            isOnline ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]" : "bg-slate-500"
          }`}
        />
      )}
    </div>
  );
}
