export type JwtPayload = {
  voterId: string;
  email: string;
  isAdmin: boolean;
};

export type AuthenticatedRequest = {
  user?: JwtPayload;
};
