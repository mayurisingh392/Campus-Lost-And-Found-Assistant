import React, { useEffect, useState } from 'react';
import { X, GraduationCap, ShieldCheck, KeyRound } from 'lucide-react';
import { DemoUserSession, UserRole } from '../types';

interface LoginModalProps {
  isOpen: boolean;
  initialRole?: UserRole;
  promptReason?: string;
  onClose: () => void;
  onLogin: (session: DemoUserSession) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  initialRole = 'Student',
  promptReason,
  onClose,
  onLogin,
}) => {
  const [fullName, setFullName] = useState('');
  const [scholarId, setScholarId] = useState('');
  const [role, setRole] = useState<UserRole>(initialRole);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setRole(initialRole);
      setError(null);
    }
  }, [isOpen, initialRole]);

  if (!isOpen) return null;

  const buildEmailFromScholarId = (id: string, selectedRole: UserRole) => {
    const clean = id.replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase() || 'scholar';
    return selectedRole === 'Admin Staff'
      ? `${clean}@staff.campus.edu`
      : `${clean}@scholar.campus.edu`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    const trimmedId = scholarId.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (trimmedId.length < 3) {
      setError('Please enter a valid Scholar ID (e.g., 2026CS104).');
      return;
    }

    const session: DemoUserSession = {
      fullName: trimmedName.slice(0, 80),
      scholarId: trimmedId.toUpperCase().slice(0, 32),
      role,
      email: buildEmailFromScholarId(trimmedId, role),
      signedInAt: new Date().toISOString(),
    };

    onLogin(session);
    setFullName('');
    setScholarId('');
    onClose();
  };

  const handleDemoLogin = () => {
    const demoSession: DemoUserSession =
      role === 'Admin Staff'
        ? {
            fullName: 'Eleanor Vance',
            scholarId: 'STAFF-204',
            role: 'Admin Staff',
            email: 'eleanor.vance@staff.campus.edu',
            signedInAt: new Date().toISOString(),
          }
        : {
            fullName: 'Julian Thorne',
            scholarId: '2026CS104',
            role: 'Student',
            email: '2026cs104@scholar.campus.edu',
            signedInAt: new Date().toISOString(),
          };

    onLogin(demoSession);
    setFullName('');
    setScholarId('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-login-title"
    >
      <div className="w-full max-w-md bg-[#211915] border border-[#C89D54]/35 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#C89D54]/20">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="w-5 h-5 text-[#C89D54] shrink-0" />
            <h2 id="demo-login-title" className="font-display text-lg font-bold text-[#F3EAD8]">
              Campus Directory Sign In
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#CBBBA0] hover:text-[#F3EAD8] hover:bg-[#16110E] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {promptReason && (
            <div className="p-3 rounded-lg bg-[#16110E] border border-[#C89D54]/35 text-xs sm:text-sm text-[#F3EAD8] leading-relaxed">
              {promptReason}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-[#5C2A2D] border border-[#C89D54]/40 text-xs sm:text-sm text-[#F3EAD8]">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="signin-fullname"
              className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5"
            >
              Full Name
            </label>
            <input
              id="signin-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Julian Thorne"
              maxLength={80}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm text-[#F3EAD8] placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
            />
          </div>

          <div>
            <label
              htmlFor="signin-scholarid"
              className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5"
            >
              Scholar ID
            </label>
            <input
              id="signin-scholarid"
              type="text"
              value={scholarId}
              onChange={(e) => setScholarId(e.target.value)}
              placeholder="e.g., 2026CS104"
              maxLength={32}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#C89D54]/30 bg-[#16110E] text-sm font-mono-tabular text-[#F3EAD8] placeholder:font-sans placeholder:text-[#CBBBA0]/45 focus:outline-none focus:ring-2 focus:ring-[#C89D54]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold tracking-wider uppercase text-[#CBBBA0] mb-1.5">
              Campus Role
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#16110E] border border-[#C89D54]/25 rounded-lg">
              <button
                type="button"
                onClick={() => setRole('Student')}
                className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  role === 'Student'
                    ? 'bg-[#C89D54] text-[#16110E] font-semibold'
                    : 'text-[#CBBBA0] hover:text-[#F3EAD8]'
                }`}
              >
                <GraduationCap className="w-4 h-4 shrink-0" />
                Student
              </button>
              <button
                type="button"
                onClick={() => setRole('Admin Staff')}
                className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  role === 'Admin Staff'
                    ? 'bg-[#C89D54] text-[#16110E] font-semibold'
                    : 'text-[#CBBBA0] hover:text-[#F3EAD8]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Admin Staff
              </button>
            </div>
          </div>

          <div className="pt-2 space-y-2.5">
            <button
              type="submit"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#C89D54] text-[#16110E] text-sm font-semibold hover:bg-[#D7AE68] transition-colors"
            >
              Sign In as {role}
            </button>

            <button
              type="button"
              onClick={handleDemoLogin}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#C89D54]/40 bg-[#16110E] text-[#F3EAD8] text-sm font-medium hover:border-[#C89D54] hover:bg-[#1B1411] transition-colors"
            >
              <KeyRound className="w-4 h-4 text-[#C89D54]" />
              1-Click Demo Login ({role === 'Admin Staff' ? 'STAFF-204' : '2026CS104'})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
