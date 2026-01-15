# Agents Section Implementation

## Overview

The Agents section allows users to discover, create, configure, and manage specialized AI copilots for different academic and study workflows.

## Data Models

### Agent
Core model for AI agents with fields for:
- **Identity**: name, slug, description, icon, color
- **Configuration**: systemPrompt, welcomeMessage
- **Behavior**: tone (formal/friendly/strict/socratic), academicLevel (school/undergraduate/postgraduate)
- **Tools**: allowedTools array for capability control
- **Categorization**: category (writing/research/revision/planning/citations/general), tags
- **Status**: active/draft/archived, isPrebuilt, isPublic, isFeatured

### Supporting Models
- `AgentSession` - Chat sessions scoped to agents
- `AgentMessage` - Messages within agent sessions
- `AgentWorkspaceLink` - Link agents to workspaces
- `AgentGroupLink` - Link agents to study groups

## API Routes

| Route | Method | Description |
|-------|--------|-------------|
| `/api/agents` | GET | List agents (with filters) |
| `/api/agents` | POST | Create new agent |
| `/api/agents/[id]` | GET | Get single agent |
| `/api/agents/[id]` | PATCH | Update agent |
| `/api/agents/[id]` | DELETE | Delete agent |
| `/api/agents/[id]/clone` | POST | Clone an agent |
| `/api/agents/chat` | POST | Stream chat with agent |
| `/api/agents/mentions` | GET | List agents for @mentions |

## Components

### Dashboard
- `AgentsDashboard` - Main dashboard with grid, filters, and create modal
- `AgentGrid` - Grid/list view of agent cards
- `AgentCard` - Individual agent card with actions
- `AgentFilters` - Filter by type and category

### Creation/Editing
- `CreateAgentModal` - Multi-tab modal for creating/editing agents
  - Basics tab: name, icon, color, description, category
  - Behavior tab: system prompt, welcome message, tone, academic level
  - Tools tab: select allowed tools

### Agent Workspace
- `AgentWorkspace` - Scoped chat interface with info panel
  - Chat with agent using its system prompt
  - View agent details and settings
  - Streaming responses

### Store
- `AgentStore` - Browse and clone official agents
  - Featured agents section
  - Browse by category

### Integration
- `AgentMentionMenu` - @mention autocomplete for chat

## Pre-built Agents

Six official agents ship with StudentlyAI:

1. **Essay Writing Coach** - Essay planning, structuring, and polishing
2. **Research Assistant** - Literature reviews and source finding
3. **Study Planner** - Study schedules and time management
4. **Revision Tutor** - Socratic questioning and active recall
5. **Citation & Referencing Helper** - APA, Harvard, MLA, Chicago formatting
6. **Critical Thinking Coach** - Argument analysis and logical reasoning

## Setup Instructions

### 1. Run Database Migration

```bash
npx prisma migrate dev --name add_agents
```

### 2. Generate Prisma Client

```bash
npx prisma generate
```

### 3. Seed Pre-built Agents

```bash
npx ts-node prisma/seed-agents.ts
```

## File Structure

```
app/
├── (locale)/(app)/agents/
│   ├── page.tsx           # Dashboard page
│   ├── store/page.tsx     # Agent Store page
│   └── [slug]/page.tsx    # Agent Workspace page
├── api/agents/
│   ├── route.ts           # List/Create
│   ├── [id]/
│   │   ├── route.ts       # Get/Update/Delete
│   │   └── clone/route.ts # Clone agent
│   ├── chat/route.ts      # Streaming chat
│   └── mentions/route.ts  # @mention autocomplete

components/agents/
├── index.ts               # Exports
├── agent-card.tsx
├── agent-grid.tsx
├── agent-filters.tsx
├── agents-dashboard.tsx
├── agent-workspace.tsx
├── agent-store.tsx
├── create-agent-modal.tsx
├── agent-mention-menu.tsx
└── agents-spotlight.tsx   # (existing)

lib/agents/
├── index.ts
├── types.ts               # Type definitions
└── prebuilt-agents.ts     # Pre-built agent configs

prisma/
├── schema.prisma          # Updated with Agent models
└── seed-agents.ts         # Seed script
```

## Future Enhancements

- Agent marketplace with community-created agents
- Team/shared agents with organization support
- Usage limits by pricing tier
- Agent analytics and performance tracking
- File and workspace linking UI
- Agent versioning and rollback
