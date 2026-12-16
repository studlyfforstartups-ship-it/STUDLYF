export function getCalendarConfigStatus() {
  if (process.env.GOOGLE_CALENDAR_ACCESS_TOKEN && process.env.GOOGLE_CALENDAR_ID) {
    return { configured: true, provider: 'google_calendar' };
  }
  return {
    configured: false,
    provider: null,
    requiredEnv: ['GOOGLE_CALENDAR_ACCESS_TOKEN', 'GOOGLE_CALENDAR_ID'],
  };
}

/**
 * Creates a real Google Calendar event ONLY when authorized credentials exist.
 * Never fabricates calendar events or fake meeting links.
 */
export async function syncMeetingToGoogleCalendar({
  title,
  description,
  scheduledAtIso,
  durationMinutes = 30,
  attendeeEmails = [],
}) {
  const cfg = getCalendarConfigStatus();
  if (!cfg.configured) {
    return {
      synced: false,
      reason: 'Google Calendar is not configured on the server.',
    };
  }

  try {
    const start = new Date(scheduledAtIso);
    const end = new Date(start.getTime() + durationMinutes * 60000);

    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        process.env.GOOGLE_CALENDAR_ID
      )}/events`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.GOOGLE_CALENDAR_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary: title,
          description: description || '',
          start: { dateTime: start.toISOString() },
          end: { dateTime: end.toISOString() },
          attendees: attendeeEmails.filter(Boolean).map((email) => ({ email })),
        }),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        synced: false,
        reason: data.error?.message || `Google Calendar API error (${res.status})`,
      };
    }

    return {
      synced: true,
      calendarProvider: 'google_calendar',
      calendarEventId: data.id || '',
      hangoutLink: data.hangoutLink || '',
    };
  } catch (err) {
    return {
      synced: false,
      reason: err instanceof Error ? err.message : 'Google Calendar request failed',
    };
  }
}
