import { Request, Response, NextFunction } from 'express';
import { UserAuthenticator } from '../services/authService';
import { JWTPayload } from '../types';

export interface AuthenticatedRequest extends Request {
  user?: JWTPayload;
}

export const verifyAccessToken = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  const authorizationHeader = req.headers.authorization;
  const bearerToken = authorizationHeader && authorizationHeader.split(' ')[1]; // Bearer TOKEN

  if (!bearerToken) {
    res.status(401).json({ error: 'Access token required' });
    return;
  }

  try {
    const tokenPayload = UserAuthenticator.validateAccessToken(bearerToken);
    req.user = tokenPayload;
    next();
  } catch (error) {
    res.status(403).json({ error: 'Invalid or expired token' });
  }
};