# StudentlyAI V1 Features

**Version:** 1.0  
**Status:** Production Ready  
**Last Updated:** 2026-01-06

This document describes all features available in StudentlyAI V1, their capabilities, and known limits.

---

## 🎯 Overview

StudentlyAI V1 is a complete academic writing platform with:
- Rich text document editing
- File upload and AI processing
- Citation management
- Audio transcription
- Group collaboration
- Full AI integration

**All features are:**
- ✅ Plan-aware (limits enforced per plan)
- ✅ Feature-flag controlled (can be toggled instantly)
- ✅ Cost-tracked (every AI operation logged)
- ✅ Rate-limited (abuse protection)
- ✅ GDPR-compliant (exportable and deletable)
- ✅ Encrypted at rest (sensitive data protected)

---

## 📝 1. Rich Text Documents

### What It Is
Google Docs-style document editor with AI-powered writing assistance.

### Features
- **Rich Text Editing:**
  - Headings (H1-H6)
  - Lists (ordered, unordered)
  - Text formatting (bold, italic, underline)
  - Links
  - Code blocks
  
- **Autosave:**
  - Documents save automatically every 30 seconds
  - No manual save required
  
- **Version History:**
  - Every significant change creates a version
  - Restore previous versions
  - Track who made changes
  - View change summaries
  
- **AI Integration:**
  - Rewrite selected text
  - Expand content
  - Summarize sections
  - Improve academic tone
  - All AI edits tracked

- **Collaboration:**
  - Share documents with collaborators
  - Role-based access (owner, editor, viewer)
  - Concurrent editing with optimistic locking
  - Public sharing via link

### Plan Limits

| Plan | Max Documents | Max Size | Versions | Collaborators |
|------|--------------|----------|----------|---------------|
| Free | 10 | 50,000 chars | 10 | 3 |
| Basic | 50 | 100,000 chars | 20 | 5 |
| Premium | 200 | 250,000 chars | 50 | 10 |
| Enterprise | Unlimited | 500,000 chars | 100 | 25 |

### API Endpoints
- `POST /api/documents` - Create document
- `GET /api/documents/:id` - Get document
- `PUT /api/documents/:id` - Update document
- `DELETE /api/documents/:id` - Delete document
- `GET /api/documents` - List documents
- `POST /api/documents/:id/collaborators` - Add collaborator
- `POST /api/documents/:id/ai-action` - Execute AI action

### Known Limits
- Maximum document size enforced server-side
- Version history limited to prevent storage bloat
- Concurrent edits use last-write-wins (no real-time cursors)
- AI actions subject to cost caps

---

## 📁 2. File Management

### What It Is
Secure file upload and storage with AI text extraction.

### Supported File Types
- **PDF** - Adobe Portable Document Format
- **DOCX** - Microsoft Word documents
- **TXT** - Plain text files
- **DOC** - Legacy Microsoft Word (basic support)

### Features
- **Secure Upload:**
  - Files encrypted at rest (AES-256-CBC)
  - Per-user isolation
  - Virus scanning (when storage backend integrated)
  
- **AI Processing:**
  - Automatic text extraction
  - Read and summarize files
  - Extract key points
  - Chat with file content
  - Cite files in documents
  
- **Storage Management:**
  - Track storage usage
  - Automatic cleanup of old files
  - Usage tracking (which documents/chats use each file)

### Plan Limits

| Plan | Max Files | Max File Size | Total Storage | Allowed Types |
|------|-----------|---------------|---------------|---------------|
| Free | 5 | 10 MB | 50 MB | PDF, TXT |
| Basic | 20 | 25 MB | 200 MB | PDF, DOCX, TXT |
| Premium | 100 | 50 MB | 1 GB | PDF, DOCX, TXT, DOC |
| Enterprise | 500 | 100 MB | 10 GB | All types |

### API Endpoints
- `POST /api/files/upload` - Upload file
- `GET /api/files/:id` - Get file metadata
- `GET /api/files/:id/download` - Download file
- `DELETE /api/files/:id` - Delete file
- `GET /api/files` - List files
- `POST /api/files/:id/extract-text` - Extract text
- `POST /api/files/:id/chat` - Chat with file

### Known Limits
- File storage requires backend integration (S3, Azure Blob, etc.)
- Text extraction quality varies by file type
- PDF extraction works best with text-based PDFs (not scanned images)
- DOCX extraction preserves basic formatting only

---

## 📚 3. Citations & References

### What It Is
Academic citation management with auto-formatting in multiple styles.

### Supported Citation Styles
- **APA** (American Psychological Association)
- **Harvard** (Author-Date)
- **MLA** (Modern Language Association)

### Supported Source Types
- Books
- Journal articles
- Websites
- Academic papers
- Conference proceedings

