import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";
import {
  parsePagination,
  validateAppointmentStatusTransition,
} from "../utils/appointmentHelpers.js";

// Get all doctors (active and inactive) with optional linked login user info
export const getAllDoctors = async (req, res, next) => {
  try {
    const doctors = await Doctor.find()
      .populate("user", "name email role")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: doctors.length,
      doctors,
    });
  } catch (error) {
    next(error);
  }
};

// Create and link a login account for an existing doctor profile
export const createDoctorAccount = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { email, password } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID.",
      });
    }

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    if (
      typeof password !== "string" ||
      !password.trim() ||
      password.length < 8
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 non-empty characters.",
      });
    }

    const doctor = await Doctor.findById(id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    if (doctor.user) {
      return res.status(409).json({
        success: false,
        message: "This doctor already has a linked login account.",
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: doctor.name,
      email: normalizedEmail,
      password: passwordHash,
      role: "doctor",
    });

    try {
      doctor.user = user._id;
      await doctor.save();
    } catch (saveError) {
      await User.deleteOne({ _id: user._id });
      throw saveError;
    }

    return res.status(201).json({
      success: true,
      message: "Doctor login account created and linked.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email or doctor link already exists.",
      });
    }
    return next(error);
  }
};

// Get all appointments for the admin dashboard (supports optional pagination)
export const getAllAppointments = async (req, res, next) => {
  try {
    const pagination = parsePagination(req.query);
    let query = Appointment.find()
      .populate("patient", "name email")
      .populate(
        "doctor",
        "name specialty qualification location fee"
      )
      .sort({ createdAt: -1 });

    let total;
    if (pagination.enabled) {
      total = await Appointment.countDocuments();
      query = query.skip(pagination.skip).limit(pagination.limit);
    }

    const appointments = await query;

    return res.status(200).json({
      success: true,
      count: appointments.length,
      appointments,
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

// Update an appointment status as an admin
export const updateAppointmentStatusByAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    const appointment = await Appointment.findById(id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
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

// Get all registered patients (supports optional pagination)
export const getAllPatients = async (req, res, next) => {
  try {
    const pagination = parsePagination(req.query);
    const filter = { role: "patient" };
    let query = User.find(filter)
      .select("name email createdAt")
      .sort({ createdAt: -1 })
      .lean();

    let total;
    if (pagination.enabled) {
      total = await User.countDocuments(filter);
      query = query.skip(pagination.skip).limit(pagination.limit);
    }

    const patients = await query;
    const patientIds = patients.map((patient) => patient._id);

    const appointmentCounts = await Appointment.aggregate([
      {
        $match: {
          patient: { $in: patientIds },
        },
      },
      {
        $group: {
          _id: "$patient",
          count: { $sum: 1 },
        },
      },
    ]);

    const countMap = new Map(
      appointmentCounts.map((item) => [
        item._id.toString(),
        item.count,
      ])
    );

    const result = patients.map((patient) => ({
      ...patient,
      appointmentCount: countMap.get(patient._id.toString()) || 0,
    }));

    return res.status(200).json({
      success: true,
      count: result.length,
      patients: result,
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

// Get appointment history for one patient
export const getPatientAppointments = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid patient ID.",
      });
    }

    const patient = await User.findOne({
      _id: id,
      role: "patient",
    }).select("name email");

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient not found.",
      });
    }

    const appointments = await Appointment.find({
      patient: patient._id,
    })
      .populate("doctor", "name specialty location fee")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      patient,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    next(error);
  }
};
