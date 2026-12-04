
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import "dotenv/config";

import User from "../models/User.js";
import Doctor from "../models/Doctor.js";

const DOCTOR_EMAIL = "doctor@example.com";
const DOCTOR_NAME = "Dr. Priya Sharma";
const DOCTOR_ID = "6ac8f7752a7588e32b098d56";

const rl = readline.createInterface({ input, output });

try {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGO_URI is missing from your .env file.");
  }

  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from your .env file.");
  }

  const password = await rl.question(
    "Enter a new password for doctor@example.com (minimum 8 characters): "
  );

  if (password.length < 8) {
    throw new Error("Password must contain at least 8 characters.");
  }

  await mongoose.connect(process.env.MONGODB_URI);

  const existingUser = await User.findOne({
    email: DOCTOR_EMAIL,
  });

  if (existingUser) {
    throw new Error(
      "This email already exists. No accounts were changed."
    );
  }

  const doctor = await Doctor.findById(DOCTOR_ID);

  if (!doctor) {
    throw new Error("The existing doctor profile was not found.");
  }

  if (doctor.name !== DOCTOR_NAME) {
    throw new Error("The doctor ID does not match the expected profile.");
  }

  if (doctor.user) {
    throw new Error(
      "This doctor profile is already linked to a user account."
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await User.create({
    name: DOCTOR_NAME,
    email: DOCTOR_EMAIL,
    password: passwordHash,
    role: "doctor",
  });

  try {
    doctor.user = user._id;
    await doctor.save();
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }

  console.log("\nDoctor account created and linked successfully.");
  console.log("Email:", DOCTOR_EMAIL);
  console.log("Role:", user.role);
  console.log("Doctor profile:", doctor.name);
  console.log("Keep your password private.");
} catch (error) {
  console.error("\nCould not create doctor account:", error.message);
  process.exitCode = 1;
} finally {
  rl.close();
  await mongoose.disconnect().catch(() => {});
}
