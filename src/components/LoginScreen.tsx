import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Activity, Lock, ShieldCheck } from 'lucide-react';
import { DEFAULT_LOGO_PATH } from '../constants/defaults';
import { useAppData } from '../context/AppDataContext';

export const LoginScreen: React.FC = () => {
  const { signInWithGoogle } = useAppData();
  const [signingIn, setSigningIn] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch {
      // Toast handled in context
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6F8] flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-[54%] bg-[#0B2938] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden">
        {/* Signature Split Teal + Orange Brand Bar */}
        <div aria-hidden="true" className="absolute top-0 left-0 right-0 flex h-2">
          <div className="w-[78%] bg-[#0C7A82]" />
          <div className="w-[22%] bg-[#F37B20]" />
        </div>

        {/* Subtle Vibration Waveform Motif (nod to FIS logo) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 120"
          className="hidden lg:block absolute -bottom-2 left-0 right-0 w-full opacity-[0.07] pointer-events-none"
          fill="none"
        >
          <path
            d="M0 60 H120 L145 20 L170 100 L195 35 L215 75 L235 60 H355 L380 15 L405 105 L430 30 L450 80 L470 60 H600"
            stroke="#F37B20"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <div className="relative z-10">
          {/* Official FIS Emblem + Wordmark Lockup */}
          <div className="mb-12 flex items-center gap-4">
            {!logoError ? (
              <div className="bg-white rounded-xl p-2.5 shadow-sm shrink-0">
                <img
                  src={DEFAULT_LOGO_PATH}
                  alt="Furious Industrial Solutions Emblem"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-12 w-auto object-contain"
                />
              </div>
            ) : (
              <div className="w-14 h-14 rounded-xl bg-[#0C7A82] text-white font-extrabold text-xl flex items-center justify-center shrink-0">
                FIS
              </div>
            )}
            <div>
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-none">
                FURIOUS
              </p>
              <p className="text-xs font-bold tracking-[0.16em] text-[#F37B20] uppercase mt-1">
                Industrial Solutions
              </p>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Condition Monitoring &amp; Rotating Equipment Reliability Services
              </p>
            </div>
          </div>

          <p className="text-xs font-semibold tracking-widest text-[#38B2AC] uppercase mb-3">
            Techno-Commercial Proposal Suite
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.15] text-white max-w-lg [text-wrap:balance]">
            Detect Early. Correct Precisely. Run reliably.
          </h1>
          <p className="mt-5 text-base text-slate-300 max-w-md leading-relaxed">
            Draft multi-stage reliability engineering proposals, manage industrial plant accounts,
            and export print-ready A4 quotations synced directly to your private Firebase workspace.
          </p>
        </div>

        <div className="relative z-10 mt-12 pt-8 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <p className="text-sm font-semibold text-white">Branded A4 PDFs</p>
            <p className="text-xs text-slate-400 mt-1">
              FIS letterhead, GST pricing tables, bank remittance &amp; signatory seal
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Structured Scope Library</p>
            <p className="text-xs text-slate-400 mt-1">
              Vibration analysis, laser alignment, balancing, oil &amp; thermography
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Your Cloud Storage</p>
            <p className="text-xs text-slate-400 mt-1">
              Dedicated Firebase Authentication &amp; Cloud Firestore database
            </p>
          </div>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 sm:p-10"
        >
          <div className="w-11 h-11 rounded-lg bg-[#0C7A82]/10 text-[#0C7A82] flex items-center justify-center mb-6">
            <Activity className="w-6 h-6" />
          </div>

          <h2 className="text-2xl font-bold text-[#0B2938] tracking-tight">
            Sign in to FIS Workspace
          </h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Access Furious Industrial Solutions&apos; quotation archive, customer register, and
            reliability service templates with your authorized Google account.
          </p>

          <button
            type="button"
            disabled={signingIn}
            onClick={handleLogin}
            className="mt-7 w-full flex items-center justify-center gap-3 px-5 py-3 bg-[#0B2938] text-white font-semibold text-sm rounded-lg hover:bg-[#123B4F] focus:outline-none focus:ring-2 focus:ring-[#F37B20] focus:ring-offset-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.24-.92 2.29-1.97 2.99v2.48h3.19c1.86-1.71 2.94-4.24 2.94-7.24 0-.4-.04-.78-.25-1.15z"
              />
              <path
                fill="#F37B20"
                d="M12.17 21.5c2.65 0 4.88-.88 6.51-2.38l-3.19-2.48c-.88.59-2.01.94-3.32.94-2.55 0-4.72-1.72-5.49-4.04H3.38v2.56c1.62 3.22 4.95 5.4 8.79 5.4z"
              />
              <path
                fill="#5EEAD4"
                d="M6.68 13.54a5.76 5.76 0 0 1 0-3.71V7.27H3.38a9.83 9.83 0 0 0 0 8.83l3.3-2.56z"
              />
              <path
                fill="#FFFFFF"
                d="M12.17 5.79c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 2.86 14.82 1.87 12.17 1.87c-3.84 0-7.17 2.18-8.79 5.4l3.3 2.56c.77-2.32 2.94-4.04 5.49-4.04z"
              />
            </svg>
            {signingIn ? 'Signing in...' : 'Continue with Google'}
          </button>

          <div className="mt-7 pt-6 border-t border-slate-200 space-y-3 text-xs text-slate-500">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#0C7A82] shrink-0 mt-0.5" />
              <span>
                Records are isolated per authenticated account with hardened Firestore security
                rules.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-[#0C7A82] shrink-0 mt-0.5" />
              <span>
                Furious Industrial Solutions · Talegaon Dabhade, Pune, Maharashtra.
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
