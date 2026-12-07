import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  MapPin,
  Upload,
  X,
  Plus,
  BookMarked,
  CheckCircle2,
  KeyRound,
  LogIn,
  LogOut,
  BookOpen,
  LayoutDashboard,
  Compass,
  AlertCircle,
  ShieldAlert,
  Clock,
  Mail,
  ExternalLink,
  ArrowLeft,
} from 'lucide-react';
import {
  CATEGORIES,
  COLORS,
  SIZES,
  PRELOADED_ITEMS,
  DEMO_FILL_SAMPLE,
  SAGE_UNIVERSITY_LOGO,
} from './data/preloadedItems';
import {
  AppView,
  ClaimRecord,
  ClaimSubmissionReceipt,
  DemoUserSession,
  FoundItem,
  GeminiMatchItem,
  GeminiMatchResponse,
  ItemCategory,
  ItemColor,
  ItemSize,
  ItemStatus,
  OwlMood,
  UserRole,
} from './types';
import { WhiteOwlAssistant } from './components/WhiteOwlAssistant';
import { LoginModal } from './components/LoginModal';
import { AddFoundItemModal } from './components/AddFoundItemModal';
import { ClaimItemModal } from './components/ClaimItemModal';
import { AdminDashboard } from './components/AdminDashboard';
import { CampusMapView } from './components/CampusMapView';

const SESSION_STORAGE_KEY = 'campus_lf_demo_session_v1';
const ITEMS_STORAGE_KEY = 'campus_lf_items_v1';
const CLAIMS_STORAGE_KEY = 'campus_lf_claims_v1';

type DayPeriod = 'morning' | 'afternoon' | 'evening';

function getDayPeriod(date: Date = new Date()): { period: DayPeriod; greeting: string } {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) {
    return { period: 'morning', greeting: 'Good morning' };
  }
  if (hour >= 12 && hour < 17) {
    return { period: 'afternoon', greeting: 'Good afternoon' };
  }
  return { period: 'evening', greeting: 'Good evening' };
}

function buildHedwigGreeting(greeting: string, session: DemoUserSession | null): string {
  const addressee = session?.fullName ? session.fullName.split(' ')[0] : 'scholar';
  return `${greeting}, ${addressee}. Pray tell what went missing and where on the SAGE University Bhopal campus you last saw it—or share a reference portrait—and I shall search our archival ledger at once.`;
}

function readStoredSession(): DemoUserSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DemoUserSession>;
    if (
      typeof parsed.fullName === 'string' &&
      typeof parsed.scholarId === 'string' &&
      (parsed.role === 'Student' || parsed.role === 'Admin Staff')
    ) {
      return parsed as DemoUserSession;
    }
    return null;
  } catch {
    return null;
  }
}

function readStoredItems(): FoundItem[] {
  try {
    const raw = localStorage.getItem(ITEMS_STORAGE_KEY);
    if (!raw) return PRELOADED_ITEMS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const storedItems = parsed as FoundItem[];
      const preloadedById: Record<string, FoundItem> = {};
      for (const item of PRELOADED_ITEMS) {
        preloadedById[item.id] = item;
      }
      // Refresh preloaded items with current SAGE University Bhopal campus locations while preserving status changes
      return storedItems.map((it) => {
        const latest = preloadedById[it.id];
        if (!latest) return it;
        return {
          ...latest,
          status: it.status || latest.status,
          updatedAtIso: it.updatedAtIso,
        };
      });
    }
    return PRELOADED_ITEMS;
  } catch {
    return PRELOADED_ITEMS;
  }
}

