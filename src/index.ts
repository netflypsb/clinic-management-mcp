#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
  ErrorCode,
  McpError
} from '@modelcontextprotocol/sdk/types.js';

// Import tools
import {
  RegisterPatientSchema,
  GetPatientSchema,
  UpdatePatientSchema,
  SearchPatientsSchema,
  registerPatient,
  getPatient,
  updatePatient,
  searchPatients
} from './tools/patients.js';

import {
  CreateVisitSchema,
  UpdateVisitNotesSchema,
  GetPatientVisitsSchema,
  GetVisitDetailsSchema,
  createVisit,
  updateVisitNotes,
  getPatientVisits,
  getVisitDetails
} from './tools/visits.js';

import {
  ScheduleAppointmentSchema,
  UpdateAppointmentSchema,
  GetAppointmentsSchema,
  CancelAppointmentSchema,
  scheduleAppointment,
  updateAppointment,
  getAppointments,
  cancelAppointment
} from './tools/appointments.js';

import {
  CreatePrescriptionSchema,
  UpdatePrescriptionSchema,
  GetPatientPrescriptionsSchema,
  GetActivePrescriptionsSchema,
  createPrescription,
  updatePrescription,
  getPatientPrescriptions,
  getActivePrescriptions
} from './tools/prescriptions.js';

