
import mongoose from "mongoose";

const doctorSchema = new mongoose.Schema(
  {
    // Link this doctor profile to its authenticated User account.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: undefined,
      unique: true,
      sparse: true,
    },

    name: {
      type: String,
      required: [true, "Doctor name is required"],
      trim: true,
    },

    specialty: {
      type: String,
      required: [true, "Specialty is required"],
      trim: true,
    },

    qualification: {
      type: String,
      required: [true, "Qualification is required"],
      trim: true,
    },

    experience: {
      type: Number,
      required: true,
      min: 0,
    },

    fee: {
      type: Number,
      required: true,
      min: 0,
    },

    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    reviews: {
      type: Number,
      default: 0,
      min: 0,
    },

    location: {
      type: String,
      required: true,
      trim: true,
    },

    about: {
      type: String,
      default: "",
      trim: true,
    },

    profileImage: {
      type: String,
      default: "",
    },

    workingHours: {
      start: {
        type: String,
        default: "09:00",
        match: /^([01]\d|2[0-3]):[0-5]\d$/,
      },
      end: {
        type: String,
        default: "17:00",
        match: /^([01]\d|2[0-3]):[0-5]\d$/,
      },
    },

    slotDuration: {
      type: Number,
      default: 30,
      min: 10,
      max: 120,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const Doctor = mongoose.model("Doctor", doctorSchema);

export default Doctor;
