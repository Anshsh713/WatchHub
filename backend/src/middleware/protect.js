const jwt = require("jsonwebtoken");
const WatchHub_User = require("../models/auth/watchHubUserModel");

exports.protect = async (req, res, next) => {
  try {
    let token;

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        message: "Not authorized, no token",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await WatchHub_User.findById(decoded.id).select(
      "-User_Password",
    );

    if (!user) {
      return res.status(401).json({
        message: "User not found",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("AUTH ERROR:", error);
    return res.status(401).json({
      message: "Not authorized",
    });
  }
};

exports.optionalProtect = async (req, res, next) => {
  try {
    let token;

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await WatchHub_User.findById(decoded.id).select(
        "-User_Password",
      );
      if (user) {
        req.user = user;
      }
    }
    next();
  } catch (error) {
    // If the token is invalid or expired, do not fail. Just proceed as a guest.
    next();
  }
};
