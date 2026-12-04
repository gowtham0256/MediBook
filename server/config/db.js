import dns from "node:dns";
import mongoose from "mongoose";

const connectDB = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from .env");
  }

  const options = {
    serverSelectionTimeoutMS: 10000,
  };

  let connection;
  try {
    connection = await mongoose.connect(process.env.MONGODB_URI, options);
  } catch (error) {
    const isSrvLookupFailure =
      process.env.MONGODB_URI.startsWith("mongodb+srv://") &&
      (error.syscall === "querySrv" ||
        /querySrv/i.test(error.message || ""));

    if (!isSrvLookupFailure) {
      throw error;
    }

    // Retry using public DNS servers when the local resolver blocks SRV lookups
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
    connection = await mongoose.connect(process.env.MONGODB_URI, options);
  }

  console.log(
    `MongoDB connected: ${connection.connection.host}`
  );
};

export default connectDB;
