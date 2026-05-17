export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(error, _req, res, next) {
  void next;
  let statusCode = error.statusCode || 500;
  let message = error.message || "Internal server error";
  let errors = error.errors || null;

  if (error.name === "ValidationError") {
    statusCode = 400;
    message = "Validation failed";
    errors = Object.values(error.errors).map((item) => item.message);
  }

  if (error.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${error.path}`;
  }

  if (error.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(error.keyPattern || {});
    message = `Duplicate value for ${duplicateFields.join(", ") || "unique field"}`;
  }

  if (statusCode >= 500) {
    console.error("Unhandled server error", error);
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}
