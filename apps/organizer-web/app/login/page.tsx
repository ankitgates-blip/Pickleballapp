// apps/organizer-web/app/login/page.tsx
import Image from 'next/image';
import { cardClass } from '@/app/components/ui';
import GoogleSignInButton from './GoogleSignInButton';
import AlertBanner from '@/app/components/AlertBanner';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="relative min-h-screen overflow-hidden flex items-center justify-center bg-background px-4 py-12">
      <div
        aria-hidden
        className="absolute -top-24 -right-24 h-72 w-72 rounded-full opacity-20 blur-2xl"
        style={{ background: 'radial-gradient(circle at 35% 35%, #d4ff3a, transparent 70%)' }}
      />
      <div className="relative w-full max-w-md space-y-6">
        <div className="text-center">
          <Image src="/logo.png" alt="PickleRally DXB" width={64} height={64} className="mx-auto mb-4 rounded-full ring-2 ring-accent object-cover" />
          <h1 className="font-heading font-extrabold text-5xl leading-none tracking-wide text-ink">
            PICKLE<span className="text-accent">RALLY</span>
            <span className="block text-base font-bold text-ink-muted tracking-[0.3em] mt-2">DXB</span>
          </h1>
          <p className="font-heading text-lg text-accent mt-4 uppercase tracking-wide">Premier Dubai Pickleball League App</p>
          <p className="text-ink-muted text-sm mt-1 font-medium">Run your leagues, not a spreadsheet.</p>
        </div>

        {error && (
          <AlertBanner tone="error">
            {error}
          </AlertBanner>
        )}

        <div className={cardClass}>
          <GoogleSignInButton />
        </div>
      </div>
    </main>
  );
}
