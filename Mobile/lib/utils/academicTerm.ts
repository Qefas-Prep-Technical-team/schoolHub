/**
 * Resolve the active academic term / session label — same rules as the web admin
 * dashboard (frontend/src/app/dashboard/admin/page.tsx), so both show the same thing.
 */

export function formatTermLabel(raw?: string | null): string | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  if (['FIRST', 'FIRST TERM', 'TERM 1', '1ST TERM'].includes(upper)) return 'First Term';
  if (['SECOND', 'SECOND TERM', 'TERM 2', '2ND TERM'].includes(upper)) return 'Second Term';
  if (['THIRD', 'THIRD TERM', 'TERM 3', '3RD TERM'].includes(upper)) return 'Third Term';
  return raw.trim();
}

export function pickActiveSession(sessions: any[] | undefined, settings?: any, schoolProfile?: any): any | undefined {
  const list = Array.isArray(sessions) && sessions.length > 0 ? sessions : (schoolProfile?.sessions ?? []);
  return (
    list.find((s: any) => s?.isActive || s?.status === 'ACTIVE') ||
    (settings?.defaultSession ? list.find((s: any) => s?.name === settings.defaultSession) : undefined) ||
    list[0]
  );
}

export function resolveCurrentTerm(session: any, settings: any, now: Date): string {
  if (session) {
    const periods: any[] = Array.isArray(session.termPeriods) ? session.termPeriods : [];

    // 1. Today falls inside a configured term period
    for (const tp of periods) {
      if (!tp?.startDate || !tp?.endDate) continue;
      const start = new Date(tp.startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(tp.endDate);
      end.setHours(23, 59, 59, 999);
      if (now >= start && now <= end) {
        const t = formatTermLabel(tp.term);
        if (t) return t;
      }
    }
    // 2. Only one term configured
    if (periods.length === 1) {
      const t = formatTermLabel(periods[0].term);
      if (t) return t;
    }
    // 3. Explicit later term on the session
    const explicit = formatTermLabel(session.currentTerm || session.term);
    if (explicit && explicit !== 'First Term') return explicit;
    // 4. School default
    const fromSettings = formatTermLabel(settings?.defaultTerm);
    if (fromSettings) return fromSettings;
    if (explicit) return explicit;
  }
  return formatTermLabel(settings?.defaultTerm) || 'First Term';
}

export function resolveCurrentSession(session: any, settings: any, now: Date): string {
  return session?.name || settings?.defaultSession || `${now.getFullYear()}/${now.getFullYear() + 1}`;
}

export function timeOfDayGreeting(now: Date): string {
  const h = now.getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  if (h >= 17 && h < 21) return 'Good evening';
  return 'Good night';
}
