import databasePool from '../config/database';
import { Habit, HabitLog, CreateHabitRequest, UpdateHabitRequest, HabitWithStreak } from '../types';
import dayjs from 'dayjs';

export class HabitManager {
  static async addNewHabit(ownerUserId: number, habitInfo: CreateHabitRequest): Promise<Habit> {
    const { title, description, frequency = 'daily', tags, reminder_time } = habitInfo;

    const insertQuery = await databasePool.query(
      `INSERT INTO habits (user_id, title, description, frequency, tags, reminder_time) 
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [ownerUserId, title, description, frequency, tags, reminder_time]
    );

    return insertQuery.rows[0];
  }

  static async retrieveUserHabits(
    ownerUserId: number, 
    pageNum: number = 1, 
    itemsPerPage: number = 10, 
    filterByTag?: string
  ): Promise<{ habits: HabitWithStreak[]; total: number; page: number; totalPages: number }> {
    const queryOffset = (pageNum - 1) * itemsPerPage;
    let habitQuery = `
      SELECT h.*, 
             COALESCE(current_streak.streak, 0) as current_streak,
             COALESCE(longest_streak.streak, 0) as longest_streak
      FROM habits h
      LEFT JOIN LATERAL (
        SELECT COUNT(*) as streak
        FROM habit_logs hl
        WHERE hl.habit_id = h.id 
        AND hl.completed_date >= (
          SELECT COALESCE(
            (SELECT completed_date 
             FROM habit_logs 
             WHERE habit_id = h.id 
             AND completed_date < CURRENT_DATE
             ORDER BY completed_date DESC 
             LIMIT 1
            ) + INTERVAL '1 day',
            CURRENT_DATE
          ) - INTERVAL '100 days'
        )
        AND hl.completed_date <= CURRENT_DATE
        AND NOT EXISTS (
          SELECT 1 FROM generate_series(
            hl.completed_date::date,
            CURRENT_DATE::date - INTERVAL '1 day',
            '1 day'::interval
          ) AS missing_date
          WHERE NOT EXISTS (
            SELECT 1 FROM habit_logs hl2 
            WHERE hl2.habit_id = h.id 
            AND hl2.completed_date = missing_date::date
          )
        )
      ) current_streak ON true
      LEFT JOIN LATERAL (
        WITH RECURSIVE streak_calc AS (
          SELECT completed_date, 1 as streak_length,
                 completed_date as streak_start
          FROM habit_logs 
          WHERE habit_id = h.id
          
          UNION ALL
          
          SELECT hl.completed_date, 
                 CASE 
                   WHEN hl.completed_date = sc.streak_start - INTERVAL '1 day' 
                   THEN sc.streak_length + 1
                   ELSE 1
                 END,
                 CASE 
                   WHEN hl.completed_date = sc.streak_start - INTERVAL '1 day'
                   THEN sc.streak_start
                   ELSE hl.completed_date
                 END
          FROM habit_logs hl, streak_calc sc
          WHERE hl.habit_id = h.id
          AND hl.completed_date < sc.streak_start
        )
        SELECT MAX(streak_length) as streak
        FROM streak_calc
      ) longest_streak ON true
      WHERE h.user_id = $1
    `;

    const queryParams: any[] = [ownerUserId];
    let parameterCount = 1;

    if (filterByTag) {
      parameterCount++;
      habitQuery += ` AND $${parameterCount} = ANY(h.tags)`;
      queryParams.push(filterByTag);
    }

    // Get total record count
    const countQuery = habitQuery.replace(
      /SELECT h\.\*, .* FROM/,
      'SELECT COUNT(*) FROM'
    ).replace(/LEFT JOIN LATERAL.*?ON true/g, '');

    const totalCountResult = await databasePool.query(countQuery, queryParams);
    const totalRecords = parseInt(totalCountResult.rows[0].count);

    // Apply pagination
    habitQuery += ` ORDER BY h.created_at DESC LIMIT $${parameterCount + 1} OFFSET $${parameterCount + 2}`;
    queryParams.push(itemsPerPage, queryOffset);

    const habitResults = await databasePool.query(habitQuery, queryParams);

    return {
      habits: habitResults.rows,
      total: totalRecords,
      page: pageNum,
      totalPages: Math.ceil(totalRecords / itemsPerPage)
    };
  }

  static async findHabitByIdentifier(habitIdentifier: number, ownerUserId: number): Promise<HabitWithStreak | null> {
    const habitQuery = await databasePool.query(
      `SELECT h.*, 
              COALESCE(current_streak.streak, 0) as current_streak,
              COALESCE(longest_streak.streak, 0) as longest_streak
       FROM habits h
       LEFT JOIN LATERAL (
         SELECT COUNT(*) as streak
         FROM habit_logs hl
         WHERE hl.habit_id = h.id 
         AND hl.completed_date <= CURRENT_DATE
         ORDER BY hl.completed_date DESC
       ) current_streak ON true
       LEFT JOIN LATERAL (
         SELECT MAX(streak_count) as streak
         FROM (
           SELECT COUNT(*) as streak_count
           FROM habit_logs hl
           WHERE hl.habit_id = h.id
           GROUP BY (hl.completed_date - ROW_NUMBER() OVER (ORDER BY hl.completed_date))
         ) streaks
       ) longest_streak ON true
       WHERE h.id = $1 AND h.user_id = $2`,
      [habitIdentifier, ownerUserId]
    );

    return habitQuery.rows.length > 0 ? habitQuery.rows[0] : null;
  }

  static async modifyHabitDetails(habitIdentifier: number, ownerUserId: number, modificationData: UpdateHabitRequest): Promise<Habit | null> {
    const updateFields: string[] = [];
    const fieldValues: any[] = [];
    let parameterIndex = 0;

    Object.entries(modificationData).forEach(([fieldName, fieldValue]) => {
      if (fieldValue !== undefined) {
        parameterIndex++;
        updateFields.push(`${fieldName} = $${parameterIndex}`);
        fieldValues.push(fieldValue);
      }
    });

    if (updateFields.length === 0) {
      throw new Error('No fields to update');
    }

    // Include timestamp update
    parameterIndex++;
    updateFields.push(`updated_at = $${parameterIndex}`);
    fieldValues.push(new Date());

    // Append WHERE clause parameters
    fieldValues.push(habitIdentifier, ownerUserId);

    const updateQuery = `
      UPDATE habits 
      SET ${updateFields.join(', ')} 
      WHERE id = $${parameterIndex + 1} AND user_id = $${parameterIndex + 2}
      RETURNING *
    `;

    const updateResult = await databasePool.query(updateQuery, fieldValues);
    return updateResult.rows.length > 0 ? updateResult.rows[0] : null;
  }

  static async removeHabit(habitIdentifier: number, ownerUserId: number): Promise<boolean> {
    const deleteResult = await databasePool.query(
      'DELETE FROM habits WHERE id = $1 AND user_id = $2',
      [habitIdentifier, ownerUserId]
    );

    return (deleteResult.rowCount || 0) > 0;
  }

  static async recordHabitCompletion(habitIdentifier: number, ownerUserId: number, completionDate?: string): Promise<HabitLog> {
    // Confirm habit ownership
    const ownershipCheck = await databasePool.query(
      'SELECT id FROM habits WHERE id = $1 AND user_id = $2',
      [habitIdentifier, ownerUserId]
    );

    if (ownershipCheck.rows.length === 0) {
      throw new Error('Habit not found');
    }

    const logDate = completionDate || dayjs().format('YYYY-MM-DD');

    try {
      const insertLog = await databasePool.query(
        'INSERT INTO habit_logs (habit_id, completed_date) VALUES ($1, $2) RETURNING *',
        [habitIdentifier, logDate]
      );
      return insertLog.rows[0];
    } catch (error: any) {
      if (error.code === '23505') { // Duplicate entry constraint
        throw new Error('Habit already completed for this date');
      }
      throw error;
    }
  }

  static async retrieveHabitHistory(habitIdentifier: number, ownerUserId: number, dayCount: number = 7): Promise<HabitLog[]> {
    // Validate habit ownership
    const habitValidation = await databasePool.query(
      'SELECT id FROM habits WHERE id = $1 AND user_id = $2',
      [habitIdentifier, ownerUserId]
    );

    if (habitValidation.rows.length === 0) {
      throw new Error('Habit not found');
    }

    const historyQuery = await databasePool.query(
      `SELECT * FROM habit_logs 
       WHERE habit_id = $1 
       AND completed_date >= CURRENT_DATE - INTERVAL '${dayCount} days'
       ORDER BY completed_date DESC`,
      [habitIdentifier]
    );

    return historyQuery.rows;
  }
}