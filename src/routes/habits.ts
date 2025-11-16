import { Router } from 'express';
import { HabitManagementController } from '../controllers/habitController';
import { verifyAccessToken } from '../middleware/auth';
import { defaultRateLimit } from '../middleware/rateLimiter';

const habitRouter = Router();

// Apply authentication and rate limiting to all routes
habitRouter.use(verifyAccessToken);
habitRouter.use(defaultRateLimit);

// Habit CRUD routes
habitRouter.post('/', HabitManagementController.addHabit);
habitRouter.get('/', HabitManagementController.fetchHabits);
habitRouter.get('/:id', HabitManagementController.fetchSingleHabit);
habitRouter.put('/:id', HabitManagementController.modifyHabit);
habitRouter.delete('/:id', HabitManagementController.removeHabit);

// Habit tracking routes
habitRouter.post('/:id/track', HabitManagementController.recordCompletion);
habitRouter.get('/:id/history', HabitManagementController.fetchHistory);

export default habitRouter;