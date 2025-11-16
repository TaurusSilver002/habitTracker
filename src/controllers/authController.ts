import { Request, Response } from 'express';
import { UserAuthenticator } from '../services/authService';
import { registerSchema, loginSchema } from '../utils/validation';

export class UserAuthController {
  static async registerUser(req: Request, res: Response): Promise<void> {
    try {
      // Validate input data
      const { error, value } = registerSchema.validate(req.body);
      if (error) {
        res.status(400).json({ error: error.details[0].message });
        return;
      }

      // Register new user account
      const newUser = await UserAuthenticator.registerNewUser(value);
      
      // Create authentication token
      const authToken = UserAuthenticator.createAccessToken({ userId: newUser.id, email: newUser.email });

      res.status(201).json({
        message: 'User registered successfully',
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          created_at: newUser.created_at
        },
        token: authToken
      });
    } catch (error: any) {
      if (error.message === 'User already exists with this email') {
        res.status(409).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  }

  static async loginUser(req: Request, res: Response): Promise<void> {
    try {
      // Validate login credentials
      const { error, value } = loginSchema.validate(req.body);
      if (error) {
        res.status(400).json({ error: error.details[0].message });
        return;
      }

      // Validate user credentials
      const { user, token } = await UserAuthenticator.validateUserLogin(value);

      res.json({
        message: 'Authentication successful',
        user: {
          id: user.id,
          name: user.name,
          email: user.email
        },
        token
      });
    } catch (error: any) {
      if (error.message === 'Invalid credentials') {
        res.status(401).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  }
}