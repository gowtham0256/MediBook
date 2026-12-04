import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import Review from "../models/Review.js";

// POST /api/reviews - Patient submits a review for a completed appointment
export const createReview = async (req, res, next) => {
  try {
    const { appointmentId, rating, comment } = req.body;

    if (!appointmentId || !mongoose.isValidObjectId(appointmentId)) {
      return res.status(400).json({
        success: false,
        message: "Valid appointment ID is required.",
      });
    }

    const numericRating = Number(rating);
    if (
      !Number.isInteger(numericRating) ||
      numericRating < 1 ||
      numericRating > 5
    ) {
      return res.status(400).json({
        success: false,
        message: "Rating must be a whole number between 1 and 5.",
      });
    }

    if (comment && typeof comment !== "string") {
      return res.status(400).json({
        success: false,
        message: "Comment must be text.",
      });
    }

    if (comment && comment.trim().length > 500) {
      return res.status(400).json({
        success: false,
        message: "Comment cannot exceed 500 characters.",
      });
    }

    const appointment = await Appointment.findOne({
      _id: appointmentId,
      patient: req.user.userId,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (appointment.status !== "completed") {
      return res.status(400).json({
        success: false,
        message: "Only completed appointments can be reviewed.",
      });
    }

    const existing = await Review.findOne({ appointment: appointment._id });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "You have already reviewed this appointment.",
      });
    }

    const review = await Review.create({
      patient: req.user.userId,
      doctor: appointment.doctor,
      appointment: appointment._id,
      rating: numericRating,
      comment: comment?.trim() || "",
    });

    const stats = await Review.aggregate([
      { $match: { doctor: appointment.doctor } },
      {
        $group: {
          _id: "$doctor",
          avgRating: { $avg: "$rating" },
          totalReviews: { $sum: 1 },
        },
      },
    ]);

    if (stats.length > 0) {
      await Doctor.findByIdAndUpdate(appointment.doctor, {
        rating: Math.round(stats[0].avgRating * 10) / 10,
        reviews: stats[0].totalReviews,
      });
    }

    const populatedReview = await Review.findById(review._id).populate(
      "patient",
      "name"
    );

    return res.status(201).json({
      success: true,
      message: "Review submitted successfully.",
      review: populatedReview,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You have already reviewed this appointment.",
      });
    }
    return next(error);
  }
};

// GET /api/reviews/doctor/:doctorId - Public list of reviews for a doctor
export const getDoctorReviews = async (req, res, next) => {
  try {
    const { doctorId } = req.params;

    if (!mongoose.isValidObjectId(doctorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID.",
      });
    }

    const reviews = await Review.find({ doctor: doctorId })
      .populate("patient", "name")
      .sort({ createdAt: -1 })
      .limit(50);

    return res.status(200).json({
      success: true,
      count: reviews.length,
      reviews,
    });
  } catch (error) {
    return next(error);
  }
};
