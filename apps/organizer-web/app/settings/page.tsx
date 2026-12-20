import { redirect } from 'next/navigation';
import { requireOrganizer } from '@/lib/supabase/requireOrganizer';
import OrganizerShell from '@/app/components/OrganizerShell';
import PageHero from '@/app/components/PageHero';
import { ShieldArt } from '@/app/components/art/HeroArt';
import SaveButton from '@/app/components/SaveButton';
import { cardClass, inputClass, primaryButtonClass, headingClass } from '@/app/components/ui';
import { signOut } from '@/app/login/actions';
import { outlineButtonClass } from '@/app/components/ui';
import { addGuestInvite, removeGuestInvite, removeGuestMember } from './actions';

export default async function SettingsPage() {
  const { supabase, organizer, role } = await requireOrganizer();

  if (role !== 'owner') {
    redirect('/tournaments');
  }

  const { data: guests } = await supabase
    .from('organizer_members')
    .select('id, email')
    .eq('organizer_id', organizer.id)
    .eq('role', 'guest')
    .order('created_at', { ascending: true });

  const { data: invites } = await supabase
    .from('guest_invites')
    .select('id, email')
    .eq('organizer_id', organizer.id)
    .order('created_at', { ascending: true });

  return (
    <OrganizerShell organizerName={organizer.name} role={role}>
      <PageHero kicker="Settings" title="Guests" art={<ShieldArt className="h-full w-full" />} />
      <p className="text-sm text-page-ink-muted mb-4">
        A guest can create tournaments and leagues, generate rounds, and enter scores —
        they can never delete or edit anything.
      </p>

      <form action={addGuestInvite} className={`${cardClass} flex gap-2 mb-6`}>
        <input
          type="email"
          name="email"
          required
          placeholder="guest@gmail.com"
          className={`flex-1 ${inputClass}`}
        />
        <SaveButton className={primaryButtonClass} pendingLabel="Adding…">
          Add guest
        </SaveButton>
      </form>

      <div className="space-y-2">
        {(guests ?? []).map((g) => {
          const removeGuestMemberWithId = removeGuestMember.bind(null, g.id);
          return (
            <div key={g.id} className="flex items-center justify-between rounded-lg bg-surface-2 border border-line px-3 py-2">
              <span className="text-sm text-ink">{g.email}</span>
              <form action={removeGuestMemberWithId}>
                <SaveButton className="min-h-11 px-2 text-sm text-loss font-semibold" pendingLabel="Removing…">
                  Remove
                </SaveButton>
              </form>
            </div>
          );
        })}
        {(invites ?? []).map((i) => {
          const removeGuestInviteWithId = removeGuestInvite.bind(null, i.id);
          return (
            <div key={i.id} className="flex items-center justify-between rounded-lg bg-surface-2 border border-dashed border-line px-3 py-2">
              <span className="text-sm text-ink-muted">{i.email} (pending)</span>
              <form action={removeGuestInviteWithId}>
                <SaveButton className="min-h-11 px-2 text-sm text-loss font-semibold" pendingLabel="Removing…">
                  Cancel invite
                </SaveButton>
              </form>
            </div>
          );
        })}
        {(guests ?? []).length === 0 && (invites ?? []).length === 0 && (
          <p className="text-sm text-page-ink-muted">No guests yet.</p>
        )}
      </div>

      <h2 className={`text-xl ${headingClass} mt-10 mb-3`}>Account</h2>
      <form action={signOut}>
        <SaveButton className={outlineButtonClass} pendingLabel="Signing out…">
          Sign out
        </SaveButton>
      </form>
    </OrganizerShell>
  );
}
