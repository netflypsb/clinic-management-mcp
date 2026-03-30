# LAUNCHGUIDE.md

This file provides auto-fill information for the MCP Marketplace submission.

## Server Name
Clinic Management MCP Server

## Description
Manage patient registration, appointments, clinical visits, and prescriptions through AI assistants. Designed for small to medium-sized clinics with local-only SQLite storage for data privacy.

## Category
Healthcare / Productivity

## Pricing Model
Free

## Tags
clinic, healthcare, patient-management, appointments, medical, ehr, emr, prescriptions, visit-notes

## Use Cases

### 1. Patient Registration
- Register new patients with complete demographics
- Assign unique Medical Record Numbers (MRN)
- Store contact info, emergency contacts, allergies, medical history

### 2. Visit Documentation
- Create visit records with chief complaints
- Document vital signs, physical examinations
- Add assessment, plan, and diagnosis codes (ICD-10)
- Generate structured clinical notes

### 3. Appointment Scheduling
- Schedule appointments with date, time, and provider
- Manage appointment status (scheduled, confirmed, checked-in, completed, cancelled)
- View daily and weekly appointment schedules

### 4. Prescription Management
- Create medication prescriptions with dosage and instructions
- Track prescription status (active, completed, discontinued)
- View active medications for medication reconciliation

### 5. Patient Search & Lookup
- Search patients by name, phone, DOB
- Retrieve complete patient histories
- View visit summaries and prescription lists

## Setup Requirements
- Node.js 18 or higher
- SQLite (embedded, no external database server needed)

## Installation

### From GitHub (Developer/Advanced Users)
```bash
git clone https://github.com/netflypsb/clinic-management-mcp.git
cd clinic-management-mcp
npm install
npm run build
```

### MCP Client Configuration

Add to your MCP client (Claude Desktop, Cursor, etc.):

```json
{
  "mcpServers": {
    "clinic-management": {
      "command": "node",
      "args": ["/path/to/clinic-management-mcp/dist/index.js"],
      "env": {
        "CLINIC_DB_PATH": "/path/to/clinic.db"
      }
    }
  }
}
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CLINIC_DB_PATH` | No | `./data/clinic.db` | Path to SQLite database file |

## Tools Summary (16 Total)

**Patient Management (4)**
- register_patient
- get_patient
- update_patient
- search_patients

**Visit Management (4)**
- create_visit
- update_visit_notes
- get_patient_visits
- get_visit_details

**Appointment Management (4)**
- schedule_appointment
- update_appointment
- get_appointments
- cancel_appointment

**Prescription Management (4)**
- create_prescription
- update_prescription
- get_patient_prescriptions
- get_active_prescriptions

## Data Storage

- **Type**: SQLite single-file database
- **Location**: Configurable via `CLINIC_DB_PATH`
- **Backup**: Simple file copy
- **Cloud**: None - all data local

## Security Model

This is a **local-only** MCP server:
- No network connections
- No cloud services
- No authentication layer (relies on OS file permissions)
- Data stays on user's machine

**User Responsibilities**:
- File system permissions
- Regular backups
- Compliance with local healthcare regulations

## Example AI Prompts

Once installed, users can ask their AI assistant:

- "Register a new patient: Jane Smith, female, born 1985-03-12, phone 555-0199"
- "Find patient with MRN ABC12345"
- "Show me all appointments for today"
- "Schedule a follow-up appointment for patient [ID] next Tuesday at 2 PM"
- "Create a visit record for patient [ID] with chief complaint 'chest pain'"
- "Add vital signs to visit [ID]: BP 120/80, HR 72, Temp 98.6F"
- "Prescribe Lisinopril 10mg daily for patient [ID]"
- "What medications is patient [ID] currently taking?"

## Target Audience

- Small to medium-sized clinics
- Private practices
- Individual healthcare providers
- Healthcare administrative staff
- Users seeking AI-assisted clinical documentation

## Limitations

- Single-clinic deployment (no multi-tenant support)
- No user authentication (single-user per installation)
- No billing/insurance functionality (clinical data only)
- No lab integration
- SQLite storage (suitable for small-medium practices, ~100K patients)

## Roadmap

- Multi-provider support
- Billing and insurance tracking
- Laboratory results tracking
- HL7 FHIR import/export
- PostgreSQL option for larger deployments

## Support

- GitHub Issues: https://github.com/netflypsb/clinic-management-mcp/issues
- Documentation: See README.md

## License

MIT License - Free for personal and commercial use

## Verification

GitHub Repository: https://github.com/netflypsb/clinic-management-mcp
