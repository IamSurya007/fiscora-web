'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import DashboardPreview from '@/components/landing/DashboardPreview';
import PhonePreview from '@/components/landing/PhonePreview';
import ScaledFrame from '@/components/landing/ScaledFrame';
import Reveal from '@/components/landing/Reveal';
import DownloadQr from '@/components/landing/DownloadQr';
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
  Lock,
  Ban,
  Trash2,
  ChevronDown,
} from 'lucide-react';

// Icon chips use the app's own category chip colours.
const FEATURES = [
  {
    icon: Inbox,
    title: 'Capture, then review',
    desc: 'Bank SMS and UPI app notifications become transactions on their own. They wait in a review inbox until you swipe to keep or delete them.',
    span: 'lg:col-span-2',
    tone: 'bg-[#EFF3FF] text-[#3D7FE8]',
  },
  {
    icon: PiggyBank,
    title: 'Budgets that bend',
    desc: 'Monthly limits with rollover, a safe-to-spend number, and big costs spread over 3, 6 or 12 months.',
    tone: 'bg-[#E8F5E9] text-[#1A7A4A]',
  },
  {
    icon: Scale,
    title: 'Net worth',
    desc: 'Accounts, investments and loans in one number, with a trend line.',
    tone: 'bg-[#F3E5F5] text-[#7B3FA0]',
  },
  {
    icon: Landmark,
    title: 'Loans and EMIs',
    desc: 'Money lent and borrowed, EMI schedules and a repayment log.',
    tone: 'bg-[#FFEBEE] text-[#C0293E]',
  },
  {
    icon: CalendarClock,
    title: 'Bills and card dues',
    desc: 'Upcoming bills and credit card due days before they surprise you.',
    tone: 'bg-[#FFF3E0] text-[#C26A00]',
  },
  {
    icon: Briefcase,
    title: 'Business and tax',
    desc: 'Split personal and business money, see a P&L, track customer udhaar and invoices, and get a tax summary with advance-tax reminders.',
    span: 'lg:col-span-2',
    tone: 'bg-[#EEF1F8] text-[#0D1B3E]',
  },
  {
    icon: Sparkles,
    title: 'Fiscora AI',
    desc: 'Ask about your spending in plain words and get answers from your own data.',
    span: 'lg:col-span-2',
    tone: 'bg-[#F3E5F5] text-[#7B3FA0]',
  },
  {
    icon: FileSpreadsheet,
    title: 'Your data, your copy',
    desc: 'Export every column to Excel, keep a Google Sheets backup, hide amounts in public, or delete your account.',
    span: 'lg:col-span-2',
    tone: 'bg-[#E8F5E9] text-[#1A7A4A]',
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

const PRIVACY = [
  {
    icon: Lock,
    title: 'Message text stays on your phone',
    desc: 'Fiscora keeps the amount, merchant, date and account from each SMS. Only those fields sync, never the message itself.',
    tone: 'bg-[#EFF3FF] text-[#3D7FE8]',
  },
  {
    icon: Ban,
    title: 'OTPs and promotions are skipped',
    desc: 'One-time passwords, declined payments and promotional senders are ignored.',
    tone: 'bg-[#FFEBEE] text-[#C0293E]',
  },
  {
    icon: EyeOff,
    title: 'Hide amounts',
    desc: 'Mask every amount with one tap when someone is looking over your shoulder.',
    tone: 'bg-[#F3E5F5] text-[#7B3FA0]',
  },
  {
    icon: Trash2,
    title: 'Download or delete your data',
    desc: 'Get a copy of everything, or permanently delete your account and data, whenever you want.',
    tone: 'bg-[#E8F5E9] text-[#1A7A4A]',
  },
];

const FAQS = [
  {
    q: 'Which messages does Fiscora read?',
    a: 'Bank and card SMS about payments. It skips OTPs, declined payments and promotional senders. If you turn on UPI App Capture, it also reads notifications from UPI apps that mention a rupee amount.',
  },
  {
    q: 'Is my SMS text uploaded?',
    a: 'No. Fiscora keeps the amount, merchant, date and account, and syncs only those. The message text stays on your phone.',
  },
  {
    q: 'Is there an iPhone app?',
    a: 'Not yet. You can use the web dashboard in any browser, but automatic capture needs the Android app.',
  },
  {
    q: "Why isn't it on the Play Store?",
    a: 'The Play Store release is in progress. Until then, each version is built and signed by the release pipeline and published on GitHub Releases.',
  },
  {
    q: 'Does it work offline?',
    a: "Yes. The Android app saves everything on your phone first and syncs when you're back online.",
  },
  {
    q: 'How do I delete my data?',
    a: 'Open Profile in the app or Settings on the web. You can download a copy of your data, or permanently delete your account and everything in it.',
  },
];

// App palette (same tokens as globals.css and the Flutter AppColors).
const PRIMARY_BTN =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold text-white bg-[#3D7FE8] hover:bg-[#2d6fd8] active:bg-[#2460c0] shadow-[0_8px_24px_-8px_rgba(61,127,232,0.6)] transition-colors';
const SECONDARY_BTN =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold text-[#0D1B3E] bg-white border border-[#E4E7EF] hover:bg-[#EEF1F8] transition-colors';
const CARD = 'rounded-2xl bg-white border border-[#E4E7EF] shadow-[0_1px_3px_0_rgba(13,27,62,0.06)]';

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
            // Show "v1.2.0", not the build number in "v1.2.0+8".
            if (typeof data.tag_name === 'string') setLatestVersion(data.tag_name.split('+')[0]);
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
    <div className="relative min-h-screen w-full overflow-x-clip bg-white text-[#0D1B3E] font-sans selection:bg-[#3D7FE8]/20">
      {/* Header */}
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled ? 'bg-white/85 backdrop-blur-xl border-b border-[#E4E7EF] py-3' : 'bg-transparent py-5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 bg-[#3D7FE8] rounded-xl flex items-center justify-center shadow-md shadow-[#3D7FE8]/20 group-hover:scale-105 transition-transform">
              <Wallet size={18} className="text-white" />
            </div>
            <span className="text-xl font-extrabold tracking-tight">Fiscora</span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#7B8399]">
            <a href="#features" className="hover:text-[#0D1B3E] transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-[#0D1B3E] transition-colors">How it works</a>
            <a href="#privacy" className="hover:text-[#0D1B3E] transition-colors">Privacy</a>
            <a href="#faq" className="hover:text-[#0D1B3E] transition-colors">FAQ</a>
            <a href="#download" className="hover:text-[#0D1B3E] transition-colors">Download</a>
          </nav>

          <div className="hidden md:flex items-center gap-2">
            {loading ? (
              <div className="w-28 h-9 bg-[#F0F2F6] rounded-xl animate-pulse" />
            ) : user ? (
              <Link href="/dashboard" className={`${PRIMARY_BTN} px-4 py-2 text-sm`}>
                Open dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className="px-4 py-2 rounded-xl text-sm font-semibold text-[#0D1B3E] hover:bg-[#EEF1F8] transition-colors">
                  Sign in
                </Link>
                <Link href="/login?mode=signup" className={`${PRIMARY_BTN} px-4 py-2 text-sm`}>
                  Get started
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 rounded-lg text-[#0D1B3E] hover:bg-[#EEF1F8] transition-colors"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden absolute top-full inset-x-0 bg-white border-b border-[#E4E7EF] shadow-lg px-4 py-5 flex flex-col gap-1 animate-scale-in">
            {[
              ['#features', 'Features'],
              ['#how-it-works', 'How it works'],
              ['#privacy', 'Privacy'],
              ['#faq', 'FAQ'],
              ['#download', 'Download APK'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 text-base font-medium text-[#0D1B3E] hover:bg-[#EEF1F8] rounded-xl"
              >
                {label}
              </a>
            ))}
            <div className="h-px bg-[#E4E7EF] my-2" />
            {!loading && (
              <div className="flex flex-col gap-2 px-1">
                {user ? (
                  <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)} className={`${PRIMARY_BTN} px-4 py-2.5`}>
                    Open dashboard
                  </Link>
                ) : (
                  <>
                    <Link href="/login" onClick={() => setMobileMenuOpen(false)} className={`${SECONDARY_BTN} px-4 py-2.5`}>
                      Sign in
                    </Link>
                    <Link href="/login?mode=signup" onClick={() => setMobileMenuOpen(false)} className={`${PRIMARY_BTN} px-4 py-2.5`}>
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
      <section className="relative pt-32 md:pt-40 pb-16 md:pb-24">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute inset-0 landing-grid" />
          <div className="absolute top-[38%] left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full bg-[#3D7FE8]/10 blur-[120px]" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <a
              href="#download"
              className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white border border-[#E4E7EF] text-xs font-medium text-[#0D1B3E] shadow-sm hover:border-[#3D7FE8]/40 transition-colors mb-7 animate-fade-in"
            >
              <span className="px-2 py-0.5 rounded-full bg-[#E8F5E9] text-[#1A7A4A] font-semibold">New</span>
              {latestVersion ? `${latestVersion} captures UPI app payments` : 'Now captures UPI app payments'}
              <ArrowRight size={12} className="text-[#7B8399]" />
            </a>

            <h1 className="text-4xl sm:text-5xl md:text-7xl font-black tracking-tight leading-[1.05] mb-6">
              Every rupee, <span className="text-[#3D7FE8]">tracked for you</span>
            </h1>

            <p className="text-base sm:text-lg text-[#7B8399] mb-10 max-w-2xl mx-auto leading-relaxed">
              Fiscora reads your bank SMS and UPI app alerts on Android, asks you to confirm each one, and turns them into
              budgets, net worth and bills you can plan with on the web.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <a href={apkDownloadUrl} className={`${PRIMARY_BTN} w-full sm:w-auto px-6 py-3.5`}>
                <Download size={18} />
                Download for Android
              </a>
              {loading ? (
                <div className="w-52 h-[52px] bg-[#F0F2F6] rounded-xl animate-pulse" />
              ) : (
                <Link href={dashboardHref} className={`${SECONDARY_BTN} group w-full sm:w-auto px-6 py-3.5`}>
                  {dashboardLabel}
                  <ArrowRight size={18} className="group-hover:translate-x-0.5 transition-transform" />
                </Link>
              )}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-[#7B8399]">
              <span className="inline-flex items-center gap-1.5"><MessageSquareText size={14} className="text-[#3D7FE8]" />Bank SMS</span>
              <span className="inline-flex items-center gap-1.5"><Smartphone size={14} className="text-[#3D7FE8]" />UPI apps</span>
              <span className="inline-flex items-center gap-1.5"><EyeOff size={14} className="text-[#3D7FE8]" />Hide amounts</span>
              <span className="inline-flex items-center gap-1.5"><FileSpreadsheet size={14} className="text-[#3D7FE8]" />Excel and Sheets export</span>
            </div>
          </div>

          {/* Product preview */}
          <div className="relative mt-16 md:mt-20 max-w-6xl mx-auto [perspective:2400px]">
            <div className="relative transition-transform duration-700 ease-out lg:[transform:rotateX(10deg)] lg:hover:[transform:rotateX(0deg)] origin-top">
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
            <p className="mt-4 md:mt-6 text-center md:text-left text-[11px] text-[#7B8399]">Sample data shown.</p>
          </div>
        </div>
      </section>

      {/* Problem vs Fiscora */}
      <section className="py-24 border-t border-[#E4E7EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#3D7FE8] mb-3">Why Fiscora</h2>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">Stop updating a spreadsheet every night</p>
          </div>

          <Reveal className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            <div className={`${CARD} p-8`}>
              <div className="w-11 h-11 rounded-xl bg-[#FFEBEE] text-[#C0293E] flex items-center justify-center mb-6">
                <X size={22} className="stroke-[3px]" />
              </div>
              <h3 className="text-lg font-bold mb-4">Doing it by hand</h3>
              <ul className="space-y-3.5 text-sm text-[#7B8399]">
                {[
                  'You type every UPI payment in, and miss the ones you forget.',
                  'Money lent to friends lives in a chat thread.',
                  'EMIs, card dues and deposits are spread across bank apps.',
                  'Your history is stuck inside whichever app you used last.',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C0293E] mt-2 shrink-0" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={`${CARD} p-8 border-[#3D7FE8]/30 shadow-[0_12px_40px_-12px_rgba(61,127,232,0.25)]`}>
              <div className="w-11 h-11 rounded-xl bg-[#E8F5E9] text-[#1A7A4A] flex items-center justify-center mb-6">
                <CheckCircle2 size={22} className="stroke-[3px]" />
              </div>
              <h3 className="text-lg font-bold mb-4">With Fiscora</h3>
              <ul className="space-y-3.5 text-sm text-[#0D1B3E]/80">
                {[
                  'SMS and UPI app alerts are captured as they arrive.',
                  'Loans keep their status, due dates and repayments.',
                  'Bills, EMIs and investments sit next to your spending.',
                  'Export everything to Excel or Google Sheets whenever you like.',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1A7A4A] mt-2 shrink-0" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24 scroll-mt-20 border-t border-[#E4E7EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#3D7FE8] mb-3">Features</h2>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">Everything your money touches</p>
            <p className="text-base text-[#7B8399] mt-4 max-w-xl mx-auto">
              From the chai you paid for by UPI to the advance tax due in March.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map(({ icon: Icon, title, desc, span, tone }, i) => (
              <Reveal key={title} delay={(i % 4) * 80} className={span ?? ''}>
              <div
                className={`${CARD} h-full p-6 hover:-translate-y-1 hover:shadow-[0_12px_32px_-12px_rgba(13,27,62,0.18)] transition-all duration-300`}
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-5 ${tone}`}>
                  <Icon size={20} />
                </div>
                <h3 className="text-base font-bold mb-2">{title}</h3>
                <p className="text-sm text-[#7B8399] leading-relaxed">{desc}</p>
              </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Two platforms */}
      <section className="py-24 border-t border-[#E4E7EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#3D7FE8] mb-3">Phone and web</h2>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">Capture on your phone, plan on a big screen</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl mx-auto">
            {[
              {
                badge: 'Android app',
                BadgeIcon: Smartphone,
                badgeTone: 'bg-[#EFF3FF] text-[#3D7FE8]',
                title: 'Works where you spend',
                desc: "Captures bank SMS and UPI app payments, works offline, and syncs when you're back online.",
                points: ['SMS and UPI app capture', 'Swipe-to-review inbox', 'Offline first, synced later'],
                cta: (
                  <a href={apkDownloadUrl} className={`${PRIMARY_BTN} px-5 py-3`}>
                    <Download size={16} />
                    Download Android APK
                  </a>
                ),
              },
              {
                badge: 'Web dashboard',
                BadgeIcon: LayoutDashboard,
                badgeTone: 'bg-[#EEF1F8] text-[#0D1B3E]',
                title: 'Your money at a glance',
                desc: 'Net worth, budgets, bills, loans, investments, business and tax, all on one screen.',
                points: ['Budgets with rollover and safe-to-spend', 'Net worth trend and month in review', 'Google Sheets backup'],
                cta: loading ? (
                  <div className="w-full h-12 bg-[#F0F2F6] rounded-xl animate-pulse" />
                ) : (
                  <Link href={dashboardHref} className={`${SECONDARY_BTN} px-5 py-3`}>
                    {dashboardLabel}
                    <ArrowRight size={16} />
                  </Link>
                ),
              },
            ].map(({ badge, BadgeIcon, badgeTone, title, desc, points, cta }) => (
              <Reveal key={badge} className={`${CARD} p-8 flex flex-col justify-between`}>
                <div>
                  <div className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold mb-6 ${badgeTone}`}>
                    <BadgeIcon size={14} />
                    {badge}
                  </div>
                  <h3 className="text-xl font-bold mb-3">{title}</h3>
                  <p className="text-sm text-[#7B8399] leading-relaxed mb-6">{desc}</p>
                  <ul className="space-y-2.5 mb-8 text-sm text-[#0D1B3E]/80">
                    {points.map((t) => (
                      <li key={t} className="flex items-center gap-2">
                        <CheckCircle2 size={16} className="text-[#1A7A4A]" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
                {cta}
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-24 scroll-mt-20 border-t border-[#E4E7EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#3D7FE8] mb-3">How it works</h2>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">Set up once, then just review</p>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <div className="hidden md:block absolute top-7 left-[16%] right-[16%] border-t-2 border-dashed border-[#E4E7EF]" />
            {STEPS.map((s, i) => (
              <Reveal key={s.title} delay={i * 120} className="relative flex flex-col items-center text-center px-4">
                <div className="w-14 h-14 rounded-2xl bg-white border border-[#E4E7EF] text-[#3D7FE8] flex items-center justify-center font-bold text-lg mb-6 shadow-[0_4px_12px_0_rgba(13,27,62,0.08)]">
                  {i + 1}
                </div>
                <h3 className="text-lg font-bold mb-2">{s.title}</h3>
                <p className="text-sm text-[#7B8399] leading-relaxed">{s.desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section id="privacy" className="py-24 scroll-mt-20 border-t border-[#E4E7EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#3D7FE8] mb-3">Privacy</h2>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">Your messages stay on your phone</p>
            <p className="text-base text-[#7B8399] mt-4 max-w-xl mx-auto">
              Fiscora needs SMS access to work, so here is exactly what it does with it.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-6xl mx-auto">
            {PRIVACY.map(({ icon: Icon, title, desc, tone }, i) => (
              <Reveal key={title} delay={i * 80} className={`${CARD} p-6`}>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-5 ${tone}`}>
                  <Icon size={20} />
                </div>
                <h3 className="text-base font-bold mb-2">{title}</h3>
                <p className="text-sm text-[#7B8399] leading-relaxed">{desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Download */}
      <section id="download" className="py-24 scroll-mt-20 border-t border-[#E4E7EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className={`${CARD} max-w-5xl mx-auto relative p-8 md:p-12 overflow-hidden`}>
            <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#3D7FE8]/10 blur-3xl pointer-events-none" />
            <div className="relative grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F5E9] text-[#1A7A4A] text-xs font-semibold mb-6">
                  <Shield size={12} />
                  Signed release from GitHub
                </div>
                <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-4">Get the Android app</h2>
                <p className="text-[#7B8399] text-sm leading-relaxed mb-8">
                  Fiscora is available as a direct APK download while the Google Play release is in progress. It runs on
                  Android 8.0 and later.
                </p>

                <div className="flex flex-col items-start gap-3">
                  <a href={apkDownloadUrl} className={`${PRIMARY_BTN} w-full sm:w-auto px-6 py-3.5`}>
                    <Download size={18} />
                    Download APK
                  </a>
                  <span className="text-xs text-[#7B8399]">
                    {latestVersion ? `Latest: ${latestVersion} · ` : ''}Android 8.0+
                  </span>
                </div>
                <div className="hidden md:block mt-8 max-w-sm">
                  <DownloadQr url={apkDownloadUrl} />
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-[#F0F2F6] border border-[#E4E7EF]">
                <div className="flex items-center gap-3 mb-4">
                  <AlertCircle className="text-[#C26A00] shrink-0" size={20} />
                  <h3 className="text-sm font-bold">Installing from outside the Play Store</h3>
                </div>
                <ol className="space-y-3 text-sm text-[#0D1B3E]/80 list-decimal pl-5 marker:text-[#7B8399]">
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

      {/* FAQ */}
      <section id="faq" className="py-24 scroll-mt-20 border-t border-[#E4E7EF]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#3D7FE8] mb-3">FAQ</h2>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">Questions people ask</p>
          </div>
          <Reveal className="space-y-3">
            {FAQS.map(({ q, a }) => (
              <details key={q} className={`${CARD} group px-5 open:shadow-[0_8px_24px_-12px_rgba(13,27,62,0.18)]`}>
                <summary className="flex items-center justify-between gap-4 py-4 cursor-pointer list-none font-semibold text-[#0D1B3E] [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown size={18} className="shrink-0 text-[#7B8399] transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <p className="pb-5 -mt-1 text-sm text-[#7B8399] leading-relaxed">{a}</p>
              </details>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E4E7EF] py-12 text-[#7B8399]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b border-[#E4E7EF] pb-8 mb-8">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-[#3D7FE8] rounded-xl flex items-center justify-center">
                <Wallet size={16} className="text-white" />
              </div>
              <span className="text-lg font-bold text-[#0D1B3E] tracking-tight">Fiscora</span>
            </div>
            <div className="flex flex-wrap justify-center gap-8 text-sm">
              <a href="#features" className="hover:text-[#0D1B3E] transition-colors">Features</a>
              <a href="#how-it-works" className="hover:text-[#0D1B3E] transition-colors">How it works</a>
              <a href="#privacy" className="hover:text-[#0D1B3E] transition-colors">Privacy</a>
              <a href="#faq" className="hover:text-[#0D1B3E] transition-colors">FAQ</a>
              <a href="#download" className="hover:text-[#0D1B3E] transition-colors">Download</a>
              <Link href="/login" className="hover:text-[#0D1B3E] transition-colors">Sign in</Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between text-xs gap-4">
            <p>&copy; {new Date().getFullYear()} Fiscora Finance. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <span>Solo Portfolio Project</span>
              <a
                href="https://github.com/IamSurya007/fiscora-mobile/releases"
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#0D1B3E] transition-colors"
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
