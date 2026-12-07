import React, { useMemo, useState } from 'react';
import {
  FileText,
  Download,
  Copy,
  Check,
  Printer,
  ShieldAlert,
  Search,
} from 'lucide-react';
import { ClaimRecord, DemoUserSession, FoundItem, ItemStatus } from '../types';
import { ITEM_STATUSES } from '../data/preloadedItems';

interface AdminDashboardProps {
  session: DemoUserSession | null;
  items: FoundItem[];
  claims: ClaimRecord[];
  onRequireAdminLogin: (reason: string) => void;
  onItemStatusUpdated: (itemId: string, newStatus: ItemStatus) => void;
  onClaimStatusUpdated: (claimId: string, newStatus: 'Pending' | 'Approved' | 'Rejected') => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  session,
  items,
  claims,
  onRequireAdminLogin,
  onItemStatusUpdated,
  onClaimStatusUpdated,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ItemStatus>('All');
  const [showReport, setShowReport] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const stats = useMemo(() => {
    const available = items.filter((i) => i.status === 'Available').length;
    const claimed = items.filter((i) => i.status === 'Claimed').length;
    const returned = items.filter((i) => i.status === 'Returned').length;
    return {
      total: items.length,
      available,
      claimed,
      returned,
      currentlyHeld: available + claimed,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.locationFound.toLowerCase().includes(q) ||
        item.heldLocation.toLowerCase().includes(q)
      );
    });
  }, [items, searchTerm, statusFilter]);

  const heldItems = useMemo(
    () => items.filter((i) => i.status === 'Available' || i.status === 'Claimed'),
    [items]
  );

  const reportSummary = useMemo(() => {
    const byCategory: Record<string, number> = {};
    const byDesk: Record<string, number> = {};
    for (const item of heldItems) {
      byCategory[item.category] = (byCategory[item.category] || 0) + 1;
      byDesk[item.heldLocation] = (byDesk[item.heldLocation] || 0) + 1;
    }
    return {
      generatedAt: new Date().toLocaleString(),
      byCategory: Object.entries(byCategory).sort((a, b) => b[1] - a[1]),
      byDesk: Object.entries(byDesk).sort((a, b) => b[1] - a[1]),
    };
  }, [heldItems]);

  if (!session || session.role !== 'Admin Staff') {
    return (
      <div className="archival-panel rounded-xl p-8 text-center max-w-lg mx-auto my-8">
        <ShieldAlert className="w-8 h-8 text-[#C89D54] mx-auto mb-3" />
        <h2 className="font-display text-xl font-bold text-[#F3EAD8] mb-2">
          Admin Staff Access Required
        </h2>
        <p className="text-sm text-[#CBBBA0] mb-5 leading-relaxed">
          {session
            ? `You are currently signed in as ${session.fullName} (${session.scholarId} · ${session.role}). Please sign in with the Admin Staff role to access the Admin Desk, toggle item statuses, or generate office inventory reports.`
            : 'Please sign in as Admin Staff to access the Admin Desk, manage item statuses, and generate office inventory reports.'}
        </p>
        <button
          type="button"
          onClick={() =>
            onRequireAdminLogin(
              'Please sign in with the Admin Staff role to access the Admin Desk.'
            )
          }
          className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#C89D54] text-[#16110E] text-sm font-semibold hover:bg-[#D7AE68] transition-colors"
        >
          Sign In as Admin Staff
        </button>
      </div>
    );
  }

  const handleStatusChange = (item: FoundItem, newStatus: ItemStatus) => {
    if (item.status === newStatus) return;
    onItemStatusUpdated(item.id, newStatus);
    setActionMessage(`Updated "${item.title}" status to ${newStatus}.`);
  };

  const handleClaimDecision = (
    claim: ClaimRecord,
    decision: 'Approved' | 'Rejected'
  ) => {
    onClaimStatusUpdated(claim.id, decision);
    if (decision === 'Approved') {
      const targetItem = items.find((i) => i.id === claim.itemId);
      if (targetItem && targetItem.status === 'Available') {
        onItemStatusUpdated(targetItem.id, 'Claimed');
      }
    }
    setActionMessage(`Claim ${claim.id} marked as ${decision}.`);
  };

  const buildPlainTextReport = () => {
    const lines = [
      'CAMPUS LOST & FOUND OFFICE — HELD INVENTORY SUMMARY REPORT',
      `Generated: ${reportSummary.generatedAt}`,
      `Total Catalog Items: ${stats.total} | Currently Held in Office: ${stats.currentlyHeld} (Available: ${stats.available}, Claimed/Pending Pickup: ${stats.claimed}) | Returned: ${stats.returned}`,
      '',
      'BREAKDOWN BY CATEGORY (HELD ITEMS):',
      ...reportSummary.byCategory.map(([cat, count]) => `- ${cat}: ${count}`),
      '',
      'BREAKDOWN BY STORAGE LOCATION (HELD ITEMS):',
      ...reportSummary.byDesk.map(([loc, count]) => `- ${loc}: ${count}`),
      '',
      'CURRENTLY HELD ITEM MANIFEST:',
      ...heldItems.map(
        (item, idx) =>
          `${idx + 1}. [${item.status}] ${item.title} (${item.category}, ${item.color}, ${item.size}) — Found: ${item.locationFound} (${item.foundAt}) | Desk: ${item.heldLocation}`
      ),
    ];
    return lines.join('\n');
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextReport());
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadCsv = () => {
    const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const headers = [
      'ID',
      'Title',
      'Status',
      'Category',
      'Color',
      'Size',
      'Location Found',
      'Found Date/Time',
      'Held Location',
    ];
    const rows = heldItems.map((it) =>
      [
        it.id,
        it.title,
        it.status,
        it.category,
        it.color,
        it.size,
        it.locationFound,
        it.foundAt,
        it.heldLocation,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lost-and-found-held-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#C89D54]/20 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F3EAD8]">
            Archivist Admin Desk
          </h1>
          <p className="text-sm text-[#CBBBA0] mt-1">
            Manage custody statuses, review scholar claims, and generate office inventory reports.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowReport((prev) => !prev)}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C89D54] text-[#16110E] text-sm font-semibold hover:bg-[#D7AE68] transition-colors whitespace-nowrap shrink-0"
        >
          <FileText className="w-4 h-4" />
          {showReport ? 'Hide Summary Report' : 'Generate Summary Report'}
        </button>
      </div>

      {actionMessage && (
        <div className="px-4 py-3 rounded-lg bg-[#263B32] border border-[#C89D54]/40 text-xs sm:text-sm text-[#F3EAD8]">
          {actionMessage}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="archival-panel rounded-xl p-4">
          <p className="text-xs font-medium text-[#CBBBA0]">Total Logged Items</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#F3EAD8] mt-1">{stats.total}</p>
        </div>
        <div className="archival-panel rounded-xl p-4">
          <p className="text-xs font-medium text-[#9CC9B3]">Available in Office</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#F3EAD8] mt-1">
            {stats.available}
          </p>
        </div>
        <div className="archival-panel rounded-xl p-4">
          <p className="text-xs font-medium text-[#C89D54]">Claimed (Pending Pickup)</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#C89D54] mt-1">
            {stats.claimed}
          </p>
        </div>
        <div className="archival-panel rounded-xl p-4">
          <p className="text-xs font-medium text-[#CBBBA0]">Returned to Owners</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#CBBBA0] mt-1">
            {stats.returned}
          </p>
        </div>
      </div>

      {/* Summary Report Panel */}
      {showReport && (
        <section
          aria-label="Lost and Found Office Summary Report"
          className="archival-panel rounded-xl p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#C89D54]/20 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F3EAD8]">
                Held Inventory Summary Report
              </h2>
              <p className="text-xs text-[#CBBBA0] mt-0.5 font-mono-tabular">
                Generated {reportSummary.generatedAt} · {stats.currentlyHeld} item(s) currently held in office
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyReport}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C89D54]/35 bg-[#16110E] text-xs font-medium text-[#F3EAD8] hover:border-[#C89D54]"
              >
                {copiedReport ? (
                  <Check className="w-3.5 h-3.5 text-[#C89D54]" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#C89D54]" />
                )}
                {copiedReport ? 'Copied' : 'Copy Text'}
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C89D54]/35 bg-[#16110E] text-xs font-medium text-[#F3EAD8] hover:border-[#C89D54]"
              >
                <Download className="w-3.5 h-3.5 text-[#C89D54]" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C89D54] text-[#16110E] text-xs font-semibold hover:bg-[#D7AE68]"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs font-semibold tracking-wider uppercase text-[#C89D54] mb-2">
                Held Items by Category
              </h3>
              <div className="divide-y divide-[#C89D54]/15 border border-[#C89D54]/25 bg-[#16110E] rounded-lg">
                {reportSummary.byCategory.length === 0 ? (
                  <p className="p-3 text-xs text-[#CBBBA0]">No items currently held in office.</p>
                ) : (
                  reportSummary.byCategory.map(([cat, count]) => (
                    <div
                      key={cat}
                      className="flex items-center justify-between px-3.5 py-2.5 text-sm"
                    >
                      <span className="text-[#CBBBA0]">{cat}</span>
                      <span className="font-mono-tabular font-semibold text-[#F3EAD8]">
                        {count}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold tracking-wider uppercase text-[#C89D54] mb-2">
                Held Items by Storage Desk / Bin
              </h3>
              <div className="divide-y divide-[#C89D54]/15 border border-[#C89D54]/25 bg-[#16110E] rounded-lg">
                {reportSummary.byDesk.length === 0 ? (
                  <p className="p-3 text-xs text-[#CBBBA0]">No storage locations active.</p>
                ) : (
                  reportSummary.byDesk.map(([desk, count]) => (
                    <div
                      key={desk}
                      className="flex items-center justify-between px-3.5 py-2.5 text-sm gap-3"
                    >
                      <span className="text-[#CBBBA0] truncate">{desk}</span>
                      <span className="font-mono-tabular font-semibold text-[#F3EAD8] shrink-0">
                        {count}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Inventory Status Table */}
      <section className="archival-panel rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#C89D54]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#F3EAD8]">
            All Found Items &amp; Custody Status
          </h2>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#C89D54] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter by title or location..."
                className="min-h-[40px] w-full sm:w-56 pl-9 pr-3 py-1.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-xs sm:text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#16110E] border border-[#C89D54]/25 rounded-lg overflow-x-auto">
              {(['All', ...ITEM_STATUSES] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === status
                      ? 'bg-[#C89D54] text-[#16110E] font-semibold'
                      : 'text-[#CBBBA0] hover:text-[#F3EAD8]'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#C89D54]/25 bg-[#16110E] text-xs font-semibold tracking-wider uppercase text-[#C89D54]">
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Found Location &amp; Time</th>
                <th className="py-3 px-4">Storage Location</th>
                <th className="py-3 px-4">Status Toggle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C89D54]/15 text-sm">
              {filteredItems.map((item) => (
                <tr key={item.id} className="hover:bg-[#2A201B]/60 transition-colors">
                  <td className="py-3.5 px-4 align-top">
                    <p className="font-display font-semibold text-[#F3EAD8]">{item.title}</p>
                    <p className="text-xs text-[#CBBBA0] mt-0.5">
                      {item.category} · {item.color} · {item.size}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 align-top">
                    <p className="text-[#F3EAD8]/90 text-xs sm:text-sm">{item.locationFound}</p>
                    <p className="text-xs text-[#CBBBA0] mt-0.5 font-mono-tabular">
                      {item.foundAt}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 align-top text-xs sm:text-sm text-[#CBBBA0]">
                    {item.heldLocation}
                  </td>
                  <td className="py-3.5 px-4 align-top">
                    <div className="inline-flex items-center gap-1 p-1 bg-[#16110E] border border-[#C89D54]/25 rounded-lg">
                      {ITEM_STATUSES.map((st) => {
                        const active = item.status === st;
                        const activeStyle =
                          st === 'Available'
                            ? 'bg-[#263B32] text-[#F3EAD8] border border-[#C89D54]/40'
                            : st === 'Claimed'
                            ? 'bg-[#5C2A2D] text-[#F3EAD8] border border-[#C89D54]/40'
                            : 'bg-[#C89D54] text-[#16110E] font-semibold';
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleStatusChange(item, st)}
                            className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              active
                                ? activeStyle
                                : 'text-[#CBBBA0] hover:text-[#F3EAD8] hover:bg-[#211915]'
                            }`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Incoming Claims Queue */}
      <section className="archival-panel rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#C89D54]/20">
          <h2 className="font-display text-lg font-bold text-[#F3EAD8]">
            Submitted Ownership Claims
          </h2>
          <p className="text-xs text-[#CBBBA0] mt-0.5">
            Review claimant details, verification notes, and email notification logs.
          </p>
        </div>

        {claims.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#CBBBA0]">
            No ownership claims have been submitted yet.
          </div>
        ) : (
          <div className="divide-y divide-[#C89D54]/15">
            {claims.map((claim) => (
              <div
                key={claim.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#CBBBA0]">
                    <span className="font-mono-tabular font-semibold text-[#C89D54]">
                      {claim.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{claim.matchScore}% match</span>
                    <span aria-hidden="true">·</span>
                    <span>{claim.notificationStatus}</span>
                  </div>
                  <p className="font-display text-base font-bold text-[#F3EAD8]">
                    {claim.itemTitle}
                  </p>
                  <p className="text-xs sm:text-sm text-[#CBBBA0]">
                    Claimant:{' '}
                    <span className="font-medium text-[#F3EAD8]">{claim.claimantName}</span>
                    {claim.claimantScholarId ? ` (${claim.claimantScholarId})` : ''} ·{' '}
                    {claim.claimantEmail}
                    {claim.claimantPhone ? ` · ${claim.claimantPhone}` : ''}
                  </p>
                  <p className="text-xs text-[#F3EAD8]/90 bg-[#16110E] border border-[#C89D54]/25 rounded-lg px-3 py-2 mt-1.5">
                    Verification: {claim.verificationNote}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={claim.status === 'Approved'}
                    onClick={() => handleClaimDecision(claim, 'Approved')}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#263B32] border border-[#C89D54]/40 text-[#F3EAD8] text-xs font-semibold hover:bg-[#2F4A3F] disabled:opacity-45 transition-colors whitespace-nowrap"
                  >
                    Approve Claim
                  </button>
                  <button
                    type="button"
                    disabled={claim.status === 'Rejected'}
                    onClick={() => handleClaimDecision(claim, 'Rejected')}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#5C2A2D] border border-[#C89D54]/30 text-[#F3EAD8] text-xs font-medium hover:bg-[#6E3337] disabled:opacity-45 transition-colors whitespace-nowrap"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
