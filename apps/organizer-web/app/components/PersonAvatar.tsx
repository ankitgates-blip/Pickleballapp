'use client';

import { useEffect, useState } from 'react';

// Fallback avatars get a colour picked from the name, so a list of players without
// photos is easy to scan instead of a column of identical circles.
const AVATAR_HUES = [12, 38, 84, 150, 190, 215, 262, 300, 335];

export function avatarHue(name: string): number {
  let hash = 0;
  for (const ch of name.trim().toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_HUES[hash % AVATAR_HUES.length];
}

type PersonAvatarProps = {
  photoUrl: string | null;
  name: string;
  size: number;
};

export default function PersonAvatar({ photoUrl, name, size }: PersonAvatarProps) {
  const [failed, setFailed] = useState(false);
  // Reset the failure flag whenever the photo URL changes (e.g. a re-upload produces a new
  // cache-busted URL) so a previously-broken image doesn't stay stuck on the initials fallback.
  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const style = { width: size, height: size };

  if (photoUrl && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- external Supabase Storage URL, not a local asset next/image can optimize
      <img
        src={photoUrl}
        alt={name}
        style={style}
        onError={() => setFailed(true)}
        className="rounded-full object-cover border-2 border-gold flex-shrink-0"
      />
    );
  }

  const hue = avatarHue(name);
  return (
    <div
      style={{
        ...style,
        fontSize: size * 0.4,
        background: `hsl(${hue} 70% 45% / 0.18)`,
        color: `hsl(${hue} 85% 62%)`,
        borderColor: `hsl(${hue} 80% 55% / 0.7)`,
      }}
      className="rounded-full font-bold flex items-center justify-center border-2 flex-shrink-0"
    >
      {initial}
    </div>
  );
}
