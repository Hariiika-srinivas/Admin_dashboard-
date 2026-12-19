import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  LogOut,
  MailCheck,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import firebaseConfig from '../firebase-applet-config.json';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PortalAccessCard } from './components/PortalAccessCard';
import { AdminDashboard } from './pages/AdminDashboard';

function AppShell() {
  const {
    user,
    authReady,
    loadingRole,
    isAdmin,
    adminBootstrapClaimed,
    claimInitialAdmin,
    signingIn,
    authError,
    authNotice,
    clearAuthError,
    loginWithGoogle,
    loginWithEmail,
    signupWithEmail,
    resendVerification,
    refreshEmailVerification,
    sendPasswordReset,
    logout,
  } = useAuth();

  const [checkingVerification, setCheckingVerification] = useState(false);
  const [claimingAdmin, setClaimingAdmin] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const handleCopyUid = () => {
    if (!user) return;
    navigator.clipboard?.writeText(user.uid).then(() => {
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    }).catch(() => {});
  };

  return (
    <div className="min-h-screen bg-[#070D1A] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#070D1A]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 shrink-0">
            <a
              href="/"
              className="text-lg font-bold tracking-tight text-white whitespace-nowrap"
            >
              VeriCampus
            </a>
            <span className="hidden sm:inline-block h-4 w-px bg-slate-700" />
            <span className="hidden sm:inline-block text-xs font-medium text-blue-400 whitespace-nowrap">
              Admin Console
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs text-slate-400">
            <span className="whitespace-nowrap">Users &amp; Restrictions</span>
            <span className="whitespace-nowrap">Faculty Timetables</span>
            <span className="whitespace-nowrap">Campus &amp; Geofences</span>
          </div>

          <div className="shrink-0 flex items-center gap-3">
            {user ? (
              <>
                <span className="hidden lg:inline-block text-xs text-slate-400 font-mono truncate max-w-[200px]">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <span className="text-xs text-slate-400 whitespace-nowrap">
                Administrator Sign In
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {authError && (
          <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs sm:text-sm text-rose-200 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p>{authError}</p>
                {authError.includes('Authorized domains') && typeof window !== 'undefined' && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="px-2 py-1 rounded-lg bg-[#0B1325] border border-slate-700 font-mono text-[11px] text-slate-200">
                      {window.location.hostname}
                    </span>
                    <a
                      href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
                    >
                      Open Firebase Authorized Domains
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
                {authError.includes('Email/Password sign-in is not enabled') && (
                  <a
                    href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
                  >
                    Open Firebase Sign-in Providers
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Dismiss authentication message"
              className="text-rose-300 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {authNotice && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-xs sm:text-sm text-emerald-200 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p>{authNotice}</p>
            </div>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Dismiss notice"
              className="text-emerald-300 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {!authReady || loadingRole ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-sm text-slate-300">
            <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
            <span>Initializing admin console...</span>
          </div>
        ) : !user ? (
          <div className="py-6 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-medium text-blue-400">
                VeriCampus Admin Console · Asia/Kolkata Server Time
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12]">
                Full administrative control over students, faculty, and timetables.
              </h1>
              <p className="text-base text-slate-300 max-w-2xl leading-relaxed">
                Dedicated administrator portal connected to your shared VeriCampus Firebase backend. Add or remove students and faculty, restrict or reactivate portal access in real time, manage subjects and faculty timetables, and configure classroom GPS geofences.
              </p>

              <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
                <h2 className="text-sm font-semibold text-white">
                  Administrator Capabilities
                </h2>
                <div className="divide-y divide-slate-800 text-sm">
                  <div className="py-3 flex items-start gap-3">
                    <Users className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-white text-xs sm:text-sm">Student &amp; Faculty Management</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Add, edit, reset passwords, revoke biometrics, delete records, and restrict or restore account access across all deployed portals.
                      </p>
                    </div>
                  </div>
                  <div className="py-3 flex items-start gap-3">
                    <CalendarClock className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-white text-xs sm:text-sm">Subjects, Faculty Assignments &amp; Timetables</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Assign subjects to faculty and classes, configure weekly periods per faculty member, and manage classrooms and GPS geofences.
                      </p>
                    </div>
                  </div>
                  <div className="py-3 flex items-start gap-3">
                    <Activity className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-white text-xs sm:text-sm">CSV Attendance Export</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Download complete attendance records across classes, subjects, and dates in a single click.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 lg:max-w-lg lg:ml-auto w-full">
              <PortalAccessCard
                signingIn={signingIn}
                onEmailSignIn={loginWithEmail}
                onEmailSignUp={signupWithEmail}
                onForgotPassword={sendPasswordReset}
                onGoogleAuth={loginWithGoogle}
              />
            </div>
          </div>
        ) : !user.emailVerified ? (
          <div className="max-w-lg mx-auto py-10">
            <div className="rounded-2xl bg-[#111C33] border border-blue-500/35 p-6 sm:p-8 space-y-5 text-center">
              <MailCheck className="w-12 h-12 text-blue-400 mx-auto" />
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-white">Verify Your Email Address</h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  We sent a verification link to{' '}
                  <span className="font-mono text-blue-300">{user.email}</span>. Click the link in
                  your email (check Spam/Junk too), then tap the button below to access the Admin
                  Console.
                </p>
              </div>
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={checkingVerification}
                  onClick={() => {
                    setCheckingVerification(true);
                    void refreshEmailVerification().finally(() => setCheckingVerification(false));
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  {checkingVerification && <Loader2 className="w-4 h-4 animate-spin" />}
                  I Have Verified My Email
                </button>
                <button
                  type="button"
                  onClick={() => void resendVerification()}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium"
                >
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="w-full min-h-[40px] px-4 py-2 rounded-xl text-slate-400 hover:text-white text-xs font-medium"
                >
                  Sign Out / Use Another Account
                </button>
              </div>
            </div>
          </div>
        ) : !isAdmin ? (
          <div className="max-w-lg mx-auto py-10">
            <div className="rounded-2xl bg-[#111C33] border border-amber-500/35 p-6 sm:p-8 space-y-5 text-center">
              <ShieldAlert className="w-12 h-12 text-amber-400 mx-auto" />
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-white">Administrator Access Required</h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  You are signed in as <span className="font-mono text-blue-300">{user.email}</span>, which does not currently have active administrator privileges.
                </p>
              </div>

              <div className="rounded-xl bg-[#0B1325] border border-slate-800 p-3.5 text-left space-y-1.5">
                <p className="text-[11px] text-slate-400">Your Firebase Auth UID (share with an existing admin to grant access):</p>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-mono text-slate-200 break-all">{user.uid}</code>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="shrink-0 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-[11px] font-medium inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedUid ? 'Copied' : 'Copy UID'}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                {!adminBootstrapClaimed && (
                  <button
                    type="button"
                    disabled={claimingAdmin}
                    onClick={() => {
                      setClaimingAdmin(true);
                      void claimInitialAdmin().finally(() => setClaimingAdmin(false));
                    }}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    {claimingAdmin && <Loader2 className="w-4 h-4 animate-spin" />}
                    Claim Initial Admin Role
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium"
                >
                  Sign Out / Use Another Account
                </button>
              </div>
            </div>
          </div>
        ) : (
          <AdminDashboard />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
