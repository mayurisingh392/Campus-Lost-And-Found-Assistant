import React, { useState } from 'react';
import { X, PlusCircle } from 'lucide-react';
import { CATEGORIES, COLORS, SIZES } from '../data/preloadedItems';
import { DemoUserSession, FoundItem, ItemCategory, ItemSize } from '../types';

interface AddFoundItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: DemoUserSession | null;
  onRequireAdmin: (reason: string) => void;
  onItemAdded: (item: FoundItem) => void;
}

export const AddFoundItemModal: React.FC<AddFoundItemModalProps> = ({
  isOpen,
  onClose,
  session,
  onRequireAdmin,
  onItemAdded,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [color, setColor] = useState('Black');
  const [size, setSize] = useState<ItemSize>('Small');
  const [locationFound, setLocationFound] = useState('');
  const [foundAt, setFoundAt] = useState('Dec 6, 2026 · Just now');
  const [heldLocation, setHeldLocation] = useState('Main Campus Lost & Found Office');
  const [description, setDescription] = useState('');
  const [posterEmail, setPosterEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isStaff = session?.role === 'Admin Staff';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isStaff || !session) {
      onRequireAdmin('Only Admin Staff members can record new items in the archival ledger.');
      return;
    }

    if (
      title.trim().length < 2 ||
      locationFound.trim().length < 2 ||
      description.trim().length < 5
    ) {
      setError(
        'Please complete title, location found, and a detailed description (at least 5 characters).'
      );
      return;
    }

    const itemId = `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();

    const createdItem: FoundItem = {
      id: itemId,
      title: title.trim().slice(0, 120),
      category,
      color: color.trim().slice(0, 40),
      size,
      locationFound: locationFound.trim().slice(0, 160),
      foundAt: foundAt.trim().slice(0, 80) || 'Dec 6, 2026',
      description: description.trim().slice(0, 600),
      status: 'Available',
      heldLocation: heldLocation.trim().slice(0, 120) || 'Main Campus Lost & Found Office',
      posterLabel: `${session.fullName} (${session.scholarId})`.slice(0, 80),
      posterEmail: posterEmail.trim() || session.email || undefined,
      createdBy: session.scholarId,
      isPreloaded: false,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    onItemAdded(createdItem);
    setTitle('');
    setLocationFound('');
    setDescription('');
    setPosterEmail('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-item-title"
    >
      <div className="w-full max-w-lg archival-panel rounded-xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#C89D54]/20">
          <div className="flex items-center gap-2.5">
            <PlusCircle className="w-5 h-5 text-[#C89D54] shrink-0" />
            <h2 id="add-item-title" className="font-display text-lg font-bold text-[#F3EAD8]">
              Record Found Item
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Add Found Item modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#CBBBA0] hover:text-[#F3EAD8] hover:bg-[#16110E] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-[#5C2A2D] border border-[#C89D54]/40 text-xs sm:text-sm text-[#F3EAD8]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
              Item Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Brass pocket watch or silver wristwatch"
              required
              maxLength={120}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c} className="bg-[#211915] text-[#F3EAD8]">
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                Primary Color
              </label>
              <select
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
              >
                {COLORS.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c} className="bg-[#211915] text-[#F3EAD8]">
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                Size
              </label>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value as ItemSize)}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
              >
                {SIZES.filter((s) => s !== 'All').map((s) => (
                  <option key={s} value={s} className="bg-[#211915] text-[#F3EAD8]">
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                Location Found *
              </label>
              <input
                type="text"
                value={locationFound}
                onChange={(e) => setLocationFound(e.target.value)}
                placeholder="e.g., Central Library — 2nd Floor Reading Wing"
                required
                maxLength={160}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                Date / Time Found
              </label>
              <input
                type="text"
                value={foundAt}
                onChange={(e) => setFoundAt(e.target.value)}
                placeholder="e.g., Dec 6, 2026 · 3:30 PM"
                maxLength={80}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                Held At (Desk / Bin)
              </label>
              <input
                type="text"
                value={heldLocation}
                onChange={(e) => setHeldLocation(e.target.value)}
                maxLength={120}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
                Poster Email (optional)
              </label>
              <input
                type="email"
                value={posterEmail}
                onChange={(e) => setPosterEmail(e.target.value)}
                placeholder="Defaults to campus admin"
                maxLength={160}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
              Detailed Description *
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include brand hints, scratches, stickers, straps, or distinguishing features..."
              required
              maxLength={600}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm font-medium text-[#CBBBA0] hover:text-[#F3EAD8] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-lg bg-[#C89D54] text-[#16110E] text-sm font-semibold hover:bg-[#D7AE68] transition-colors"
            >
              Save to Ledger
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
