'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

// An owner's bid from their private link. No sign-in: the token in the link is the
// credential, checked (with every budget rule) by place_owner_auction_bid in SQL.
// playerId and amount are what the owner saw when they tapped, so a tap that lands
// after the player was sold, or after someone else outbid them, is refused instead
// of silently bidding on something else.
export async function placeOwnerBid(leagueId: string, token: string, formData: FormData) {
  const supabase = await createClient();
  const path = `/a/${leagueId}/bid/${token}`;
  const playerId = String(formData.get('playerId') ?? '');
  const amount = Number(formData.get('amount'));
  if (!playerId || !Number.isInteger(amount) || amount <= 0) {
    redirect(`${path}?error=${encodeURIComponent('Enter a whole number above 0.')}`);
  }

  const { error } = await supabase.rpc('place_owner_auction_bid', {
    p_token: token,
    p_player_id: playerId,
    p_amount: amount,
  });
  if (error) redirect(`${path}?error=${encodeURIComponent(error.message)}`);

  revalidatePath(`/a/${leagueId}`, 'layout');
  revalidatePath(`/auctions/${leagueId}/room`);
  redirect(path);
}
