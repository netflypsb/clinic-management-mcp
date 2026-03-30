# Clinic Management MCP Server - Stage 1 Plan

## Executive Summary

This document outlines the plan to build a **free** MCP (Model Context Protocol) server for clinic management, to be hosted on the MCP Marketplace. The server will enable any MCP client (Claude, Cursor, etc.) to manage patient registration, patient data, appointments, return visits, clinical notes, and prescriptions.

---

## 1. Project Overview

### 1.1 Purpose
Create an MCP server that allows healthcare providers to manage clinical workflows through AI assistants.

### 1.2 Target Users
- Small to medium-sized clinics
- Individual practitioners
- Healthcare administrative staff

### 1.3 Monetization Model
- **Free server** - No cost to users
- Focus on building reputation and ecosystem adoption

### 1.4 Technology Stack
- **Language**: TypeScript (Node.js 18+) or Python 3.10+
- **SDK**: Official MCP SDK (`@anthropic-ai/mcp-server` for TS or `mcp` for Python)
- **Storage**: SQLite (local, file-based) for portability
- **Transport**: stdio (standard for local MCP servers)

---

## 2. MCP Server Architecture

### 2.1 Core MCP Concepts to Implement

#### Tools (Actions)
Tools enable the AI to perform actions. Each tool:
- Has a unique name with clear description
- Uses JSON Schema for input validation
- Returns structured JSON responses
- May require user approval before execution

#### Resources (Data Access)
Resources provide read-only access to clinic data:
- Static resources: Fixed URIs (e.g., `patients://list`, `appointments://today`)
- Resource templates: Dynamic URIs with parameters (e.g., `patients://{patient_id}`, `visits://{patient_id}/history`)

#### Prompts (Templates)
Pre-built prompts for common clinical workflows:
- New patient intake summary
- Visit summary generation
- Clinical note templates

### 2.2 Server Capabilities

| Feature | Implementation |
|---------|---------------|
| Tools | Patient CRUD, Appointment CRUD, Visit notes, Prescriptions |
| Resources | Patient records, Visit history, Appointment schedules |
| Prompts | Clinical note templates, Intake forms |
| Notifications | Resource change notifications for data updates |

---

## 3. Data Model

### 3.1 Core Entities

#### Patient
```typescript
{
  id: string;                    // UUID
  medical_record_number: string;   // Clinic-specific MRN
  first_name: string;
  last_name: string;
  date_of_birth: string;         // ISO 8601
  gender: 'male' | 'female' | 'other' | 'unknown';
  phone: string;
  email?: string;
  address?: {
    street: string;
    city: string;
    postal_code: string;
    country: string;
  };
  emergency_contact?: {
    name: string;
    phone: string;
    relationship: string;
  };
  allergies?: string[];
  medical_history?: string;
  created_at: string;
  updated_at: string;
}
```

#### Visit
```typescript
{
  id: string;                    // UUID
  patient_id: string;
  visit_date: string;            // ISO 8601
  visit_type: 'new_patient' | 'follow_up' | 'routine' | 'urgent' | 'procedure';
  chief_complaint: string;
  history_of_present_illness?: string;
  vital_signs?: {
    blood_pressure?: string;
    heart_rate?: number;
    temperature?: number;
    respiratory_rate?: number;
    oxygen_saturation?: number;
    weight?: number;
    height?: number;
    bmi?: number;
  };
  physical_examination?: string;
  assessment_and_plan?: string;
  diagnosis_codes?: string[];    // ICD-10 codes
  clinical_notes?: string;
  provider_name: string;
  created_at: string;
  updated_at: string;
}
```

#### Appointment
```typescript
{
  id: string;                    // UUID
  patient_id: string;
  appointment_date: string;      // ISO 8601 (date)
  appointment_time: string;      // 24-hour format (HH:MM)
  duration_minutes: number;      // Default: 30
  appointment_type: 'consultation' | 'follow_up' | 'procedure' | 'routine_check';
  status: 'scheduled' | 'confirmed' | 'checked_in' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  reason?: string;
  notes?: string;
  provider_name: string;
  room?: string;
  created_at: string;
  updated_at: string;
}
```

#### Prescription
```typescript
{
  id: string;                    // UUID
  patient_id: string;
  visit_id: string;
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
```

---

## 4. MCP Tools Design

### 4.1 Patient Management Tools

