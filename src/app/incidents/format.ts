const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "Mon 6 Oct, 08:14" in London time. */
export function formatTime(iso: string): string {
  return formatter.format(new Date(iso));
}
