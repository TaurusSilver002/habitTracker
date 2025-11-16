import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const databasePool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'habit_tracker',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

// Database connection event handlers
databasePool.on('connect', () => {
  console.log('Connected to PostgreSQL database');
});

databasePool.on('error', (connectionError) => {
  console.error('Database connection error:', connectionError);
});

export default databasePool;