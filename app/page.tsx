'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import DashboardPreview from '@/components/landing/DashboardPreview';
import PhonePreview from '@/components/landing/PhonePreview';
import ScaledFrame from '@/components/landing/ScaledFrame';
import {
  Wallet,
  Inbox,
  PiggyBank,
  Landmark,
  Scale,
  CalendarClock,
  Briefcase,
  FileSpreadsheet,
  Sparkles,
  Download,
  Smartphone,
  LayoutDashboard,
  ArrowRight,
  CheckCircle2,
  X,
  Menu,
  Shield,
  AlertCircle,
  MessageSquareText,
  EyeOff,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Inbox,
    title: 'Capture, then review',
    desc: 'Bank SMS and UPI app notifications become transactions on their own. They wait in a review inbox until you swipe to keep or delete them.',
    span: 'lg:col-span-2',
    accent: 'from-emerald-500/20',
    tone: 'text-emerald-400 bg-emerald-500/10 border-emerald-400/20',
  },
  {
    icon: PiggyBank,
    title: 'Budgets that bend',
    desc: 'Monthly limits with rollover, a safe-to-spend number, and big costs spread over 3, 6 or 12 months.',
    accent: 'from-amber-500/20',
    tone: 'text-amber-300 bg-amber-500/10 border-amber-400/20',
  },
  {
    icon: Scale,
    title: 'Net worth',
    desc: 'Accounts, investments and loans in one number, with a trend line.',
    accent: 'from-sky-500/20',
    tone: 'text-sky-300 bg-sky-500/10 border-sky-400/20',
  },
  {
    icon: Landmark,
    title: 'Loans and EMIs',
    desc: 'Money lent and borrowed, EMI schedules and a repayment log.',
    accent: 'from-rose-500/20',
    tone: 'text-rose-300 bg-rose-500/10 border-rose-400/20',
  },
  {
    icon: CalendarClock,
    title: 'Bills and card dues',
    desc: 'Upcoming bills and credit card due days before they surprise you.',
    accent: 'from-orange-500/20',
    tone: 'text-orange-300 bg-orange-500/10 border-orange-400/20',
  },
  {
    icon: Briefcase,
    title: 'Business and tax',
    desc: 'Split personal and business money, see a P&L, track customer udhaar and invoices, and get a tax summary with advance-tax reminders.',
    span: 'lg:col-span-2',
    accent: 'from-violet-500/20',
    tone: 'text-violet-300 bg-violet-500/10 border-violet-400/20',
  },
  {
    icon: Sparkles,
    title: 'Fiscora AI',
    desc: 'Ask about your spending in plain words and get answers from your own data.',
    span: 'lg:col-span-2',
    accent: 'from-pink-500/20',
    tone: 'text-pink-300 bg-pink-500/10 border-pink-400/20',
  },
  {
    icon: FileSpreadsheet,
    title: 'Your data, your copy',
    desc: 'Export every column to Excel, keep a Google Sheets backup, hide amounts in public, or delete your account.',
    span: 'lg:col-span-2',
    accent: 'from-lime-500/20',
    tone: 'text-lime-300 bg-lime-500/10 border-lime-400/20',
  },
];

