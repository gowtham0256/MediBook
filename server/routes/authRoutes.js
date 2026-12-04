import express from "express";

import {
  registerUser,
  loginUser,
  getMyProfile,
  updateMyProfile,
  changePassword,
} from "../controllers/authController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: "Too many authentication attempts. Please try again later.",
});

// Public routes
router.post("/register", authRateLimiter, registerUser);
router.post("/login", authRateLimiter, loginUser);

// Protected profile routes
router.get("/me", authMiddleware, getMyProfile);
router.put("/me", authMiddleware, updateMyProfile);
router.put("/change-password", authMiddleware, changePassword);

export default router;
