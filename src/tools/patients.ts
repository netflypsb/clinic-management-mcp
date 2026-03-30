import { z } from 'zod';
import { getDatabase } from '../db/database.js';
import type { Patient } from '../types.js';
import crypto from 'crypto';

const generateId = () => crypto.randomUUID();
const generateMRN = () => `MRN${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
const now = () => new Date().toISOString();

// Schemas
export const RegisterPatientSchema = z.object({
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // YYYY-MM-DD
  gender: z.enum(['male', 'female', 'other', 'unknown']),
  phone: z.string().min(1),
  email: z.string().email().optional(),
  address: z.object({
    street: z.string(),
    city: z.string(),
    postal_code: z.string(),
    country: z.string()
  }).optional(),
  emergency_contact: z.object({
    name: z.string(),
    phone: z.string(),
    relationship: z.string()
  }).optional(),
  allergies: z.array(z.string()).optional(),
  medical_history: z.string().optional()
});

export const GetPatientSchema = z.object({
  patient_id: z.string().optional(),
  medical_record_number: z.string().optional(),
  search_term: z.string().optional()
});

export const UpdatePatientSchema = z.object({
  patient_id: z.string(),
  updates: z.object({
    first_name: z.string().min(1).optional(),
    last_name: z.string().min(1).optional(),
    phone: z.string().optional(),
    email: z.string().email().optional(),
    address: z.object({
      street: z.string(),
      city: z.string(),
      postal_code: z.string(),
      country: z.string()
    }).optional(),
    emergency_contact: z.object({
      name: z.string(),
      phone: z.string(),
      relationship: z.string()
    }).optional(),
    allergies: z.array(z.string()).optional(),
    medical_history: z.string().optional()
  })
});

export const SearchPatientsSchema = z.object({
  name: z.string().optional(),
  phone: z.string().optional(),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  registered_after: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  registered_before: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.number().default(50)
});

// Tool implementations
export async function registerPatient(args: z.infer<typeof RegisterPatientSchema>): Promise<any> {
  const db = await getDatabase();
  
  const patient: Patient = {
    id: generateId(),
    medical_record_number: generateMRN(),
    first_name: args.first_name,
    last_name: args.last_name,
    date_of_birth: args.date_of_birth,
    gender: args.gender,
    phone: args.phone,
    email: args.email,
    address_street: args.address?.street,
    address_city: args.address?.city,
    address_postal_code: args.address?.postal_code,
    address_country: args.address?.country,
    emergency_contact_name: args.emergency_contact?.name,
    emergency_contact_phone: args.emergency_contact?.phone,
    emergency_contact_relationship: args.emergency_contact?.relationship,
    allergies: args.allergies?.join(', '),
    medical_history: args.medical_history,
    created_at: now(),
    updated_at: now()
  };

  await db.run(`
    INSERT INTO patients (
      id, medical_record_number, first_name, last_name, date_of_birth, gender,
      phone, email, address_street, address_city, address_postal_code, address_country,
      emergency_contact_name, emergency_contact_phone, emergency_contact_relationship,
      allergies, medical_history, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    patient.id, patient.medical_record_number, patient.first_name, patient.last_name,
    patient.date_of_birth, patient.gender, patient.phone, patient.email,
    patient.address_street, patient.address_city, patient.address_postal_code, patient.address_country,
    patient.emergency_contact_name, patient.emergency_contact_phone, patient.emergency_contact_relationship,
    patient.allergies, patient.medical_history, patient.created_at, patient.updated_at
  ]);

  return {
    success: true,
    patient_id: patient.id,
    medical_record_number: patient.medical_record_number,
    message: `Patient ${patient.first_name} ${patient.last_name} registered successfully with MRN: ${patient.medical_record_number}`
  };
}

export async function getPatient(args: z.infer<typeof GetPatientSchema>): Promise<any> {
  const db = await getDatabase();
  
  let patient: any = null;
  
  if (args.patient_id) {
    patient = await db.get('SELECT * FROM patients WHERE id = ?', args.patient_id);
  } else if (args.medical_record_number) {
    patient = await db.get('SELECT * FROM patients WHERE medical_record_number = ?', args.medical_record_number);
  } else if (args.search_term) {
    const search = `%${args.search_term}%`;
    patient = await db.get(
      `SELECT * FROM patients WHERE 
       first_name LIKE ? OR last_name LIKE ? OR phone LIKE ? OR email LIKE ?
       ORDER BY last_name, first_name LIMIT 1`,
      [search, search, search, search]
    );
  }

  if (!patient) {
    return { success: false, message: 'Patient not found' };
  }

  return {
    success: true,
    patient: formatPatient(patient)
  };
}

