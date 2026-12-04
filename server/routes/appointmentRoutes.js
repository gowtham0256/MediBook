import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

import {
  createAppointment,
  getMyAppointments,
  rescheduleAppointment,
  cancelAppointment,
  getDoctorAppointments,
  updateAppointmentStatus,
} from "../controllers/appointmentController.js";

const router = express.Router();

router.use(authMiddleware);

// Patient appointment routes
router.post("/", roleMiddleware("patient"), createAppointment);
router.get("/my", roleMiddleware("patient"), getMyAppointments);
router.patch("/:id/reschedule", roleMiddleware("patient"), rescheduleAppointment);
router.patch("/:id/cancel", roleMiddleware("patient"), cancelAppointment);

// Doctor appointment routes
router.get(
  "/doctor/my",
  roleMiddleware("doctor"),
  getDoctorAppointments
);

router.patch(
  "/:id/status",
  roleMiddleware("doctor"),
  updateAppointmentStatus
);

export default router;
