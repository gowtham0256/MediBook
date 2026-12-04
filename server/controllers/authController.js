
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";

// Register a new patient or doctor
export const registerUser = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      role = "patient",
      specialty,
      qualification,
      experience,
      fee,
      location,
      about,
    } = req.body;

    if (!["patient", "doctor"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Account type must be patient or doctor",
      });
    }

    if (!name?.trim() || !email?.trim() || !password?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and password are required",
      });
    }

    if (name.trim().length < 2 || name.trim().length > 60) {
      return res.status(400).json({
        success: false,
        message: "Name must contain between 2 and 60 characters",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters",
      });
    }

    let doctorProfileData = null;
    if (role === "doctor") {
      if (
        !specialty?.trim() ||
        !qualification?.trim() ||
        !location?.trim()
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Specialty, qualification, and clinic location are required for doctor registration",
        });
      }

      const expNum = Number(experience);
      const feeNum = Number(fee);

      if (
        experience === undefined ||
        experience === "" ||
        !Number.isFinite(expNum) ||
        expNum < 0 ||
        fee === undefined ||
        fee === "" ||
        !Number.isFinite(feeNum) ||
        feeNum < 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Valid non-negative experience and consultation fee are required for doctor registration",
        });
      }

      doctorProfileData = {
        name: name.trim(),
        specialty: specialty.trim(),
        qualification: qualification.trim(),
        experience: expNum,
        fee: feeNum,
        location: location.trim(),
        about: typeof about === "string" ? about.trim() : "",
      };
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Authentication configuration is missing",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role,
    });

    if (role === "doctor" && doctorProfileData) {
      try {
        await Doctor.create({
          ...doctorProfileData,
          user: user._id,
        });
      } catch (doctorError) {
        await User.deleteOne({ _id: user._id });
        throw doctorError;
      }
    }

    const token = jwt.sign(
      {
        userId: user._id.toString(),
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    next(error);
  }
};

// Log in an existing user
export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email?.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Authentication configuration is missing",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      {
        userId: user._id.toString(),
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get the logged-in user's current profile
export const getMyProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userId).select(
      "name email role createdAt"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Update the logged-in user's name
export const updateMyProfile = async (req, res, next) => {
  try {
    const name =
      typeof req.body.name === "string" ? req.body.name.trim() : "";

    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Name must contain between 2 and 60 characters",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user.userId,
      { $set: { name } },
      {
        new: true,
        runValidators: true,
        select: "name email role createdAt",
      }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Change the logged-in user's password
export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required.",
      });
    }

    if (
      typeof newPassword !== "string" ||
      !newPassword.trim() ||
      newPassword.length < 8
    ) {
      return res.status(400).json({
        success: false,
        message: "New password must contain at least 8 non-empty characters.",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from your current password.",
      });
    }

    const user = await User.findById(req.user.userId).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password updated successfully.",
    });
  } catch (error) {
    return next(error);
  }
};
