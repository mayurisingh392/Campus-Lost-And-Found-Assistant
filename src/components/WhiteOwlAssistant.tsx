import React, { useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Feather,
  MapPinned,
  Plus,
  Search,
} from 'lucide-react';
import { OWL_REFERENCE_IMAGE } from '../data/preloadedItems';
import { OwlMood } from '../types';

interface WhiteOwlAssistantProps {
  mood: OwlMood;
  message: string;
  matchCount: number;
  topMatchTitle?: string;
  topMatchScore?: number;
  identityLabel?: string;
  onJumpToMap?: () => void;
  onQuickDemoFill?: () => void;
  onAddFoundItem?: () => void;
}

export const WhiteOwlAssistant: React.FC<WhiteOwlAssistantProps> = ({
  mood,
  message,
  matchCount,
  topMatchTitle,
  topMatchScore,
  identityLabel,
  onJumpToMap,
  onQuickDemoFill,
  onAddFoundItem,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const isHappy = mood === 'happy';
  const isSearching = mood === 'searching';

  return (
    <section
      aria-label="Hedwig — Archival Owl and Lost-and-Found Keeper"
      className={`archival-panel rounded-xl border transition-colors duration-200 p-5 sm:p-7 ${
        isHappy
          ? 'border-[#C89D54]/65'
          : isSearching
          ? 'border-[#C89D54]/45'
          : ''
      }`}
    >
      <div className="flex flex-col sm:flex-row items-center sm:items-center gap-5 sm:gap-7">
        {/* Ornate Antique Gold-Rimmed Archival Oval Frame for Hedwig */}
        <div className="relative shrink-0 flex flex-col items-center">
          <div className="relative p-1.5 rounded-full bg-gradient-to-b from-[#C89D54]/75 via-[#8E692D]/55 to-[#C89D54]/75 border border-[#C89D54]/40">
            <div className="p-1 rounded-full bg-[#16110E] border border-[#C89D54]/50">
              <div className="relative w-28 h-36 sm:w-32 sm:h-40 rounded-full overflow-hidden bg-[#1B1411]">
                {!imgFailed ? (
                  <img
                    src={OWL_REFERENCE_IMAGE}
                    alt="Hedwig — Archival Owl and Lost-and-Found Keeper"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover object-center sepia-[0.12] contrast-[1.03]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-[#211915] text-[#CBBBA0] p-2 text-center">
                    <BookOpen className="w-6 h-6 mb-1 text-[#C89D54]" />
                    <span className="text-xs font-display">Hedwig</span>
                  </div>
                )}
                <div
                  className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-[#C89D54]/30"
                  style={{
                    background:
                      'radial-gradient(circle at center, transparent 58%, rgba(22, 17, 14, 0.42) 100%)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Scholarly Speech, Identity Line & Actions */}
        <div className="flex-1 min-w-0 text-center sm:text-left">
          {identityLabel && (
            <p className="text-xs font-semibold tracking-wider uppercase text-[#C89D54] mb-1.5">
              {identityLabel}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1 mb-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F3EAD8] tracking-tight">
              Hedwig
            </h1>
            <span className="text-[#C89D54]/50" aria-hidden="true">
              ·
            </span>
            <span className="text-xs sm:text-sm font-medium text-[#C89D54] italic font-display">
              Archival Owl &amp; Lost-and-Found Keeper
            </span>

            {isHappy && (
              <>
                <span className="text-[#C89D54]/50" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#263B32] border border-[#C89D54]/35 text-xs font-semibold text-[#F3EAD8]">
                  <Feather className="w-3.5 h-3.5 text-[#C89D54] shrink-0" />
                  Archive Match Located
                  {typeof topMatchScore === 'number' && (
                    <span className="font-mono-tabular text-[#C89D54]">({topMatchScore}%)</span>
                  )}
                </span>
              </>
            )}

            {isSearching && (
              <>
                <span className="text-[#C89D54]/50" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C89D54]">
                  <Search className="w-3.5 h-3.5 animate-spin shrink-0" />
                  Consulting the Archival Ledger
                </span>
              </>
            )}
          </div>

          <p className="text-sm sm:text-[15px] text-[#F3EAD8]/90 leading-relaxed max-w-3xl">
            {message}
          </p>

          {isHappy && topMatchTitle && matchCount > 0 && (
            <p className="mt-3 pt-2.5 border-t border-[#C89D54]/20 text-xs sm:text-sm text-[#CBBBA0]">
              Primary Folio Match:{' '}
              <span className="font-display font-semibold text-[#F3EAD8]">{topMatchTitle}</span>
              <span aria-hidden="true" className="mx-2 text-[#C89D54]/50">
                ·
              </span>
              <span className="font-mono-tabular text-[#C89D54]">{matchCount}</span>{' '}
              {matchCount === 1 ? 'record ranked below' : 'records ranked below'}
            </p>
          )}

          {(onJumpToMap || onQuickDemoFill || onAddFoundItem) && (
            <div className="mt-4 pt-3.5 border-t border-[#C89D54]/20 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              {onJumpToMap && (
                <button
                  type="button"
                  onClick={onJumpToMap}
                  className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#C89D54]/45 bg-[#16110E] text-[#F3EAD8] text-xs sm:text-sm font-semibold hover:bg-[#2A201B] hover:border-[#C89D54] transition-colors whitespace-nowrap"
                >
                  <MapPinned className="w-4 h-4 text-[#C89D54]" />
                  Campus Location Map
                </button>
              )}
              {onQuickDemoFill && (
                <button
                  type="button"
                  onClick={onQuickDemoFill}
                  className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#C89D54]/35 bg-[#16110E] text-[#F3EAD8] text-xs sm:text-sm font-semibold hover:bg-[#2A201B] hover:border-[#C89D54] transition-colors whitespace-nowrap"
                >
                  <BookMarked className="w-4 h-4 text-[#C89D54]" />
                  Quick Demo Fill
                </button>
              )}
              {onAddFoundItem && (
                <button
                  type="button"
                  onClick={onAddFoundItem}
                  className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#C89D54]/25 bg-[#16110E] text-[#F3EAD8] text-xs sm:text-sm font-semibold hover:border-[#C89D54]/60 hover:bg-[#2A201B] transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 text-[#C89D54]" />
                  Add Found Item
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
