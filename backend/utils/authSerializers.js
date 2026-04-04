export const serializeSessionUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
});

export const serializeProfileUser = (user) => ({
  ...serializeSessionUser(user),
  isVerified: user.isVerified,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});
