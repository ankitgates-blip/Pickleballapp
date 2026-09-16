// The identical helper line under every share-a-rendered-card button (PlayerStatsCard,
// bracket's ScheduleCard, results' ChampionCard) -- previously copy-pasted 3 times.
// Distinct from ShareHint.tsx: that one describes a dedicated "Share" button's
// mobile-vs-desktop behavior; this one describes clicking the card image itself.
//
// tone: 'light' (default) = sitting on a light/cream card; 'dark' = sitting directly
// on the dark navy page. Needed because PlayerStatsCard (which renders this) is used
// in both contexts -- page-direct on the People profile page, card-internal on the
// Player of the Month page -- while ScheduleCard/ChampionCard are always page-direct.
export default function CardShareHint({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  return (
    <p className={`text-xs mt-1.5 ${tone === 'dark' ? 'text-page-ink-muted' : 'text-muted'}`}>
      Click the card to share or download it as an image.
    </p>
  );
}
