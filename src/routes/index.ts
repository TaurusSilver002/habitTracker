import { Router } from 'express';
import authRouter from './auth';
import habitRouter from './habits';

const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/habits', habitRouter);

// Health check endpoint
apiRouter.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

export default apiRouter;