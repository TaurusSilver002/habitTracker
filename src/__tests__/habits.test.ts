import request from 'supertest';
import application from '../server';
import { Pool } from 'pg';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Database cleanup
let testDbPool: Pool;

describe('Habit Management API Endpoints', () => {
  let authToken: string;
  let testUserId: number;
  let testHabitId: number;
  
  afterAll(async () => {
    // Clean up all test data
    try {
      testDbPool = new Pool({
        user: process.env.DB_USER || 'postgres',
        host: process.env.DB_HOST || 'localhost',
        database: process.env.DB_NAME || 'habit_tracker',
        password: process.env.DB_PASSWORD || 'your_password',
        port: parseInt(process.env.DB_PORT || '5432'),
      });
      
      // Clean up in proper order (foreign key constraints)
      await testDbPool.query(`
        DELETE FROM habit_logs 
        WHERE habit_id IN (
          SELECT h.id FROM habits h 
          JOIN users u ON h.user_id = u.id 
          WHERE u.email LIKE '%@example.com'
        )
      `);
      
      await testDbPool.query(`
        DELETE FROM habits 
        WHERE user_id IN (
          SELECT id FROM users WHERE email LIKE '%@example.com'
        )
      `);
      
      await testDbPool.query("DELETE FROM users WHERE email LIKE '%@example.com'");
      
      await testDbPool.end();
    } catch (error) {
      console.warn('Test cleanup failed:', error);
    }
  });

  // Helper function to create and authenticate a user
  const createAuthenticatedUser = async (email: string = 'habituser@example.com') => {
    const userRegistration = {
      name: 'Habit Test User',
      email: email,
      password: 'password123'
    };

    const registerResponse = await request(application)
      .post('/api/auth/register')
      .send(userRegistration);

    return {
      token: registerResponse.body.token,
      userId: registerResponse.body.user.id
    };
  };

  beforeEach(async () => {
    const authData = await createAuthenticatedUser();
    authToken = authData.token;
    testUserId = authData.userId;
  });

  describe('POST /api/habits - Create Habit', () => {
    it('should create a new habit successfully', async () => {
      const habitData = {
        title: 'Morning Exercise',
        description: '30 minutes of cardio workout',
        frequency: 'daily',
        tags: ['fitness', 'health'],
        reminder_time: '07:00'
      };

      const response = await request(application)
        .post('/api/habits')
        .set('Authorization', `Bearer ${authToken}`)
        .send(habitData)
        .expect(201);

      expect(response.body.message).toBe('Habit created successfully');
      expect(response.body.habit.title).toBe(habitData.title);
      expect(response.body.habit.description).toBe(habitData.description);
      expect(response.body.habit.frequency).toBe(habitData.frequency);
      expect(response.body.habit.tags).toEqual(habitData.tags);
      expect(response.body.habit.user_id).toBe(testUserId);
      expect(response.body.habit.id).toBeDefined();
      
      testHabitId = response.body.habit.id;
    });

    it('should create habit with minimal required fields', async () => {
      const minimalHabit = {
        title: 'Simple Habit'
      };

      const response = await request(application)
        .post('/api/habits')
        .set('Authorization', `Bearer ${authToken}`)
        .send(minimalHabit)
        .expect(201);

      expect(response.body.habit.title).toBe(minimalHabit.title);
      expect(response.body.habit.frequency).toBe('daily'); // default value
    });

    it('should reject habit creation without authentication', async () => {
      const habitData = {
        title: 'Unauthorized Habit',
        description: 'This should fail'
      };

      const response = await request(application)
        .post('/api/habits')
        .send(habitData)
        .expect(401);

      expect(response.body.error).toBe('Access token required');
    });

    it('should reject habit creation with invalid data', async () => {
      const invalidHabit = {
        title: '', // empty title should fail validation
        frequency: 'invalid_frequency'
      };

      const response = await request(application)
        .post('/api/habits')
        .set('Authorization', `Bearer ${authToken}`)
        .send(invalidHabit)
        .expect(400);

      expect(response.body.error).toBeDefined();
    });

    it('should reject habit creation with invalid token', async () => {
      const habitData = {
        title: 'Valid Habit',
        description: 'But invalid token'
      };

      const response = await request(application)
        .post('/api/habits')
        .set('Authorization', 'Bearer invalid_token_here')
        .send(habitData)
        .expect(403);

      expect(response.body.error).toBe('Invalid or expired token');
    });
  });

  describe('GET /api/habits - Fetch All Habits', () => {
    beforeEach(async () => {
      // Create multiple test habits
      const habits = [
        {
          title: 'Drink Water',
          description: 'Stay hydrated',
          tags: ['health'],
          frequency: 'daily'
        },
        {
          title: 'Read Books',
          description: 'Read for 30 minutes',
          tags: ['education', 'personal-growth'],
          frequency: 'daily'
        },
        {
          title: 'Weekly Gym',
          description: 'Strength training',
          tags: ['fitness'],
          frequency: 'weekly'
        }
      ];

      for (const habit of habits) {
        await request(application)
          .post('/api/habits')
          .set('Authorization', `Bearer ${authToken}`)
          .send(habit);
      }
    });

    it('should fetch all habits for authenticated user', async () => {
      const response = await request(application)
        .get('/api/habits')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.habits).toBeDefined();
      expect(Array.isArray(response.body.habits)).toBe(true);
      expect(response.body.habits.length).toBeGreaterThan(0);
      expect(response.body.total).toBeDefined();
      expect(response.body.page).toBe(1);
      expect(response.body.totalPages).toBeDefined();
    });

    it('should support pagination', async () => {
      const response = await request(application)
        .get('/api/habits?page=1&limit=2')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.habits.length).toBeLessThanOrEqual(2);
      expect(response.body.page).toBe(1);
    });

    it('should filter habits by tags', async () => {
      const response = await request(application)
        .get('/api/habits?tag=health')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.habits).toBeDefined();
      // All returned habits should have the 'health' tag
      response.body.habits.forEach((habit: any) => {
        expect(habit.tags).toContain('health');
      });
    });

    it('should require authentication', async () => {
      const response = await request(application)
        .get('/api/habits')
        .expect(401);

      expect(response.body.error).toBe('Access token required');
    });

    it('should return empty array for user with no habits', async () => {
      // Create new user with no habits
      const { token } = await createAuthenticatedUser('emptyuser@example.com');

      const response = await request(application)
        .get('/api/habits')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.habits).toEqual([]);
      expect(response.body.total).toBe(0);
    });
  });

  describe('GET /api/habits/:id - Fetch Single Habit', () => {
    beforeEach(async () => {
      // Create a test habit
      const habitResponse = await request(application)
        .post('/api/habits')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Test Habit for Fetching',
          description: 'Description for single fetch test',
          tags: ['test']
        });
      
      testHabitId = habitResponse.body.habit.id;
    });

    it('should fetch habit by valid ID', async () => {
      const response = await request(application)
        .get(`/api/habits/${testHabitId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.habit).toBeDefined();
      expect(response.body.habit.id).toBe(testHabitId);
      expect(response.body.habit.title).toBe('Test Habit for Fetching');
      expect(response.body.habit.current_streak).toBeDefined();
      expect(response.body.habit.longest_streak).toBeDefined();
    });

    it('should return 404 for non-existent habit ID', async () => {
      const nonExistentId = 99999;

      const response = await request(application)
        .get(`/api/habits/${nonExistentId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);

      expect(response.body.error).toBe('Habit not found');
    });

    it('should return 400 for invalid habit ID format', async () => {
      const response = await request(application)
        .get('/api/habits/invalid_id')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(400);

      expect(response.body.error).toBe('Invalid habit ID');
    });

    it('should not allow access to other user\'s habits', async () => {
      // Create another user
      const { token: otherToken } = await createAuthenticatedUser('otheruser@example.com');

      const response = await request(application)
        .get(`/api/habits/${testHabitId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(404);

      expect(response.body.error).toBe('Habit not found');
    });

    it('should require authentication', async () => {
      const response = await request(application)
        .get(`/api/habits/${testHabitId}`)
        .expect(401);

      expect(response.body.error).toBe('Access token required');
    });
  });

  describe('PUT /api/habits/:id - Update Habit', () => {
    beforeEach(async () => {
      // Create a test habit to update
      const habitResponse = await request(application)
        .post('/api/habits')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Original Title',
          description: 'Original Description',
          frequency: 'daily',
          tags: ['original']
        });
      
      testHabitId = habitResponse.body.habit.id;
    });

    it('should update habit successfully', async () => {
      const updateData = {
        title: 'Updated Title',
        description: 'Updated Description',
        tags: ['updated', 'modified']
      };

      const response = await request(application)
        .put(`/api/habits/${testHabitId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.message).toBe('Habit updated successfully');
      expect(response.body.habit.title).toBe(updateData.title);
      expect(response.body.habit.description).toBe(updateData.description);
      expect(response.body.habit.tags).toEqual(updateData.tags);
      expect(response.body.habit.frequency).toBe('daily'); // unchanged field
    });

    it('should update only provided fields', async () => {
      const partialUpdate = {
        title: 'Only Title Updated'
      };

      const response = await request(application)
        .put(`/api/habits/${testHabitId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(partialUpdate)
        .expect(200);

      expect(response.body.habit.title).toBe(partialUpdate.title);
      expect(response.body.habit.description).toBe('Original Description'); // unchanged
    });

    it('should return 404 for non-existent habit', async () => {
      const updateData = { title: 'Updated Title' };

      const response = await request(application)
        .put('/api/habits/99999')
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData)
        .expect(404);

      expect(response.body.error).toBe('Habit not found');
    });

    it('should validate update data', async () => {
      const invalidUpdate = {
        title: '', // empty title should fail
        frequency: 'invalid_frequency'
      };

      const response = await request(application)
        .put(`/api/habits/${testHabitId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(invalidUpdate)
        .expect(400);

      expect(response.body.error).toBeDefined();
    });

    it('should not allow updating other user\'s habits', async () => {
      const { token: otherToken } = await createAuthenticatedUser('otheruser2@example.com');
      const updateData = { title: 'Unauthorized Update' };

      const response = await request(application)
        .put(`/api/habits/${testHabitId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send(updateData)
        .expect(404);

      expect(response.body.error).toBe('Habit not found');
    });

    it('should require authentication', async () => {
      const updateData = { title: 'No Auth Update' };

      const response = await request(application)
        .put(`/api/habits/${testHabitId}`)
        .send(updateData)
        .expect(401);

      expect(response.body.error).toBe('Access token required');
    });
  });

  describe('DELETE /api/habits/:id - Delete Habit', () => {
    beforeEach(async () => {
      // Create a test habit to delete
      const habitResponse = await request(application)
        .post('/api/habits')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Habit to Delete',
          description: 'This habit will be deleted'
        });
      
      testHabitId = habitResponse.body.habit.id;
    });

    it('should delete habit successfully', async () => {
      const response = await request(application)
        .delete(`/api/habits/${testHabitId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.message).toBe('Habit deleted successfully');

      // Verify habit is actually deleted
      const fetchResponse = await request(application)
        .get(`/api/habits/${testHabitId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);

      expect(fetchResponse.body.error).toBe('Habit not found');
    });

    it('should return 404 for non-existent habit', async () => {
      const response = await request(application)
        .delete('/api/habits/99999')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);

      expect(response.body.error).toBe('Habit not found');
    });

    it('should return 400 for invalid habit ID', async () => {
      const response = await request(application)
        .delete('/api/habits/invalid_id')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(400);

      expect(response.body.error).toBe('Invalid habit ID');
    });

    it('should not allow deleting other user\'s habits', async () => {
      const { token: otherToken } = await createAuthenticatedUser('otheruser3@example.com');

      const response = await request(application)
        .delete(`/api/habits/${testHabitId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(404);

      expect(response.body.error).toBe('Habit not found');
    });

    it('should require authentication', async () => {
      const response = await request(application)
        .delete(`/api/habits/${testHabitId}`)
        .expect(401);

      expect(response.body.error).toBe('Access token required');
    });
  });

  describe('POST /api/habits/:id/track - Track Habit Completion', () => {
    beforeEach(async () => {
      // Create a test habit for tracking
      const habitResponse = await request(application)
        .post('/api/habits')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Trackable Habit',
          description: 'Habit for tracking completion'
        });
      
      testHabitId = habitResponse.body.habit.id;
    });

    it('should track habit completion for today', async () => {
      const response = await request(application)
        .post(`/api/habits/${testHabitId}/track`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(201);

      expect(response.body.message).toBe('Habit tracked successfully');
      expect(response.body.log).toBeDefined();
      expect(response.body.log.habit_id).toBe(testHabitId);
      expect(response.body.log.completed_date).toBeDefined();
      expect(response.body.log.id).toBeDefined();
    });

    it('should track habit completion for specific date', async () => {
      const specificDate = '2024-01-15';

      const response = await request(application)
        .post(`/api/habits/${testHabitId}/track`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ date: specificDate })
        .expect(201);

      expect(response.body.log.completed_date).toContain('2024-01-15');
    });

    it('should prevent duplicate tracking for same date', async () => {
      const trackingDate = '2024-01-16';

      // First tracking should succeed
      await request(application)
        .post(`/api/habits/${testHabitId}/track`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ date: trackingDate })
        .expect(201);

      // Second tracking for same date should fail
      const response = await request(application)
        .post(`/api/habits/${testHabitId}/track`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ date: trackingDate })
        .expect(409);

      expect(response.body.error).toBe('Habit already completed for this date');
    });

    it('should return 404 for non-existent habit', async () => {
      const response = await request(application)
        .post('/api/habits/99999/track')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(404);

      expect(response.body.error).toBe('Habit not found');
    });

    it('should not allow tracking other user\'s habits', async () => {
      const { token: otherToken } = await createAuthenticatedUser('otheruser4@example.com');

      const response = await request(application)
        .post(`/api/habits/${testHabitId}/track`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({})
        .expect(404);

      expect(response.body.error).toBe('Habit not found');
    });

    it('should require authentication', async () => {
      const response = await request(application)
        .post(`/api/habits/${testHabitId}/track`)
        .send({})
        .expect(401);

      expect(response.body.error).toBe('Access token required');
    });
  });

  describe('GET /api/habits/:id/history - Get Habit History', () => {
    beforeEach(async () => {
      // Create a test habit
      const habitResponse = await request(application)
        .post('/api/habits')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'History Test Habit',
          description: 'Habit for testing history'
        });
      
      testHabitId = habitResponse.body.habit.id;

      // Add some completion history
      const dates = ['2024-01-10', '2024-01-11', '2024-01-12'];
      for (const date of dates) {
        await request(application)
          .post(`/api/habits/${testHabitId}/track`)
          .set('Authorization', `Bearer ${authToken}`)
          .send({ date });
      }
    });

    it('should fetch habit history with default 7 days', async () => {
      const response = await request(application)
        .get(`/api/habits/${testHabitId}/history`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.history).toBeDefined();
      expect(Array.isArray(response.body.history)).toBe(true);
      expect(response.body.days).toBe(7);
      expect(response.body.history.length).toBeGreaterThan(0);
    });

    it('should fetch habit history for custom number of days', async () => {
      const customDays = 14;

      const response = await request(application)
        .get(`/api/habits/${testHabitId}/history?days=${customDays}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.days).toBe(customDays);
      expect(response.body.history).toBeDefined();
    });

    it('should return empty history for habit with no completions in range', async () => {
      // Create new habit with no history
      const newHabitResponse = await request(application)
        .post('/api/habits')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'No History Habit'
        });

      const response = await request(application)
        .get(`/api/habits/${newHabitResponse.body.habit.id}/history`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.history).toEqual([]);
    });

    it('should return 404 for non-existent habit', async () => {
      const response = await request(application)
        .get('/api/habits/99999/history')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);

      expect(response.body.error).toBe('Habit not found');
    });

    it('should not allow accessing other user\'s habit history', async () => {
      const { token: otherToken } = await createAuthenticatedUser('otheruser5@example.com');

      const response = await request(application)
        .get(`/api/habits/${testHabitId}/history`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(404);

      expect(response.body.error).toBe('Habit not found');
    });

    it('should require authentication', async () => {
      const response = await request(application)
        .get(`/api/habits/${testHabitId}/history`)
        .expect(401);

      expect(response.body.error).toBe('Access token required');
    });

    it('should validate days parameter', async () => {
      const response = await request(application)
        .get(`/api/habits/${testHabitId}/history?days=invalid`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      // Should default to 7 days when invalid parameter provided
      expect(response.body.days).toBe(7);
    });
  });

  describe('Health Check Endpoint', () => {
    it('should return API health status', async () => {
      const response = await request(application)
        .get('/api/health')
        .expect(200);

      expect(response.body.status).toBe('OK');
      expect(response.body.timestamp).toBeDefined();
    });
  });
});