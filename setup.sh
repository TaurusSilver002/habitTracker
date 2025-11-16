#!/bin/bash

echo "Setting up Habit Tracker API..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js v16+ from https://nodejs.org"
    exit 1
fi

# Check if PostgreSQL is installed
if ! command -v psql &> /dev/null; then
    echo "⚠️  PostgreSQL not found. Please install PostgreSQL or use Docker."
    echo "Docker command: docker run --name habit-tracker-db -e POSTGRES_DB=habit_tracker -e POSTGRES_USER=habit_user -e POSTGRES_PASSWORD=habit_password -p 5432:5432 -d postgres:13"
fi

# Install dependencies
echo "Installing dependencies..."
npm install

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "⚙️  Creating .env file..."
    cp .env.example .env
    echo "✏️  Please update the .env file with your database credentials"
fi

# Build the project
echo "Building the project..."
npm run build

echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Update the .env file with your database credentials"
echo "2. Create the PostgreSQL database: createdb habit_tracker"
echo "3. Start the development server: npm run dev"
echo ""
echo "The API will be available at: http://localhost:3000/api"
echo "Health check: http://localhost:3000/api/health"