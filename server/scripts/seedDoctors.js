import mongoose from "mongoose";
import "dotenv/config";
import Doctor from "../models/Doctor.js";

const SAMPLE_DOCTORS = [
  {
    name: "Dr. Ananya Sharma",
    specialty: "Cardiologist",
    qualification: "MBBS, MD, DM",
    experience: 12,
    fee: 800,
    location: "Apollo Medical Centre, Hyderabad",
    about:
      "Experienced cardiologist specializing in preventive heart care and cardiovascular health.",
    workingHours: { start: "09:00", end: "17:00" },
    slotDuration: 30,
  },
  {
    name: "Dr. Rahul Verma",
    specialty: "Dermatologist",
    qualification: "MBBS, MD Dermatology",
    experience: 9,
    fee: 600,
    location: "Care Clinic, Hyderabad",
    about:
      "Dermatologist focused on skin health, acne treatment, and general dermatological care.",
    workingHours: { start: "10:00", end: "18:00" },
    slotDuration: 30,
  },
  {
    name: "Dr. Priya Reddy",
    specialty: "Pediatrician",
    qualification: "MBBS, MD Pediatrics",
    experience: 10,
    fee: 700,
    location: "Little Stars Hospital, Hyderabad",
    about:
      "Pediatrician providing routine child health consultations and preventive care.",
    workingHours: { start: "09:30", end: "17:30" },
    slotDuration: 30,
  },
  {
    name: "Dr. Arjun Rao",
    specialty: "Orthopedic",
    qualification: "MBBS, MS Orthopedics",
    experience: 15,
    fee: 900,
    location: "City Health Hospital, Hyderabad",
    about:
      "Orthopedic specialist focusing on joint health, sports injuries, and musculoskeletal care.",
    workingHours: { start: "09:00", end: "18:00" },
    slotDuration: 30,
  },
  {
    name: "Dr. Sneha Kapoor",
    specialty: "General Physician",
    qualification: "MBBS, MD General Medicine",
    experience: 8,
    fee: 500,
    location: "Wellness Clinic, Hyderabad",
    about:
      "General physician providing primary care consultations and routine health assessments.",
    workingHours: { start: "09:30", end: "17:30" },
    slotDuration: 30,
  },
  {
    name: "Dr. Kiran Kumar",
    specialty: "Neurologist",
    qualification: "MBBS, MD, DM Neurology",
    experience: 11,
    fee: 1000,
    location: "Neuro Care Centre, Hyderabad",
    about:
      "Neurologist specializing in neurological assessments and ongoing neurological care.",
    workingHours: { start: "10:00", end: "17:00" },
    slotDuration: 30,
  },
];

try {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from your .env file.");
  }

  await mongoose.connect(process.env.MONGODB_URI);

  let inserted = 0;
  for (const doctor of SAMPLE_DOCTORS) {
    const existing = await Doctor.findOne({
      name: doctor.name,
      specialty: doctor.specialty,
    });

    if (!existing) {
      await Doctor.create(doctor);
      inserted += 1;
    }
  }

  console.log(`Seed complete. Inserted ${inserted} new doctor profile(s).`);
} catch (error) {
  console.error("Failed to seed doctors:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