### Features
- **Auto-Formatting:**
  - Generate formatted citations in all styles
  - Consistent formatting
  - Automatic author name formatting
  
- **AI Generation:**
  - Extract citation info from text
  - Auto-detect source type
  - Verify completeness
  - Mark AI-generated citations
  
- **Manual Entry:**
  - Full control over all fields
  - Custom notes
  - Verification status
  
- **Export:**
  - Export all citations for a document
  - Choose citation style
  - Copy-paste ready format

### Plan Limits

| Plan | Max Citations |
|------|---------------|
| Free | 50 |
| Basic | 200 |
| Premium | 1,000 |
| Enterprise | Unlimited |

### API Endpoints
- `POST /api/citations` - Create citation
- `GET /api/citations/:id` - Get citation
- `PUT /api/citations/:id` - Update citation
- `DELETE /api/citations/:id` - Delete citation
- `GET /api/citations` - List citations
- `POST /api/citations/generate` - AI-generate citation
- `GET /api/citations/export` - Export citations

### Known Limits
- AI citation generation requires clear source text
- Some specialized citation types not supported
- Citation verification is manual (not automated)
- Export format is plain text (not BibTeX/EndNote)

---

## 🎙️ 4. Audio Recording & Transcription

### What It Is
Record or upload audio and transcribe it using AI.

### Supported Audio Formats
- MP3
- WAV
- WebM
- OGG
- M4A

### Features
- **Recording:**
  - Browser-based recording
  - Upload existing files
  - Duration tracking
  
- **Transcription:**
  - AI-powered (OpenAI Whisper)
  - High accuracy
  - Cost tracked per minute
  - Automatic punctuation
  
- **Integration:**
  - Insert transcription into documents
  - Edit transcribed text
  - Track which documents use each recording

### Plan Limits

| Plan | Max Files | Max Duration | Transcription |
|------|-----------|--------------|---------------|
| Free | 5 | 5 min | ❌ Not available |
| Basic | 10 | 10 min | ✅ Enabled |
| Premium | 50 | 30 min | ✅ Enabled |
| Enterprise | 200 | 60 min | ✅ Enabled |

### Transcription Costs
- Approximately $0.006 per minute
- Deducted from plan's AI budget
- Subject to daily/monthly spend caps

### API Endpoints
- `POST /api/audio/upload` - Upload audio
- `POST /api/audio/:id/transcribe` - Transcribe audio
- `GET /api/audio/:id` - Get audio metadata
- `DELETE /api/audio/:id` - Delete audio
- `GET /api/audio` - List audio files
- `POST /api/audio/:id/insert` - Insert into document

### Known Limits
- Transcription quality depends on audio quality
- Background noise reduces accuracy
- Multiple speakers may not be distinguished
- Transcription is English-only (currently)
- Requires storage backend for audio files

---

## 👥 5. Groups & Collaboration

### What It Is
Basic group collaboration for shared documents and files.

### Features
- **Group Management:**
  - Create groups
  - Invite members
  - Role-based access
  - Invite codes
  
- **Roles:**
  - **Owner** - Full control, can delete group
  - **Admin** - Manage members, edit settings
  - **Editor** - Edit shared documents
  - **Viewer** - Read-only access
  - **Member** - Basic access
  
- **Shared Resources:**
  - Documents
  - Files
  - Citations (if enabled)
  
- **Concurrent Editing:**
  - Optimistic locking
  - Last-write-wins
  - Version history tracks changes
  - No real-time cursors (V1)

### Plan Limits

| Plan | Max Groups | Max Members |
|------|------------|-------------|
| Free | 1 | 5 |
| Basic | 3 | 10 |
| Premium | 10 | 25 |
| Enterprise | 50 | 100 |

### API Endpoints
- `POST /api/groups` - Create group
- `GET /api/groups/:id` - Get group
- `PUT /api/groups/:id` - Update group
- `DELETE /api/groups/:id` - Delete group
- `GET /api/groups` - List groups
- `POST /api/groups/:id/members` - Add member
- `DELETE /api/groups/:id/members/:userId` - Remove member
- `POST /api/groups/join` - Join via invite code

### Known Limits
- No real-time collaboration (V1)
- Concurrent edits use last-write-wins
- No conflict resolution UI
- Group owner cannot transfer ownership (V1)
- Deleted groups cascade delete all shared resources

---

## 🤖 6. AI Integration

### What It Is
Unified AI layer that powers all intelligent features.

### AI Capabilities

#### Document AI
- **Rewrite** - Improve clarity and academic quality
- **Expand** - Add detail and supporting information
- **Summarize** - Condense text concisely
- **Improve** - Enhance academic tone

#### File AI
- **Read** - Comprehensive document overview
- **Summarize** - Concise summary
- **Extract Key Points** - Main ideas and arguments
- **Chat** - Ask questions about file content

