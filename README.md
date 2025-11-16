# Personal Habit Tracking & Streak Management REST API

A comprehensive backend API for tracking personal habits, managing streaks, and monitoring progress over time. Built with Node.js, Express, TypeScript, and PostgreSQL.

## Features

### Core Features
- **User Authentication**: Secure registration and login with JWT tokens
- **Habit Management**: Full CRUD operations for habits
- **Habit Tracking**: Daily/weekly completion logging
- **Streak Calculation**: Automatic current and longest streak tracking
- **History Tracking**: View completion history for any time period

### Bonus Features
- **Tags & Filtering**: Organize habits with tags and filter by them
- **Pagination**: Efficient data loading with pagination
- **Rate Limiting**: Protection against API abuse
- **Reminder Times**: Store habit reminder times
- **Data Validation**: Comprehensive input validation with Joi
- **Security**: Password hashing, JWT authentication, helmet security headers

## Tech Stack

| Category | Technology |
|----------|------------|
| **Language** | TypeScript |
| **Runtime** | Node.js |
| **Framework** | Express.js |
| **Database** | PostgreSQL |
| **Authentication** | JWT + bcrypt |
| **Validation** | Joi |
| **Testing** | Jest + Supertest |
| **Date Handling** | Day.js |

## API Documentation

- Node.js (v16 or higher)
- npm or yarn
- PostgreSQL (v12 or higher)

## Development

### Project Structure

### 1. Clone the Repository
```bash
git clone <repository-url>
cd habit-tracker-api
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Configuration
Create a `.env` file in the root directory:

```env
# Database Configuration
DATABASE_URL=postgresql://username:password@localhost:5432/habit_tracker
DB_HOST=localhost
DB_PORT=5432
DB_NAME=habit_tracker
DB_USER=your_username
DB_PASSWORD=your_password

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRES_IN=7d

# Server Configuration
PORT=3000
NODE_ENV=development

# Rate Limiting
RATE_LIMIT_REQUESTS_PER_HOUR=100
```

### 4. Database Setup

#### Option A: Using existing PostgreSQL instance
```bash
# Create database
createdb habit_tracker

# The app will automatically create tables on startup
npm run build
npm start
```

#### Option B: Using Docker
```bash
# Start PostgreSQL with Docker
docker run --name habit-tracker-db \
  -e POSTGRES_DB=habit_tracker \
  -e POSTGRES_USER=your_username \
  -e POSTGRES_PASSWORD=your_password \
  -p 5432:5432 \
  -d postgres:13