function readStoredClaims(): ClaimRecord[] {
  try {
    const raw = localStorage.getItem(CLAIMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ClaimRecord[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<AppView>('finder');

  // Client-side campus demo authentication state (persisted in localStorage)
  const [session, setSession] = useState<DemoUserSession | null>(() => readStoredSession());
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginInitialRole, setLoginInitialRole] = useState<UserRole>('Student');
  const [loginReason, setLoginReason] = useState<string | undefined>(undefined);
  const [staffNoticeOpen, setStaffNoticeOpen] = useState(false);

  // Inventory & Claims state (persisted in localStorage)
  const [allItems, setAllItems] = useState<FoundItem[]>(() => readStoredItems());
  const [claims, setClaims] = useState<ClaimRecord[]>(() => readStoredClaims());

  // Search & Filter state
  const [selectedCategory, setSelectedCategory] = useState<'All' | ItemCategory>('All');
  const [selectedColor, setSelectedColor] = useState<'All' | ItemColor>('All');
  const [selectedSize, setSelectedSize] = useState<'All' | ItemSize>('All');
  const [description, setDescription] = useState('');
  const [lostLocation, setLostLocation] = useState('');
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string>('');
  const [photoMimeType, setPhotoMimeType] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Time-of-day greeting & Google Maps state
  const [dayTime, setDayTime] = useState<{ period: DayPeriod; greeting: string }>(() =>
    getDayPeriod()
  );
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [focusedMapZoneId, setFocusedMapZoneId] = useState<string | null>(null);

  // Gemini Match & Hedwig state
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [owlMood, setOwlMood] = useState<OwlMood>('idle');
  const [owlMessage, setOwlMessage] = useState<string>(() =>
    buildHedwigGreeting(getDayPeriod().greeting, readStoredSession())
  );
  const [matches, setMatches] = useState<GeminiMatchItem[] | null>(null);

  // Modals state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [claimTarget, setClaimTarget] = useState<{
    item: FoundItem;
    matchScore?: number;
    keyDetailsToVerify?: string[];
  } | null>(null);
  const [claimReceipt, setClaimReceipt] = useState<ClaimSubmissionReceipt | null>(null);
  const [pendingAction, setPendingAction] = useState<'add' | 'admin' | 'claim' | null>(null);

  useEffect(() => {
    const syncTime = () => setDayTime(getDayPeriod());
    const interval = window.setInterval(syncTime, 60000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (owlMood === 'idle' && matches === null) {
      setOwlMessage(buildHedwigGreeting(dayTime.greeting, session));
    }
  }, [dayTime.greeting, session, owlMood, matches]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(allItems));
    } catch {
      // Ignore storage quota issues
    }
  }, [allItems]);

  useEffect(() => {
    try {
      localStorage.setItem(CLAIMS_STORAGE_KEY, JSON.stringify(claims));
    } catch {
      // Ignore storage quota issues
    }
  }, [claims]);

  const isAdminStaff = session?.role === 'Admin Staff';

  // Filtered catalog for browsing
  const filteredCatalog = useMemo(() => {
    return allItems.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (selectedColor !== 'All' && item.color.toLowerCase() !== selectedColor.toLowerCase()) {
        return false;
      }
      if (selectedSize !== 'All' && item.size !== selectedSize) return false;
      return true;
    });
  }, [allItems, selectedCategory, selectedColor, selectedSize]);

  const handleOpenLogin = (role: UserRole = 'Student', reason?: string) => {
    setLoginInitialRole(role);
    setLoginReason(reason);
    setLoginModalOpen(true);
  };

  const handleLoginSuccess = (newSession: DemoUserSession) => {
    setSession(newSession);
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));
    } catch {
      // Ignore storage errors
    }

    if (pendingAction === 'add' && newSession.role === 'Admin Staff') {
      setAddModalOpen(true);
    } else if (pendingAction === 'admin' && newSession.role === 'Admin Staff') {
      setView('admin');
    }
    setPendingAction(null);
    setStaffNoticeOpen(false);
  };

  const handleSignOut = () => {
    setSession(null);
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    if (view === 'admin') {
      setView('finder');
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSearchError('Please upload a valid image file (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSearchError('Please upload an image smaller than 5 MB.');
      return;
    }
    setSearchError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      const commaIdx = result.indexOf(',');
      const b64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      setPhotoPreviewUrl(result);
      setPhotoBase64(b64);
      setPhotoMimeType(file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  };

  const handleClearPhoto = () => {
    setPhotoPreviewUrl(null);
    setPhotoBase64('');
    setPhotoMimeType('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleQuickDemoFill = () => {
    setDescription(DEMO_FILL_SAMPLE.description);
    setLostLocation(DEMO_FILL_SAMPLE.lostLocation);
    setSelectedCategory(DEMO_FILL_SAMPLE.category);
    setSelectedColor(DEMO_FILL_SAMPLE.color);
    setSelectedSize(DEMO_FILL_SAMPLE.size);
    setSearchError(null);
  };

  const handleClearSearch = () => {
    setDescription('');
    setLostLocation('');
    setSelectedCategory('All');
    setSelectedColor('All');
    setSelectedSize('All');
    handleClearPhoto();
    setMatches(null);
    setSearchError(null);
    setOwlMood('idle');
    setOwlMessage(buildHedwigGreeting(dayTime.greeting, session));
  };

  const handleRunAiSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);

    if (
      !description.trim() &&
      !lostLocation.trim() &&
      !photoBase64 &&
      selectedCategory === 'All' &&
      selectedColor === 'All' &&
      selectedSize === 'All'
    ) {
      setSearchError(
        'Kindly enter a description, where you lost it, select a filter, or upload a reference photo.'
      );
      return;
    }

    setSearching(true);
    setOwlMood('searching');
    setOwlMessage(
      'One moment, scholar—I am turning the pages of the campus ledger and comparing every archival entry.'
    );

    try {
      const resp = await fetch('/api/match-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: description.trim(),
          lostLocation: lostLocation.trim(),
          category: selectedCategory,
          color: selectedColor,
          size: selectedSize,
          imageBase64: photoBase64,
          imageMimeType: photoMimeType,
          items: allItems.map((it) => ({
            id: it.id,
            title: it.title,
            category: it.category,
            color: it.color,
            size: it.size,
            locationFound: it.locationFound,
            foundAt: it.foundAt,
            description: it.description,
            status: it.status,
          })),
        }),
      });

      if (!resp.ok) {
        const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Failed to run Gemini lost-item search.');
      }

      const data = (await resp.json()) as GeminiMatchResponse;
      setMatches(data.matches);
      setOwlMood(data.owlMood);
      setOwlMessage(data.owlMessage);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Gemini match service.';
      setSearchError(msg);
      setOwlMood('sorry');
      setOwlMessage(
        'Alas, I encountered a momentary disruption reaching the archival index. Kindly try again shortly.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleOpenClaim = (
    item: FoundItem,
    matchScore?: number,
    keyDetailsToVerify?: string[]
  ) => {
    setClaimTarget({ item, matchScore, keyDetailsToVerify });
    if (!session) {
      setPendingAction('claim');
      handleOpenLogin('Student', 'Please sign in with your Name and Scholar ID to claim this item.');
    }
  };

  const handleOpenAddFoundItem = () => {
    if (!isAdminStaff) {
      setPendingAction('add');
      setStaffNoticeOpen(true);
      return;
    }
    setAddModalOpen(true);
  };

  const handleNavigateAdminDesk = () => {
    if (!isAdminStaff) {
      setPendingAction('admin');
      setStaffNoticeOpen(true);
      return;
    }
    setView('admin');
  };

  const topMatch = useMemo(() => {
    if (!matches || matches.length === 0) return null;
    const item = allItems.find((i) => i.id === matches[0].itemId);
    if (!item) return null;
    return { item, score: matches[0].matchScore };
  }, [matches, allItems]);

  const statusPillClass = (status: ItemStatus) =>
    status === 'Available'
      ? 'bg-[#263B32] text-[#F3EAD8] border border-[#C89D54]/30'
      : status === 'Claimed'
      ? 'bg-[#5C2A2D] text-[#F3EAD8] border border-[#C89D54]/30'
      : 'bg-[#16110E] text-[#CBBBA0] border border-[#C89D54]/20';

  const formatFolioCode = (idx: number) => `FOLIO ${String(idx + 1).padStart(2, '0')}`;

  const handleLocateOnCampusMap = (zoneId?: string) => {
    setFocusedMapZoneId(zoneId || null);
    setView('finder');
    window.setTimeout(() => {
      document.getElementById('sage-campus-map')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 80);
  };

  return (
    <div className="min-h-screen bg-[#16110E] text-[#F3EAD8] pb-20 md:pb-12">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#16110E]/95 backdrop-blur-sm border-b border-[#C89D54]/25">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Sage University Bhopal Archival Crest + Portal Wordmark */}
          <button
            type="button"
            onClick={() => setView('finder')}
            className="flex items-center gap-3 shrink-0 text-left group focus:outline-none"
            aria-label="Sage University Bhopal — Campus Lost & Found Home"
          >
            <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-md bg-[#F3EAD8] border border-[#C89D54]/75 shadow-sm group-hover:border-[#C89D54] transition-colors shrink-0">
              <span className="w-[100px] h-[38px] sm:w-[118px] sm:h-[44px] overflow-hidden flex items-center justify-center">
                <img
                  src={SAGE_UNIVERSITY_LOGO}
                  alt="Sage University Bhopal"
                  className="w-full h-full object-cover object-center mix-blend-multiply contrast-[1.04]"
                />
              </span>
            </span>
            <span
              className="hidden sm:block md:hidden lg:block h-8 w-px bg-[#C89D54]/30 shrink-0"
              aria-hidden="true"
            />
            <span className="hidden sm:flex md:hidden lg:flex flex-col justify-center leading-tight">
              <span className="font-display text-base font-bold tracking-tight text-[#F3EAD8] group-hover:text-[#C89D54] transition-colors whitespace-nowrap">
                Campus Lost &amp; Found
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C89D54]/90 whitespace-nowrap">
                Archival Portal
              </span>
            </span>
          </button>

          {/* Zone 2: Concise Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-4 xl:gap-6 text-sm font-medium text-[#CBBBA0]">
            <button
              type="button"
              onClick={() => setView('finder')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                view === 'finder'
                  ? 'text-[#F3EAD8] border-[#C89D54] font-semibold'
                  : 'border-transparent hover:text-[#F3EAD8]'
              }`}
            >
              Find Item
            </button>
            <button
              type="button"
              onClick={() => setView('catalog')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                view === 'catalog'
                  ? 'text-[#F3EAD8] border-[#C89D54] font-semibold'
                  : 'border-transparent hover:text-[#F3EAD8]'
              }`}
            >
              Found Catalog
            </button>
            <button
              type="button"
              onClick={handleNavigateAdminDesk}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                view === 'admin'
                  ? 'text-[#F3EAD8] border-[#C89D54] font-semibold'
                  : 'border-transparent hover:text-[#F3EAD8]'
              }`}
            >
              Admin Desk
            </button>
          </nav>

          {/* Zone 3: Session Badge (Name, Scholar ID, Role) + Sign Out OR Sign In */}
          <div className="flex items-center gap-2.5 shrink-0">
            {session ? (
              <div className="flex items-center gap-2">
                <div
                  data-testid="user-session-badge"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#211915] border border-[#C89D54]/35 text-[11px] sm:text-xs text-[#F3EAD8] max-w-[235px] sm:max-w-none"
                >
                  <span className="font-semibold truncate max-w-[75px] sm:max-w-[140px]">
                    {session.fullName}
                  </span>
                  <span className="text-[#C89D54]/60" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono-tabular text-[#C89D54] whitespace-nowrap shrink-0">
                    {session.scholarId}
                  </span>
                  <span className="text-[#C89D54]/60" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`font-medium whitespace-nowrap shrink-0 ${
                      session.role === 'Admin Staff' ? 'text-[#9CC9B3]' : 'text-[#CBBBA0]'
                    }`}
                  >
                    {session.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#C89D54]/35 bg-[#211915] text-xs font-semibold text-[#F3EAD8] hover:border-[#C89D54] transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#C89D54]" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleOpenLogin('Student')}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C89D54] text-[#16110E] text-xs sm:text-sm font-semibold hover:bg-[#D7AE68] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        {view === 'admin' ? (
          <AdminDashboard
            session={session}
            items={allItems}
            claims={claims}
            onRequireAdminLogin={(reason) => handleOpenLogin('Admin Staff', reason)}
            onItemStatusUpdated={(itemId, newStatus) => {
              setAllItems((prev) =>
                prev.map((it) =>
                  it.id === itemId
                    ? { ...it, status: newStatus, updatedAtIso: new Date().toISOString() }
                    : it
                )
              );
            }}
            onClaimStatusUpdated={(claimId, newStatus) => {
              setClaims((prev) =>
                prev.map((c) => (c.id === claimId ? { ...c, status: newStatus } : c))
              );
            }}
          />
        ) : view === 'claim-submitted' && claimReceipt ? (
          <section
            aria-label="Claim Submission Confirmation"
            className="max-w-2xl mx-auto py-4 sm:py-6"
          >
            <div className="archival-panel rounded-xl overflow-hidden border border-[#C89D54]/55">
              <div className="px-6 py-5 bg-[#263B32] border-b border-[#C89D54]/35 flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-[#16110E] border border-[#C89D54]/60 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6 text-[#C89D54]" />
                </div>
                <div>
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#C89D54]">
                    Sage University Bhopal · Lost &amp; Found Ledger
                  </p>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F3EAD8] mt-0.5">
                    Claim Submitted — Please Wait for Approval
                  </h1>
                </div>
              </div>

              <div className="p-6 sm:p-7 space-y-5">
                <p className="text-sm sm:text-base text-[#F3EAD8]/90 leading-relaxed">
                  Your claim has been officially submitted and recorded in the archival ledger.
                  Campus Admin Staff will review your proof of ownership and approve pickup at{' '}
                  <span className="font-semibold text-[#C89D54]">
                    {claimReceipt.item.heldLocation}
                  </span>
                  .
                </p>

                <div className="p-4 rounded-lg bg-[#16110E] border border-[#C89D54]/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#C89D54]/20">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-[#CBBBA0] block">
                        Claim Reference
                      </span>
                      <span className="font-mono-tabular text-sm font-semibold text-[#C89D54]">
                        {claimReceipt.claim.id}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5C2A2D] border border-[#C89D54]/45 text-xs font-semibold text-[#F3EAD8]">
                      <Clock className="w-3.5 h-3.5 text-[#C89D54]" />
                      Pending Staff Approval
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                    <div>
                      <span className="text-[#CBBBA0] block text-xs">Claimed Item</span>
                      <span className="font-display font-bold text-[#F3EAD8] text-base">
                        {claimReceipt.item.title}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#CBBBA0] block text-xs">Scholar / Claimant</span>
                      <span className="font-medium text-[#F3EAD8]">
                        {claimReceipt.claim.claimantName}
                        {claimReceipt.claim.claimantScholarId && (
                          <span className="font-mono-tabular text-[#C89D54] ml-1.5">
                            ({claimReceipt.claim.claimantScholarId})
                          </span>
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#CBBBA0] block text-xs">Found Location</span>
                      <span className="text-[#F3EAD8]">{claimReceipt.item.locationFound}</span>
                    </div>
                    <div>
                      <span className="text-[#CBBBA0] block text-xs">Pickup Desk</span>
                      <span className="text-[#F3EAD8]">{claimReceipt.item.heldLocation}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#C89D54]/15">
                    <span className="text-[#CBBBA0] block text-xs mb-1">
                      Submitted Ownership Verification
                    </span>
                    <p className="text-xs sm:text-sm text-[#F3EAD8]/90 italic">
                      &ldquo;{claimReceipt.claim.verificationNote}&rdquo;
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-[#16110E]/80 border border-[#C89D54]/25 flex items-start gap-2.5 text-xs sm:text-sm text-[#CBBBA0]">
                  <Mail className="w-4 h-4 text-[#C89D54] shrink-0 mt-0.5" />
                  <span>
                    {claimReceipt.deliveryStatus === 'sent'
                      ? `Staff email notification sent directly to ${claimReceipt.recipientEmail}.`
                      : `Notification recorded for ${claimReceipt.recipientEmail} and queued in the Admin Desk.`}
                  </span>
                </div>

                {claimReceipt.deliveryMethod === 'recorded_fallback' && claimReceipt.mailtoUrl && (
                  <a
                    href={claimReceipt.mailtoUrl}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#C89D54]/45 bg-[#16110E] text-[#F3EAD8] text-sm font-medium hover:border-[#C89D54] transition-colors"
                  >
                    <ExternalLink className="w-4 h-4 text-[#C89D54]" />
                    Open Pre-Filled Email in Mail App (Optional)
                  </a>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setView('finder')}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C89D54] text-[#16110E] text-sm font-semibold hover:bg-[#D7AE68] transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Find Item
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('catalog')}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#C89D54]/40 bg-[#16110E] text-[#F3EAD8] text-sm font-semibold hover:border-[#C89D54] transition-colors"
                  >
                    <BookOpen className="w-4 h-4 text-[#C89D54]" />
                    Browse Found Catalog
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : view === 'catalog' ? (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#C89D54]/20 pb-5">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F3EAD8]">
                  Archival Found Catalog
                </h1>
                <p className="text-sm text-[#CBBBA0] mt-1">
                  Inspecting{' '}
                  <span className="font-mono-tabular font-semibold text-[#C89D54]">
                    {filteredCatalog.length}
                  </span>{' '}
                  of{' '}
                  <span className="font-mono-tabular text-[#F3EAD8]">{allItems.length}</span>{' '}
                  cataloged campus items.
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenAddFoundItem}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C89D54] text-[#16110E] text-sm font-semibold hover:bg-[#D7AE68] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Add Found Item
              </button>
            </div>

            {/* Filters Bar */}
            <div className="archival-panel rounded-xl p-4 sm:p-5 space-y-4">
              <div>
                <p className="text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-2">
                  Category
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        selectedCategory === cat
                          ? 'bg-[#C89D54] text-[#16110E] font-semibold'
                          : 'bg-[#16110E] text-[#CBBBA0] border border-[#C89D54]/20 hover:text-[#F3EAD8] hover:border-[#C89D54]/50'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                    Color
                  </label>
                  <select
                    value={selectedColor}
                    onChange={(e) => setSelectedColor(e.target.value as 'All' | ItemColor)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
                  >
                    {COLORS.map((c) => (
                      <option key={c} value={c} className="bg-[#211915] text-[#F3EAD8]">
                        {c === 'All' ? 'All Colors' : c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                    Size
                  </label>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-[#16110E] border border-[#C89D54]/25 rounded-lg">
                    {SIZES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSelectedSize(s)}
                        className={`min-h-[36px] px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          selectedSize === s
                            ? 'bg-[#C89D54] text-[#16110E] font-semibold'
                            : 'text-[#CBBBA0] hover:text-[#F3EAD8]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Vintage Library-Card / Archival Ledger Grid */}
            {filteredCatalog.length === 0 ? (
              <div className="archival-panel rounded-xl p-10 text-center">
                <p className="text-sm font-medium text-[#F3EAD8]">
                  No archival records match those exact filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSelectedColor('All');
                    setSelectedSize('All');
                  }}
                  className="mt-3 min-h-[40px] px-4 py-2 rounded-lg border border-[#C89D54]/35 text-xs font-semibold text-[#F3EAD8] hover:bg-[#16110E]"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredCatalog.map((item, idx) => (
                  <article
                    key={item.id}
                    className="archival-panel rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#C89D54]/50 transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#C89D54]/20">
                        <span className="font-mono-tabular text-[11px] tracking-wider text-[#C89D54]">
                          {formatFolioCode(idx)} · {item.category} · {item.color} · {item.size}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold ${statusPillClass(
                            item.status
                          )}`}
                        >
                          {item.status}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-[#F3EAD8]">
                        {item.title}
                      </h3>
                      <p className="text-sm text-[#CBBBA0] leading-relaxed">
                        {item.description}
                      </p>
                      <div className="pt-1 text-xs text-[#CBBBA0] space-y-1">
                        <p>
                          <span className="font-semibold text-[#F3EAD8]">Found at:</span>{' '}
                          {item.locationFound}
                        </p>
                        <p className="font-mono-tabular">
                          <span className="font-sans font-semibold text-[#F3EAD8]">Logged:</span>{' '}
                          {item.foundAt}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#C89D54]/20">
                      <button
                        type="button"
                        onClick={() => handleLocateOnCampusMap(item.campusZone)}
                        className="text-xs text-[#C89D54] hover:underline truncate text-left inline-flex items-center gap-1"
                      >
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{item.heldLocation}</span>
                      </button>
                      <button
                        type="button"
                        disabled={item.status === 'Returned'}
                        onClick={() => handleOpenClaim(item)}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C89D54] text-[#16110E] text-xs font-semibold hover:bg-[#D7AE68] disabled:bg-[#16110E] disabled:text-[#CBBBA0]/50 disabled:border disabled:border-[#C89D54]/20 transition-colors whitespace-nowrap shrink-0"
                      >
                        {item.status === 'Returned' ? 'Returned' : 'Claim Item'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Hedwig's Archival Workspace (Hedwig Focal Layout -> Search & Ledger -> Campus Location Map) */
          <div className="space-y-6">
            {/* First Layout: Hedwig Archival Owl Focal Panel */}
            <WhiteOwlAssistant
              mood={owlMood}
              message={owlMessage}
              matchCount={matches?.length ?? 0}
              topMatchTitle={topMatch?.item.title}
              topMatchScore={topMatch?.score}
              identityLabel={`${session?.fullName || 'Scholar'} · SAGE University Bhopal`}
              onJumpToMap={() => handleLocateOnCampusMap()}
              onQuickDemoFill={handleQuickDemoFill}
              onAddFoundItem={handleOpenAddFoundItem}
            />

            {/* Two-Column Split: Search Form + Results / Archival Ledger Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Search & Filter Controls */}
              <form
                onSubmit={handleRunAiSearch}
                className="lg:col-span-5 archival-panel rounded-xl p-5 sm:p-6 space-y-5"
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#C89D54]/20">
                  <h2 className="font-display text-lg font-bold text-[#F3EAD8]">
                    Describe Your Lost Item
                  </h2>
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="text-xs font-medium text-[#C89D54] hover:text-[#F3EAD8] underline"
                  >
                    Reset All
                  </button>
                </div>

                {searchError && (
                  <div className="p-3 rounded-lg bg-[#5C2A2D] border border-[#C89D54]/40 text-xs sm:text-sm text-[#F3EAD8] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-[#C89D54] shrink-0 mt-0.5" />
                    <span>{searchError}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="lost-description"
                    className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5"
                  >
                    Specific Description
                  </label>
                  <textarea
                    id="lost-description"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder='e.g., "thin gold necklace with small charm", "dark bag with red tag", or scratches/brand hints...'
                    maxLength={800}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="lost-location"
                    className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5"
                  >
                    Where You Lost It
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[#C89D54] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="lost-location"
                      type="text"
                      value={lostLocation}
                      onChange={(e) => setLostLocation(e.target.value)}
                      placeholder='e.g., "near the main seminar hall", "library reading table"'
                      maxLength={300}
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-2">
                    Category
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          selectedCategory === cat
                            ? 'bg-[#C89D54] text-[#16110E] font-semibold'
                            : 'bg-[#16110E] text-[#CBBBA0] border border-[#C89D54]/20 hover:text-[#F3EAD8] hover:border-[#C89D54]/50'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="color-filter"
                      className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5"
                    >
                      Color
                    </label>
                    <select
                      id="color-filter"
                      value={selectedColor}
                      onChange={(e) => setSelectedColor(e.target.value as 'All' | ItemColor)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
                    >
                      {COLORS.map((c) => (
                        <option key={c} value={c} className="bg-[#211915] text-[#F3EAD8]">
                          {c === 'All' ? 'All Colors' : c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="size-filter"
                      className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5"
                    >
                      Size
                    </label>
                    <select
                      id="size-filter"
                      value={selectedSize}
                      onChange={(e) => setSelectedSize(e.target.value as 'All' | ItemSize)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
                    >
                      {SIZES.map((s) => (
                        <option key={s} value={s} className="bg-[#211915] text-[#F3EAD8]">
                          {s === 'All' ? 'All Sizes' : s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                    Optional Reference Photo
                  </span>
                  {photoPreviewUrl ? (
                    <div className="relative rounded-lg border border-[#C89D54]/35 overflow-hidden bg-[#16110E] p-2.5 flex items-center gap-3">
                      <img
                        src={photoPreviewUrl}
                        alt="Uploaded reference item preview"
                        className="w-20 h-20 object-cover rounded border border-[#C89D54]/40 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-[#F3EAD8] truncate">
                          Reference portrait attached
                        </p>
                        <p className="text-xs text-[#CBBBA0] mt-0.5">
                          Hedwig will visually compare this image with cataloged items.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearPhoto}
                        aria-label="Remove uploaded photo"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#CBBBA0] hover:text-[#F3EAD8] hover:bg-[#5C2A2D] transition-colors shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="min-h-[56px] flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-dashed border-[#C89D54]/40 bg-[#16110E]/80 hover:bg-[#16110E] hover:border-[#C89D54]/70 cursor-pointer transition-colors text-xs sm:text-sm text-[#CBBBA0]">
                      <Upload className="w-4 h-4 text-[#C89D54] shrink-0" />
                      <span>Upload a photo of a similar item (optional)</span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoChange}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={searching}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#C89D54] text-[#16110E] text-sm font-semibold hover:bg-[#D7AE68] disabled:opacity-60 transition-colors"
                >
                  <Search className="w-4 h-4" />
                  {searching ? 'Hedwig is Consulting the Archive...' : 'Ask Hedwig to Find Matches'}
                </button>
              </form>

              {/* Right Column: Ranked Gemini Matches or Archival Ledger Preview */}
              <div className="lg:col-span-7 space-y-4">
                {matches !== null ? (
                  <>
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-xl font-bold text-[#F3EAD8]">
                        Ranked Archival Matches
                        <span className="ml-2 text-sm font-normal text-[#C89D54] font-mono-tabular">
                          ({matches.length})
                        </span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => setMatches(null)}
                        className="text-xs font-medium text-[#C89D54] hover:text-[#F3EAD8] underline"
                      >
                        Show Full Ledger
                      </button>
                    </div>

                    {matches.length === 0 ? (
                      <div className="archival-panel rounded-xl p-8 text-center space-y-3">
                        <p className="text-sm font-semibold text-[#F3EAD8]">
                          No close archival matches located yet for those clues.
                        </p>
                        <p className="text-xs sm:text-sm text-[#CBBBA0] max-w-md mx-auto">
                          Try resetting Category, Color, or Size to All, or inspect the Found Catalog directly.
                        </p>
                        <button
                          type="button"
                          onClick={() => setView('catalog')}
                          className="min-h-[40px] px-4 py-2 rounded-lg border border-[#C89D54]/35 text-xs font-semibold text-[#F3EAD8] hover:bg-[#16110E]"
                        >
                          Browse All {allItems.length} Cataloged Items
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {matches.map((match, idx) => {
                          const item = allItems.find((i) => i.id === match.itemId);
                          if (!item) return null;
                          const isTop = idx === 0 && match.matchScore >= 60;
                          return (
                            <article
                              key={item.id}
                              className={`rounded-xl p-5 sm:p-6 border transition-colors ${
                                isTop
                                  ? 'bg-[#211915] border-[#C89D54]/70 shadow-md'
                                  : 'archival-panel'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-[#C89D54]/20">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#CBBBA0]">
                                  <span>{item.category}</span>
                                  <span aria-hidden="true" className="text-[#C89D54]/60">
                                    ·
                                  </span>
                                  <span>{item.color}</span>
                                  <span aria-hidden="true" className="text-[#C89D54]/60">
                                    ·
                                  </span>
                                  <span>{item.size}</span>
                                  <span aria-hidden="true" className="text-[#C89D54]/60">
                                    ·
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[11px] font-semibold ${statusPillClass(
                                      item.status
                                    )}`}
                                  >
                                    {item.status}
                                  </span>
                                </div>

                                {/* Wax-Seal / Brass-Key Match Badge */}
                                <div
                                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border shrink-0 ${
                                    isTop
                                      ? 'bg-[#263B32] border-[#C89D54]/60 text-[#F3EAD8]'
                                      : 'bg-[#5C2A2D] border-[#C89D54]/45 text-[#F3EAD8]'
                                  }`}
                                >
                                  <KeyRound className="w-3.5 h-3.5 text-[#C89D54]" />
                                  <span className="font-mono-tabular text-xs font-bold text-[#F3EAD8]">
                                    {match.matchScore}% Match
                                  </span>
                                </div>
                              </div>

                              <div className="w-full h-1.5 bg-[#16110E] rounded-full overflow-hidden mb-3 border border-[#C89D54]/20">
                                <div
                                  className={`h-full rounded-full ${
                                    match.matchScore >= 75
                                      ? 'bg-[#C89D54]'
                                      : match.matchScore >= 50
                                      ? 'bg-[#A88240]'
                                      : 'bg-[#7A5D30]'
                                  }`}
                                  style={{ width: `${match.matchScore}%` }}
                                />
                              </div>

                              <h3 className="font-display text-xl font-bold text-[#F3EAD8]">
                                {item.title}
                              </h3>

                              <p className="text-xs text-[#CBBBA0] mt-1">
                                Found at{' '}
                                <span className="font-semibold text-[#F3EAD8]">
                                  {item.locationFound}
                                </span>{' '}
                                · <span className="font-mono-tabular">{item.foundAt}</span>
                              </p>

                              <div className="mt-4 space-y-3">
                                <div>
                                  <p className="text-xs font-semibold tracking-wider uppercase text-[#C89D54] mb-1">
                                    Location &amp; Detail Match Reason
                                  </p>
                                  <p className="text-sm text-[#F3EAD8]/90 leading-relaxed">
                                    {match.locationAndDetailReason}
                                  </p>
                                </div>

                                {match.keyDetailsToVerify.length > 0 && (
                                  <div className="bg-[#16110E]/85 border border-[#C89D54]/25 rounded-lg p-3.5">
                                    <p className="text-xs font-semibold tracking-wider uppercase text-[#C89D54] mb-2">
                                      Key Identifying Details to Verify
                                    </p>
                                    <ul className="space-y-1.5 text-xs sm:text-sm text-[#CBBBA0]">
                                      {match.keyDetailsToVerify.map((detail, dIdx) => (
                                        <li key={dIdx} className="flex items-start gap-2">
                                          <CheckCircle2 className="w-3.5 h-3.5 text-[#C89D54] shrink-0 mt-0.5" />
                                          <span>{detail}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>

                              <div className="mt-4 pt-4 border-t border-[#C89D54]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <span className="text-xs text-[#CBBBA0]">
                                  Held at:{' '}
                                  <span className="font-medium text-[#F3EAD8]">
                                    {item.heldLocation}
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  disabled={item.status === 'Returned'}
                                  onClick={() =>
                                    handleOpenClaim(item, match.matchScore, match.keyDetailsToVerify)
                                  }
                                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C89D54] text-[#16110E] text-sm font-semibold hover:bg-[#D7AE68] disabled:bg-[#16110E] disabled:text-[#CBBBA0]/50 disabled:border disabled:border-[#C89D54]/20 transition-colors whitespace-nowrap shrink-0"
                                >
                                  <KeyRound className="w-4 h-4" />
                                  {item.status === 'Returned' ? 'Already Returned' : 'Claim Item'}
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  /* Default Archival Ledger Preview beside Search Form */
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-xl font-bold text-[#F3EAD8]">
                        Archival Found Ledger
                        <span className="ml-2 text-sm font-normal text-[#C89D54] font-mono-tabular">
                          ({filteredCatalog.length})
                        </span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => setView('catalog')}
                        className="text-xs font-medium text-[#C89D54] hover:text-[#F3EAD8] underline"
                      >
                        Full Catalog View
                      </button>
                    </div>

                    <div className="archival-panel divide-y divide-[#C89D54]/20 rounded-xl overflow-hidden archival-ledger-row">
                      {filteredCatalog.length === 0 ? (
                        <div className="p-8 text-center text-sm text-[#CBBBA0]">
                          No archival records match your current filter selection. Try adjusting Category, Color, or Size, or consult Hedwig!
                        </div>
                      ) : (
                        filteredCatalog.map((item, idx) => (
                          <div
                            key={item.id}
                            className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#2A201B]/60 transition-colors"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#CBBBA0]">
                                <span className="font-mono-tabular text-[11px] text-[#C89D54]">
                                  {formatFolioCode(idx)}
                                </span>
                                <span aria-hidden="true" className="text-[#C89D54]/50">
                                  ·
                                </span>
                                <span>{item.category}</span>
                                <span aria-hidden="true" className="text-[#C89D54]/50">
                                  ·
                                </span>
                                <span>{item.color}</span>
                                <span aria-hidden="true" className="text-[#C89D54]/50">
                                  ·
                                </span>
                                <span>{item.size}</span>
                                <span
                                  className={`ml-1 px-2 py-0.5 rounded text-[11px] font-semibold ${statusPillClass(
                                    item.status
                                  )}`}
                                >
                                  {item.status}
                                </span>
                              </div>
                              <h3 className="font-display text-base sm:text-lg font-bold text-[#F3EAD8]">
                                {item.title}
                              </h3>
                              <p className="text-xs sm:text-sm text-[#CBBBA0] line-clamp-2">
                                {item.description}
                              </p>
                              <p className="text-xs text-[#CBBBA0]/85">
                                {item.locationFound} ·{' '}
                                <span className="font-mono-tabular text-[#C89D54]/90">
                                  {item.foundAt}
                                </span>
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={item.status === 'Returned'}
                              onClick={() => handleOpenClaim(item)}
                              className="min-h-[40px] px-4 py-2 rounded-lg border border-[#C89D54]/45 bg-[#16110E] text-[#F3EAD8] text-xs font-semibold hover:bg-[#C89D54] hover:text-[#16110E] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                            >
                              {item.status === 'Returned' ? 'Returned' : 'Claim Item'}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Embedded SAGE University Bhopal Campus Location Map (Inside Hedwig's Layout) */}
            <CampusMapView
              items={allItems}
              initialZoneId={focusedMapZoneId}
              onClaimItem={(item) => handleOpenClaim(item)}
            />
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#16110E]/95 backdrop-blur-md border-t border-[#C89D54]/25 grid grid-cols-4 h-16"
      >
        <button
          type="button"
          onClick={() => setView('finder')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            view === 'finder' ? 'text-[#C89D54] font-semibold' : 'text-[#CBBBA0]'
          }`}
        >
          <Compass className="w-5 h-5" />
          <span>Find</span>
        </button>
        <button
          type="button"
          onClick={() => setView('catalog')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            view === 'catalog' ? 'text-[#C89D54] font-semibold' : 'text-[#CBBBA0]'
          }`}
        >
          <BookOpen className="w-5 h-5" />
          <span>Catalog</span>
        </button>
        <button
          type="button"
          onClick={handleOpenAddFoundItem}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#CBBBA0]"
        >
          <Plus className="w-5 h-5" />
          <span>Add Item</span>
        </button>
        <button
          type="button"
          onClick={handleNavigateAdminDesk}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            view === 'admin' ? 'text-[#C89D54] font-semibold' : 'text-[#CBBBA0]'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Admin</span>
        </button>
      </nav>

      {/* Polite Admin Staff Prompt Modal */}
      {staffNoticeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-notice-title"
        >
          <div className="w-full max-w-md archival-panel rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#C89D54]/20">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5 text-[#C89D54] shrink-0" />
                <h2 id="staff-notice-title" className="font-display text-lg font-bold text-[#F3EAD8]">
                  Admin Staff Access Required
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStaffNoticeOpen(false);
                  setPendingAction(null);
                }}
                aria-label="Close staff access notice"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#CBBBA0] hover:text-[#F3EAD8] hover:bg-[#16110E]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-[#CBBBA0] leading-relaxed">
                {session
                  ? `You are currently signed in as ${session.fullName} (${session.scholarId} · ${session.role}). The Admin Desk and + Add Found Item ledger controls are reserved for Admin Staff.`
                  : 'The Admin Desk and + Add Found Item controls are reserved for campus Admin Staff. Kindly sign in with the Admin Staff role to continue.'}
              </p>
              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStaffNoticeOpen(false);
                    setPendingAction(null);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm font-medium text-[#CBBBA0] hover:text-[#F3EAD8]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStaffNoticeOpen(false);
                    handleOpenLogin(
                      'Admin Staff',
                      'Sign in with the Admin Staff role to manage the Admin Desk and add found items.'
                    );
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-[#C89D54] text-[#16110E] text-sm font-semibold hover:bg-[#D7AE68]"
                >
                  Sign In as Admin Staff
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <LoginModal
        isOpen={loginModalOpen}
        initialRole={loginInitialRole}
        promptReason={loginReason}
        onClose={() => {
          setLoginModalOpen(false);
          setLoginReason(undefined);
        }}
        onLogin={handleLoginSuccess}
      />

      <AddFoundItemModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        session={session}
        onRequireAdmin={(reason) => handleOpenLogin('Admin Staff', reason)}
        onItemAdded={(newItem) => {
          setAllItems((prev) => [newItem, ...prev]);
        }}
      />

      <ClaimItemModal
        item={claimTarget?.item ?? null}
        matchScore={claimTarget?.matchScore}
        keyDetailsToVerify={claimTarget?.keyDetailsToVerify}
        session={session}
        onClose={() => setClaimTarget(null)}
        onRequireLogin={(reason) => handleOpenLogin('Student', reason)}
        onClaimSubmitted={(receipt) => {
          setClaims((prev) => [receipt.claim, ...prev]);
          setClaimReceipt(receipt);
          setClaimTarget(null);
          setOwlMood('happy');
          setOwlMessage(
            `Splendid! Your claim (${receipt.claim.id}) for "${receipt.item.title}" has been recorded. Kindly wait for Admin Staff approval before collecting it at ${receipt.item.heldLocation}.`
          );
          setView('claim-submitted');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
