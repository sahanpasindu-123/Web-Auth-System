export const createSuccessResponse = (message, data = null) => ({
  success: true,
  message,
  data,
});

export const createErrorResponse = (message, error) => {
  const response = {
    success: false,
    message,
  };

  if (error) {
    response.error = error;
    response.code = error;
  }

  return response;
};