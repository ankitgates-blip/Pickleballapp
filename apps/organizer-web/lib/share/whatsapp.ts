// Opens WhatsApp with a message already typed in. wa.me with no phone number lets the
// organizer pick the chat (their league group) and just hit send -- the closest thing to
// automatic posting that WhatsApp allows for an existing group without an unofficial
// gateway (the official Cloud API can only post to groups it creates, capped at 8 people).
export function whatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function openWhatsAppShare(text: string): void {
  window.open(whatsAppShareUrl(text), '_blank', 'noopener,noreferrer');
}
