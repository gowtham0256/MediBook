import express from "express";
import {
  getDoctors,
  getMyDoctorProfile,
  updateMyDoctorProfile,
  getDoctorBookedSlots,
  getDoctorById,
  createDoctor,
  updateDoctor,
  deleteDoctor,
} from "../controllers/doctorController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

// Authenticated doctor self-profile routes (declared before /:id)
router.get(
  "/me",
  authMiddleware,
  roleMiddleware("doctor"),
  getMyDoctorProfile
);
router.put(
  "/me",
  authMiddleware,
  roleMiddleware("doctor"),
  updateMyDoctorProfile
);

// Public routes for patients browsing doctors and slot availability
router.get("/", getDoctors);
router.get("/:id/booked-slots", getDoctorBookedSlots);
router.get("/:id", getDoctorById);

// Only admins can manage doctor profiles
router.post(
  "/",
  authMiddleware,
  roleMiddleware("admin"),
  createDoctor
);

router.put(
  "/:id",
  authMiddleware,
  roleMiddleware("admin"),
  updateDoctor
);

router.delete(
  "/:id",
  authMiddleware,
  roleMiddleware("admin"),
  deleteDoctor
);

export default router;