// Tool definitions
const TOOLS = [
  {
    name: 'register_patient',
    description: 'Register a new patient with complete demographic information',
    inputSchema: {
      type: 'object',
      properties: {
        first_name: { type: 'string', description: 'Patient first name' },
        last_name: { type: 'string', description: 'Patient last name' },
        date_of_birth: { type: 'string', format: 'date', description: 'Date of birth (YYYY-MM-DD)' },
        gender: { type: 'string', enum: ['male', 'female', 'other', 'unknown'], description: 'Patient gender' },
        phone: { type: 'string', description: 'Contact phone number' },
        email: { type: 'string', format: 'email', description: 'Email address (optional)' },
        address: {
          type: 'object',
          properties: {
            street: { type: 'string' },
            city: { type: 'string' },
            postal_code: { type: 'string' },
            country: { type: 'string' }
          },
          description: 'Address (optional)'
        },
        emergency_contact: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            phone: { type: 'string' },
            relationship: { type: 'string' }
          },
          description: 'Emergency contact (optional)'
        },
        allergies: { type: 'array', items: { type: 'string' }, description: 'List of allergies (optional)' },
        medical_history: { type: 'string', description: 'Medical history notes (optional)' }
      },
      required: ['first_name', 'last_name', 'date_of_birth', 'gender', 'phone']
    }
  },
  {
    name: 'get_patient',
    description: 'Retrieve patient record by ID, MRN, or search by name/phone',
    inputSchema: {
      type: 'object',
      properties: {
        patient_id: { type: 'string', description: 'Patient UUID' },
        medical_record_number: { type: 'string', description: 'Medical Record Number' },
        search_term: { type: 'string', description: 'Name or phone number to search' }
      }
    }
  },
  {
    name: 'update_patient',
    description: 'Update patient demographic or contact information',
    inputSchema: {
      type: 'object',
      properties: {
        patient_id: { type: 'string', description: 'Patient ID to update' },
        updates: {
          type: 'object',
          properties: {
            first_name: { type: 'string' },
            last_name: { type: 'string' },
            phone: { type: 'string' },
            email: { type: 'string', format: 'email' },
            address: {
              type: 'object',
              properties: {
                street: { type: 'string' },
                city: { type: 'string' },
                postal_code: { type: 'string' },
                country: { type: 'string' }
              }
            },
            emergency_contact: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                phone: { type: 'string' },
                relationship: { type: 'string' }
              }
            },
            allergies: { type: 'array', items: { type: 'string' } },
            medical_history: { type: 'string' }
          },
          description: 'Fields to update'
        }
      },
      required: ['patient_id', 'updates']
    }
  },
  {
    name: 'search_patients',
    description: 'Search patients by name, phone, DOB, or registration date range',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Search by name (partial match)' },
        phone: { type: 'string', description: 'Search by phone number' },
        date_of_birth: { type: 'string', format: 'date', description: 'Exact date of birth match' },
        registered_after: { type: 'string', format: 'date', description: 'Registered on or after this date' },
        registered_before: { type: 'string', format: 'date', description: 'Registered on or before this date' },
        limit: { type: 'number', default: 50, description: 'Maximum results to return' }
      }
    }
  },
  {
    name: 'create_visit',
    description: 'Create a new visit record for a patient',
    inputSchema: {
      type: 'object',
      properties: {
        patient_id: { type: 'string', description: 'Patient ID' },
        visit_date: { type: 'string', format: 'date-time', description: 'Visit timestamp (defaults to now)' },
        visit_type: { type: 'string', enum: ['new_patient', 'follow_up', 'routine', 'urgent', 'procedure'], description: 'Type of visit' },
        chief_complaint: { type: 'string', description: 'Primary reason for visit' },
        provider_name: { type: 'string', description: 'Healthcare provider name' }
      },
      required: ['patient_id', 'visit_type', 'chief_complaint', 'provider_name']
    }
  },
  {
    name: 'update_visit_notes',
    description: 'Update clinical notes, vitals, assessment and plan for a visit',
    inputSchema: {
      type: 'object',
      properties: {
        visit_id: { type: 'string', description: 'Visit ID to update' },
        history_of_present_illness: { type: 'string', description: 'HPI narrative' },
        vital_signs: {
          type: 'object',
          properties: {
            blood_pressure: { type: 'string' },
            heart_rate: { type: 'number' },
            temperature: { type: 'number' },
            respiratory_rate: { type: 'number' },
            oxygen_saturation: { type: 'number' },
            weight: { type: 'number' },
            height: { type: 'number' },
            bmi: { type: 'number' }
          },
          description: 'Vital signs'
        },
        physical_examination: { type: 'string', description: 'Physical exam findings' },
        assessment_and_plan: { type: 'string', description: 'Assessment and plan' },
        diagnosis_codes: { type: 'array', items: { type: 'string' }, description: 'ICD-10 diagnosis codes' },
        clinical_notes: { type: 'string', description: 'Additional clinical notes' }
      },
      required: ['visit_id']
    }
  },
  {
    name: 'get_patient_visits',
    description: 'Get all visit records for a patient, optionally filtered by date range',
    inputSchema: {
      type: 'object',
      properties: {
        patient_id: { type: 'string', description: 'Patient ID' },
        from_date: { type: 'string', format: 'date', description: 'Start date filter' },
        to_date: { type: 'string', format: 'date', description: 'End date filter' },
        limit: { type: 'number', default: 50, description: 'Maximum results' }
      },
      required: ['patient_id']
    }
  },
  {
    name: 'get_visit_details',
    description: 'Retrieve complete details of a specific visit including prescriptions',
    inputSchema: {
      type: 'object',
      properties: {
        visit_id: { type: 'string', description: 'Visit ID' }
      },
      required: ['visit_id']
    }
  },
  {
    name: 'schedule_appointment',
    description: 'Schedule a new appointment for a patient',
    inputSchema: {
      type: 'object',
      properties: {
        patient_id: { type: 'string', description: 'Patient ID' },
        appointment_date: { type: 'string', format: 'date', description: 'Appointment date (YYYY-MM-DD)' },
        appointment_time: { type: 'string', pattern: '^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$', description: 'Appointment time (HH:MM)' },
        duration_minutes: { type: 'number', default: 30, description: 'Duration in minutes' },
        appointment_type: { type: 'string', enum: ['consultation', 'follow_up', 'procedure', 'routine_check'], description: 'Type of appointment' },
        reason: { type: 'string', description: 'Reason for appointment' },
        provider_name: { type: 'string', description: 'Provider name' },
        room: { type: 'string', description: 'Room number' }
      },
      required: ['patient_id', 'appointment_date', 'appointment_time', 'appointment_type', 'provider_name']
    }
  },
  {
    name: 'update_appointment',
    description: 'Update appointment status, time, or details',
    inputSchema: {
      type: 'object',
      properties: {
        appointment_id: { type: 'string', description: 'Appointment ID' },
        status: { type: 'string', enum: ['scheduled', 'confirmed', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show'], description: 'Appointment status' },
        appointment_date: { type: 'string', format: 'date', description: 'New date' },
        appointment_time: { type: 'string', description: 'New time' },
        notes: { type: 'string', description: 'Appointment notes' }
      },
      required: ['appointment_id']
    }
  },
  {
    name: 'get_appointments',
    description: 'Get appointments filtered by date, provider, patient, or status',
    inputSchema: {
      type: 'object',
      properties: {
        date: { type: 'string', format: 'date', description: 'Specific date' },
        date_from: { type: 'string', format: 'date', description: 'Start date range' },
        date_to: { type: 'string', format: 'date', description: 'End date range' },
        provider_name: { type: 'string', description: 'Filter by provider' },
        patient_id: { type: 'string', description: 'Filter by patient' },
        status: { type: 'string', description: 'Filter by status' }
      }
    }
  },
  {
    name: 'cancel_appointment',
    description: 'Cancel an appointment with optional reason',
    inputSchema: {
      type: 'object',
      properties: {
        appointment_id: { type: 'string', description: 'Appointment ID' },
        reason: { type: 'string', description: 'Cancellation reason' }
      },
      required: ['appointment_id']
    }
  },
  {
    name: 'create_prescription',
    description: 'Create a new medication prescription for a patient',
    inputSchema: {
      type: 'object',
      properties: {
        patient_id: { type: 'string', description: 'Patient ID' },
        visit_id: { type: 'string', description: 'Associated visit ID (optional)' },
        medication_name: { type: 'string', description: 'Medication name' },
        dosage: { type: 'string', description: 'Dosage (e.g., 500mg)' },
        frequency: { type: 'string', description: 'Frequency (e.g., twice daily)' },
        route: { type: 'string', enum: ['oral', 'iv', 'im', 'sc', 'topical', 'inhalation', 'other'], description: 'Administration route' },
        duration: { type: 'string', description: 'Duration (e.g., 7 days)' },
        quantity: { type: 'number', description: 'Quantity prescribed' },
        refills: { type: 'number', default: 0, description: 'Number of refills' },
        instructions: { type: 'string', description: 'Special instructions' },
        prescribed_by: { type: 'string', description: 'Prescribing provider' },
        prescribed_date: { type: 'string', format: 'date', description: 'Prescription date (YYYY-MM-DD)' }
      },
      required: ['patient_id', 'medication_name', 'dosage', 'frequency', 'route', 'duration', 'quantity', 'prescribed_by', 'prescribed_date']
    }
  },
  {
    name: 'update_prescription',
    description: 'Update prescription status or modify details',
    inputSchema: {
      type: 'object',
      properties: {
        prescription_id: { type: 'string', description: 'Prescription ID' },
        status: { type: 'string', enum: ['active', 'completed', 'discontinued', 'on_hold'], description: 'Prescription status' },
        refills: { type: 'number', description: 'Number of refills remaining' },
        instructions: { type: 'string', description: 'Updated instructions' }
      },
      required: ['prescription_id']
    }
  },
  {
    name: 'get_patient_prescriptions',
    description: 'Get prescriptions for a patient, optionally filtered by status',
    inputSchema: {
      type: 'object',
      properties: {
        patient_id: { type: 'string', description: 'Patient ID' },
        status: { type: 'string', enum: ['active', 'completed', 'discontinued', 'on_hold', 'all'], default: 'all', description: 'Filter by status' },
        from_date: { type: 'string', format: 'date', description: 'Start date' },
        to_date: { type: 'string', format: 'date', description: 'End date' }
      },
      required: ['patient_id']
    }
  },
  {
    name: 'get_active_prescriptions',
    description: 'Get all active prescriptions for a patient',
    inputSchema: {
      type: 'object',
      properties: {
        patient_id: { type: 'string', description: 'Patient ID' }
      },
      required: ['patient_id']
    }
  }
];

// Resource definitions
const RESOURCES = [
  {
    uri: 'clinic://patients/all',
    name: 'All Patients',
    description: 'List of all registered patients',
    mimeType: 'application/json'
  },
  {
    uri: 'clinic://appointments/today',
    name: "Today's Appointments",
    description: "Appointments scheduled for today",
    mimeType: 'application/json'
  },
  {
    uri: 'clinic://appointments/tomorrow',
    name: "Tomorrow's Appointments",
    description: "Appointments scheduled for tomorrow",
    mimeType: 'application/json'
  },
  {
    uri: 'clinic://appointments/this-week',
    name: "This Week's Appointments",
    description: "Appointments scheduled for this week",
    mimeType: 'application/json'
  }
];

// Resource templates
const RESOURCE_TEMPLATES = [
  {
    uriTemplate: 'patients://{patient_id}',
    name: 'Patient Record',
    description: 'Complete patient record by ID',
    mimeType: 'application/json'
  },
  {
    uriTemplate: 'patients://{patient_id}/visits',
    name: 'Patient Visit History',
    description: 'All visits for a specific patient',
    mimeType: 'application/json'
  },
  {
    uriTemplate: 'patients://{patient_id}/prescriptions',
    name: 'Patient Prescriptions',
    description: 'All prescriptions for a specific patient',
    mimeType: 'application/json'
  },
  {
    uriTemplate: 'patients://{patient_id}/appointments',
    name: 'Patient Appointments',
    description: 'All appointments for a specific patient',
    mimeType: 'application/json'
  },
  {
    uriTemplate: 'visits://{visit_id}',
    name: 'Visit Details',
    description: 'Detailed visit information',
    mimeType: 'application/json'
  },
  {
    uriTemplate: 'appointments://{date}',
    name: 'Appointments by Date',
    description: 'Appointments for a specific date (YYYY-MM-DD)',
    mimeType: 'application/json'
  }
];

// Prompt definitions
const PROMPTS = [
  {
    name: 'new_patient_intake',
    description: 'Template for conducting a new patient intake interview',
    arguments: [
      {
        name: 'patient_name',
        description: 'Patient name',
        required: true
      }
    ]
  },
  {
    name: 'soap_note',
    description: 'Template for creating a structured SOAP note',
    arguments: [
      {
        name: 'chief_complaint',
        description: 'Chief complaint',
        required: true
      }
    ]
  },
  {
    name: 'follow_up_visit',
    description: 'Template for follow-up visit documentation',
    arguments: [
      {
        name: 'previous_visit_date',
        description: 'Date of previous visit',
        required: true
      }
    ]
  },
  {
    name: 'prescription_review',
    description: 'Template for reviewing patient medications',
    arguments: [
      {
        name: 'patient_name',
        description: 'Patient name',
        required: true
      }
    ]
  }
];

// Server setup
const server = new Server(
  {
    name: 'clinic-management-mcp',
    version: '1.0.0'
  },
  {
    capabilities: {
      tools: {},
      resources: {},
      prompts: {}
    }
  }
);

// Tool handlers
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      // Patient tools
      case 'register_patient':
        return { content: [{ type: 'text', text: JSON.stringify(await registerPatient(RegisterPatientSchema.parse(args))) }] };
      case 'get_patient':
        return { content: [{ type: 'text', text: JSON.stringify(await getPatient(GetPatientSchema.parse(args))) }] };
      case 'update_patient':
        return { content: [{ type: 'text', text: JSON.stringify(await updatePatient(UpdatePatientSchema.parse(args))) }] };
      case 'search_patients':
        return { content: [{ type: 'text', text: JSON.stringify(await searchPatients(SearchPatientsSchema.parse(args))) }] };
      
      // Visit tools
      case 'create_visit':
        return { content: [{ type: 'text', text: JSON.stringify(await createVisit(CreateVisitSchema.parse(args))) }] };
      case 'update_visit_notes':
        return { content: [{ type: 'text', text: JSON.stringify(await updateVisitNotes(UpdateVisitNotesSchema.parse(args))) }] };
      case 'get_patient_visits':
        return { content: [{ type: 'text', text: JSON.stringify(await getPatientVisits(GetPatientVisitsSchema.parse(args))) }] };
      case 'get_visit_details':
        return { content: [{ type: 'text', text: JSON.stringify(await getVisitDetails(GetVisitDetailsSchema.parse(args))) }] };
      
      // Appointment tools
      case 'schedule_appointment':
        return { content: [{ type: 'text', text: JSON.stringify(await scheduleAppointment(ScheduleAppointmentSchema.parse(args))) }] };
      case 'update_appointment':
        return { content: [{ type: 'text', text: JSON.stringify(await updateAppointment(UpdateAppointmentSchema.parse(args))) }] };
      case 'get_appointments':
        return { content: [{ type: 'text', text: JSON.stringify(await getAppointments(GetAppointmentsSchema.parse(args))) }] };
      case 'cancel_appointment':
        return { content: [{ type: 'text', text: JSON.stringify(await cancelAppointment(CancelAppointmentSchema.parse(args))) }] };
      
      // Prescription tools
      case 'create_prescription':
        return { content: [{ type: 'text', text: JSON.stringify(await createPrescription(CreatePrescriptionSchema.parse(args))) }] };
      case 'update_prescription':
        return { content: [{ type: 'text', text: JSON.stringify(await updatePrescription(UpdatePrescriptionSchema.parse(args))) }] };
      case 'get_patient_prescriptions':
        return { content: [{ type: 'text', text: JSON.stringify(await getPatientPrescriptions(GetPatientPrescriptionsSchema.parse(args))) }] };
      case 'get_active_prescriptions':
        return { content: [{ type: 'text', text: JSON.stringify(await getActivePrescriptions(GetActivePrescriptionsSchema.parse(args))) }] };
      
      default:
        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
    }
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return {
        content: [{ type: 'text', text: JSON.stringify({ success: false, message: 'Validation error', errors: error.errors }) }],
        isError: true
      };
    }
    return {
      content: [{ type: 'text', text: JSON.stringify({ success: false, message: error.message }) }],
      isError: true
    };
  }
});

// Resource handlers
server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: RESOURCES
}));

server.setRequestHandler(ListPromptsRequestSchema, async () => ({
  prompts: PROMPTS
}));

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Clinic Management MCP Server running on stdio');
}

main().catch(console.error);
