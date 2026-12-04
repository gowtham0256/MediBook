import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeDate,
  parsePagination,
  validateAppointmentStatusTransition,
  validateFutureSlot,
} from "../server/utils/appointmentHelpers.js";
import {
  formatAppointmentDate,
  formatTimeLabel,
  generateTimeSlots,
  getAppointmentTimestamp,
} from "../src/utils/date.js";

test("normalizeDate accepts valid YYYY-MM-DD and rejects impossible calendar dates", () => {
  const valid = normalizeDate("2027-02-28");
  assert.ok(valid instanceof Date);
  assert.equal(valid.toISOString(), "2027-02-28T00:00:00.000Z");

  assert.equal(normalizeDate("2027-02-30"), null);
  assert.equal(normalizeDate("2027/02/28"), null);
  assert.equal(normalizeDate(""), null);
});

test("validateFutureSlot rejects past slots and malformed times", () => {
  const past = validateFutureSlot("2020-01-01", "10:00");
  assert.equal(past.error, "Appointment must be in the future.");

  const badTime = validateFutureSlot("2030-05-10", "25:99");
  assert.equal(badTime.error, "Appointment time must use HH:mm format.");

  const future = validateFutureSlot("2099-05-10", "14:30");
  assert.equal(future.error, undefined);
  assert.equal(future.parsedDate.toISOString(), "2099-05-10T00:00:00.000Z");
});

test("validateAppointmentStatusTransition enforces terminal states and future completion", () => {
  const futureAppointment = {
    status: "confirmed",
    appointmentDate: new Date("2099-01-01T00:00:00.000Z"),
    appointmentTime: "10:00",
  };
  assert.equal(
    validateAppointmentStatusTransition(futureAppointment, "completed"),
    "Future appointments cannot be marked as completed."
  );

  const pastAppointment = {
    status: "confirmed",
    appointmentDate: new Date("2020-01-01T00:00:00.000Z"),
    appointmentTime: "10:00",
  };
  assert.equal(
    validateAppointmentStatusTransition(pastAppointment, "completed"),
    null
  );

  const cancelledAppointment = {
    status: "cancelled",
    appointmentDate: new Date("2020-01-01T00:00:00.000Z"),
    appointmentTime: "10:00",
  };
  assert.equal(
    validateAppointmentStatusTransition(cancelledAppointment, "confirmed"),
    "This appointment can no longer be updated."
  );
});

test("parsePagination parses optional page and limit safely", () => {
  assert.deepEqual(parsePagination({}), { enabled: false });
  assert.deepEqual(parsePagination({ page: "2", limit: "15" }), {
    enabled: true,
    page: 2,
    limit: 15,
    skip: 15,
  });
  assert.deepEqual(parsePagination({ page: "-1", limit: "500" }), {
    enabled: true,
    page: 1,
    limit: 100,
    skip: 0,
  });
});

test("frontend date & slot utilities handle UTC dates and time slots cleanly", () => {
  const formatted = formatAppointmentDate("2027-03-15T00:00:00.000Z");
  assert.match(formatted, /15/);
  assert.match(formatted, /2027/);
  assert.equal(formatAppointmentDate("not-a-date"), "Date unavailable");

  const slots = generateTimeSlots({ start: "09:00", end: "11:00" }, 30);
  assert.deepEqual(slots, ["09:00", "09:30", "10:00", "10:30"]);

  assert.equal(formatTimeLabel("14:30"), "02:30 PM");
  assert.equal(formatTimeLabel("00:15"), "12:15 AM");

  const ts = getAppointmentTimestamp("2027-03-15T00:00:00.000Z", "14:30");
  const expected = new Date(2027, 2, 15, 14, 30, 0, 0).getTime();
  assert.equal(ts, expected);
});
