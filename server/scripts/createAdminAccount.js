
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import "dotenv/config";

import User from "../models/User.js";

const rl = readline.createInterface({ input, output });

try {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from your .env file.");
  }

  const name = (
    await rl.question("Enter admin name: ")
  ).trim();

  const email = (
    await rl.question("Enter admin email: ")
  ).trim().toLowerCase();

  const password = await rl.question(
    "Enter admin password (minimum 8 characters): "
  );

  if (!name || name.length < 2 || name.length > 60) {
    throw new Error("Name must contain 2–60 characters.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }

  if (password.length < 8) {
    throw new Error("Password must contain at least 8 characters.");
  }

  await mongoose.connect(process.env.MONGODB_URI);

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new Error(
      "This email already exists. No accounts were changed."
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await User.create({
    name,
    email,
    password: passwordHash,
    role: "admin",
  });

  console.log("\nAdmin account created successfully.");
  console.log("Email:", admin.email);
  console.log("Role:", admin.role);
  console.log("Keep your password private.");
} catch (error) {
  console.error("\nCould not create admin account:", error.message);
  process.exitCode = 1;
} finally {
  rl.close();
  await mongoose.disconnect().catch(() => {});
}
