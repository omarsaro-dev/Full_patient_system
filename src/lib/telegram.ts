export function telegramBookingLink(username: string | undefined, appointmentId: string, demo: boolean): string | null {
  const bot = username?.trim().replace(/^@/, '');
  if (demo || !bot || !/^[a-z][a-z0-9_]{4,31}$/i.test(bot)) return null;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(appointmentId)) return null;
  return `https://t.me/${bot}?start=${encodeURIComponent(appointmentId)}`;
}