export async function updatePatient(args: z.infer<typeof UpdatePatientSchema>): Promise<any> {
  const db = await getDatabase();
  
  const existing = await db.get('SELECT * FROM patients WHERE id = ?', args.patient_id);
  if (!existing) {
    return { success: false, message: 'Patient not found' };
  }

  const updates: string[] = [];
  const values: any[] = [];

  if (args.updates.first_name !== undefined) {
    updates.push('first_name = ?');
    values.push(args.updates.first_name);
  }
  if (args.updates.last_name !== undefined) {
    updates.push('last_name = ?');
    values.push(args.updates.last_name);
  }
  if (args.updates.phone !== undefined) {
    updates.push('phone = ?');
    values.push(args.updates.phone);
  }
  if (args.updates.email !== undefined) {
    updates.push('email = ?');
    values.push(args.updates.email);
  }
  if (args.updates.address) {
    updates.push('address_street = ?, address_city = ?, address_postal_code = ?, address_country = ?');
    values.push(args.updates.address.street, args.updates.address.city, args.updates.address.postal_code, args.updates.address.country);
  }
  if (args.updates.emergency_contact) {
    updates.push('emergency_contact_name = ?, emergency_contact_phone = ?, emergency_contact_relationship = ?');
    values.push(args.updates.emergency_contact.name, args.updates.emergency_contact.phone, args.updates.emergency_contact.relationship);
  }
  if (args.updates.allergies !== undefined) {
    updates.push('allergies = ?');
    values.push(args.updates.allergies.join(', '));
  }
  if (args.updates.medical_history !== undefined) {
    updates.push('medical_history = ?');
    values.push(args.updates.medical_history);
  }

  if (updates.length === 0) {
    return { success: false, message: 'No updates provided' };
  }

  updates.push('updated_at = ?');
  values.push(now());
  values.push(args.patient_id);

  await db.run(`UPDATE patients SET ${updates.join(', ')} WHERE id = ?`, values);

  return {
    success: true,
    message: 'Patient updated successfully'
  };
}

export async function searchPatients(args: z.infer<typeof SearchPatientsSchema>): Promise<any> {
  const db = await getDatabase();
  
  let query = 'SELECT * FROM patients WHERE 1=1';
  const params: any[] = [];

  if (args.name) {
    const search = `%${args.name}%`;
    query += ' AND (first_name LIKE ? OR last_name LIKE ?)';
    params.push(search, search);
  }
  if (args.phone) {
    query += ' AND phone LIKE ?';
    params.push(`%${args.phone}%`);
  }
  if (args.date_of_birth) {
    query += ' AND date_of_birth = ?';
    params.push(args.date_of_birth);
  }
  if (args.registered_after) {
    query += ' AND created_at >= ?';
    params.push(`${args.registered_after}T00:00:00.000Z`);
  }
  if (args.registered_before) {
    query += ' AND created_at <= ?';
    params.push(`${args.registered_before}T23:59:59.999Z`);
  }

  query += ' ORDER BY last_name, first_name LIMIT ?';
  params.push(args.limit);

  const patients = await db.all(query, params);

  return {
    success: true,
    count: patients.length,
    patients: patients.map(formatPatient)
  };
}

function formatPatient(row: any): any {
  return {
    id: row.id,
    medical_record_number: row.medical_record_number,
    first_name: row.first_name,
    last_name: row.last_name,
    date_of_birth: row.date_of_birth,
    gender: row.gender,
    phone: row.phone,
    email: row.email,
    address: row.address_street ? {
      street: row.address_street,
      city: row.address_city,
      postal_code: row.address_postal_code,
      country: row.address_country
    } : undefined,
    emergency_contact: row.emergency_contact_name ? {
      name: row.emergency_contact_name,
      phone: row.emergency_contact_phone,
      relationship: row.emergency_contact_relationship
    } : undefined,
    allergies: row.allergies ? row.allergies.split(', ').filter((a: string) => a) : [],
    medical_history: row.medical_history,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}
