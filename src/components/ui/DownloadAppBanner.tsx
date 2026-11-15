"use client";

export function DownloadAppBanner() {
  // 👇 REPLACE THIS WITH YOUR ACTUAL EAS BUILD LINK FROM THE TERMINAL
  const APK_DOWNLOAD_LINK = "https://expo.dev/accounts/divyanshaggarw/projects/classerp/builds/b3896459-a0a2-4f3d-9c17-5c5e76fdd01a";

  return (
    <div className="bg-gradient-to-r from-indigo-900 via-primary-container to-indigo-950 rounded-2xl p-6 sm:p-8 text-white flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xl relative overflow-hidden w-full">
      {/* Decorative background blobs */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/30 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
      
      <div className="relative z-10 flex items-center gap-5 w-full sm:w-auto">
        <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center backdrop-blur-md border border-white/20 shrink-0">
          <span className="material-symbols-outlined text-[32px]">android</span>
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Get the ClassERP Mobile App</h2>
          <p className="text-white/70 text-sm mt-1 max-w-md">
            Download the official Android app for instant push notifications, quick passkey entry, and offline access.
          </p>
        </div>
      </div>

      <a
        href={APK_DOWNLOAD_LINK}
        target="_blank"
        rel="noopener noreferrer"
        className="relative z-10 w-full sm:w-auto h-12 px-8 bg-white text-indigo-950 font-bold rounded-xl flex items-center justify-center gap-2 hover:bg-gray-100 active:scale-95 transition-all shadow-lg whitespace-nowrap"
      >
        <span className="material-symbols-outlined">download</span>
        Download APK
      </a>
    </div>
  );
}