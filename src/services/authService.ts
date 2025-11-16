import bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import databasePool from '../config/database';
import { User, CreateUserRequest, LoginRequest, JWTPayload } from '../types';

export class UserAuthenticator {
  private static readonly BCRYPT_SALT_ROUNDS = 12;
  private static readonly TOKEN_SECRET_KEY = process.env.JWT_SECRET || 'fallback_secret_key';
  private static readonly TOKEN_LIFETIME = process.env.JWT_EXPIRES_IN || '7d';

  static async encryptPassword(plainTextPassword: string): Promise<string> {
    return bcrypt.hash(plainTextPassword, this.BCRYPT_SALT_ROUNDS);
  }

  static async verifyPassword(inputPassword: string, storedHash: string): Promise<boolean> {
    return bcrypt.compare(inputPassword, storedHash);
  }

  static createAccessToken(userPayload: JWTPayload): string {
    // @ts-ignore 
    return jwt.sign(userPayload, this.TOKEN_SECRET_KEY, { 
      expiresIn: this.TOKEN_LIFETIME as string | number 
    });
  }

  static validateAccessToken(tokenString: string): JWTPayload {
    return jwt.verify(tokenString, this.TOKEN_SECRET_KEY) as JWTPayload;
  }

  static async registerNewUser(registrationData: CreateUserRequest): Promise<User> {
    const { name, email, password } = registrationData;
    
    // Verify email uniqueness
    const duplicateCheck = await databasePool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (duplicateCheck.rows.length > 0) {
      throw new Error('User already exists with this email');
    }

    // Encrypt user password
    const encryptedPassword = await this.encryptPassword(password);

    // Store new user record
    const insertResult = await databasePool.query(
      'INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING *',
      [name, email, encryptedPassword]
    );

    return insertResult.rows[0];
  }

  static async validateUserLogin(credentials: LoginRequest): Promise<{ user: User; token: string }> {
    const { email, password } = credentials;

    // Locate user account by email
    const userQuery = await databasePool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userQuery.rows.length === 0) {
      throw new Error('Invalid credentials');
    }

    const userRecord = userQuery.rows[0];

    // Check password validity
    const passwordMatches = await this.verifyPassword(password, userRecord.password);
    if (!passwordMatches) {
      throw new Error('Invalid credentials');
    }

    // Create authentication token
    const accessToken = this.createAccessToken({ userId: userRecord.id, email: userRecord.email });

    return { user: userRecord, token: accessToken };
  }
}