const STEPS = [
  {
    title: 'Install and allow SMS',
    desc: 'Fiscora reads bank SMS on your phone. Turn on UPI App Capture to catch payments from UPI apps too.',
  },
  {
    title: 'Review in seconds',
    desc: 'New transactions land in your inbox. Swipe to keep, fix a category once, and similar ones follow.',
  },
  {
    title: 'Plan on any screen',
    desc: 'Everything syncs to the web dashboard for budgets, net worth, bills and exports.',
  },
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const DEFAULT_FALLBACK_URL = 'https://github.com/IamSurya007/fiscora-mobile/releases/latest';
  const [apkDownloadUrl, setApkDownloadUrl] = useState(DEFAULT_FALLBACK_URL);
  // Tag of the latest GitHub release (e.g. "v1.1.1+7"), shown instead of a
  // hardcoded version so the page never advertises an old build.
  const [latestVersion, setLatestVersion] = useState<string | null>(null);

  // Fetch dynamic APK download URL from GitHub latest release API
  useEffect(() => {
    fetch('https://api.github.com/repos/IamSurya007/fiscora-mobile/releases/latest')
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.assets)) {
          const apkAsset = data.assets.find((asset: { name: string; browser_download_url: string }) =>
            asset.name.endsWith('.apk')
          );
          if (apkAsset?.browser_download_url) {
            setApkDownloadUrl(apkAsset.browser_download_url);
            if (typeof data.tag_name === 'string') setLatestVersion(data.tag_name);
          }
        }
      })
      .catch((err) => {
        console.warn('Failed to fetch latest release from GitHub API:', err);
      });
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const dashboardHref = user ? '/dashboard' : '/login';
  const dashboardLabel = user ? 'Open dashboard' : 'Sign in on the web';

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#0A0A0B] text-white font-sans selection:bg-emerald-400/30">
      {/* Header */}
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled ? 'bg-[#0A0A0B]/75 backdrop-blur-xl border-b border-white/10 py-3' : 'bg-transparent py-5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 bg-gradient-to-br from-[#5B95F0] to-[#2460c0] rounded-xl flex items-center justify-center shadow-lg shadow-black/40 group-hover:scale-105 transition-transform">
              <Wallet size={18} className="text-white" />
            </div>
            <span className="text-xl font-extrabold tracking-tight">Fiscora</span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-300">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How it works</a>
            <a href="#download" className="hover:text-white transition-colors">Download</a>
          </nav>

          <div className="hidden md:flex items-center gap-2">
            {loading ? (
              <div className="w-28 h-9 bg-white/10 rounded-xl animate-pulse" />
            ) : user ? (
              <Link href="/dashboard" className="px-4 py-2 rounded-xl text-sm font-semibold bg-white text-[#0A0A0B] hover:bg-zinc-100 transition-colors">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className="px-4 py-2 rounded-xl text-sm font-semibold text-zinc-200 hover:bg-white/10 transition-colors">
                  Sign in
                </Link>
                <Link href="/login?mode=signup" className="px-4 py-2 rounded-xl text-sm font-semibold bg-white text-[#0A0A0B] hover:bg-zinc-100 transition-colors">
                  Get started
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 rounded-lg text-zinc-200 hover:bg-white/10 transition-colors"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden absolute top-full inset-x-0 bg-[#141416]/95 backdrop-blur-xl border-b border-white/10 px-4 py-5 flex flex-col gap-1 animate-scale-in">
            {[
              ['#features', 'Features'],
              ['#how-it-works', 'How it works'],
              ['#download', 'Download APK'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 text-base font-medium text-zinc-200 hover:bg-white/5 rounded-xl"
              >
                {label}
              </a>
            ))}
            <div className="h-px bg-white/10 my-2" />
            {!loading && (
              <div className="flex flex-col gap-2 px-1">
                {user ? (
                  <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)} className="text-center px-4 py-2.5 rounded-xl font-semibold bg-white text-[#0A0A0B]">
                    Open dashboard
                  </Link>
                ) : (
                  <>
                    <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="text-center px-4 py-2.5 rounded-xl font-semibold bg-white/10 text-white">
                      Sign in
                    </Link>
                    <Link href="/login?mode=signup" onClick={() => setMobileMenuOpen(false)} className="text-center px-4 py-2.5 rounded-xl font-semibold bg-white text-[#0A0A0B]">
                      Get started free
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative pt-32 md:pt-40 pb-16 md:pb-24 overflow-hidden">
        {/* Backdrop: grid, glows */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute inset-0 landing-grid" />
          <div className="absolute -top-40 left-1/2 -tranzinc-x-1/2 w-[900px] h-[600px] rounded-full bg-emerald-500/[0.12] blur-[120px]" />
          <div className="absolute top-[45%] -left-40 w-[500px] h-[500px] rounded-full bg-violet-600/10 blur-[120px]" />
          <div className="absolute top-[35%] -right-40 w-[500px] h-[500px] rounded-full bg-amber-500/[0.07] blur-[120px]" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <a
              href="#download"
              className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-zinc-300 hover:bg-white/10 transition-colors mb-7 animate-fade-in"
            >
              <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-[#0A0A0B] font-semibold">New</span>
              {latestVersion ? `${latestVersion} captures UPI app payments` : 'Now captures UPI app payments'}
              <ArrowRight size={12} />
            </a>

            <h1 className="text-4xl sm:text-5xl md:text-7xl font-black tracking-tight leading-[1.05] mb-6">
              Every rupee,{' '}
              <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-lime-200 bg-clip-text text-transparent">
                tracked for you
              </span>
            </h1>

            <p className="text-base sm:text-lg text-zinc-400 mb-10 max-w-2xl mx-auto leading-relaxed">
              Fiscora reads your bank SMS and UPI app alerts on Android, asks you to confirm each one, and turns them into
              budgets, net worth and bills you can plan with on the web.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <a
                href={apkDownloadUrl}
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 whitespace-nowrap px-6 py-3.5 rounded-xl font-semibold bg-white text-[#0A0A0B] hover:bg-zinc-200 shadow-[0_8px_30px_-8px_rgba(255,255,255,0.3)] transition-all"
              >
                <Download size={18} />
                Download for Android
              </a>
              {loading ? (
                <div className="w-52 h-[52px] bg-white/10 rounded-xl animate-pulse" />
              ) : (
                <Link
                  href={dashboardHref}
                  className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 whitespace-nowrap px-6 py-3.5 rounded-xl font-semibold bg-white/5 border border-white/15 hover:bg-white/10 transition-colors"
                >
                  {dashboardLabel}
                  <ArrowRight size={18} className="group-hover:tranzinc-x-0.5 transition-transform" />
                </Link>
              )}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5"><MessageSquareText size={14} className="text-emerald-400" />Bank SMS</span>
              <span className="inline-flex items-center gap-1.5"><Smartphone size={14} className="text-emerald-400" />UPI apps</span>
              <span className="inline-flex items-center gap-1.5"><EyeOff size={14} className="text-emerald-400" />Hide amounts</span>
              <span className="inline-flex items-center gap-1.5"><FileSpreadsheet size={14} className="text-emerald-400" />Excel and Sheets export</span>
            </div>
          </div>

          {/* Product preview */}
          <div className="relative mt-16 md:mt-20 max-w-6xl mx-auto [perspective:2400px]">
            <div className="absolute -inset-x-10 -top-10 bottom-0 bg-gradient-to-b from-emerald-500/10 via-violet-500/5 to-transparent blur-3xl rounded-full pointer-events-none" />
            <div className="relative transition-transform duration-700 ease-out lg:[transform:rotateX(12deg)] lg:hover:[transform:rotateX(0deg)] origin-top">
              <ScaledFrame width={1152}>
                <DashboardPreview />
              </ScaledFrame>
            </div>
            <div className="hidden md:block absolute -right-4 lg:-right-8 xl:-right-12 2xl:-right-24 -bottom-10 lg:bottom-[-70px] animate-float">
              <PhonePreview />
            </div>
            <div className="md:hidden mt-8 flex justify-center">
              <PhonePreview />
            </div>
            <p className="mt-4 md:mt-6 text-center md:text-left text-[11px] text-zinc-500">Sample data shown.</p>
          </div>
        </div>
      </section>

      {/* Problem vs Fiscora */}
      <section className="relative py-24 border-t border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400 mb-3">Why Fiscora</h2>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">Stop updating a spreadsheet every night</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            <div className="p-8 rounded-3xl bg-white/[0.03] border border-white/10">
              <div className="w-11 h-11 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center mb-6">
                <X size={22} className="stroke-[3px]" />
              </div>
              <h3 className="text-lg font-bold mb-4">Doing it by hand</h3>
              <ul className="space-y-3.5 text-sm text-zinc-400">
                {[
                  'You type every UPI payment in, and miss the ones you forget.',
                  'Money lent to friends lives in a chat thread.',
                  'EMIs, card dues and deposits are spread across bank apps.',
                  'Your history is stuck inside whichever app you used last.',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400 mt-2 shrink-0" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative p-8 rounded-3xl bg-gradient-to-br from-emerald-500/15 via-white/[0.03] to-white/[0.02] border border-emerald-400/25 overflow-hidden">
              <div className="absolute -top-20 -right-20 w-60 h-60 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
              <div className="relative">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-6">
                  <CheckCircle2 size={22} className="stroke-[3px]" />
                </div>
                <h3 className="text-lg font-bold mb-4">With Fiscora</h3>
                <ul className="space-y-3.5 text-sm text-zinc-300">
                  {[
                    'SMS and UPI app alerts are captured as they arrive.',
                    'Loans keep their status, due dates and repayments.',
                    'Bills, EMIs and investments sit next to your spending.',
                    'Export everything to Excel or Google Sheets whenever you like.',
                  ].map((t) => (
                    <li key={t} className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-2 shrink-0" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative py-24 scroll-mt-20">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute top-1/4 left-1/2 -tranzinc-x-1/2 w-[700px] h-[400px] rounded-full bg-emerald-500/5 blur-[120px]" />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400 mb-3">Features</h2>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">Everything your money touches</p>
            <p className="text-base text-zinc-400 mt-4 max-w-xl mx-auto">
              From the chai you paid for by UPI to the advance tax due in March.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map(({ icon: Icon, title, desc, span, accent, tone }) => (
              <div
                key={title}
                className={`group relative p-6 rounded-3xl bg-white/[0.03] border border-white/10 hover:border-white/20 hover:bg-white/[0.05] transition-all duration-300 overflow-hidden ${span ?? ''}`}
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${accent} to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`} />
                <div className="relative">
                  <div className={`w-11 h-11 rounded-xl border flex items-center justify-center mb-5 ${tone}`}>
                    <Icon size={20} />
                  </div>
                  <h3 className="text-base font-bold mb-2">{title}</h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Two platforms */}
      <section className="py-24 border-y border-white/5 bg-white/[0.015]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400 mb-3">Phone and web</h2>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">Capture on your phone, plan on a big screen</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl mx-auto">
            <div className="p-8 rounded-3xl bg-white/[0.03] border border-white/10 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-semibold mb-6">
                  <Smartphone size={14} />
                  Android app
                </div>
                <h3 className="text-xl font-bold mb-3">Works where you spend</h3>
                <p className="text-sm text-zinc-400 leading-relaxed mb-6">
                  Captures bank SMS and UPI app payments, works offline, and syncs when you&apos;re back online.
                </p>
                <ul className="space-y-2.5 mb-8 text-sm text-zinc-300">
                  {['SMS and UPI app capture', 'Swipe-to-review inbox', 'Offline first, synced later'].map((t) => (
                    <li key={t} className="flex items-center gap-2">
                      <CheckCircle2 size={16} className="text-emerald-400" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <a
                href={apkDownloadUrl}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap px-5 py-3 rounded-xl font-semibold bg-emerald-400 text-[#0A0A0B] hover:bg-emerald-300 transition-colors"
              >
                <Download size={16} />
                Download Android APK
              </a>
            </div>

            <div className="p-8 rounded-3xl bg-gradient-to-br from-white/[0.08] to-white/[0.02] border border-white/10 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-300 text-xs font-semibold mb-6">
                  <LayoutDashboard size={14} />
                  Web dashboard
                </div>
                <h3 className="text-xl font-bold mb-3">Your money at a glance</h3>
                <p className="text-sm text-zinc-400 leading-relaxed mb-6">
                  Net worth, budgets, bills, loans, investments, business and tax, all on one screen.
                </p>
                <ul className="space-y-2.5 mb-8 text-sm text-zinc-300">
                  {['Budgets with rollover and safe-to-spend', 'Net worth trend and month in review', 'Google Sheets backup'].map((t) => (
                    <li key={t} className="flex items-center gap-2">
                      <CheckCircle2 size={16} className="text-emerald-400" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              {loading ? (
                <div className="w-full h-12 bg-white/10 rounded-xl animate-pulse" />
              ) : (
                <Link
                  href={dashboardHref}
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap px-5 py-3 rounded-xl font-semibold bg-white text-[#0A0A0B] hover:bg-zinc-100 transition-colors"
                >
                  {dashboardLabel}
                  <ArrowRight size={16} />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-24 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400 mb-3">How it works</h2>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">Set up once, then just review</p>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <div className="hidden md:block absolute top-7 left-[16%] right-[16%] h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
            {STEPS.map((s, i) => (
              <div key={s.title} className="relative flex flex-col items-center text-center px-4">
                <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-white/15 text-white flex items-center justify-center font-bold text-lg mb-6 shadow-[0_0_30px_-8px_rgba(52,211,153,0.55)]">
                  {i + 1}
                </div>
                <h3 className="text-lg font-bold mb-2">{s.title}</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Download */}
      <section id="download" className="py-24 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto relative rounded-[2rem] p-8 md:p-12 overflow-hidden border border-white/10 bg-gradient-to-br from-zinc-900 via-[#111113] to-[#0A0A0B]">
            <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-emerald-500/[0.12] rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -top-24 -left-24 w-72 h-72 bg-amber-500/[0.08] rounded-full blur-3xl pointer-events-none" />

            <div className="relative grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-emerald-400 text-xs font-semibold mb-6">
                  <Shield size={12} />
                  Signed release from GitHub
                </div>
                <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-4">Get the Android app</h2>
                <p className="text-zinc-300 text-sm leading-relaxed mb-8">
                  Fiscora is available as a direct APK download while the Google Play release is in progress. It runs on
                  Android 8.0 and later.
                </p>

                <div className="flex flex-col items-start gap-3">
                  <a
                    href={apkDownloadUrl}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 whitespace-nowrap px-6 py-3.5 rounded-xl font-semibold bg-white text-[#0A0A0B] hover:bg-zinc-200 shadow-[0_8px_30px_-8px_rgba(255,255,255,0.3)] transition-colors"
                  >
                    <Download size={18} />
                    Download APK
                  </a>
                  <span className="text-xs text-zinc-400">
                    {latestVersion ? `Latest: ${latestVersion} · ` : ''}Android 8.0+
                  </span>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white/5 border border-white/10 backdrop-blur">
                <div className="flex items-center gap-3 mb-4">
                  <AlertCircle className="text-amber-400 shrink-0" size={20} />
                  <h3 className="text-sm font-bold">Installing from outside the Play Store</h3>
                </div>
                <ol className="space-y-3 text-sm text-zinc-300 list-decimal pl-5 marker:text-zinc-500">
                  <li>Download the Fiscora APK with the button.</li>
                  <li>Open the downloaded file.</li>
                  <li>If Android asks, allow installs from this source for your browser.</li>
                  <li>Tap Install. Fiscora asks for SMS permission the first time it starts.</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-12 text-zinc-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b border-white/5 pb-8 mb-8">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-gradient-to-br from-[#5B95F0] to-[#2460c0] rounded-xl flex items-center justify-center">
                <Wallet size={16} className="text-white" />
              </div>
              <span className="text-lg font-bold text-white tracking-tight">Fiscora</span>
            </div>
            <div className="flex flex-wrap justify-center gap-8 text-sm">
              <a href="#features" className="hover:text-white transition-colors">Features</a>
              <a href="#how-it-works" className="hover:text-white transition-colors">How it works</a>
              <a href="#download" className="hover:text-white transition-colors">Download</a>
              <Link href="/login" className="hover:text-white transition-colors">Sign in</Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between text-xs text-zinc-500 gap-4">
            <p>&copy; {new Date().getFullYear()} Fiscora Finance. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <span>Solo Portfolio Project</span>
              <a
                href="https://github.com/IamSurya007/fiscora-mobile/releases"
                target="_blank"
                rel="noreferrer"
                className="hover:text-zinc-300 transition-colors"
              >
                Releases
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