#### `register_patient`
Register a new patient in the clinic system.
```json
{
  "name": "register_patient",
  "description": "Register a new patient with complete demographic information",
  "inputSchema": {
    "type": "object",
    "properties": {
      "first_name": { "type": "string" },
      "last_name": { "type": "string" },
      "date_of_birth": { "type": "string", "format": "date" },
      "gender": { "type": "string", "enum": ["male", "female", "other", "unknown"] },
      "phone": { "type": "string" },
      "email": { "type": "string", "format": "email" },
      "address": { "type": "object" },
      "emergency_contact": { "type": "object" },
      "allergies": { "type": "array", "items": { "type": "string" } },
      "medical_history": { "type": "string" }
    },
    "required": ["first_name", "last_name", "date_of_birth", "gender", "phone"]
  }
}
```

#### `get_patient`
Retrieve patient information by ID or search criteria.
```json
{
  "name": "get_patient",
  "description": "Retrieve patient record by ID, MRN, or search by name/phone",
  "inputSchema": {
    "type": "object",
    "properties": {
      "patient_id": { "type": "string" },
      "medical_record_number": { "type": "string" },
      "search_term": { "type": "string", "description": "Name or phone number to search" }
    }
  }
}
```

#### `update_patient`
Update patient demographic information.
```json
{
  "name": "update_patient",
  "description": "Update patient demographic or contact information",
  "inputSchema": {
    "type": "object",
    "properties": {
      "patient_id": { "type": "string" },
      "updates": { "type": "object", "description": "Fields to update" }
    },
    "required": ["patient_id", "updates"]
  }
}
```

#### `search_patients`
Search for patients by various criteria.
```json
{
  "name": "search_patients",
  "description": "Search patients by name, phone, DOB, or date range",
  "inputSchema": {
    "type": "object",
    "properties": {
      "name": { "type": "string" },
      "phone": { "type": "string" },
      "date_of_birth": { "type": "string", "format": "date" },
      "registered_after": { "type": "string", "format": "date" },
      "registered_before": { "type": "string", "format": "date" }
    }
  }
}
```

### 4.2 Visit Management Tools

#### `create_visit`
Create a new clinical visit record.
```json
{
  "name": "create_visit",
  "description": "Create a new visit record for a patient",
  "inputSchema": {
    "type": "object",
    "properties": {
      "patient_id": { "type": "string" },
      "visit_date": { "type": "string", "format": "date-time" },
      "visit_type": { "type": "string", "enum": ["new_patient", "follow_up", "routine", "urgent", "procedure"] },
      "chief_complaint": { "type": "string" },
      "provider_name": { "type": "string" }
    },
    "required": ["patient_id", "visit_date", "visit_type", "chief_complaint", "provider_name"]
  }
}
```

#### `update_visit_notes`
Add or update clinical documentation for a visit.
```json
{
  "name": "update_visit_notes",
  "description": "Update clinical notes, vitals, assessment and plan for a visit",
  "inputSchema": {
    "type": "object",
    "properties": {
      "visit_id": { "type": "string" },
      "history_of_present_illness": { "type": "string" },
      "vital_signs": { "type": "object" },
      "physical_examination": { "type": "string" },
      "assessment_and_plan": { "type": "string" },
      "diagnosis_codes": { "type": "array", "items": { "type": "string" } },
      "clinical_notes": { "type": "string" }
    },
    "required": ["visit_id"]
  }
}
```

#### `get_patient_visits`
Retrieve visit history for a patient.
```json
{
  "name": "get_patient_visits",
  "description": "Get all visit records for a patient, optionally filtered by date range",
  "inputSchema": {
    "type": "object",
    "properties": {
      "patient_id": { "type": "string" },
      "from_date": { "type": "string", "format": "date" },
      "to_date": { "type": "string", "format": "date" },
      "limit": { "type": "number", "default": 50 }
    },
    "required": ["patient_id"]
  }
}
```

#### `get_visit_details`
Get detailed information for a specific visit.
```json
{
  "name": "get_visit_details",
  "description": "Retrieve complete details of a specific visit including prescriptions",
  "inputSchema": {
    "type": "object",
    "properties": {
      "visit_id": { "type": "string" }
    },
    "required": ["visit_id"]
  }
}
```

### 4.3 Appointment Management Tools

