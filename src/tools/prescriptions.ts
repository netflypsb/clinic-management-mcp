import { z } from 'zod';
import { getDatabase } from '../db/database.js';
import type { Prescription } from '../types.js';
import crypto from 'crypto';

const generateId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

// Schemas
export const CreatePrescriptionSchema = z.object({
  patient_id: z.string(),
  visit_id: z.string().optional(),
  medication_name: z.string(),
  dosage: z.string(),
  frequency: z.string(),
  route: z.enum(['oral', 'iv', 'im', 'sc', 'topical', 'inhalation', 'other']),
  duration: z.string(),
  quantity: z.number(),
  refills: z.number().default(0),
  instructions: z.string().optional(),
  prescribed_by: z.string(),
  prescribed_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

export const UpdatePrescriptionSchema = z.object({
  prescription_id: z.string(),
  status: z.enum(['active', 'completed', 'discontinued', 'on_hold']).optional(),
  refills: z.number().optional(),
  instructions: z.string().optional()
});

export const GetPatientPrescriptionsSchema = z.object({
  patient_id: z.string(),
  status: z.enum(['active', 'completed', 'discontinued', 'on_hold', 'all']).default('all'),
  from_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});

export const GetActivePrescriptionsSchema = z.object({
  patient_id: z.string()
});

// Tool implementations
export async function createPrescription(args: z.infer<typeof CreatePrescriptionSchema>): Promise<any> {
  const db = await getDatabase();
  
  const patient = await db.get('SELECT id FROM patients WHERE id = ?', args.patient_id);
  if (!patient) {
    return { success: false, message: 'Patient not found' };
  }

  if (args.visit_id) {
    const visit = await db.get('SELECT id FROM visits WHERE id = ?', args.visit_id);
    if (!visit) {
      return { success: false, message: 'Visit not found' };
    }
  }

  const prescription: Prescription = {
    id: generateId(),
    patient_id: args.patient_id,
    visit_id: args.visit_id,
    medication_name: args.medication_name,
    dosage: args.dosage,
    frequency: args.frequency,
    route: args.route,
    duration: args.duration,
    quantity: args.quantity,
    refills: args.refills,
    instructions: args.instructions,
    prescribed_by: args.prescribed_by,
    prescribed_date: args.prescribed_date,
    status: 'active',
    created_at: now(),
    updated_at: now()
  };

  await db.run(`
    INSERT INTO prescriptions (
      id, patient_id, visit_id, medication_name, dosage, frequency, route,
      duration, quantity, refills, instructions, prescribed_by, prescribed_date,
      status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    prescription.id, prescription.patient_id, prescription.visit_id, prescription.medication_name,
    prescription.dosage, prescription.frequency, prescription.route, prescription.duration,
    prescription.quantity, prescription.refills, prescription.instructions, prescription.prescribed_by,
    prescription.prescribed_date, prescription.status, prescription.created_at, prescription.updated_at
  ]);

  return {
    success: true,
    prescription_id: prescription.id,
    message: `Prescription created for ${args.medication_name}`
  };
}

export async function updatePrescription(args: z.infer<typeof UpdatePrescriptionSchema>): Promise<any> {
  const db = await getDatabase();
  
  const existing = await db.get('SELECT * FROM prescriptions WHERE id = ?', args.prescription_id);
  if (!existing) {
    return { success: false, message: 'Prescription not found' };
  }

  const updates: string[] = [];
  const values: any[] = [];

  if (args.status !== undefined) {
    updates.push('status = ?');
    values.push(args.status);
  }
  if (args.refills !== undefined) {
    updates.push('refills = ?');
    values.push(args.refills);
  }
  if (args.instructions !== undefined) {
    updates.push('instructions = ?');
    values.push(args.instructions);
  }

  if (updates.length === 0) {
    return { success: false, message: 'No updates provided' };
  }

  updates.push('updated_at = ?');
  values.push(now());
  values.push(args.prescription_id);

  await db.run(`UPDATE prescriptions SET ${updates.join(', ')} WHERE id = ?`, values);

  return {
    success: true,
    message: 'Prescription updated successfully'
  };
}

export async function getPatientPrescriptions(args: z.infer<typeof GetPatientPrescriptionsSchema>): Promise<any> {
  const db = await getDatabase();
  
  const patient = await db.get('SELECT id FROM patients WHERE id = ?', args.patient_id);
  if (!patient) {
    return { success: false, message: 'Patient not found' };
  }

  let query = 'SELECT * FROM prescriptions WHERE patient_id = ?';
  const params: any[] = [args.patient_id];

  if (args.status && args.status !== 'all') {
    query += ' AND status = ?';
    params.push(args.status);
  }
  if (args.from_date) {
    query += ' AND prescribed_date >= ?';
    params.push(args.from_date);
  }
  if (args.to_date) {
    query += ' AND prescribed_date <= ?';
    params.push(args.to_date);
  }

  query += ' ORDER BY prescribed_date DESC';

  const prescriptions = await db.all(query, params);

  return {
    success: true,
    count: prescriptions.length,
    prescriptions: prescriptions.map(formatPrescription)
  };
}

export async function getActivePrescriptions(args: z.infer<typeof GetActivePrescriptionsSchema>): Promise<any> {
  const db = await getDatabase();
  
  const patient = await db.get('SELECT id FROM patients WHERE id = ?', args.patient_id);
  if (!patient) {
    return { success: false, message: 'Patient not found' };
  }

  const prescriptions = await db.all(
    'SELECT * FROM prescriptions WHERE patient_id = ? AND status = ? ORDER BY prescribed_date DESC',
    [args.patient_id, 'active']
  );

  return {
    success: true,
    count: prescriptions.length,
    prescriptions: prescriptions.map(formatPrescription)
  };
}

function formatPrescription(row: any): any {
  return {
    id: row.id,
    patient_id: row.patient_id,
    visit_id: row.visit_id,
    medication_name: row.medication_name,
    dosage: row.dosage,
    frequency: row.frequency,
    route: row.route,
    duration: row.duration,
    quantity: row.quantity,
    refills: row.refills,
    instructions: row.instructions,
    prescribed_by: row.prescribed_by,
    prescribed_date: row.prescribed_date,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}
