import { Router } from 'express';
import { UserAuthController } from '../controllers/authController';
import { authRateLimit } from '../middleware/rateLimiter';

const authRouter = Router();

authRouter.post('/register', authRateLimit, UserAuthController.registerUser);
authRouter.post('/login', authRateLimit, UserAuthController.loginUser);

export default authRouter;