#### `schedule_appointment`
Schedule a new appointment.
```json
{
  "name": "schedule_appointment",
  "description": "Schedule a new appointment for a patient",
  "inputSchema": {
    "type": "object",
    "properties": {
      "patient_id": { "type": "string" },
      "appointment_date": { "type": "string", "format": "date" },
      "appointment_time": { "type": "string", "pattern": "^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$" },
      "duration_minutes": { "type": "number", "default": 30 },
      "appointment_type": { "type": "string", "enum": ["consultation", "follow_up", "procedure", "routine_check"] },
      "reason": { "type": "string" },
      "provider_name": { "type": "string" },
      "room": { "type": "string" }
    },
    "required": ["patient_id", "appointment_date", "appointment_time", "appointment_type", "provider_name"]
  }
}
```

#### `update_appointment`
Update appointment details or status.
```json
{
  "name": "update_appointment",
  "description": "Update appointment status, time, or details",
  "inputSchema": {
    "type": "object",
    "properties": {
      "appointment_id": { "type": "string" },
      "status": { "type": "string", "enum": ["scheduled", "confirmed", "checked_in", "in_progress", "completed", "cancelled", "no_show"] },
      "appointment_date": { "type": "string", "format": "date" },
      "appointment_time": { "type": "string" },
      "notes": { "type": "string" }
    },
    "required": ["appointment_id"]
  }
}
```

#### `get_appointments`
Query appointments by date, provider, or patient.
```json
{
  "name": "get_appointments",
  "description": "Get appointments filtered by date, provider, patient, or status",
  "inputSchema": {
    "type": "object",
    "properties": {
      "date": { "type": "string", "format": "date", "description": "Get appointments for specific date" },
      "date_from": { "type": "string", "format": "date" },
      "date_to": { "type": "string", "format": "date" },
      "provider_name": { "type": "string" },
      "patient_id": { "type": "string" },
      "status": { "type": "string" }
    }
  }
}
```

#### `cancel_appointment`
Cancel an appointment.
```json
{
  "name": "cancel_appointment",
  "description": "Cancel an appointment with optional reason",
  "inputSchema": {
    "type": "object",
    "properties": {
      "appointment_id": { "type": "string" },
      "reason": { "type": "string" }
    },
    "required": ["appointment_id"]
  }
}
```

### 4.4 Prescription Management Tools

#### `create_prescription`
Create a new prescription for a patient.
```json
{
  "name": "create_prescription",
  "description": "Create a new medication prescription for a patient",
  "inputSchema": {
    "type": "object",
    "properties": {
      "patient_id": { "type": "string" },
      "visit_id": { "type": "string" },
      "medication_name": { "type": "string" },
      "dosage": { "type": "string", "description": "e.g., 500mg" },
      "frequency": { "type": "string", "description": "e.g., twice daily" },
      "route": { "type": "string", "enum": ["oral", "iv", "im", "sc", "topical", "inhalation", "other"] },
      "duration": { "type": "string", "description": "e.g., 7 days" },
      "quantity": { "type": "number" },
      "refills": { "type": "number", "default": 0 },
      "instructions": { "type": "string" },
      "prescribed_by": { "type": "string" },
      "prescribed_date": { "type": "string", "format": "date" }
    },
    "required": ["patient_id", "medication_name", "dosage", "frequency", "route", "duration", "quantity", "prescribed_by"]
  }
}
```

#### `update_prescription`
Update prescription status or details.
```json
{
  "name": "update_prescription",
  "description": "Update prescription status or modify details",
  "inputSchema": {
    "type": "object",
    "properties": {
      "prescription_id": { "type": "string" },
      "status": { "type": "string", "enum": ["active", "completed", "discontinued", "on_hold"] },
      "refills": { "type": "number" },
      "instructions": { "type": "string" }
    },
    "required": ["prescription_id"]
  }
}
```

#### `get_patient_prescriptions`
Get all prescriptions for a patient.
```json
{
  "name": "get_patient_prescriptions",
  "description": "Get prescriptions for a patient, optionally filtered by status",
  "inputSchema": {
    "type": "object",
    "properties": {
      "patient_id": { "type": "string" },
      "status": { "type": "string", "enum": ["active", "completed", "discontinued", "on_hold", "all"] },
      "from_date": { "type": "string", "format": "date" },
      "to_date": { "type": "string", "format": "date" }
    },
    "required": ["patient_id"]
  }
}
```

