import { Response } from 'express';
import { HabitManager } from '../services/habitService';
import { AuthenticatedRequest } from '../middleware/auth';
import { createHabitSchema, updateHabitSchema } from '../utils/validation';

export class HabitManagementController {
  static async addHabit(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { error, value } = createHabitSchema.validate(req.body);
      if (error) {
        res.status(400).json({ error: error.details[0].message });
        return;
      }

      const newHabit = await HabitManager.addNewHabit(req.user!.userId, value);

      res.status(201).json({
        message: 'Habit created successfully',
        habit: newHabit
      });
    } catch (error: any) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async fetchHabits(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const pageNumber = parseInt(req.query.page as string) || 1;
      const itemLimit = parseInt(req.query.limit as string) || 10;
      const tagFilter = req.query.tag as string;

      const habitResults = await HabitManager.retrieveUserHabits(req.user!.userId, pageNumber, itemLimit, tagFilter);

      res.json(habitResults);
    } catch (error: any) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async fetchSingleHabit(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const habitIdentifier = parseInt(req.params.id);
      
      if (isNaN(habitIdentifier)) {
        res.status(400).json({ error: 'Invalid habit ID' });
        return;
      }

      const habitDetails = await HabitManager.findHabitByIdentifier(habitIdentifier, req.user!.userId);

      if (!habitDetails) {
        res.status(404).json({ error: 'Habit not found' });
        return;
      }

      res.json({ habit: habitDetails });
    } catch (error: any) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async modifyHabit(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const habitIdentifier = parseInt(req.params.id);
      
      if (isNaN(habitIdentifier)) {
        res.status(400).json({ error: 'Invalid habit ID' });
        return;
      }

      const { error, value } = updateHabitSchema.validate(req.body);
      if (error) {
        res.status(400).json({ error: error.details[0].message });
        return;
      }

      const updatedHabit = await HabitManager.modifyHabitDetails(habitIdentifier, req.user!.userId, value);

      if (!updatedHabit) {
        res.status(404).json({ error: 'Habit not found' });
        return;
      }

      res.json({
        message: 'Habit updated successfully',
        habit: updatedHabit
      });
    } catch (error: any) {
      if (error.message === 'No fields to update') {
        res.status(400).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  }

  static async removeHabit(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const habitIdentifier = parseInt(req.params.id);
      
      if (isNaN(habitIdentifier)) {
        res.status(400).json({ error: 'Invalid habit ID' });
        return;
      }

      const wasRemoved = await HabitManager.removeHabit(habitIdentifier, req.user!.userId);

      if (!wasRemoved) {
        res.status(404).json({ error: 'Habit not found' });
        return;
      }

      res.json({ message: 'Habit deleted successfully' });
    } catch (error: any) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async recordCompletion(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const habitIdentifier = parseInt(req.params.id);
      
      if (isNaN(habitIdentifier)) {
        res.status(400).json({ error: 'Invalid habit ID' });
        return;
      }

      const { date } = req.body;
      const completionLog = await HabitManager.recordHabitCompletion(habitIdentifier, req.user!.userId, date);

      res.status(201).json({
        message: 'Habit tracked successfully',
        log: completionLog
      });
    } catch (error: any) {
      if (error.message === 'Habit not found') {
        res.status(404).json({ error: error.message });
      } else if (error.message === 'Habit already completed for this date') {
        res.status(409).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  }

  static async fetchHistory(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const habitIdentifier = parseInt(req.params.id);
      
      if (isNaN(habitIdentifier)) {
        res.status(400).json({ error: 'Invalid habit ID' });
        return;
      }

      const dayCount = parseInt(req.query.days as string) || 7;
      const completionHistory = await HabitManager.retrieveHabitHistory(habitIdentifier, req.user!.userId, dayCount);

      res.json({
        history: completionHistory,
        days: dayCount
      });
    } catch (error: any) {
      if (error.message === 'Habit not found') {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  }
}