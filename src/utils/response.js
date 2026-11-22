// Every successful response uses the same shape: { success, data, meta? }
const sendSuccess = (res, data, statusCode = 200, meta) => {
  const body = { success: true, data };
  if (meta) body.meta = meta;
  return res.status(statusCode).json(body);
};

const sendMessage = (res, message, statusCode = 200) =>
  res.status(statusCode).json({ success: true, message });

module.exports = { sendSuccess, sendMessage };