#### `get_active_prescriptions`
Get currently active prescriptions for a patient.
```json
{
  "name": "get_active_prescriptions",
  "description": "Get all active prescriptions for a patient",
  "inputSchema": {
    "type": "object",
    "properties": {
      "patient_id": { "type": "string" }
    },
    "required": ["patient_id"]
  }
}
```

---

## 5. MCP Resources Design

### 5.1 Direct Resources (Static URIs)

| URI | Description | MIME Type |
|-----|-------------|-----------|
| `clinic://patients/all` | List of all patients | `application/json` |
| `clinic://appointments/today` | Today's appointments | `application/json` |
| `clinic://appointments/tomorrow` | Tomorrow's appointments | `application/json` |
| `clinic://appointments/this-week` | This week's appointments | `application/json` |
| `clinic://stats/overview` | Clinic statistics summary | `application/json` |

### 5.2 Resource Templates (Dynamic URIs)

| URI Template | Description | MIME Type |
|--------------|-------------|-----------|
| `patients://{patient_id}` | Patient record | `application/json` |
| `patients://{patient_id}/visits` | Patient's visit history | `application/json` |
| `patients://{patient_id}/prescriptions` | Patient's prescriptions | `application/json` |
| `patients://{patient_id}/appointments` | Patient's appointments | `application/json` |
| `visits://{visit_id}` | Visit details | `application/json` |
| `appointments://{date}` | Appointments for date (YYYY-MM-DD) | `application/json` |
| `appointments://provider/{provider_name}` | Appointments by provider | `application/json` |

---

## 6. MCP Prompts Design

### 6.1 Pre-built Prompts

#### `new_patient_intake`
Template for conducting a new patient intake interview.

#### `follow_up_visit`
Template for follow-up visit documentation.

#### `soap_note`
Template for creating a structured SOAP (Subjective, Objective, Assessment, Plan) note.

#### `prescription_review`
Template for reviewing a patient's active medications.

---

## 7. Implementation Plan

### 7.1 Phase 1: Foundation (Week 1)
- [ ] Set up project structure with TypeScript and MCP SDK
- [ ] Initialize SQLite database with schema
- [ ] Implement core data models and database layer
- [ ] Create basic server skeleton

### 7.2 Phase 2: Patient Management (Week 2)
- [ ] Implement patient registration tool
- [ ] Implement patient search and retrieval tools
- [ ] Implement patient update tool
- [ ] Add patient-related resources

### 7.3 Phase 3: Visit Management (Week 3)
- [ ] Implement visit creation tool
- [ ] Implement visit notes and documentation tools
- [ ] Implement visit history resources
- [ ] Add clinical prompts

### 7.4 Phase 4: Appointment Management (Week 4)
- [ ] Implement appointment scheduling tools
- [ ] Implement appointment status management
- [ ] Implement appointment query tools
- [ ] Add appointment resources

### 7.5 Phase 5: Prescription Management (Week 5)
- [ ] Implement prescription creation tool
- [ ] Implement prescription management tools
- [ ] Implement prescription query tools
- [ ] Add prescription resources

### 7.6 Phase 6: Testing & Documentation (Week 6)
- [ ] Test with MCP Inspector
- [ ] Test with Claude Desktop
- [ ] Write comprehensive documentation
- [ ] Create LAUNCHGUIDE.md for marketplace

### 7.7 Phase 7: Marketplace Submission (Week 7)
- [ ] Prepare GitHub repository
- [ ] Finalize README.md
- [ ] Complete marketplace submission form
- [ ] Address any review feedback

---

## 8. File Structure

```
clinic-management-mcp/
├── src/
│   ├── index.ts                    # Server entry point
│   ├── server.ts                   # MCP server setup
│   ├── db/
│   │   ├── database.ts             # Database connection
│   │   ├── schema.ts               # Database schema definitions
│   │   └── migrations.ts           # Database migrations
│   ├── tools/
│   │   ├── patients.ts             # Patient management tools
│   │   ├── visits.ts               # Visit management tools
│   │   ├── appointments.ts         # Appointment management tools
│   │   └── prescriptions.ts        # Prescription management tools
│   ├── resources/
│   │   ├── patient-resources.ts    # Patient-related resources
│   │   ├── visit-resources.ts      # Visit-related resources
│   │   └── appointment-resources.ts # Appointment resources
│   └── prompts/
│       └── clinical-prompts.ts     # Clinical note templates
├── dist/                           # Compiled output
├── data/                           # SQLite database storage
├── tests/                          # Test files
├── docs/                           # Documentation
├── server.json                     # MCP Marketplace server manifest
├── LAUNCHGUIDE.md                  # Marketplace auto-fill guide
├── README.md                       # Project documentation
├── package.json                    # NPM manifest
├── tsconfig.json                   # TypeScript config
└── .gitignore
```

