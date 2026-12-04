import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import Review from "../models/Review.js";
import {
  validateAppointmentStatusTransition,
  validateFutureSlot,
} from "../utils/appointmentHelpers.js";

const checkSlotConflicts = async ({
  doctorId,
  patientId,
  parsedDate,
  appointmentTime,
  excludeAppointmentId,
}) => {
  const baseFilter = {
    appointmentDate: parsedDate,
    appointmentTime,
    status: { $in: ["pending", "confirmed"] },
    ...(excludeAppointmentId && { _id: { $ne: excludeAppointmentId } }),
  };

  const [doctorConflict, patientConflict] = await Promise.all([
    Appointment.findOne({ ...baseFilter, doctor: doctorId }),
    Appointment.findOne({ ...baseFilter, patient: patientId }),
  ]);

  if (doctorConflict) {
    return "This appointment slot is already booked.";
  }

  if (patientConflict) {
    return "You already have another appointment booked at this date and time.";
  }

  return null;
};

const getDuplicateKeyMessage = (error) => {
  if (error?.keyPattern?.patient) {
    return "You already have another appointment booked at this date and time.";
  }
  return "This appointment slot is already booked.";
};

// Book a new appointment
export const createAppointment = async (req, res, next) => {
  try {
    const { doctor, appointmentDate, appointmentTime, reason } = req.body;

    if (!doctor) {
      return res.status(400).json({
        success: false,
        message: "Doctor, appointment date, and time are required.",
      });
    }

    if (!mongoose.isValidObjectId(doctor)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID.",
      });
    }

    const { parsedDate, error: slotError } = validateFutureSlot(
      appointmentDate,
      appointmentTime
    );

    if (slotError) {
      return res.status(400).json({
        success: false,
        message: slotError,
      });
    }

    if (reason && typeof reason !== "string") {
      return res.status(400).json({
        success: false,
        message: "Reason must be text.",
      });
    }

    if (reason && reason.trim().length > 500) {
      return res.status(400).json({
        success: false,
        message: "Reason cannot exceed 500 characters.",
      });
    }

    const doctorExists = await Doctor.findOne({
      _id: doctor,
      isActive: true,
    });

    if (!doctorExists) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found or unavailable.",
      });
    }

    const conflictMessage = await checkSlotConflicts({
      doctorId: doctor,
      patientId: req.user.userId,
      parsedDate,
      appointmentTime,
    });

    if (conflictMessage) {
      return res.status(409).json({
        success: false,
        message: conflictMessage,
      });
    }

    const appointment = await Appointment.create({
      patient: req.user.userId,
      doctor,
      appointmentDate: parsedDate,
      appointmentTime,
      reason: reason?.trim() || "",
    });

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully.",
      appointment,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: getDuplicateKeyMessage(error),
      });
    }

    return next(error);
  }
};

// Get appointments for the logged-in patient
export const getMyAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find({
      patient: req.user.userId,
    })
      .populate(
        "doctor",
        "name specialty qualification fee location workingHours slotDuration"
      )
      .sort({ appointmentDate: 1, appointmentTime: 1 })
      .lean();

    const appointmentIds = appointments.map((item) => item._id);
    const reviews = await Review.find({
      appointment: { $in: appointmentIds },
    })
      .select("appointment rating")
      .lean();

    const reviewMap = new Map(
      reviews.map((item) => [item.appointment.toString(), item.rating])
    );

    const enriched = appointments.map((item) => ({
      ...item,
      hasReview: reviewMap.has(item._id.toString()),
      reviewRating: reviewMap.get(item._id.toString()) ?? null,
    }));

    return res.status(200).json({
      success: true,
      count: enriched.length,
      appointments: enriched,
    });
  } catch (error) {
    return next(error);
  }
};

// Reschedule an appointment owned by the logged-in patient
export const rescheduleAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { appointmentDate, appointmentTime } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    const { parsedDate, error: slotError } = validateFutureSlot(
      appointmentDate,
      appointmentTime
    );

    if (slotError) {
      return res.status(400).json({
        success: false,
        message: slotError,
      });
    }

    const appointment = await Appointment.findOne({
      _id: id,
      patient: req.user.userId,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (["cancelled", "completed"].includes(appointment.status)) {
      return res.status(400).json({
        success: false,
        message: "Cancelled or completed appointments cannot be rescheduled.",
      });
    }

    const doctorActive = await Doctor.exists({
      _id: appointment.doctor,
      isActive: true,
    });

    if (!doctorActive) {
      return res.status(400).json({
        success: false,
        message: "Doctor is currently unavailable for rescheduling.",
      });
    }

    const conflictMessage = await checkSlotConflicts({
      doctorId: appointment.doctor,
      patientId: req.user.userId,
      parsedDate,
      appointmentTime,
      excludeAppointmentId: appointment._id,
    });

    if (conflictMessage) {
      return res.status(409).json({
        success: false,
        message: conflictMessage,
      });
    }

    appointment.appointmentDate = parsedDate;
    appointment.appointmentTime = appointmentTime;
    appointment.status = "pending";
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: "Appointment rescheduled successfully.",
      appointment,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: getDuplicateKeyMessage(error),
      });
    }

    return next(error);
  }
};

// Cancel an appointment owned by the logged-in patient
export const cancelAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    const appointment = await Appointment.findOne({
      _id: id,
      patient: req.user.userId,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (appointment.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Appointment is already cancelled.",
      });
    }

    if (appointment.status === "completed") {
      return res.status(400).json({
        success: false,
        message: "Completed appointments cannot be cancelled.",
      });
    }

    appointment.status = "cancelled";
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully.",
      appointment,
    });
  } catch (error) {
    return next(error);
  }
};

// Get appointments assigned to the logged-in doctor
export const getDoctorAppointments = async (req, res, next) => {
  try {
    if (req.user.role !== "doctor") {
      return res.status(403).json({
        success: false,
        message: "Only doctors can view doctor appointments.",
      });
    }

    const doctor = await Doctor.findOne({
      user: req.user.userId,
      isActive: true,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "No active doctor profile is linked to this account.",
      });
    }

    const appointments = await Appointment.find({
      doctor: doctor._id,
    })
      .populate("patient", "name email")
      .populate("doctor", "name specialty qualification")
      .sort({ appointmentDate: 1, appointmentTime: 1 });

    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    return next(error);
  }
};

// Update an appointment's status by the assigned doctor
export const updateAppointmentStatus = async (req, res, next) => {
  try {
    if (req.user.role !== "doctor") {
      return res.status(403).json({
        success: false,
        message: "Only doctors can update appointment status.",
      });
    }

    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    const doctor = await Doctor.findOne({
      user: req.user.userId,
      isActive: true,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "No active doctor profile is linked to this account.",
      });
    }

    const appointment = await Appointment.findOne({
      _id: id,
      doctor: doctor._id,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found for this doctor.",
      });
    }

    const transitionError = validateAppointmentStatusTransition(
      appointment,
      status
    );

    if (transitionError) {
      return res.status(400).json({
        success: false,
        message: transitionError,
      });
    }

    appointment.status = status;
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: "Appointment status updated successfully.",
      appointment,
    });
  } catch (error) {
    return next(error);
  }
};
