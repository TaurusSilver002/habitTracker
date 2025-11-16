// Jest setup file
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Set test environment
process.env.NODE_ENV = 'test';

// Simple setup without database connections to avoid conflicts
console.log('Jest test environment initialized');