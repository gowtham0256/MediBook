import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import doctorRoutes from "./routes/doctorRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import appointmentRoutes from "./routes/appointmentRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import errorMiddleware from "./middleware/errorMiddleware.js";
import securityMiddleware from "./middleware/securityMiddleware.js";

dotenv.config();

const app = express();
app.set("trust proxy", 1);

const configuredOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((item) => item.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(securityMiddleware);

app.use(
  cors({
    origin: (origin, callback) => {
      const isLocalDev =
        !origin ||
        /^http:\/\/(localhost|127\.0\.0\.1):(4173|517[3-9])$/.test(origin);

      const isConfigured = origin && configuredOrigins.includes(origin);

      if (isLocalDev || isConfigured) {
        callback(null, true);
      } else {
        const corsError = new Error("Origin not allowed by CORS");
        corsError.status = 403;
        callback(corsError);
      }
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "1mb" }));

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Doctor Appointment Booking API is running!",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is healthy",
  });
});

app.use("/api/doctors", doctorRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/reviews", reviewRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  });
});

app.use(errorMiddleware);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();
