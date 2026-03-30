import { z } from 'zod';
import { getDatabase } from '../db/database.js';
import type { Visit } from '../types.js';
import crypto from 'crypto';

const generateId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

// Schemas
export const CreateVisitSchema = z.object({
  patient_id: z.string(),
  visit_date: z.string().datetime().optional(),
  visit_type: z.enum(['new_patient', 'follow_up', 'routine', 'urgent', 'procedure']),
  chief_complaint: z.string(),
  provider_name: z.string()
});

export const UpdateVisitNotesSchema = z.object({
  visit_id: z.string(),
  history_of_present_illness: z.string().optional(),
  vital_signs: z.object({
    blood_pressure: z.string().optional(),
    heart_rate: z.number().optional(),
    temperature: z.number().optional(),
    respiratory_rate: z.number().optional(),
    oxygen_saturation: z.number().optional(),
    weight: z.number().optional(),
    height: z.number().optional(),
    bmi: z.number().optional()
  }).optional(),
  physical_examination: z.string().optional(),
  assessment_and_plan: z.string().optional(),
  diagnosis_codes: z.array(z.string()).optional(),
  clinical_notes: z.string().optional()
});

export const GetPatientVisitsSchema = z.object({
  patient_id: z.string(),
  from_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.number().default(50)
});

export const GetVisitDetailsSchema = z.object({
  visit_id: z.string()
});

// Tool implementations
export async function createVisit(args: z.infer<typeof CreateVisitSchema>): Promise<any> {
  const db = await getDatabase();
  
  const patient = await db.get('SELECT id FROM patients WHERE id = ?', args.patient_id);
  if (!patient) {
    return { success: false, message: 'Patient not found' };
  }

  const visit: Visit = {
    id: generateId(),
    patient_id: args.patient_id,
    visit_date: args.visit_date || now(),
    visit_type: args.visit_type,
    chief_complaint: args.chief_complaint,
    provider_name: args.provider_name,
    created_at: now(),
    updated_at: now()
  };

  await db.run(`
    INSERT INTO visits (
      id, patient_id, visit_date, visit_type, chief_complaint, provider_name, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `, [visit.id, visit.patient_id, visit.visit_date, visit.visit_type, visit.chief_complaint, visit.provider_name, visit.created_at, visit.updated_at]);

  return {
    success: true,
    visit_id: visit.id,
    message: `Visit created successfully for patient ${args.patient_id}`
  };
}

export async function updateVisitNotes(args: z.infer<typeof UpdateVisitNotesSchema>): Promise<any> {
  const db = await getDatabase();
  
  const existing = await db.get('SELECT * FROM visits WHERE id = ?', args.visit_id);
  if (!existing) {
    return { success: false, message: 'Visit not found' };
  }

  const updates: string[] = [];
  const values: any[] = [];

  if (args.history_of_present_illness !== undefined) {
    updates.push('history_of_present_illness = ?');
    values.push(args.history_of_present_illness);
  }
  if (args.vital_signs) {
    if (args.vital_signs.blood_pressure !== undefined) {
      updates.push('vital_signs_bp = ?');
      values.push(args.vital_signs.blood_pressure);
    }
    if (args.vital_signs.heart_rate !== undefined) {
      updates.push('vital_signs_hr = ?');
      values.push(args.vital_signs.heart_rate);
    }
    if (args.vital_signs.temperature !== undefined) {
      updates.push('vital_signs_temp = ?');
      values.push(args.vital_signs.temperature);
    }
    if (args.vital_signs.respiratory_rate !== undefined) {
      updates.push('vital_signs_rr = ?');
      values.push(args.vital_signs.respiratory_rate);
    }
    if (args.vital_signs.oxygen_saturation !== undefined) {
      updates.push('vital_signs_o2sat = ?');
      values.push(args.vital_signs.oxygen_saturation);
    }
    if (args.vital_signs.weight !== undefined) {
      updates.push('vital_signs_weight = ?');
      values.push(args.vital_signs.weight);
    }
    if (args.vital_signs.height !== undefined) {
      updates.push('vital_signs_height = ?');
      values.push(args.vital_signs.height);
    }
    if (args.vital_signs.bmi !== undefined) {
      updates.push('vital_signs_bmi = ?');
      values.push(args.vital_signs.bmi);
    }
  }
  if (args.physical_examination !== undefined) {
    updates.push('physical_examination = ?');
    values.push(args.physical_examination);
  }
  if (args.assessment_and_plan !== undefined) {
    updates.push('assessment_and_plan = ?');
    values.push(args.assessment_and_plan);
  }
  if (args.diagnosis_codes !== undefined) {
    updates.push('diagnosis_codes = ?');
    values.push(args.diagnosis_codes.join(', '));
  }
  if (args.clinical_notes !== undefined) {
    updates.push('clinical_notes = ?');
    values.push(args.clinical_notes);
  }

  if (updates.length === 0) {
    return { success: false, message: 'No updates provided' };
  }

  updates.push('updated_at = ?');
  values.push(now());
  values.push(args.visit_id);

  await db.run(`UPDATE visits SET ${updates.join(', ')} WHERE id = ?`, values);

  return {
    success: true,
    message: 'Visit notes updated successfully'
  };
}

