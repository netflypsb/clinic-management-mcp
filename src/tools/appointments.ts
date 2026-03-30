import { z } from 'zod';
import { getDatabase } from '../db/database.js';
import type { Appointment } from '../types.js';
import crypto from 'crypto';

const generateId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

// Schemas
export const ScheduleAppointmentSchema = z.object({
  patient_id: z.string(),
  appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // YYYY-MM-DD
  appointment_time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/), // HH:MM
  duration_minutes: z.number().default(30),
  appointment_type: z.enum(['consultation', 'follow_up', 'procedure', 'routine_check']),
  reason: z.string().optional(),
  provider_name: z.string(),
  room: z.string().optional()
});

export const UpdateAppointmentSchema = z.object({
  appointment_id: z.string(),
  status: z.enum(['scheduled', 'confirmed', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show']).optional(),
  appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  appointment_time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  notes: z.string().optional()
});

export const GetAppointmentsSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  provider_name: z.string().optional(),
  patient_id: z.string().optional(),
  status: z.string().optional()
});

export const CancelAppointmentSchema = z.object({
  appointment_id: z.string(),
  reason: z.string().optional()
});

// Tool implementations
export async function scheduleAppointment(args: z.infer<typeof ScheduleAppointmentSchema>): Promise<any> {
  const db = await getDatabase();
  
  const patient = await db.get('SELECT id FROM patients WHERE id = ?', args.patient_id);
  if (!patient) {
    return { success: false, message: 'Patient not found' };
  }

  const appointment: Appointment = {
    id: generateId(),
    patient_id: args.patient_id,
    appointment_date: args.appointment_date,
    appointment_time: args.appointment_time,
    duration_minutes: args.duration_minutes,
    appointment_type: args.appointment_type,
    status: 'scheduled',
    reason: args.reason,
    provider_name: args.provider_name,
    room: args.room,
    created_at: now(),
    updated_at: now()
  };

  await db.run(`
    INSERT INTO appointments (
      id, patient_id, appointment_date, appointment_time, duration_minutes,
      appointment_type, status, reason, provider_name, room, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    appointment.id, appointment.patient_id, appointment.appointment_date, appointment.appointment_time,
    appointment.duration_minutes, appointment.appointment_type, appointment.status,
    appointment.reason, appointment.provider_name, appointment.room, appointment.created_at, appointment.updated_at
  ]);

  return {
    success: true,
    appointment_id: appointment.id,
    message: `Appointment scheduled for ${args.appointment_date} at ${args.appointment_time}`
  };
}

export async function updateAppointment(args: z.infer<typeof UpdateAppointmentSchema>): Promise<any> {
  const db = await getDatabase();
  
  const existing = await db.get('SELECT * FROM appointments WHERE id = ?', args.appointment_id);
  if (!existing) {
    return { success: false, message: 'Appointment not found' };
  }

  const updates: string[] = [];
  const values: any[] = [];

  if (args.status !== undefined) {
    updates.push('status = ?');
    values.push(args.status);
  }
  if (args.appointment_date !== undefined) {
    updates.push('appointment_date = ?');
    values.push(args.appointment_date);
  }
  if (args.appointment_time !== undefined) {
    updates.push('appointment_time = ?');
    values.push(args.appointment_time);
  }
  if (args.notes !== undefined) {
    updates.push('notes = ?');
    values.push(args.notes);
  }

  if (updates.length === 0) {
    return { success: false, message: 'No updates provided' };
  }

  updates.push('updated_at = ?');
  values.push(now());
  values.push(args.appointment_id);

  await db.run(`UPDATE appointments SET ${updates.join(', ')} WHERE id = ?`, values);

  return {
    success: true,
    message: 'Appointment updated successfully'
  };
}

export async function getAppointments(args: z.infer<typeof GetAppointmentsSchema>): Promise<any> {
  const db = await getDatabase();
  
  let query = `SELECT a.*, p.first_name, p.last_name, p.medical_record_number 
               FROM appointments a 
               JOIN patients p ON a.patient_id = p.id 
               WHERE 1=1`;
  const params: any[] = [];

  if (args.date) {
    query += ' AND a.appointment_date = ?';
    params.push(args.date);
  }
  if (args.date_from) {
    query += ' AND a.appointment_date >= ?';
    params.push(args.date_from);
  }
  if (args.date_to) {
    query += ' AND a.appointment_date <= ?';
    params.push(args.date_to);
  }
  if (args.provider_name) {
    query += ' AND a.provider_name = ?';
    params.push(args.provider_name);
  }
  if (args.patient_id) {
    query += ' AND a.patient_id = ?';
    params.push(args.patient_id);
  }
  if (args.status) {
    query += ' AND a.status = ?';
    params.push(args.status);
  }

  query += ' ORDER BY a.appointment_date, a.appointment_time';

  const appointments = await db.all(query, params);

  return {
    success: true,
    count: appointments.length,
    appointments: appointments.map(formatAppointment)
  };
}

export async function cancelAppointment(args: z.infer<typeof CancelAppointmentSchema>): Promise<any> {
  const db = await getDatabase();
  
  const existing = await db.get('SELECT * FROM appointments WHERE id = ?', args.appointment_id);
  if (!existing) {
    return { success: false, message: 'Appointment not found' };
  }

  const notes = existing.notes ? `${existing.notes}\n\nCancelled: ${args.reason || 'No reason provided'}` : `Cancelled: ${args.reason || 'No reason provided'}`;

  await db.run(`
    UPDATE appointments SET status = 'cancelled', notes = ?, updated_at = ? WHERE id = ?
  `, [notes, now(), args.appointment_id]);

  return {
    success: true,
    message: 'Appointment cancelled successfully'
  };
}

function formatAppointment(row: any): any {
  return {
    id: row.id,
    patient_id: row.patient_id,
    patient_name: `${row.first_name} ${row.last_name}`,
    medical_record_number: row.medical_record_number,
    appointment_date: row.appointment_date,
    appointment_time: row.appointment_time,
    duration_minutes: row.duration_minutes,
    appointment_type: row.appointment_type,
    status: row.status,
    reason: row.reason,
    notes: row.notes,
    provider_name: row.provider_name,
    room: row.room,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}
