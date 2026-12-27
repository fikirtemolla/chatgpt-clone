export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const status =
    Number.isInteger(err.status) &&
    err.status >= 400 &&
    err.status <= 599
      ? err.status
      : 500;

  console.error("Request failed:", status);

  const messages = {
    400: "Invalid question. Please check your input.",
    413: "Your message is too large.",
    429: "Too many requests. Please try again later.",
  };

  return res.status(status).json({
    success: false,
    message: messages[status] || "Something went wrong. Please try again later.",
  });
};