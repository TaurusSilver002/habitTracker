import request from 'supertest';
import application from '../server';
import { Pool } from 'pg';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Database cleanup
let testDbPool: Pool;

describe('Authentication API Endpoints', () => {
  
  afterAll(async () => {
    // Clean up test data
    try {
      testDbPool = new Pool({
        user: process.env.DB_USER || 'postgres',
        host: process.env.DB_HOST || 'localhost',
        database: process.env.DB_NAME || 'habit_tracker',
        password: process.env.DB_PASSWORD || 'your_password',
        port: parseInt(process.env.DB_PORT || '5432'),
      });
      
      // Delete test users and related data
      await testDbPool.query("DELETE FROM users WHERE email LIKE '%@example.com'");
      await testDbPool.end();
    } catch (error) {
      console.warn('Test cleanup failed:', error);
    }
  });
  describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
      const registrationData = {
        name: 'Test User',
        email: 'test@example.com',
        password: 'password123'
      };

      const response = await request(application)
        .post('/api/auth/register')
        .send(registrationData)
        .expect(201);

      expect(response.body.message).toBe('User registered successfully');
      expect(response.body.user.email).toBe(registrationData.email);
      expect(response.body.token).toBeDefined();
    });

    it('should reject registration with invalid data', async () => {
      const invalidData = {
        name: 'A',
        email: 'invalid-email-format',
        password: '123'
      };

      const response = await request(application)
        .post('/api/auth/register')
        .send(invalidData)
        .expect(400);

      expect(response.body.error).toBeDefined();
    });

    it('should prevent duplicate email registration', async () => {
      const userData = {
        name: 'First User',
        email: 'duplicate@example.com',
        password: 'password123'
      };

      // Register first user
      await request(application)
        .post('/api/auth/register')
        .send(userData)
        .expect(201);

      // Try to register with same email
      const response = await request(application)
        .post('/api/auth/register')
        .send(userData)
        .expect(409);

      expect(response.body.error).toBe('User already exists with this email');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      // Register a user for login tests
      await request(application)
        .post('/api/auth/register')
        .send({
          name: 'Login User',
          email: 'login@example.com',
          password: 'password123'
        });
    });

    it('should authenticate user with valid credentials', async () => {
      const credentials = {
        email: 'login@example.com',
        password: 'password123'
      };

      const response = await request(application)
        .post('/api/auth/login')
        .send(credentials)
        .expect(200);

      expect(response.body.message).toBe('Authentication successful');
      expect(response.body.token).toBeDefined();
      expect(response.body.user).toBeDefined();
      expect(response.body.user.email).toBe(credentials.email);
    });

    it('should reject authentication with invalid credentials', async () => {
      const invalidCredentials = {
        email: 'login@example.com',
        password: 'incorrectpassword'
      };

      const response = await request(application)
        .post('/api/auth/login')
        .send(invalidCredentials)
        .expect(401);

      expect(response.body.error).toBe('Invalid credentials');
    });

    it('should reject authentication for non-existent user', async () => {
      const nonExistentUser = {
        email: 'nonexistent@example.com',
        password: 'password123'
      };

      const response = await request(application)
        .post('/api/auth/login')
        .send(nonExistentUser)
        .expect(401);

      expect(response.body.error).toBe('Invalid credentials');
    });

    it('should reject login with missing fields', async () => {
      const incompleteData = {
        email: 'login@example.com'
        // missing password
      };

      const response = await request(application)
        .post('/api/auth/login')
        .send(incompleteData)
        .expect(400);

      expect(response.body.error).toBeDefined();
    });
  });
});