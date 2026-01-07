# Notes V1 - Setup Instructions

## Required Dependencies

The Notes feature requires TipTap editor dependencies. Install them with:

```bash
npm install @tiptap/react @tiptap/starter-kit @tiptap/extension-link @tiptap/extension-placeholder
```

Or with yarn:

```bash
yarn add @tiptap/react @tiptap/starter-kit @tiptap/extension-link @tiptap/extension-placeholder
```

## Dependency Versions

Recommended versions (compatible with React 18):

- `@tiptap/react`: ^2.1.0 or later
- `@tiptap/starter-kit`: ^2.1.0 or later
- `@tiptap/extension-link`: ^2.1.0 or later
- `@tiptap/extension-placeholder`: ^2.1.0 or later

## Installation Steps

1. Install dependencies:
   ```bash
   npm install @tiptap/react @tiptap/starter-kit @tiptap/extension-link @tiptap/extension-placeholder
   ```

2. Restart the development server:
   ```bash
   npm run dev
   ```

3. Navigate to `/notes` to test the Notes feature

## Features Implemented

### Notes List Page (`/notes`)
- ✅ List all user notes
- ✅ Create new note
- ✅ Delete note with confirmation
- ✅ Show last updated timestamp
- ✅ Show word count
- ✅ User-scoped (only owner sees their notes)

### Note Editor Page (`/notes/[id]`)
- ✅ TipTap rich text editor
- ✅ Auto-save (1.5s debounce)
- ✅ Title editing
- ✅ Word count and character count
- ✅ Version tracking
- ✅ Save status indicator
- ✅ Ownership enforcement

### API Endpoints
- ✅ `GET /api/notes` - List notes
- ✅ `POST /api/notes` - Create note
- ✅ `GET /api/notes/[id]` - Fetch note
- ✅ `PATCH /api/notes/[id]` - Update note (auto-save)
- ✅ `DELETE /api/notes/[id]` - Delete note

## Security

All endpoints enforce:
- Authentication (401 if not logged in)
- Ownership (403 if accessing another user's note)
- Input validation
- Logging with requestId

## Testing

1. Create a note from `/notes`
2. Edit the note - should auto-save after 1.5s
3. Refresh the page - content should persist
4. Try accessing another user's note URL - should return 403
5. Delete a note - should require confirmation

## Known Limitations

- No realtime collaboration (by design for V1)
- No AI features (by design for V1)
- No file attachments (by design for V1)
- No sharing/public links (by design for V1)
- No markdown export (by design for V1)