#### Citation AI
- **Generate** - Extract citation from source text
- **Verify** - Check completeness
- **Format** - Auto-format in multiple styles

#### Audio AI
- **Transcribe** - Convert speech to text
- **Punctuate** - Automatic punctuation
- **Format** - Clean, readable output

### Cost Controls
All AI operations:
- ✅ Estimated before execution
- ✅ Checked against spend caps
- ✅ Logged with correlation IDs
- ✅ Tracked per user/plan
- ✅ Subject to rate limits

### Plan-Specific AI Access

| Feature | Free | Basic | Premium | Enterprise |
|---------|------|-------|---------|------------|
| Document AI | ❌ | ✅ | ✅ | ✅ |
| File AI | ❌ | ✅ | ✅ | ✅ |
| Citation AI | ❌ | ❌ | ✅ | ✅ |
| Transcription | ❌ | ✅ | ✅ | ✅ |
| File Chat | ❌ | ❌ | ✅ | ✅ |

### API Endpoints
- `POST /api/ai/document-action` - Execute document AI
- `POST /api/ai/file-action` - Execute file AI
- `POST /api/ai/generate-citation` - Generate citation
- `POST /api/ai/transcribe` - Transcribe audio
- `POST /api/ai/file-chat` - Chat with file

### Known Limits
- AI responses subject to model context limits
- Quality varies by model and prompt
- Some requests may fail due to provider issues
- Circuit breakers may block requests during outages

---

## 🔒 Safety & Compliance

### All Features Include

#### Rate Limiting
- Per-user limits based on plan
- Per-IP limits (global)
- Stricter limits for AI operations
- 429 responses with Retry-After headers

#### Cost Guardrails
- Daily spend caps per user
- Monthly spend caps per plan
- Global emergency ceiling
- Pre-execution cost checks

#### Feature Flags
- Instant enable/disable
- Per-plan control
- Per-environment control
- Admin-only access

#### GDPR Compliance
- Full data export
- Complete data deletion
- Audit trail
- Retention policies

#### Encryption
- Files encrypted at rest
- API keys encrypted
- Secure key storage
- Key rotation support

#### Incident Logging
- All errors categorized
- Correlation ID tracking
- Severity levels
- Admin dashboards

---

## 📊 Usage Limits Summary

### Free Plan
- 10 documents (50K chars each)
- 5 files (10MB each, 50MB total)
- 50 citations
- 5 audio files (5 min max, no transcription)
- 1 group (5 members)
- No AI features

### Basic Plan
- 50 documents (100K chars each)
- 20 files (25MB each, 200MB total)
- 200 citations
- 10 audio files (10 min max, transcription enabled)
- 3 groups (10 members each)
- Document AI, File AI, Transcription

### Premium Plan
- 200 documents (250K chars each)
- 100 files (50MB each, 1GB total)
- 1,000 citations
- 50 audio files (30 min max, transcription enabled)
- 10 groups (25 members each)
- All AI features

### Enterprise Plan
- Unlimited documents (500K chars each)
- 500 files (100MB each, 10GB total)
- Unlimited citations
- 200 audio files (60 min max, transcription enabled)
- 50 groups (100 members each)
- All AI features + priority support

---

## 🚫 Not Included in V1

The following features are **explicitly not included** in V1:

- ❌ Real-time collaboration (cursors, live edits)
- ❌ Rich text editor UI (requires frontend)
- ❌ Mobile apps
- ❌ Offline mode
- ❌ Advanced citation types (BibTeX, EndNote export)
- ❌ Image upload/editing
- ❌ Video support
- ❌ Advanced analytics
- ❌ Referral system
- ❌ White-label branding
- ❌ API access for third parties
- ❌ Webhooks
- ❌ SSO/SAML
- ❌ Custom domains

These may be added in future versions based on user demand.

---

## 🐛 Known Issues & Workarounds

### File Storage
**Issue:** File upload/download requires storage backend integration  
**Workaround:** Metadata is stored, but actual file storage needs S3/Azure Blob integration  
**Status:** Backend integration required before production

### Text Extraction
**Issue:** PDF text extraction doesn't work with scanned images  
**Workaround:** Use text-based PDFs or OCR service  
**Status:** Consider adding OCR in future version

### Concurrent Editing
**Issue:** Last-write-wins can cause data loss  
**Workaround:** Use version history to recover  
**Status:** Real-time collaboration planned for V2

### Citation Styles
**Issue:** Only APA, Harvard, MLA supported  
**Workaround:** Manual formatting for other styles  
**Status:** Additional styles can be added easily

---

## 📞 Support

For issues or questions:
1. Check this documentation
2. Review admin dashboard for errors
3. Check incident logs with correlation IDs
4. Contact support with specific error codes

---

**Document Version:** 1.0  
**Last Updated:** 2026-01-06  
**Maintained By:** Engineering Team
