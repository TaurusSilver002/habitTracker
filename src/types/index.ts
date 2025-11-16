export interface User {
  id: number;
  name: string;
  email: string;
  password: string;
  created_at: Date;
  updated_at: Date;
}

export interface Habit {
  id: number;
  user_id: number;
  title: string;
  description?: string;
  frequency: 'daily' | 'weekly';
  tags?: string[];
  reminder_time?: string;
  created_at: Date;
  updated_at: Date;
}

export interface HabitLog {
  id: number;
  habit_id: number;
  completed_date: Date;
  created_at: Date;
}

export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface CreateHabitRequest {
  title: string;
  description?: string;
  frequency: 'daily' | 'weekly';
  tags?: string[];
  reminder_time?: string;
}

export interface UpdateHabitRequest {
  title?: string;
  description?: string;
  frequency?: 'daily' | 'weekly';
  tags?: string[];
  reminder_time?: string;
}

export interface JWTPayload {
  userId: number;
  email: string;
}

import { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  user?: JWTPayload;
}

export interface HabitWithStreak extends Habit {
  current_streak: number;
  longest_streak: number;
}