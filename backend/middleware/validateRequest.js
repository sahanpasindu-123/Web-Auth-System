const validateBody = (validator) => (req, res, next) => {
  try {
    req.validated = {
      ...(req.validated || {}),
      body: validator(req.body || {}),
    };

    next();
  } catch (error) {
    next(error);
  }
};

export default validateBody;
