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

const FEATURES = [
  {
    icon: Inbox,
    title: 'Capture, then review',
    desc: 'Bank SMS and UPI app notifications become transactions on their own. They wait in a review inbox until you swipe to keep or delete them.',
    span: 'lg:col-span-2',
  },
  {
    icon: PiggyBank,
    title: 'Budgets that bend',
    desc: 'Monthly limits with rollover, a safe-to-spend number, and big costs spread over 3, 6 or 12 months.',
  },
  {
    icon: Scale,
    title: 'Net worth',
    desc: 'Accounts, investments and loans in one number, with a trend line.',
  },
  {
    icon: Landmark,
    title: 'Loans and EMIs',
    desc: 'Money lent and borrowed, EMI schedules and a repayment log.',
  },
  {
    icon: CalendarClock,
    title: 'Bills and card dues',
    desc: 'Upcoming bills and credit card due days before they surprise you.',
  },
  {
    icon: Briefcase,
    title: 'Business and tax',
    desc: 'Split personal and business money, see a P&L, track customer udhaar and invoices, and get a tax summary with advance-tax reminders.',
    span: 'lg:col-span-2',
  },
  {
    icon: Sparkles,
    title: 'Fiscora AI',
    desc: 'Ask about your spending in plain words and get answers from your own data.',
    span: 'lg:col-span-2',
  },
  {
    icon: FileSpreadsheet,
    title: 'Your data, your copy',
    desc: 'Export every column to Excel, keep a Google Sheets backup, hide amounts in public, or delete your account.',
    span: 'lg:col-span-2',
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
  },
  {
    icon: Ban,
    title: 'OTPs and promotions are skipped',
    desc: 'One-time passwords, declined payments and promotional senders are ignored.',
  },
  {
    icon: EyeOff,
    title: 'Hide amounts',
    desc: 'Mask every amount with one tap when someone is looking over your shoulder.',
  },
  {
    icon: Trash2,
    title: 'Download or delete your data',
    desc: 'Get a copy of everything, or permanently delete your account and data, whenever you want.',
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

const PRIMARY_BTN = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-navy font-medium text-white transition-colors hover:bg-navy/90';
const SECONDARY_BTN =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-field-border bg-white font-medium text-navy transition-colors hover:bg-active-nav';
const CARD = 'rounded-2xl bg-white border border-border-light';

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
    <div className="relative min-h-screen w-full overflow-x-clip bg-white text-navy font-sans ">
      {/* Header */}
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled ? 'bg-white border-b border-border-light py-3' : 'bg-transparent py-5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 bg-navy rounded-lg flex items-center justify-center">
              <Wallet size={18} className="text-white" />
            </div>
            <span className="text-xl font-semibold">Fiscora</span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-text-secondary">
            <a href="#features" className="hover:text-navy transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-navy transition-colors">How it works</a>
            <a href="#privacy" className="hover:text-navy transition-colors">Privacy</a>
            <a href="#faq" className="hover:text-navy transition-colors">FAQ</a>
            <a href="#download" className="hover:text-navy transition-colors">Download</a>
          </nav>

          <div className="hidden md:flex items-center gap-2">
            {loading ? (
              <div className="w-28 h-9 bg-input-fill rounded-full" />
            ) : user ? (
              <Link href="/dashboard" className={`${PRIMARY_BTN} h-9 px-4 text-sm`}>
                Open dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className="inline-flex h-9 items-center px-4 rounded-full text-sm font-medium text-navy hover:bg-active-nav transition-colors">
                  Sign in
                </Link>
                <Link href="/login?mode=signup" className={`${PRIMARY_BTN} h-9 px-4 text-sm`}>
                  Get started
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden grid size-11 place-items-center rounded-full text-navy hover:bg-active-nav transition-colors"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden absolute top-full inset-x-0 bg-white border-b border-border-light px-4 py-5 flex flex-col gap-1">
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
                className="px-3 py-2.5 text-base font-medium text-navy hover:bg-active-nav rounded-xl"
              >
                {label}
              </a>
            ))}
            <div className="h-px bg-border-light my-2" />
            {!loading && (
              <div className="flex flex-col gap-2 px-1">
                {user ? (
                  <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)} className={`${PRIMARY_BTN} h-11 px-4`}>
                    Open dashboard
                  </Link>
                ) : (
                  <>
                    <Link href="/login" onClick={() => setMobileMenuOpen(false)} className={`${SECONDARY_BTN} h-11 px-4`}>
                      Sign in
                    </Link>
                    <Link href="/login?mode=signup" onClick={() => setMobileMenuOpen(false)} className={`${PRIMARY_BTN} h-11 px-4`}>
                      Get started free
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </header>

      <main>
      {/* Hero */}
      <section className="relative pt-32 md:pt-40 pb-16 md:pb-24">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <a
              href="#download"
              className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white border border-border-light text-xs font-medium text-navy hover:border-link/40 transition-colors mb-7"
            >
              <span className="px-2 py-0.5 rounded-full bg-success-bg text-income-green font-semibold">New</span>
              {latestVersion ? `${latestVersion} captures UPI app payments` : 'Now captures UPI app payments'}
              <ArrowRight size={12} className="text-text-secondary" />
            </a>

            <h1 className="mb-6 text-4xl font-semibold leading-[1.1] md:text-[56px]">
              Every rupee, tracked for you
            </h1>

            <p className="text-base sm:text-lg text-text-secondary mb-10 max-w-2xl mx-auto leading-relaxed">
              Fiscora reads your bank SMS and UPI app alerts on Android, asks you to confirm each one, and turns them into
              budgets, net worth and bills you can plan with on the web.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <a href={apkDownloadUrl} className={`${PRIMARY_BTN} w-full sm:w-auto h-12 px-6`}>
                <Download size={18} />
                Download for Android
              </a>
              {loading ? (
                <div className="w-52 h-12 bg-input-fill rounded-full" />
              ) : (
                <Link href={dashboardHref} className={`${SECONDARY_BTN} group w-full sm:w-auto h-12 px-6`}>
                  {dashboardLabel}
                  <ArrowRight size={18} className="group-hover:translate-x-0.5 transition-transform" />
                </Link>
              )}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-text-secondary">
              <span className="inline-flex items-center gap-1.5"><MessageSquareText size={14} className="text-link" />Bank SMS</span>
              <span className="inline-flex items-center gap-1.5"><Smartphone size={14} className="text-link" />UPI apps</span>
              <span className="inline-flex items-center gap-1.5"><EyeOff size={14} className="text-link" />Hide amounts</span>
              <span className="inline-flex items-center gap-1.5"><FileSpreadsheet size={14} className="text-link" />Excel and Sheets export</span>
            </div>
          </div>

          {/* Product preview */}
          <div className="relative mt-16 md:mt-20 max-w-6xl mx-auto">
            <div className="">
              <ScaledFrame width={1152}>
                <DashboardPreview />
              </ScaledFrame>
            </div>
            <div className="hidden md:block absolute -right-4 lg:-right-8 xl:-right-12 2xl:-right-24 -bottom-10 lg:bottom-[-70px]">
              <PhonePreview />
            </div>
            <div className="md:hidden mt-8 flex justify-center">
              <PhonePreview />
            </div>
            <p className="mt-4 md:mt-6 text-center md:text-left text-[11px] text-text-secondary">Sample data shown.</p>
          </div>
        </div>
      </section>

      {/* Problem vs Fiscora */}
      <section className="py-24 border-t border-border-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <p className="mb-3 text-sm font-medium text-text-secondary">Why Fiscora</p>
            <h2 className="text-3xl sm:text-4xl font-semibold">Stop updating a spreadsheet every night</h2>
          </div>

          <Reveal className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            <div className={`${CARD} p-8`}>
              <div className="w-11 h-11 rounded-xl bg-danger-bg text-expense-red flex items-center justify-center mb-6">
                <X size={22} />
              </div>
              <h3 className="text-lg font-semibold mb-4">Doing it by hand</h3>
              <ul className="space-y-3.5 text-sm text-text-secondary">
                {[
                  'You type every UPI payment in, and miss the ones you forget.',
                  'Money lent to friends lives in a chat thread.',
                  'EMIs, card dues and deposits are spread across bank apps.',
                  'Your history is stuck inside whichever app you used last.',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-expense-red mt-2 shrink-0" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={`${CARD} p-8 border-link/30`}>
              <div className="w-11 h-11 rounded-xl bg-success-bg text-income-green flex items-center justify-center mb-6">
                <CheckCircle2 size={22} />
              </div>
              <h3 className="text-lg font-semibold mb-4">With Fiscora</h3>
              <ul className="space-y-3.5 text-sm text-navy">
                {[
                  'SMS and UPI app alerts are captured as they arrive.',
                  'Loans keep their status, due dates and repayments.',
                  'Bills, EMIs and investments sit next to your spending.',
                  'Export everything to Excel or Google Sheets whenever you like.',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-income-green mt-2 shrink-0" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24 scroll-mt-20 border-t border-border-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <p className="mb-3 text-sm font-medium text-text-secondary">Features</p>
            <h2 className="text-3xl sm:text-4xl font-semibold">Everything your money touches</h2>
            <p className="text-base text-text-secondary mt-4 max-w-xl mx-auto">
              From the chai you paid for by UPI to the advance tax due in March.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map(({ icon: Icon, title, desc, span }, i) => (
              <Reveal key={title} delay={(i % 4) * 80} className={span ?? ''}>
              <div
                className={`${CARD} h-full p-6`}
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-5 bg-input-fill text-navy`}>
                  <Icon size={20} />
                </div>
                <h3 className="text-base font-semibold mb-2">{title}</h3>
                <p className="text-sm text-text-secondary leading-relaxed">{desc}</p>
              </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Two platforms */}
      <section className="py-24 border-t border-border-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <p className="mb-3 text-sm font-medium text-text-secondary">Phone and web</p>
            <h2 className="text-3xl sm:text-4xl font-semibold">Capture on your phone, plan on a big screen</h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl mx-auto">
            {[
              {
                badge: 'Android app',
                BadgeIcon: Smartphone,
                badgeTone: 'bg-input-fill text-navy',
                title: 'Works where you spend',
                desc: "Captures bank SMS and UPI app payments, works offline, and syncs when you're back online.",
                points: ['SMS and UPI app capture', 'Swipe-to-review inbox', 'Offline first, synced later'],
                cta: (
                  <a href={apkDownloadUrl} className={`${PRIMARY_BTN} h-11 px-5`}>
                    <Download size={16} />
                    Download Android APK
                  </a>
                ),
              },
              {
                badge: 'Web dashboard',
                BadgeIcon: LayoutDashboard,
                badgeTone: 'bg-active-nav text-navy',
                title: 'Your money at a glance',
                desc: 'Net worth, budgets, bills, loans, investments, business and tax, all on one screen.',
                points: ['Budgets with rollover and safe-to-spend', 'Net worth trend and month in review', 'Google Sheets backup'],
                cta: loading ? (
                  <div className="w-full h-11 bg-input-fill rounded-full" />
                ) : (
                  <Link href={dashboardHref} className={`${SECONDARY_BTN} h-11 px-5`}>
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
                  <h3 className="text-xl font-semibold mb-3">{title}</h3>
                  <p className="text-sm text-text-secondary leading-relaxed mb-6">{desc}</p>
                  <ul className="space-y-2.5 mb-8 text-sm text-navy">
                    {points.map((t) => (
                      <li key={t} className="flex items-center gap-2">
                        <CheckCircle2 size={16} className="text-income-green" />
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
      <section id="how-it-works" className="py-24 scroll-mt-20 border-t border-border-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <p className="mb-3 text-sm font-medium text-text-secondary">How it works</p>
            <h2 className="text-3xl sm:text-4xl font-semibold">Set up once, then just review</h2>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <div className="hidden md:block absolute top-7 left-[16%] right-[16%] border-t-2 border-dashed border-border-light" />
            {STEPS.map((s, i) => (
              <Reveal key={s.title} delay={i * 120} className="relative flex flex-col items-center text-center px-4">
                <div className="w-14 h-14 rounded-2xl bg-white border border-border-light text-link flex items-center justify-center font-semibold text-lg mb-6">
                  {i + 1}
                </div>
                <h3 className="text-lg font-semibold mb-2">{s.title}</h3>
                <p className="text-sm text-text-secondary leading-relaxed">{s.desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section id="privacy" className="py-24 scroll-mt-20 border-t border-border-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <p className="mb-3 text-sm font-medium text-text-secondary">Privacy</p>
            <h2 className="text-3xl sm:text-4xl font-semibold">Your messages stay on your phone</h2>
            <p className="text-base text-text-secondary mt-4 max-w-xl mx-auto">
              Fiscora needs SMS access to work, so here is exactly what it does with it.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-6xl mx-auto">
            {PRIVACY.map(({ icon: Icon, title, desc }, i) => (
              <Reveal key={title} delay={i * 80} className={`${CARD} p-6`}>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-5 bg-input-fill text-navy`}>
                  <Icon size={20} />
                </div>
                <h3 className="text-base font-semibold mb-2">{title}</h3>
                <p className="text-sm text-text-secondary leading-relaxed">{desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Download */}
      <section id="download" className="py-24 scroll-mt-20 border-t border-border-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className={`${CARD} max-w-5xl mx-auto relative p-8 md:p-12 overflow-hidden`}>
            <div className="relative grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-bg text-income-green text-xs font-semibold mb-6">
                  <Shield size={12} />
                  Signed release from GitHub
                </div>
                <h2 className="text-3xl md:text-4xl font-semibold mb-4">Get the Android app</h2>
                <p className="text-text-secondary text-sm leading-relaxed mb-8">
                  Fiscora is available as a direct APK download while the Google Play release is in progress. It runs on
                  Android 8.0 and later.
                </p>

                <div className="flex flex-col items-start gap-3">
                  <a href={apkDownloadUrl} className={`${PRIMARY_BTN} w-full sm:w-auto h-12 px-6`}>
                    <Download size={18} />
                    Download APK
                  </a>
                  <span className="text-xs text-text-secondary">
                    {latestVersion ? `Latest: ${latestVersion} · ` : ''}Android 8.0+
                  </span>
                </div>
                <div className="hidden md:block mt-8 max-w-sm">
                  <DownloadQr url={apkDownloadUrl} />
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-input-fill border border-border-light">
                <div className="flex items-center gap-3 mb-4">
                  <AlertCircle className="text-warning-text shrink-0" size={20} />
                  <h3 className="text-sm font-semibold">Installing from outside the Play Store</h3>
                </div>
                <ol className="space-y-3 text-sm text-navy list-decimal pl-5 marker:text-text-secondary">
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
      <section id="faq" className="py-24 scroll-mt-20 border-t border-border-light">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="mb-3 text-sm font-medium text-text-secondary">FAQ</p>
            <h2 className="text-3xl sm:text-4xl font-semibold">Questions people ask</h2>
          </div>
          <Reveal className="space-y-3">
            {FAQS.map(({ q, a }) => (
              <details key={q} className={`${CARD} group px-5`}>
                <summary className="flex items-center justify-between gap-4 py-4 cursor-pointer list-none font-semibold text-navy [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown size={18} className="shrink-0 text-text-secondary transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <p className="pb-5 -mt-1 text-sm text-text-secondary leading-relaxed">{a}</p>
              </details>
            ))}
          </Reveal>
        </div>
      </section>

      </main>

      {/* Footer */}
      <footer className="border-t border-border-light py-12 text-text-secondary">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b border-border-light pb-8 mb-8">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-navy rounded-lg flex items-center justify-center">
                <Wallet size={16} className="text-white" />
              </div>
              <span className="text-lg font-semibold text-navy">Fiscora</span>
            </div>
            <div className="flex flex-wrap justify-center gap-8 text-sm">
              <a href="#features" className="hover:text-navy transition-colors">Features</a>
              <a href="#how-it-works" className="hover:text-navy transition-colors">How it works</a>
              <a href="#privacy" className="hover:text-navy transition-colors">Privacy</a>
              <a href="#faq" className="hover:text-navy transition-colors">FAQ</a>
              <a href="#download" className="hover:text-navy transition-colors">Download</a>
              <Link href="/login" className="hover:text-navy transition-colors">Sign in</Link>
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
                className="hover:text-navy transition-colors"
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