---

## 9. Marketplace Submission Requirements

### 9.1 Repository Requirements
- Public GitHub repository
- Clear README with installation instructions
- License file (MIT recommended for free servers)

### 9.2 LAUNCHGUIDE.md Template
Create `LAUNCHGUIDE.md` to auto-fill marketplace listing:

```markdown
# LAUNCHGUIDE.md

## Server Name
Clinic Management MCP Server

## Description
Manage patient registration, appointments, clinical visits, and prescriptions through AI assistants. Designed for small to medium-sized clinics.

## Category
Healthcare / Productivity

## Pricing Model
Free

## Tags
clinic, healthcare, patient-management, appointments, medical, ehr

## Use Cases
- Register new patients with complete demographics
- Schedule and manage appointments
- Document clinical visits with structured notes
- Track patient visit history
- Manage medication prescriptions
- Query patient data through natural language

## Setup Requirements
- Node.js 18+
- SQLite (embedded, no external database needed)

## Installation
```bash
npm install
npm run build
```

## MCP Configuration
```json
{
  "mcpServers": {
    "clinic-management": {
      "command": "node",
      "args": ["/path/to/clinic-management-mcp/dist/index.js"],
      "env": {
        "CLINIC_DB_PATH": "/path/to/data/clinic.db"
      }
    }
  }
}
```

## Security Notes
- Data stored locally in SQLite database
- No cloud connectivity or data sharing
- HIPAA compliance responsibility lies with the user organization
```

### 9.3 server.json Manifest
Create `server.json` for MCP Registry:

```json
{
  "name": "clinic-management-mcp",
  "version": "1.0.0",
  "description": "MCP server for clinic management - patients, appointments, visits, and prescriptions",
  "vendor": "your-org",
  "license": "MIT",
  "homepage": "https://github.com/your-org/clinic-management-mcp",
  "categories": ["healthcare", "productivity"],
  "pricing": "free",
  "transport": {
    "type": "stdio",
    "command": "node",
    "args": ["./dist/index.js"]
  },
  "verification": {
    "github": "https://github.com/your-org/clinic-management-mcp"
  }
}
```

---

## 10. Technical Considerations

### 10.1 Data Storage
- **SQLite** chosen for:
  - Portability (single file)
  - No external dependencies
  - Zero configuration
  - Suitable for single-clinic deployments

### 10.2 Data Privacy & Security
- All data stored locally
- No cloud connectivity
- Database file path configurable via environment variable
- User responsible for:
  - File system permissions
  - Backup strategies
  - Compliance requirements (HIPAA, etc.)

### 10.3 Scalability
- Designed for single-clinic use
- SQLite handles ~100K patients comfortably
- For multi-clinic or larger deployments, would need PostgreSQL migration

### 10.4 Error Handling
- All tools return structured error responses
- Database errors caught and wrapped in user-friendly messages
- Validation errors include specific field-level feedback

---

## 11. Future Enhancements (Post-MVP)

- [ ] Multi-clinic/multi-provider support
- [ ] Billing and insurance management
- [ ] Laboratory results tracking
- [ ] Referral management
- [ ] Patient portal integration
- [ ] Report generation
- [ ] Analytics dashboard
- [ ] PostgreSQL support for larger deployments
- [ ] Import/export functionality (CSV, HL7 FHIR)

---

## 12. Summary

This plan outlines the creation of a free, open-source MCP server for clinic management to be listed on the MCP Marketplace. The server will provide:

1. **18+ tools** for managing patients, visits, appointments, and prescriptions
2. **10+ resources** for accessing clinic data via URIs
3. **Clinical prompts** for standardized documentation
4. **SQLite storage** for zero-configuration deployment
5. **Full MCP compliance** for compatibility with Claude, Cursor, and other MCP clients

The implementation follows a 7-week phased approach, starting with foundation work and progressing through each functional domain before marketplace submission.

**Next Steps**: Begin Phase 1 implementation - set up TypeScript project with MCP SDK and SQLite database schema.

---

*Document Version: 1.0*
*Date: March 30, 2026*
*Author: AI Assistant*
