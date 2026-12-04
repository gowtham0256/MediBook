import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import {
  normalizeDate,
  parsePagination,
  TIME_PATTERN,
} from "../utils/appointmentHelpers.js";

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const allowedFields = [
  "name",
  "specialty",
  "qualification",
  "experience",
  "fee",
  "rating",
  "reviews",
  "location",
  "about",
  "profileImage",
  "workingHours",
  "slotDuration",
];

const selfEditableFields = [
  "specialty",
  "qualification",
  "experience",
  "fee",
  "location",
  "about",
  "profileImage",
  "workingHours",
  "slotDuration",
];

const validateScheduleFields = (body, errors) => {
  if (body.workingHours !== undefined) {
    const { start, end } = body.workingHours || {};
    if (
      typeof body.workingHours !== "object" ||
      !TIME_PATTERN.test(start || "") ||
      !TIME_PATTERN.test(end || "") ||
      start >= end
    ) {
      errors.push("workingHours must have valid HH:mm start and end times with start < end");
    }
  }

  if (
    body.slotDuration !== undefined &&
    (!Number.isInteger(body.slotDuration) ||
      body.slotDuration < 10 ||
      body.slotDuration > 120)
  ) {
    errors.push("slotDuration must be an integer between 10 and 120 minutes");
  }
};

const validateDoctorBody = (body) => {
  const errors = [];

  for (const field of [
    "name",
    "specialty",
    "qualification",
    "location",
  ]) {
    if (
      typeof body[field] !== "string" ||
      !body[field].trim()
    ) {
      errors.push(`${field} is required`);
    }
  }

  for (const field of ["experience", "fee"]) {
    if (
      body[field] === undefined ||
      body[field] === "" ||
      !Number.isFinite(body[field]) ||
      body[field] < 0
    ) {
      errors.push(`${field} must be a non-negative number`);
    }
  }

  if (
    body.rating !== undefined &&
    (!Number.isFinite(body.rating) ||
      body.rating < 0 ||
      body.rating > 5)
  ) {
    errors.push("rating must be between 0 and 5");
  }

  if (
    body.reviews !== undefined &&
    (!Number.isInteger(body.reviews) || body.reviews < 0)
  ) {
    errors.push("reviews must be a non-negative integer");
  }

  validateScheduleFields(body, errors);

  return errors;
};

// GET /api/doctors
export const getDoctors = async (req, res, next) => {
  try {
    const { search, specialty, maxFee } = req.query;
    const filter = { isActive: true };

    if (specialty && specialty !== "All Specialties") {
      filter.specialty = {
        $regex: `^${escapeRegex(specialty.trim())}$`,
        $options: "i",
      };
    }

    if (maxFee !== undefined) {
      const fee = Number(maxFee);

      if (!Number.isFinite(fee) || fee < 0) {
        return res.status(400).json({
          success: false,
          message: "maxFee must be a non-negative number",
        });
      }

      filter.fee = { $lte: fee };
    }

    if (search?.trim()) {
      const term = {
        $regex: escapeRegex(search.trim()),
        $options: "i",
      };

      filter.$or = [
        { name: term },
        { specialty: term },
        { location: term },
      ];
    }

    const pagination = parsePagination(req.query);
    let query = Doctor.find(filter).sort({ createdAt: -1 });
    let total;

    if (pagination.enabled) {
      total = await Doctor.countDocuments(filter);
      query = query.skip(pagination.skip).limit(pagination.limit);
    }

    const doctors = await query;

    res.json({
      success: true,
      count: doctors.length,
      data: doctors,
      ...(pagination.enabled && {
        pagination: {
          page: pagination.page,
          limit: pagination.limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
        },
      }),
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/doctors/me
export const getMyDoctorProfile = async (req, res, next) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user.userId });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "No doctor profile is linked to this account.",
      });
    }

    return res.json({ success: true, data: doctor });
  } catch (error) {
    return next(error);
  }
};

// PUT /api/doctors/me
export const updateMyDoctorProfile = async (req, res, next) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user.userId });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "No doctor profile is linked to this account.",
      });
    }

    const errors = [];
    const updates = {};

    for (const field of selfEditableFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    for (const field of ["specialty", "qualification", "location"]) {
      if (
        updates[field] !== undefined &&
        (typeof updates[field] !== "string" || !updates[field].trim())
      ) {
        errors.push(`${field} cannot be empty`);
      }
    }

    for (const field of ["experience", "fee"]) {
      if (
        updates[field] !== undefined &&
        (!Number.isFinite(updates[field]) || updates[field] < 0)
      ) {
        errors.push(`${field} must be a non-negative number`);
      }
    }

    validateScheduleFields(updates, errors);

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0],
        errors,
      });
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields supplied",
      });
    }

    const updated = await Doctor.findByIdAndUpdate(
      doctor._id,
      updates,
      { new: true, runValidators: true }
    );

    return res.json({
      success: true,
      message: "Doctor profile updated successfully",
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/doctors/:id/booked-slots?date=YYYY-MM-DD
export const getDoctorBookedSlots = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID",
      });
    }

    const parsedDate = normalizeDate(req.query.date);
    if (!parsedDate) {
      return res.status(400).json({
        success: false,
        message: "Valid date (YYYY-MM-DD) is required",
      });
    }

    const doctor = await Doctor.findOne({
      _id: req.params.id,
      isActive: true,
    }).select("workingHours slotDuration");

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    const appointments = await Appointment.find({
      doctor: doctor._id,
      appointmentDate: parsedDate,
      status: { $in: ["pending", "confirmed"] },
    }).select("appointmentTime -_id");

    return res.json({
      success: true,
      date: req.query.date,
      bookedSlots: appointments.map((item) => item.appointmentTime),
      workingHours: doctor.workingHours || { start: "09:00", end: "17:00" },
      slotDuration: doctor.slotDuration || 30,
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/doctors/:id
export const getDoctorById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID",
      });
    }

    const doctor = await Doctor.findOne({
      _id: req.params.id,
      isActive: true,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    res.json({ success: true, data: doctor });
  } catch (error) {
    next(error);
  }
};

// POST /api/doctors
export const createDoctor = async (req, res, next) => {
  try {
    const errors = validateDoctorBody(req.body);

    if (errors.length) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor data",
        errors,
      });
    }

    const payload = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        payload[field] = req.body[field];
      }
    }

    const doctor = await Doctor.create(payload);

    res.status(201).json({
      success: true,
      message: "Doctor created successfully",
      data: doctor,
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/doctors/:id
export const updateDoctor = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID",
      });
    }

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (req.body.isActive !== undefined) {
      if (typeof req.body.isActive !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isActive must be true or false",
        });
      }

      updates.isActive = req.body.isActive;
    }

    const scheduleErrors = [];
    validateScheduleFields(updates, scheduleErrors);
    if (scheduleErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: scheduleErrors[0],
        errors: scheduleErrors,
      });
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields supplied",
      });
    }

    const doctor = await Doctor.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    res.json({
      success: true,
      message: "Doctor updated successfully",
      data: doctor,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/doctors/:id
export const deleteDoctor = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID",
      });
    }

    const doctor = await Doctor.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    res.json({
      success: true,
      message: "Doctor deactivated successfully",
    });
  } catch (error) {
    next(error);
  }
};
