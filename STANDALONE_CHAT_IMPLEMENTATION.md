# Standalone Chat Implementation

## Overview
Successfully implemented standalone chat functionality that allows users to create chat sessions independent of any project or folder context.

## What Changed

### 1. Database Schema
**No changes required** - The `ChatSession.folderId` field was already nullable in the schema, supporting standalone chats out of the box.

```prisma
model ChatSession {
  id          String        @id
  title       String?
  userId      String
  createdAt   DateTime      @default(now())
  updatedAt   DateTime
  folderId    String?       // ← Already nullable
  ChatMessage ChatMessage[]
  Folder      Folder?       @relation(fields: [folderId], references: [id])
  User        User          @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

### 2. API Updates

#### `app/api/chat/sessions/route.ts`
- **GET endpoint**: Added query parameter filtering
  - `?standalone=true` - Returns only chats with `folderId = null`
  - `?projectId=<id>` - Returns only chats for specific project
  - Without params - Returns all user chats
- **POST endpoint**: Fixed to include required `id` and `updatedAt` fields
- Added `folderId` to response payload for client-side filtering

#### `app/api/chat/route.ts`
- Updated session creation to properly handle `folderId: null` for standalone chats
- Added response headers for client-side event handling:
  - `X-New-Session`: Indicates if a new session was created
  - `X-Is-Standalone`: Indicates if chat is standalone (no projectId)
- Standalone chats skip all project-specific context:
  - No project system prompts
  - No project instructions
  - No project-scoped file context
  - Only global file context is included

### 3. UI Components

#### `components/sidebar/primary-sidebar.tsx`
Complete restructure of the Chat section with two subsections:

**Standalone Chats Section:**
- Collapsible section labeled "Standalone Chats"
- **"New chat" button** - Creates a new standalone chat session
- Lists recent standalone chat sessions (up to 10)
- Highlights active standalone chat

**Projects Section:**
- Lists all user projects
- Each project can contain multiple chat sessions
- "New project" button to create project-scoped chats

**State Management:**
- Fetches standalone chats via `/api/chat/sessions?standalone=true&limit=10`
- Listens for `chats-updated` event to refresh standalone chat list
- Properly tracks active chat (standalone vs project-scoped)

### 4. Routing & Pages

#### `app/(locale)/(app)/chat/page.tsx`
- Handles three routing scenarios:
  1. `/chat` (no params) → New standalone chat
  2. `/chat?sessionId=<id>` → Existing standalone chat
  3. `/chat?projectId=<id>` → Project view or project chat

#### `stores/chat-store.ts`
- Updated `setProjectId` to handle `null` values for standalone chats
- Clears messages when switching between standalone and project contexts

## How It Works

### Creating a Standalone Chat
1. User clicks "New chat" button in sidebar
2. Routes to `/chat` (no projectId parameter)
3. User types first message
4. Backend creates `ChatSession` with `folderId: null`
5. Chat appears in "Standalone Chats" section of sidebar

### Data Separation
**Standalone chats receive:**
- Base system prompt (mode-dependent: default, deepSearch, think, study)
- User locale instructions
- Global file context (from GLOBAL-scope projects)
- User's AI writing style profile
- ASN/SEND accessibility directives

**Standalone chats DO NOT receive:**
- Project-specific system prompts
- Project-specific instructions
- Project-scoped file context
- Any project memory or context

**Project chats receive:**
- All of the above PLUS project-specific context

### URL Patterns
```
/chat                          → New standalone chat
/chat?sessionId=abc123         → Existing standalone chat
/chat?projectId=xyz789         → Project view/chat
/chat?projectId=xyz&sessionId=abc → Project-scoped chat session
```

### Database Queries
```typescript
// Get standalone chats only
prisma.chatSession.findMany({
  where: { userId, folderId: null }
})

// Get project chats only
prisma.chatSession.findMany({
  where: { userId, folderId: projectId }
})
```

## Benefits

1. **Clear UX**: Users can now start quick chats without needing to select a project
2. **Data isolation**: Standalone chats don't leak project context
3. **Scalability**: Architecture supports future features (e.g., chat templates, quick actions)
4. **Backward compatible**: All existing project chats continue to work unchanged
5. **No migration needed**: Leverages existing nullable schema field

## Testing Checklist

- [ ] Click "New chat" button creates standalone chat
- [ ] Standalone chat appears in sidebar under "Standalone Chats"
- [ ] Standalone chat does not receive project context
- [ ] Switching between standalone and project chats clears messages
- [ ] Creating chat in project still works as before
- [ ] Sidebar highlights active chat correctly
- [ ] Chat sessions persist across page refreshes
- [ ] URL routing works for all scenarios

## Future Enhancements

1. **Chat history management**: Add delete/rename for standalone chats
2. **Search/filter**: Search across all chats (standalone + project)
3. **Move to project**: Allow converting standalone chat to project chat
4. **Chat templates**: Pre-configured standalone chats for common tasks
5. **Pinning**: Pin important standalone chats to top of list
6. **Folders for standalone**: Organize standalone chats into folders

## Technical Notes

- TypeScript errors for `systemPrompt` and `instructions` fields resolved with type assertion
- Prisma client may need regeneration (`npx prisma generate`) if types are stale
- Event system uses `window.dispatchEvent` for sidebar updates
- Chat store uses Zustand for state management with proper isolation
