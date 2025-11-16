import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import apiRouter from './routes';
import initializeDatabase from './config/migrate';

// Initialize environment configuration
dotenv.config();

const application = express();
const SERVER_PORT = process.env.PORT || 3000;

// Security middleware configuration
application.use(helmet());
application.use(cors());

// Request body parsing middleware
application.use(express.json({ limit: '10mb' }));
application.use(express.urlencoded({ extended: true }));

// Request logging middleware
application.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// API endpoint routes
application.use('/api', apiRouter);

// Handle 404 requests
application.use('*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Global error handling middleware
application.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Global error handler:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// Database initialization and server startup
const launchApplication = async () => {
  try {
    // Initialize database schema
    await initializeDatabase();
    
    application.listen(SERVER_PORT, () => {
      console.log(`Server is running on port ${SERVER_PORT}`);
      console.log(`API endpoints available at http://localhost:${SERVER_PORT}/api`);
      console.log(`Health check: http://localhost:${SERVER_PORT}/api/health`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

launchApplication();

export default application;