```

### 5. Run the Application

#### Development Mode
```bash
npm run dev
# or with watch mode
npm run dev:watch
```

#### Production Mode
```bash
npm run build
npm start
```

## Postman Collection

### Users Table
```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Habits Table
```sql
CREATE TABLE habits (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  frequency VARCHAR(20) DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly')),
  tags TEXT[],
  reminder_time TIME,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Habit Logs Table
```sql
CREATE TABLE habit_logs (
  id SERIAL PRIMARY KEY,
  habit_id INTEGER REFERENCES habits(id) ON DELETE CASCADE,
  completed_date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(habit_id, completed_date)
);
```

## API Endpoints

### Authentication Endpoints

#### Register User
```http
POST /api/auth/register
```

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

**Response (201):**
```json
{
  "message": "User registered successfully",
  "user": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com",
    "created_at": "2024-01-15T10:30:00Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### Login User
```http
POST /api/auth/login
```

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

**Response (200):**
```json
{
  "message": "Login successful",
  "user": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Habit Management Endpoints

> **Note:** All habit endpoints require authentication. Include the JWT token in the Authorization header:
> ```
> Authorization: Bearer <your_jwt_token>
> ```

#### Create Habit
```http
POST /api/habits
```

**Request Body:**
```json
{
  "title": "Drink 8 glasses of water",
  "description": "Stay hydrated throughout the day",
  "frequency": "daily",
  "tags": ["health", "wellness"],
  "reminder_time": "08:00"
}
```

**Response (201):**
```json
{
  "message": "Habit created successfully",
  "habit": {
    "id": 1,
    "user_id": 1,
    "title": "Drink 8 glasses of water",
    "description": "Stay hydrated throughout the day",
    "frequency": "daily",
    "tags": ["health", "wellness"],
    "reminder_time": "08:00:00",
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T10:30:00Z"
  }
}
```

#### Get All Habits
```http
GET /api/habits?page=1&limit=10&tag=health
```

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 10)
- `tag` (optional): Filter by tag

**Response (200):**
```json
{
  "habits": [
    {
      "id": 1,
      "user_id": 1,
      "title": "Drink 8 glasses of water",
      "description": "Stay hydrated throughout the day",
      "frequency": "daily",
      "tags": ["health", "wellness"],
      "reminder_time": "08:00:00",
      "created_at": "2024-01-15T10:30:00Z",
      "updated_at": "2024-01-15T10:30:00Z",
      "current_streak": 5,
      "longest_streak": 12
    }
  ],
  "total": 1,
  "page": 1,
  "totalPages": 1
}
```

#### Get Habit by ID
```http
GET /api/habits/:id
```

**Response (200):**
```json
{
  "habit": {
    "id": 1,
    "user_id": 1,
    "title": "Drink 8 glasses of water",
    "description": "Stay hydrated throughout the day",
    "frequency": "daily",
    "tags": ["health", "wellness"],
    "reminder_time": "08:00:00",
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T10:30:00Z",
    "current_streak": 5,
    "longest_streak": 12
  }
}
```

#### Update Habit
```http
PUT /api/habits/:id
```

**Request Body (all fields optional):**
```json
{
  "title": "Drink 10 glasses of water",
  "description": "Increased hydration goal",
  "tags": ["health", "wellness", "fitness"]
}
```

**Response (200):**
```json
{
  "message": "Habit updated successfully",
  "habit": {
    "id": 1,
    "user_id": 1,
    "title": "Drink 10 glasses of water",
    "description": "Increased hydration goal",
    "frequency": "daily",
    "tags": ["health", "wellness", "fitness"],
    "reminder_time": "08:00:00",
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T11:00:00Z"
  }
}
```

#### Delete Habit
```http
DELETE /api/habits/:id
```

**Response (200):**
```json
{
  "message": "Habit deleted successfully"
}
```

### Habit Tracking Endpoints

#### Track Habit Completion
```http
POST /api/habits/:id/track
```

**Request Body (optional):**
```json
{
  "date": "2024-01-15"
}
```
> If no date is provided, today's date is used.

**Response (201):**
```json
{
  "message": "Habit tracked successfully",
  "log": {
    "id": 1,
    "habit_id": 1,
    "completed_date": "2024-01-15T00:00:00Z",
    "created_at": "2024-01-15T10:30:00Z"
  }
}
```

#### Get Habit History
```http
GET /api/habits/:id/history?days=7
```

**Query Parameters:**
- `days` (optional): Number of days to retrieve (default: 7)

**Response (200):**
```json
{
  "history": [
    {
      "id": 1,
      "habit_id": 1,
      "completed_date": "2024-01-15T00:00:00Z",
      "created_at": "2024-01-15T10:30:00Z"
    },
    {
      "id": 2,
      "habit_id": 1,
      "completed_date": "2024-01-14T00:00:00Z",
      "created_at": "2024-01-14T09:15:00Z"
    }
  ],
  "days": 7
}
```

### Utility Endpoints

#### Health Check
```http
GET /api/health
```

**Response (200):**
```json
{
  "status": "OK",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

## Authentication & Authorization

### JWT Token Usage
1. Register or login to receive a JWT token
2. Include the token in the Authorization header for protected routes:
   ```
   Authorization: Bearer <your_jwt_token>
   ```
3. Tokens expire after 7 days (configurable via `JWT_EXPIRES_IN` env var)

### Password Security
- Passwords are hashed using bcrypt with 12 salt rounds
- Minimum password length: 6 characters
- Passwords are never stored or returned in plain text

## Rate Limiting

The API implements rate limiting to prevent abuse:

- **Authentication endpoints**: 5 requests per 15 minutes per IP
- **All other endpoints**: 100 requests per hour per IP (configurable)

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642248600
```

## ✅ Testing

### Running Tests
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm test -- --coverage
```

### Test Structure
- Unit tests for services and utilities
- Integration tests for API endpoints
- Authentication and authorization tests
- Database integration tests

## Error Handling

### Error Response Format
All errors follow this consistent format:
```json
{
  "error": "Error message description"
}
```

### Common HTTP Status Codes
- `200` - Success
- `201` - Created
- `400` - Bad Request (validation error)
- `401` - Unauthorized (missing/invalid token)
- `403` - Forbidden (valid token, insufficient permissions)
- `404` - Not Found
- `409` - Conflict (duplicate resource)
- `429` - Too Many Requests (rate limited)
- `500` - Internal Server Error

## Development Workflow

### Available Scripts
```bash
# Development
npm run dev          # Start development server
npm run dev:watch    # Start with file watching

# Building
npm run build        # Compile TypeScript to JavaScript

# Production
npm start           # Start production server

# Database
npm run db:migrate  # Run database migrations

# Testing
npm test           # Run tests
npm run test:watch # Run tests in watch mode
```

### Project Structure
```
src/
├── __tests__/         # Test files
├── config/           # Database and configuration
├── controllers/      # Request handlers
├── middleware/       # Express middleware
├── models/          # Database models
├── routes/          # API routes
├── services/        # Business logic
├── types/           # TypeScript interfaces
├── utils/           # Utility functions
└── server.ts        # Application entry point
```

## Example Usage Workflow

### 1. Register a new user
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Alice Johnson",
    "email": "alice@example.com",
    "password": "securepassword123"
  }'
```

### 2. Login to get JWT token
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "password": "securepassword123"
  }'
```

### 3. Create a habit (use token from step 2)
```bash
curl -X POST http://localhost:3000/api/habits \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "title": "Morning Exercise",
    "description": "30 minutes of cardio or strength training",
    "frequency": "daily",
    "tags": ["fitness", "health"],
    "reminder_time": "07:00"
  }'
```

### 4. Track habit completion
```bash
curl -X POST http://localhost:3000/api/habits/1/track \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{}'
```

### 5. View habit history
```bash
curl -X GET "http://localhost:3000/api/habits/1/history?days=7" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Configuration Options

### Environment Variables
- `PORT`: Server port (default: 3000)
- `NODE_ENV`: Environment (development/production)
- `DATABASE_URL`: Full PostgreSQL connection string
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`: Individual DB config
- `JWT_SECRET`: Secret key for JWT signing
- `JWT_EXPIRES_IN`: Token expiration time (default: 7d)
- `RATE_LIMIT_REQUESTS_PER_HOUR`: Rate limit threshold (default: 100)

## Performance Considerations

### Database Optimization
- Indexes on frequently queried columns
- Connection pooling with pg
- Efficient streak calculation queries

### API Optimization
- Pagination for large datasets
- Rate limiting to prevent abuse
- Compression middleware for responses
- Helmet for security headers

