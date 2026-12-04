export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Normalize a YYYY-MM-DD date string to midnight UTC, or return null if invalid.
 */
export const normalizeDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }

  return date;
};

/**
 * Validate appointmentDate, appointmentTime, and verify the slot is in the future.
 */
export const validateFutureSlot = (appointmentDate, appointmentTime) => {
  if (!appointmentDate || !appointmentTime) {
    return { error: "Appointment date and time are required." };
  }

  if (!TIME_PATTERN.test(appointmentTime)) {
    return { error: "Appointment time must use HH:mm format." };
  }

  const parsedDate = normalizeDate(appointmentDate);
  if (!parsedDate) {
    return { error: "Invalid appointment date." };
  }

  const [year, month, day] = appointmentDate.split("-").map(Number);
  const [hours, minutes] = appointmentTime.split(":").map(Number);
  const appointmentDateTime = new Date(year, month - 1, day, hours, minutes);

  if (appointmentDateTime.getTime() <= Date.now()) {
    return { error: "Appointment must be in the future." };
  }

  return { parsedDate };
};

/**
 * Validate whether an appointment can transition to a target status.
 */
export const validateAppointmentStatusTransition = (appointment, nextStatus) => {
  if (!["confirmed", "cancelled", "completed"].includes(nextStatus)) {
    return "Invalid appointment status.";
  }

  if (["cancelled", "completed"].includes(appointment.status)) {
    return "This appointment can no longer be updated.";
  }

  if (nextStatus === "completed") {
    const [hours, minutes] = (appointment.appointmentTime || "00:00")
      .split(":")
      .map(Number);
    const scheduledAt = new Date(
      appointment.appointmentDate.getUTCFullYear(),
      appointment.appointmentDate.getUTCMonth(),
      appointment.appointmentDate.getUTCDate(),
      hours,
      minutes
    );

    if (scheduledAt.getTime() > Date.now()) {
      return "Future appointments cannot be marked as completed.";
    }
  }

  return null;
};

/**
 * Parse optional page/limit pagination parameters.
 */
export const parsePagination = (query) => {
  const hasPagination =
    query.page !== undefined || query.limit !== undefined;

  if (!hasPagination) {
    return { enabled: false };
  }

  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(query.limit, 10) || 20)
  );

  return {
    enabled: true,
    page,
    limit,
    skip: (page - 1) * limit,
  };
};
