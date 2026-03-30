# Clinic Management MCP Server

A free, open-source Model Context Protocol (MCP) server for managing clinic operations including patient registration, appointments, clinical visits, and prescriptions. Designed for small to medium-sized clinics to integrate with AI assistants like Claude, Cursor, and other MCP-compatible clients.

## Features

- **Patient Management**: Register new patients, update demographics, search by name/phone/MRN
- **Visit Documentation**: Create visits, document clinical notes, record vital signs, diagnosis codes
- **Appointment Scheduling**: Schedule appointments, manage status, view daily/weekly schedules
- **Prescription Tracking**: Create prescriptions, manage medication status, view active medications
- **Local-Only Storage**: All data stored locally in SQLite - no cloud connectivity
- **AI-Ready**: 16 MCP tools with structured JSON schemas for seamless AI integration

## Quick Start

### Prerequisites

1. **Node.js 18+** - Download from [nodejs.org](https://nodejs.org/)
2. **An MCP-compatible AI client**:
   - [Claude Desktop](https://claude.ai/download)
   - [Cursor](https://cursor.sh/)
   - [Windsurf](https://www.windsurf.io/)
   - Other MCP-compatible editors

### Step 1: Clone and Install

```bash
# Clone the repository
git clone https://github.com/netflypsb/clinic-management-mcp.git
cd clinic-management-mcp

# Install dependencies
npm install

# Build the TypeScript
npm run build
```

### Step 2: Configure Your AI Client

The server runs locally via stdio transport. Add this configuration to your AI client:

#### Claude Desktop (macOS)
Edit `~/Library/Application Support/Claude/claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "clinic-management": {
      "command": "node",
      "args": ["/absolute/path/to/clinic-management-mcp/dist/index.js"],
      "env": {
        "CLINIC_DB_PATH": "/absolute/path/to/clinic-management-mcp/data/clinic.db"
      }
    }
  }
}
```

#### Claude Desktop (Windows)
Edit `%APPDATA%\Claude\claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "clinic-management": {
      "command": "node",
      "args": ["C:\\path\\to\\clinic-management-mcp\\dist\\index.js"],
      "env": {
        "CLINIC_DB_PATH": "C:\\path\\to\\clinic-management-mcp\\data\\clinic.db"
      }
    }
  }
}
```

#### Cursor
Open Cursor Settings → MCP, then add a new MCP server:
- **Name**: `clinic-management`
- **Command**: `node /path/to/clinic-management-mcp/dist/index.js`
- **Environment Variables**: `CLINIC_DB_PATH=/path/to/clinic-management-mcp/data/clinic.db`

### Step 3: Restart Your AI Client

After adding the configuration, restart your AI client. The tools will be automatically discovered.

### Step 4: Start Using

Once connected, you can ask your AI assistant to perform actions like:

- "Register a new patient named John Doe, born 1990-05-15, male, phone 555-0123"
- "Schedule an appointment for patient [ID] tomorrow at 10:00 AM for a follow-up"
- "Show me today's appointments"
- "Get the visit history for patient MRN12345"
- "Create a prescription for Amoxicillin 500mg for patient [ID]"

## Available Tools

### Patient Management
| Tool | Description |
|------|-------------|
| `register_patient` | Register a new patient with demographics |
| `get_patient` | Retrieve patient by ID, MRN, or search term |
| `update_patient` | Update patient information |
| `search_patients` | Search patients by name, phone, DOB, date range |

### Visit Management
| Tool | Description |
|------|-------------|
| `create_visit` | Create a new visit record |
| `update_visit_notes` | Add clinical notes, vitals, diagnosis codes |
| `get_patient_visits` | Get visit history for a patient |
| `get_visit_details` | Get complete visit information |

### Appointment Management
| Tool | Description |
|------|-------------|
| `schedule_appointment` | Schedule a new appointment |
| `update_appointment` | Update appointment status/time |
| `get_appointments` | Query appointments by date/provider/patient |
| `cancel_appointment` | Cancel an appointment |

### Prescription Management
| Tool | Description |
|------|-------------|
| `create_prescription` | Create a medication prescription |
| `update_prescription` | Update prescription status/refills |
| `get_patient_prescriptions` | Get prescription history |
| `get_active_prescriptions` | Get currently active medications |

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `CLINIC_DB_PATH` | Path to SQLite database file | `./data/clinic.db` |

## Data Storage

This server uses **SQLite** for data storage. The database is a single file that stores:
- Patient demographics and medical records
- Visit history and clinical notes
- Appointment schedules
- Prescription records

### Database Location

By default, the database is created at `./data/clinic.db` relative to the project directory. You can customize this by setting the `CLINIC_DB_PATH` environment variable.

### Backup

To back up your clinic data, simply copy the SQLite file:
```bash
cp data/clinic.db data/clinic-backup-$(date +%Y%m%d).db
```

## Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Watch mode (rebuild on changes)
npm run dev

# Clean build
npm run clean
```

## Testing

You can test the server using the MCP Inspector:

```bash
npx @anthropic-ai/mcp-inspector dist/index.js
```

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  MCP Client     │────▶│  MCP Server     │────▶│  SQLite DB      │
│  (Claude, etc)  │◄────│  (this project) │◄────│  (local file)   │
└─────────────────┘     └─────────────────┘     └─────────────────┘
        │                                               │
        │              JSON-RPC over stdio              │
        │                                               │
        ▼                                               ▼
   AI Assistant                                  Patient Data
   Interaction                                  (local only)
```

## Security & Privacy

- **Local-Only**: All data stays on your machine
- **No Cloud**: No external API calls, no data sharing
- **File Permissions**: Database file uses standard OS permissions
- **User Responsibility**: You are responsible for:
  - File system security
  - Backup strategies
  - Compliance with healthcare regulations (HIPAA, etc.)

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Roadmap

- [ ] Multi-provider support
- [ ] Billing and insurance tracking
- [ ] Laboratory results integration
- [ ] Report generation
- [ ] Import/export (CSV, HL7 FHIR)
- [ ] PostgreSQL support for larger deployments

## Support

If you encounter issues or have questions:
1. Check the [GitHub Issues](https://github.com/netflypsb/clinic-management-mcp/issues)
2. Create a new issue with details about your problem

## Acknowledgments

- Built with the [Model Context Protocol SDK](https://github.com/modelcontextprotocol)
- Inspired by the need for simple, AI-friendly healthcare management tools

---

**Disclaimer**: This software is provided as-is for clinic management purposes. Users are responsible for ensuring compliance with all applicable healthcare regulations and data protection laws in their jurisdiction.
