import React, { useState } from 'react';
import {
  Activity,
  Bot,
  Car,
  CheckSquare,
  Eye,
  Home,
  Leaf,
  Menu,
  Settings,
  Users,
  Wind,
  X,
} from 'lucide-react';
import type { AqiCategory, DataQualityStatus, NavSectionId } from '../domain/types';
import { CPCB_CATEGORY_META } from '../domain/aqi';

export interface NavItem {
  id: NavSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: Activity },
  { id: 'daily_plan', label: 'My Daily Plan', icon: CheckSquare },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'indoor_coach', label: 'Indoor Air Coach', icon: Home },
  { id: 'smart_commute', label: 'Smart Commute', icon: Car },
  { id: 'impact', label: 'My Impact', icon: Leaf },
  { id: 'community', label: 'Community', icon: Users },
  { id: 'visual_watch', label: 'Visual Air Watch', icon: Eye },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface AppShellProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  locationLabel: string;
  aqi: number | null;
  category: AqiCategory;
  dataQuality: DataQualityStatus;
  onOpenOnboarding: () => void;
  children: React.ReactNode;
}

export function AppShell({
  activeSection,
  onSelectSection,
  locationLabel,
  aqi,
  category,
  dataQuality,
  onOpenOnboarding,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentNav = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];
  const aqiMeta = CPCB_CATEGORY_META[category];

  const handleNavClick = (id: NavSectionId) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F7F9F8] text-[#11221C] flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#14532D] focus:text-white focus:rounded-lg focus:text-sm focus:font-medium"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#E2E8E5] sticky top-0 h-screen"
      >
        <div className="px-6 py-5 border-b border-[#E2E8E5]">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-2.5 text-left group"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14532D] text-white shrink-0">
              <Wind className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-[#11221C] whitespace-nowrap">
              BreatheWise
            </span>
          </button>
          <p className="mt-2 text-xs text-[#4B5B56] leading-relaxed">
            Know Your Air. Protect Your Family. Make Every Action Count.
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeSection;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#14532D] text-white'
                    : 'text-[#33463F] hover:bg-[#EFF4F1] hover:text-[#11221C]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quiet sidebar environmental summary */}
        <div className="p-4 border-t border-[#E2E8E5] bg-[#FAFDFB]">
          <div className="text-xs text-[#4B5B56] truncate">{locationLabel}</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className={`text-sm font-semibold ${aqiMeta.textClass}`}>
              {category}
            </span>
            <span className="font-mono tabular-nums text-sm font-semibold text-[#11221C]">
              {aqi !== null ? `${aqi} AQI` : 'N/A'}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[#5C6E68]">
            Feed: {dataQuality}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#11221C]/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile navigation"
            className="relative z-50 w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-[#E2E8E5]"
          >
            <div className="px-5 py-4 border-b border-[#E2E8E5] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14532D] text-white">
                  <Wind className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-display text-lg font-bold text-[#11221C]">BreatheWise</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[#4B5B56] hover:bg-[#EFF4F1] min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activeSection;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#14532D] text-white'
                        : 'text-[#33463F] hover:bg-[#EFF4F1] hover:text-[#11221C]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Single-Row Top Bar (SaaS Workspace Contract) */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E2E8E5] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#33463F] hover:bg-[#EFF4F1] min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#5C6E68] whitespace-nowrap">BreatheWise</span>
              <span className="hidden sm:inline text-[#B5C4BE]" aria-hidden="true">
                /
              </span>
              <h1 className="font-display text-base sm:text-lg font-semibold text-[#11221C] truncate">
                {currentNav?.label ?? 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs sm:text-sm font-medium hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Personalize Household
            </button>
          </div>
        </header>

        <main id="main-content" className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-6xl w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-[#E2E8E5] px-4 sm:px-6 lg:px-8 py-5 text-xs text-[#5C6E68] max-w-6xl w-full mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            BreatheWise · Exposure guidance only, not medical diagnosis. For acute breathing emergencies call 112 or 108.
          </span>
          <span>CPCB NAQI Breakpoints · Deterministic Decision Intelligence</span>
        </footer>
      </div>
    </div>
  );
}
