export function Logo({ className = "w-9 h-9", textClass = "text-text", isWhite = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`${className} rounded-xl flex items-center justify-center shadow-sm ${isWhite ? 'bg-white text-primary' : 'bg-primary text-white'}`}>
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-[60%] h-[60%]">
          <path d="M12 3L1 9L5 11.18V17.18L12 21L19 17.18V11.18L21 10.09V17H23V9L12 3ZM18.82 9L12 12.72L5.18 9L12 5.28L18.82 9ZM17 15.99L12 18.72L7 15.99V12.27L12 15L17 12.27V15.99Z" fill="currentColor"/>
          <path d="M15.5 12.5L12 16L10 14" stroke={isWhite ? "var(--primary-container)" : "white"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
      <div className="flex flex-col">
        <span className={`font-title text-[22px] font-bold leading-none tracking-tight ${isWhite ? 'text-white' : textClass}`}>ClassERP</span>
        <span className={`font-caption text-[11px] mt-1 font-medium ${isWhite ? 'text-white/70' : 'text-text-muted'}`}>University Attendance</span>
      </div>
    </div>
  );
}