export async function getPatientVisits(args: z.infer<typeof GetPatientVisitsSchema>): Promise<any> {
  const db = await getDatabase();
  
  const patient = await db.get('SELECT id FROM patients WHERE id = ?', args.patient_id);
  if (!patient) {
    return { success: false, message: 'Patient not found' };
  }

  let query = 'SELECT * FROM visits WHERE patient_id = ?';
  const params: any[] = [args.patient_id];

  if (args.from_date) {
    query += ' AND visit_date >= ?';
    params.push(`${args.from_date}T00:00:00.000Z`);
  }
  if (args.to_date) {
    query += ' AND visit_date <= ?';
    params.push(`${args.to_date}T23:59:59.999Z`);
  }

  query += ' ORDER BY visit_date DESC LIMIT ?';
  params.push(args.limit);

  const visits = await db.all(query, params);

  return {
    success: true,
    count: visits.length,
    visits: visits.map(formatVisit)
  };
}

export async function getVisitDetails(args: z.infer<typeof GetVisitDetailsSchema>): Promise<any> {
  const db = await getDatabase();
  
  const visit = await db.get('SELECT * FROM visits WHERE id = ?', args.visit_id);
  if (!visit) {
    return { success: false, message: 'Visit not found' };
  }

  const prescriptions = await db.all('SELECT * FROM prescriptions WHERE visit_id = ?', args.visit_id);

  return {
    success: true,
    visit: formatVisit(visit),
    prescriptions: prescriptions.map(formatPrescription)
  };
}

function formatVisit(row: any): any {
  return {
    id: row.id,
    patient_id: row.patient_id,
    visit_date: row.visit_date,
    visit_type: row.visit_type,
    chief_complaint: row.chief_complaint,
    history_of_present_illness: row.history_of_present_illness,
    vital_signs: {
      blood_pressure: row.vital_signs_bp,
      heart_rate: row.vital_signs_hr,
      temperature: row.vital_signs_temp,
      respiratory_rate: row.vital_signs_rr,
      oxygen_saturation: row.vital_signs_o2sat,
      weight: row.vital_signs_weight,
      height: row.vital_signs_height,
      bmi: row.vital_signs_bmi
    },
    physical_examination: row.physical_examination,
    assessment_and_plan: row.assessment_and_plan,
    diagnosis_codes: row.diagnosis_codes ? row.diagnosis_codes.split(', ').filter((c: string) => c) : [],
    clinical_notes: row.clinical_notes,
    provider_name: row.provider_name,
    created_at: row.created_at,
    updated_at: row.updated_at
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
