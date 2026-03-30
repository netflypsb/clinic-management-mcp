export interface Patient {
  id: string;
  medical_record_number: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other' | 'unknown';
  phone: string;
  email?: string;
  address_street?: string;
  address_city?: string;
  address_postal_code?: string;
  address_country?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relationship?: string;
  allergies?: string;
  medical_history?: string;
  created_at: string;
  updated_at: string;
}

export interface Visit {
  id: string;
  patient_id: string;
  visit_date: string;
  visit_type: 'new_patient' | 'follow_up' | 'routine' | 'urgent' | 'procedure';
  chief_complaint: string;
  history_of_present_illness?: string;
  vital_signs_bp?: string;
  vital_signs_hr?: number;
  vital_signs_temp?: number;
  vital_signs_rr?: number;
  vital_signs_o2sat?: number;
  vital_signs_weight?: number;
  vital_signs_height?: number;
  vital_signs_bmi?: number;
  physical_examination?: string;
  assessment_and_plan?: string;
  diagnosis_codes?: string;
  clinical_notes?: string;
  provider_name: string;
  created_at: string;
  updated_at: string;
}

export interface Appointment {
  id: string;
  patient_id: string;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  appointment_type: 'consultation' | 'follow_up' | 'procedure' | 'routine_check';
  status: 'scheduled' | 'confirmed' | 'checked_in' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  reason?: string;
  notes?: string;
  provider_name: string;
  room?: string;
  created_at: string;
  updated_at: string;
}

export interface Prescription {
  id: string;
  patient_id: string;
  visit_id?: string;
  medication_name: string;
  dosage: string;
  frequency: string;
  route: 'oral' | 'iv' | 'im' | 'sc' | 'topical' | 'inhalation' | 'other';
  duration: string;
  quantity: number;
  refills: number;
  instructions?: string;
  prescribed_by: string;
  prescribed_date: string;
  status: 'active' | 'completed' | 'discontinued' | 'on_hold';
  created_at: string;
  updated_at: string;
}
