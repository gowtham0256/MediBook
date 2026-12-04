import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

import {
  getAllDoctors,
  createDoctorAccount,
  getAllAppointments,
  updateAppointmentStatusByAdmin,
  getAllPatients,
  getPatientAppointments,
} from "../controllers/adminController.js";

const router = express.Router();

router.use(authMiddleware);
router.use(roleMiddleware("admin"));

router.get("/doctors", getAllDoctors);
router.post("/doctors/:id/account", createDoctorAccount);
router.get("/appointments", getAllAppointments);
router.patch("/appointments/:id/status", updateAppointmentStatusByAdmin);
router.get("/patients", getAllPatients);
router.get("/patients/:id/appointments", getPatientAppointments);

export default router;
