export interface CourseScheduleItem {
  location: string;
  date: string;
  time?: string;
}

const FALLBACK_LOCATION = 'Online';
const FALLBACK_DATE = 'A informar';

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function getCourseSchedule(
  location: string | null | undefined,
  courseDate: string | null | undefined,
): CourseScheduleItem[] {
  const rawLocation = asText(location);
  const rawDate = asText(courseDate);

  let locations: string[] = [];
  let dates: string[] = [];
  let times: string[] = [];

  try {
    const parsedLocation = JSON.parse(rawLocation);
    if (Array.isArray(parsedLocation)) {
      locations = parsedLocation.map((item) =>
        typeof item === 'object' && item !== null ? asText((item as { location?: unknown }).location) : asText(item),
      );
    }
  } catch {
    // Legacy plain-text location.
  }

  try {
    const parsedDate = JSON.parse(rawDate);
    if (Array.isArray(parsedDate)) {
      dates = parsedDate.map((item) => typeof item === 'object' && item !== null ? asText((item as { date?: unknown }).date) : asText(item));
      times = parsedDate.map((item) => typeof item === 'object' && item !== null ? asText((item as { time?: unknown }).time) : getScheduleTime(asText(item)));
    } else if (parsedDate && typeof parsedDate === 'object') {
      const item = parsedDate as { date?: unknown; time?: unknown };
      dates = [asText(item.date)];
      times = [asText(item.time)];
    }
  } catch {
    // Legacy plain-text date.
  }

  if (locations.length === 0 && rawLocation) locations = [rawLocation];
  if (dates.length === 0 && rawDate) dates = [rawDate];
  if (times.length === 0 && rawDate) times = [getScheduleTime(rawDate)];

  const count = Math.max(locations.length, dates.length, 1);
  return Array.from({ length: count }, (_, index) => ({
    location: locations[index] || locations[0] || FALLBACK_LOCATION,
    date: getScheduleDate(dates[index] || dates[0] || FALLBACK_DATE),
    time: times[index] || times[0] || '',
  })).filter((item, index, items) =>
    index === 0 || item.location !== items[index - 1].location || item.date !== items[index - 1].date || item.time !== items[index - 1].time,
  );
}

export function getFirstCourseSchedule(location: string | null | undefined, courseDate: string | null | undefined) {
  return getCourseSchedule(location, courseDate)[0];
}

export function getCourseDateTimestamp(date: string | null | undefined): number {
  const value = asText(date);
  const match = value.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/) || value.match(/\b(\d{4})[-](\d{2})[-](\d{2})\b/);
  if (!match) return Number.POSITIVE_INFINITY;

  const [first, second, third] = match.slice(1).map(Number);
  const timestamp = match[1].length === 4
    ? new Date(Date.UTC(first, second - 1, third)).getTime()
    : new Date(Date.UTC(third, second - 1, first)).getTime();

  return Number.isNaN(timestamp) ? Number.POSITIVE_INFINITY : timestamp;
}

export function sortCoursesChronologically<T extends { location: string | null; course_date: string | null; created_at: string | null }>(courses: T[]): T[] {
  return [...courses].sort((a, b) => {
    const dateA = getCourseDateTimestamp(getFirstCourseSchedule(a.location, a.course_date).date);
    const dateB = getCourseDateTimestamp(getFirstCourseSchedule(b.location, b.course_date).date);
    const hasDateA = Number.isFinite(dateA);
    const hasDateB = Number.isFinite(dateB);

    if (hasDateA && hasDateB) return dateA - dateB;
    if (hasDateA) return -1;
    if (hasDateB) return 1;
    return (b.created_at || '').localeCompare(a.created_at || '');
  });
}

export function formatCourseSchedule(item: CourseScheduleItem): string {
  return `${item.location} • ${item.date}`;
}

export function getScheduleTime(date: string | null | undefined): string {
  const value = asText(date);
  const hour = '\\d{1,2}(?:h\\d{0,2}|:\\d{2})';
  const match = value.match(new RegExp(`(?:das|de|às|as)\\s+${hour}\\s*(?:(?:às|as|a|-)\\s*${hour})?`, 'i'))
    || value.match(new RegExp(`\\b${hour}\\s*(?:(?:às|as|a|-)\\s*${hour})?`, 'i'));
  return match?.[0] || '';
}

export function getScheduleDate(date: string | null | undefined): string {
  const value = asText(date);
  const time = getScheduleTime(value);
  return time ? value.replace(time, '').replace(/\s*[-–—]\s*$/, '').trim() : value;
}
