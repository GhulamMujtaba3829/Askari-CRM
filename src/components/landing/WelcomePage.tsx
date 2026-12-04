import React from 'react';
import {
  Globe,
  ShieldCheck,
  ArrowRight,
  Target,
  FolderLock,
  BellRing,
} from 'lucide-react';

const ASKARI_LOGO_URL = '/assets/aistudio/askari_logo_cropped.png';
const WORLD_MAP_WATERMARK_URL = '/assets/aistudio/images__1__3e77adbf.jpg';

interface WelcomePageProps {
  onGoToLogin: () => void;
}

export const WelcomePage: React.FC<WelcomePageProps> = ({ onGoToLogin }) => {
  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/50 to-rose-50/40 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 text-slate-900 dark:text-slate-100 font-sans flex flex-col transition-colors">
      {/* Subtle ambient background accents & world map watermark */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center">
        <div className="absolute -top-32 -left-32 w-[28rem] h-[28rem] rounded-full bg-blue-200/35 dark:bg-blue-900/15 blur-3xl" />
        <div className="absolute top-1/3 -right-32 w-[26rem] h-[26rem] rounded-full bg-red-200/30 dark:bg-red-900/10 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 w-[24rem] h-[24rem] rounded-full bg-slate-200/45 dark:bg-slate-800/20 blur-3xl" />
        <img
          src={WORLD_MAP_WATERMARK_URL}
          alt=""
          className="w-[95vw] max-w-6xl h-auto object-contain select-none opacity-[0.09] mix-blend-multiply contrast-150 brightness-110 dark:invert dark:hue-rotate-180 dark:mix-blend-screen dark:opacity-[0.07]"
        />
      </div>

      {/* Hero Section */}
      <main className="relative z-10 flex-1 flex flex-col justify-center max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          <div className="flex justify-center">
            <img
              src={ASKARI_LOGO_URL}
              alt="Askari Travels & Tours"
              referrerPolicy="no-referrer"
              className="h-20 sm:h-24 w-auto object-contain block select-none"
            />
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/85 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900/60 text-[#0b1670] dark:text-blue-300 text-xs font-semibold shadow-xs">
            <ShieldCheck size={14} />
            <span>Personal Performance · Target Records · Case Management</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-[#0b1670] dark:text-white tracking-tight leading-[1.12]">
            Askari Travels &amp; Tours <br />
            <span className="text-red-600">Performance &amp; Operations CRM</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl mx-auto">
            Your personal command workspace to record performance targets, monitor client dossiers, track visa case stages, manage follow-up reminders, and reconcile fee billing.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={onGoToLogin}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition-all shadow-lg shadow-red-600/25 flex items-center justify-center gap-2 hover:-translate-y-0.5"
            >
              <span>Open CRM Workspace</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-16 lg:mt-20">
          <div className="p-6 rounded-2xl bg-white/90 dark:bg-slate-900 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-[#0b1670] dark:hover:border-blue-600 transition-all space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#0b1670] dark:text-blue-400 flex items-center justify-center font-bold">
              <Target size={20} />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Performance &amp; Targets</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Set monthly and quarterly revenue, visa approval, and client intake goals with automatic CRM progress tracking.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/90 dark:bg-slate-900 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-red-300 dark:hover:border-red-800 transition-all space-y-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 flex items-center justify-center font-bold">
              <Globe size={20} />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Visa Case Pipelines</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Full lifecycle tracking for UK, US, Canada, Australia, and European destinations across all visa categories.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/90 dark:bg-slate-900 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-[#0b1670] dark:hover:border-blue-600 transition-all space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#0b1670] dark:text-blue-400 flex items-center justify-center font-bold">
              <BellRing size={20} />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Tasks &amp; Due Reminders</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Schedule client follow-ups, track overdue deadlines, inspect active due alerts, and edit or delete any record cleanly.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/90 dark:bg-slate-900 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-red-300 dark:hover:border-red-800 transition-all space-y-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 flex items-center justify-center font-bold">
              <FolderLock size={20} />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Documents &amp; Billing</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Verify passports and bank statements, issue client invoices, record payments, and monitor receivables.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-200/70 dark:border-slate-800 bg-white/75 dark:bg-slate-900/50 backdrop-blur-xs py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            <span className="font-semibold text-[#0b1670] dark:text-blue-400">Askari Travels &amp; Tours</span>
            <span className="mx-2">·</span>
            <span>Personal Performance CRM</span>
          </div>
          <div className="font-bold text-red-600 dark:text-red-400">
            Prepared by Ghulam Mujtaba
          </div>
        </div>
      </footer>
    </div>
  );
};
