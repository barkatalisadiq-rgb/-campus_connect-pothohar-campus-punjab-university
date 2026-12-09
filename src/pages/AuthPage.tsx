import { CampusCrest } from '../components/CampusCrest';
import { EmailVerificationNotice, SignInMethodsPanel } from '../components/SignInMethodsPanel';
import { useAuth } from '../context/AuthContext';
import type { AppPage } from '../context/AuthContext';
import type { AuthUser } from '../types';

interface AuthPageProps {
  mode: 'login' | 'signup';
  departments: string[];
  onSuccess: (user: AuthUser) => void;
  onNavigate: (page: AppPage) => void;
}

export function AuthPage({ mode, departments, onSuccess, onNavigate }: AuthPageProps) {
  const { user } = useAuth();

  const handleSignedIn = (signedInUser: AuthUser) => {
    if (signedInUser.verified) {
      onSuccess(signedInUser);
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md items-center px-6 py-12">
      <div className="w-full rounded-xl border border-white/80 bg-white/92 p-8 shadow-xl backdrop-blur-md">
        <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] pb-6">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">Campus Connect</h1>
            <p className="mt-1 text-sm text-[#57534E]">
              {mode === 'signup'
                ? 'Create an account or sign in to activate your student pass'
                : 'Sign in with Google or Email'}
            </p>
            <div className="mt-3">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#1E3A8A]">
                University of the Punjab
              </p>
              <p className="text-xs text-[#78716C]">Pothohar Campus Gujar Khan</p>
            </div>
          </div>
          <CampusCrest className="h-12 w-12 shrink-0" />
        </div>

        <div className="mt-6">
          {user && !user.verified ? (
            <EmailVerificationNotice onVerified={onSuccess} />
          ) : (
            <SignInMethodsPanel
              variant="default"
              initialEmailMode={mode}
              departments={departments}
              onSignedIn={handleSignedIn}
            />
          )}
        </div>

        <div className="mt-6 border-t border-[#F0EAE0] pt-4 text-center">
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="cursor-pointer text-xs font-semibold text-[#57534E] hover:text-[#1C1917]"
          >
            Return to Campus Events
          </button>
        </div>
      </div>
    </main>
  );
}
