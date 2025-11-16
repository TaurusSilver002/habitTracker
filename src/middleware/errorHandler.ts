import { Request, Response, NextFunction } from 'express';

export const errorHandler = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  console.error('Error:', error);

  // JWT errors
  if (error.name === 'JsonWebTokenError') {
    res.status(401).json({ error: 'Invalid token' });
    return;
  }

  if (error.name === 'TokenExpiredError') {
    res.status(401).json({ error: 'Token expired' });
    return;
  }

  // Validation errors
  if (error.name === 'ValidationError') {
    res.status(400).json({ error: error.message });
    return;
  }

  // Database errors
  if (error.code === '23505') { // Unique constraint violation
    res.status(409).json({ error: 'Resource already exists' });
    return;
  }

  if (error.code === '23503') { // Foreign key constraint violation
    res.status(400).json({ error: 'Invalid reference' });
    return;
  }

  // Default error
  res.status(500).json({ error: 'Internal server error' });
};

export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({ 
    error: 'Endpoint not found',
    path: req.path,
    method: req.method
  });
};