// Slots are plain Berlin wall-clock strings ("2026-05-04", "14:15"), so they can
// be compared as text and never depend on the server's own time zone.
const SLOT_MINUTES = 15;

const berlin = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short',
});

export function berlinTime(instant) {
  const [date, time] = berlin.format(instant).split(' ');
  return { date, time };
}

export function addDays(date, days) {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

export function openingFor(settings, date) {
  if (settings.closedDates.includes(date)) return null;
  return settings.hours[new Date(`${date}T12:00:00Z`).getUTCDay()];
}

const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Bookable days with their free times. `taken` maps "date time" to the number of orders. */
export function availableSlots(settings, type, now, taken) {
  const lead = type === 'delivery' ? settings.deliveryLeadMinutes : settings.pickupLeadMinutes;
  const earliest = berlinTime(new Date(now.getTime() + lead * 60_000));
  const today = berlinTime(now).date;
  const days = [];

  for (let offset = 0; offset <= settings.daysAhead; offset += 1) {
    const date = addDays(today, offset);
    const opening = openingFor(settings, date);
    if (!opening) continue;
    const times = [];
    for (let m = toMinutes(opening.open) + SLOT_MINUTES; m <= toMinutes(opening.close); m += SLOT_MINUTES) {
      const time = toTime(m);
      const reachable = date > earliest.date || (date === earliest.date && time >= earliest.time);
      if (reachable && (taken.get(`${date} ${time}`) ?? 0) < settings.ordersPerSlot) times.push(time);
    }
    if (times.length) days.push({ date, times });
  }
  return days;
}
