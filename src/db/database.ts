import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DEFAULT_DB_PATH = path.join(__dirname, '..', '..', 'data', 'clinic.db');

export async function getDatabase(): Promise<Database<sqlite3.Database, sqlite3.Statement>> {
  const dbPath = process.env.CLINIC_DB_PATH || DEFAULT_DB_PATH;
  
  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });
  
  await initializeSchema(db);
  return db;
}

async function initializeSchema(db: Database): Promise<void> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      medical_record_number TEXT UNIQUE NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      date_of_birth TEXT NOT NULL,
      gender TEXT NOT NULL CHECK (gender IN ('male', 'female', 'other', 'unknown')),
      phone TEXT NOT NULL,
      email TEXT,
      address_street TEXT,
      address_city TEXT,
      address_postal_code TEXT,
      address_country TEXT,
      emergency_contact_name TEXT,
      emergency_contact_phone TEXT,
      emergency_contact_relationship TEXT,
      allergies TEXT,
      medical_history TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_patients_name ON patients(last_name, first_name);
    CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients(phone);
    CREATE INDEX IF NOT EXISTS idx_patients_mrn ON patients(medical_record_number);

    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      visit_type TEXT NOT NULL CHECK (visit_type IN ('new_patient', 'follow_up', 'routine', 'urgent', 'procedure')),
      chief_complaint TEXT NOT NULL,
      history_of_present_illness TEXT,
      vital_signs_bp TEXT,
      vital_signs_hr INTEGER,
      vital_signs_temp REAL,
      vital_signs_rr INTEGER,
      vital_signs_o2sat REAL,
      vital_signs_weight REAL,
      vital_signs_height REAL,
      vital_signs_bmi REAL,
      physical_examination TEXT,
      assessment_and_plan TEXT,
      diagnosis_codes TEXT,
      clinical_notes TEXT,
      provider_name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_visits_patient ON visits(patient_id);
    CREATE INDEX IF NOT EXISTS idx_visits_date ON visits(visit_date);

    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      appointment_date TEXT NOT NULL,
      appointment_time TEXT NOT NULL,
      duration_minutes INTEGER DEFAULT 30,
      appointment_type TEXT NOT NULL CHECK (appointment_type IN ('consultation', 'follow_up', 'procedure', 'routine_check')),
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'confirmed', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show')),
      reason TEXT,
      notes TEXT,
      provider_name TEXT NOT NULL,
      room TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);
    CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id);
    CREATE INDEX IF NOT EXISTS idx_appointments_provider ON appointments(provider_name);

    CREATE TABLE IF NOT EXISTS prescriptions (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      visit_id TEXT,
      medication_name TEXT NOT NULL,
      dosage TEXT NOT NULL,
      frequency TEXT NOT NULL,
      route TEXT NOT NULL CHECK (route IN ('oral', 'iv', 'im', 'sc', 'topical', 'inhalation', 'other')),
      duration TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      refills INTEGER DEFAULT 0,
      instructions TEXT,
      prescribed_by TEXT NOT NULL,
      prescribed_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'discontinued', 'on_hold')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
      FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_prescriptions_patient ON prescriptions(patient_id);
    CREATE INDEX IF NOT EXISTS idx_prescriptions_status ON prescriptions(status);
  `);
}
