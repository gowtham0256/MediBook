import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import {
  createReview,
  getDoctorReviews,
} from "../controllers/reviewController.js";

const router = express.Router();

router.get("/doctor/:doctorId", getDoctorReviews);
router.post("/", authMiddleware, roleMiddleware("patient"), createReview);

export default router;
