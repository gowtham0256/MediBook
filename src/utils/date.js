/**
 * Format a UTC-stored appointment date without shifting across local timezones.
 */
export const formatAppointmentDate = (
  value,
  options = { day: "numeric", month: "short", year: "numeric" },
  locale = "en-IN"
) => {
  if (!value) return "Date unavailable";

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "Date unavailable";
  }

  return parsed.toLocaleDateString(locale, {
    ...options,
    timeZone: "UTC",
  });
};

/**
 * Combine a UTC appointment date and local HH:mm time into a local timestamp.
 */
export const getAppointmentTimestamp = (appointmentDate, appointmentTime = "00:00") => {
  if (!appointmentDate) return Number.NaN;

  const parsed = new Date(appointmentDate);
  if (Number.isNaN(parsed.getTime())) {
    return Number.NaN;
  }

  const [hours = 0, minutes = 0] = String(appointmentTime || "00:00")
    .split(":")
    .map(Number);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return Number.NaN;
  }

  return new Date(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate(),
    hours,
    minutes,
    0,
    0
  ).getTime();
};

/**
 * Check whether an appointment date/time has already passed.
 */
export const isAppointmentPast = (appointmentDate, appointmentTime) => {
  const timestamp = getAppointmentTimestamp(appointmentDate, appointmentTime);
  return Number.isFinite(timestamp) && timestamp < Date.now();
};

/**
 * Return today's YYYY-MM-DD string in the user's local timezone.
 */
export const getLocalTodayString = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};

/**
 * Generate HH:mm time slots between workingHours.start and workingHours.end.
 */
export const generateTimeSlots = (
  workingHours = { start: "09:00", end: "17:00" },
  slotDuration = 30
) => {
  const start = workingHours?.start || "09:00";
  const end = workingHours?.end || "17:00";
  const step = Math.max(10, Math.min(120, Number(slotDuration) || 30));

  const [startH, startM] = start.split(":").map(Number);
  const [endH, endM] = end.split(":").map(Number);

  if (
    !Number.isFinite(startH) ||
    !Number.isFinite(startM) ||
    !Number.isFinite(endH) ||
    !Number.isFinite(endM)
  ) {
    return [];
  }

  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;
  const slots = [];

  for (let mins = startMinutes; mins < endMinutes; mins += step) {
    const h = String(Math.floor(mins / 60)).padStart(2, "0");
    const m = String(mins % 60).padStart(2, "0");
    slots.push(`${h}:${m}`);
  }

  return slots;
};

/**
 * Format 24-hour HH:mm into 12-hour display label (e.g. 14:30 -> 02:30 PM).
 */
export const formatTimeLabel = (timeStr = "") => {
  const [hours, minutes] = timeStr.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return timeStr;
  }
  const suffix = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;
  return `${String(displayHour).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${suffix}`;
};

/**
 * Check whether a YYYY-MM-DD + HH:mm slot is in the past or invalid.
 */
export const isSlotPastOrInvalid = (dateStr, timeStr) => {
  if (!dateStr || !timeStr) return true;
  const dt = new Date(`${dateStr}T${timeStr}:00`);
  return Number.isNaN(dt.getTime()) || dt.getTime() <= Date.now();
};
