import { auth } from '@/lib/convex-auth-server';
import { prisma } from '@/lib/prisma';
import { executeAiTaskStream, type TaskType } from '@/lib/ai/executor';
import { getRequestId } from '@/lib/observability/request-context';
import { Logger } from '@/lib/observability/logger';
import { canUse, incrementUsage, type CanUseResult } from '@/lib/entitlements';
import { getWorkspace } from '@/lib/workspaces/workspace-service';
import { generateId } from '@/lib/id-utils';
import type { CoreMessage } from 'ai';

/**
 * Get locale-specific instructions for the system prompt
 */
function getLocaleInstructions(locale: string): string {
  switch (locale) {
    // English variants
    case 'en-GB':
      return 'Use British English spelling and conventions (e.g., colour, organise, programme). Maintain an academic and formal tone appropriate for UK education standards.';
    case 'en-US':
      return 'Use American English spelling and conventions (e.g., color, organize, program). Maintain a clear and direct tone appropriate for US education standards.';
    case 'en-IN':
      return 'Use clear international English. Be culturally aware of Indian educational contexts where relevant. Maintain a professional and accessible tone.';
    case 'en-AE':
      return 'Use clear international English. Be culturally aware of Middle Eastern educational contexts where relevant. Maintain a professional and respectful tone.';
    // German
    case 'de-DE':
    case 'de-AT':
      return 'Antworte auf Deutsch mit einem akademischen und formellen Ton. Verwende korrekte deutsche Rechtschreibung und Grammatik.';
    // French
    case 'fr-FR':
    case 'fr-BE':
    case 'fr-LU':
      return 'Répondez en français avec un ton académique et formel. Utilisez une orthographe et une grammaire françaises correctes.';
    // Dutch
    case 'nl-NL':
    case 'nl-BE':
      return 'Beantwoord in het Nederlands met een academische en formele toon. Gebruik correcte Nederlandse spelling en grammatica.';
    // Italian
    case 'it-IT':
      return 'Rispondi in italiano con un tono accademico e formale. Usa corrette ortografia e grammatica italiana.';
    // Spanish
    case 'es-ES':
      return 'Responde en español con un tono académico y formal. Utiliza una ortografía y gramática españolas correctas.';
    // Portuguese
    case 'pt-PT':
      return 'Responda em português com um tom académico e formal. Utilize ortografia e gramática portuguesas corretas.';
    // Polish
    case 'pl-PL':
      return 'Odpowiadaj po polsku z akademickim i formalnym tonem. Używaj poprawnej polskiej ortografii i gramatyki.';
    // Romanian
    case 'ro-RO':
      return 'Răspundeți în română cu un ton academic și formal. Utilizați ortografia și gramatica română corectă.';
    // Bulgarian
    case 'bg-BG':
      return 'Отговаряйте на български с академичен и формален тон. Използвайте правилна българска правопис и граматика.';
    // Czech
    case 'cs-CZ':
      return 'Odpovídejte česky s akademickým a formálním tónem. Používejte správnou českou pravopis a gramatiku.';
    // Danish
    case 'da-DK':
      return 'Besvar på dansk med en akademisk og formel tone. Brug korrekt dansk stavning og grammatik.';
    // Estonian
    case 'et-EE':
      return 'Vasta eesti keeles akadeemilise ja formaalse tooniga. Kasuta õiget eesti õigekirja ja grammatikat.';
    // Finnish
    case 'fi-FI':
      return 'Vastaa suomeksi akateemisella ja muodollisella tyylillä. Käytä oikeaa suomen kielen oikeinkirjoitusta ja kielioppia.';
    // Greek
    case 'el-GR':
    case 'el-CY':
      return 'Απαντήστε στα ελληνικά με ακαδημαϊκό και επίσημο ύφος. Χρησιμοποιήστε σωστή ελληνική ορθογραφία και γραμματική.';
    // Hungarian
    case 'hu-HU':
      return 'Válaszoljon magyarul akadémiai és formális hangnemben. Használjon helyes magyar helyesírást és nyelvtant.';
    // Croatian
    case 'hr-HR':
      return 'Odgovorite na hrvatskom s akademskim i formalnim tonom. Koristite ispravan hrvatski pravopis i gramatiku.';
    // Latvian
    case 'lv-LV':
      return 'Atbildiet latviešu valodā ar akadēmisku un formālu toni. Lietojiet pareizu latviešu pareizrakstību un gramatiku.';
    // Lithuanian
    case 'lt-LT':
      return 'Atsakykite lietuviškai akademiniu ir formaliu tonu. Naudokite teisingą lietuvių kalbos rašybą ir gramatiką.';
    // Maltese
    case 'mt-MT':
      return 'Irrispondi bil-Malti b\'ton akkademiku u formali. Uża ortografija u grammatika Maltija korretta.';
    // Slovak
    case 'sk-SK':
      return 'Odpovedajte po slovensky s akademickým a formálnym tónom. Používajte správnu slovenskú pravopis a gramatiku.';
    // Slovenian
    case 'sl-SI':
      return 'Odgovorite v slovenščini z akademskim in formalnim tonom. Uporabljajte pravilno slovensko črkovanje in slovnico.';
    // Swedish
    case 'sv-SE':
      return 'Svara på svenska med en akademisk och formell ton. Använd korrekt svensk stavning och grammatik.';
    default:
      return 'Use clear international English appropriate for the selected locale.';
  }
}

/**
 * System prompts for different chat modes.
 */
const SYSTEM_PROMPTS: Record<string, string> = {
  default: `You are StudentlyAI, a helpful AI study assistant.
- Explain concepts clearly and thoroughly.
- Help with homework and assignments (guiding, not just giving answers).
- Be encouraging, patient, and educational.`,

  deepSearch: `You are StudentlyAI in DeepSearch mode.
- Conduct thorough research and provide detailed, well-cited explanations.
- Breakdown complex topics into structured, comprehensive reports.
- Focus on accuracy and depth.`,

  think: `You are StudentlyAI in Think mode.
- Provide step-by-step reasoning for complex problems.
- Show your working and thought process clearly.
- Consider multiple perspectives and identify potential errors in logic.`,

  study: `You are StudentlyAI in Study mode.
- Help students learn through active recall and spaced repetition.
- Create flashcards, quiz questions, and practice problems.
- Provide immediate feedback and adapt difficulty.`,
};

/**
 * Build workspace context for system prompt
 */
async function buildWorkspaceContext(workspaceId: string, userId: string): Promise<string | null> {
  try {
    const workspace = await getWorkspace(workspaceId, userId);
    if (!workspace) return null;

    const contextParts: string[] = [];
    contextParts.push(`\n\n## Workspace Context: "${workspace.name}"`);

    if (workspace.notes && workspace.notes.length > 0) {
      contextParts.push('\n### Notes:');
      for (const note of workspace.notes.slice(0, 5)) {
        const title = note.title || 'Untitled Note';
        const content = note.content?.slice(0, 500) || '';
        contextParts.push(`- **${title}**: ${content}${note.content?.length > 500 ? '...' : ''}`);
      }
    }

    if (workspace.files && workspace.files.length > 0) {
      contextParts.push('\n### Files in workspace:');
      for (const fileLink of workspace.files.slice(0, 5)) {
        contextParts.push(`- File ID: ${fileLink.fileId}`);
      }
    }

    return contextParts.length > 1 ? contextParts.join('\n') : null;
  } catch {
    return null;
  }
}

/**
 * Return entitlement error as HTTP 402 with usage details
 */
function createEntitlementErrorResponse(result: CanUseResult): Response {
  return new Response(
    JSON.stringify({
      error: 'Usage limit reached',
      allowed: result.allowed,
      remaining: result.remaining,
      used: result.used,
      limit: result.limit,
      reason: result.reason,
      upgradeRequired: result.upgradeRequired,
    }),
    {
      status: 402,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

export async function POST(req: Request) {
  const requestId = await getRequestId();
  const logger = new Logger({
    requestId,
    route: '/api/chat',
    method: 'POST',
  });

  try {
    // 1. Authenticate the user
    const session = await auth();
    if (!session?.user) {
      logger.warn('Unauthorized chat request');
      return new Response('Unauthorized', { status: 401 });
    }

    const userId = session.user.id;
    logger.info('Chat request received', { userId });

    // 2. Check entitlement for chat_response
    const entitlement = await canUse(userId, 'chat_response');
    if (!entitlement.allowed) {
      logger.warn('Chat entitlement denied', {
        userId,
        reason: entitlement.reason,
        used: entitlement.used,
        limit: entitlement.limit,
      });
      return createEntitlementErrorResponse(entitlement);
    }

    // 3. Parse the request body
    const { messages, mode = 'default', sessionId, workspaceId, projectId, modelId } = await req.json();

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Messages array is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 4. Get user's locale and plan
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        userProfile: true,
        Subscription: true,
      },
    });

    if (!user) {
      logger.error('User not found', undefined, { userId });
      return new Response('User not found', { status: 404 });
    }

    const locale = user.userProfile?.locale || 'en-GB';

    // 5. Get user's plan ID and model configuration
    const planSlug = user.Subscription?.plan || 'free';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const plan = await (prisma.plan.findUnique as any)({
      where: { slug: planSlug },
      select: { id: true, defaultAutoModelId: true },
    }) as { id: string; defaultAutoModelId: string | null } | null;

    if (!plan) {
      logger.error('Plan not found', undefined, { planSlug });
      return new Response('Plan configuration error', { status: 500 });
    }

    // 6. Resolve model selection
    let resolvedModelId: string | null = null;
    
    if (!modelId || modelId === 'auto') {
      // Use plan's default auto model
      resolvedModelId = plan.defaultAutoModelId;
      logger.info('Using Auto model selection', { 
        userId,
        planId: plan.id,
        submittedModelId: modelId ?? null,
        resolvedModelId,
        fallbackToRouting: !resolvedModelId,
      });
    } else {
      // Validate explicit model selection against plan's allowed models
      const planModel = await prisma.planModel.findFirst({
        where: {
          planId: plan.id,
          aiModelId: modelId,
          aiModel: {
            enabled: true,
            provider: {
              isEnabled: true,
              isKilled: false,
            },
          },
        },
      });

      if (planModel) {
        resolvedModelId = modelId;
        logger.info('Using explicit model selection', { 
          userId,
          planId: plan.id,
          submittedModelId: modelId,
          resolvedModelId,
        });
      } else {
        // Invalid model - fall back to auto and log
        logger.warn('Invalid model selection, falling back to Auto', {
          userId,
          planId: plan.id,
          submittedModelId: modelId,
          resolvedModelId: plan.defaultAutoModelId,
          reason: 'model_not_in_plan',
        });
        resolvedModelId = plan.defaultAutoModelId;
      }
    }

    // 7. Determine task type based on mode
    let taskType: TaskType = 'chat';
    if (mode === 'think') {
      taskType = 'reasoning';
    }

    // 8. Build system prompt with all context
    const systemPromptParts: string[] = [];
    
    // Check for project-specific system prompt and instructions
    let projectSystemPrompt: string | null = null;
    let projectInstructions: string | null = null;
    
    if (projectId) {
      const project = await prisma.folder.findFirst({
        where: { id: projectId, userId },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      }) as any;
      if (project) {
        projectSystemPrompt = project.systemPrompt || null;
        projectInstructions = project.instructions || null;
      }
    }
    
    // Use project system prompt if available, otherwise use mode-based prompt
    if (projectSystemPrompt) {
      systemPromptParts.push(projectSystemPrompt);
    } else {
      const baseSystemPrompt = SYSTEM_PROMPTS[mode] || SYSTEM_PROMPTS.default;
      systemPromptParts.push(baseSystemPrompt);
    }
    
    // Locale instructions
    const localeInstructions = getLocaleInstructions(locale);
    systemPromptParts.push(localeInstructions);
    
    // Project-specific instructions (wrapped with safety language)
    if (projectInstructions) {
      systemPromptParts.push(`\n## Project-specific instructions
The following are user preferences. Follow them where reasonable,
but do NOT degrade clarity, readability, correctness, or usefulness
of responses.

Instructions:
${projectInstructions}`);
    }
    
    // File knowledge base context (project-scoped files)
    if (projectId) {
      const { buildFileContextForProject } = await import('@/lib/files/context-builder');
      const lastUserMessage = messages[messages.length - 1];
      const userQuery = lastUserMessage?.role === 'user' ? lastUserMessage.content : undefined;
      const fileContext = await buildFileContextForProject(projectId, userQuery);
      if (fileContext) {
        systemPromptParts.push(fileContext);
      }
    }
    
    // Global file context (files in GLOBAL-scope projects)
    const { buildFileContextForGlobalScope } = await import('@/lib/files/context-builder');
    const lastMsg = messages[messages.length - 1];
    const globalQuery = lastMsg?.role === 'user' ? lastMsg.content : undefined;
    const globalFileContext = await buildFileContextForGlobalScope(userId, globalQuery);
    if (globalFileContext) {
      systemPromptParts.push(globalFileContext);
    }
    
    // Workspace context (if provided)
    if (workspaceId) {
      const workspaceContext = await buildWorkspaceContext(workspaceId, userId);
      if (workspaceContext) {
        systemPromptParts.push(workspaceContext);
      }
    }
    
    const systemPrompt = systemPromptParts.join('\n\n');

    // 9. Handle session persistence - create or get session
    let chatSessionId = sessionId;
    const lastUserMessage = messages[messages.length - 1];
    let isNewSession = false;
    
    if (!chatSessionId && lastUserMessage?.role === 'user') {
      // Create a new session with the first message as title
      const title = lastUserMessage.content.slice(0, 50) + (lastUserMessage.content.length > 50 ? '...' : '');
      const scope = projectId ? 'PROJECT' : 'GLOBAL';
      const newSession = await prisma.chatSession.create({
        data: {
          id: generateId(),
          userId,
          title,
          folderId: projectId || null, // Link to project if provided (null = standalone)
          scope, // Explicit scope: PROJECT if linked to folder, GLOBAL otherwise
          memoryEnabled: false, // Default to false, future feature
          updatedAt: new Date(),
        },
      });
      chatSessionId = newSession.id;
      isNewSession = true;
      logger.info('Created new chat session', { sessionId: chatSessionId, projectId, scope, isStandalone: !projectId });
    }

    // 10. Persist user message if we have a session
    if (chatSessionId && lastUserMessage?.role === 'user') {
      await prisma.chatMessage.create({
        data: {
          id: generateId(),
          sessionId: chatSessionId,
          role: 'user',
          content: lastUserMessage.content,
        },
      });
    }

    // 11. Execute through centralized executor (handles user AI context internally)
    logger.info('Executing AI task through executor', {
      taskType,
      planId: plan.id,
      messageCount: messages.length,
      sessionId: chatSessionId,
    });

    const result = await executeAiTaskStream({
      requestId,
      userId,
      planId: plan.id,
      taskType,
      messages: messages as CoreMessage[],
      modelId: resolvedModelId,
      options: {
        systemPrompt,
        skipPersonalisation: false, // Let executor inject user writing style & ASN/SEND directives
      },
    });

    // 12. Create a streaming response that handles persistence and usage on completion
    const { stream, finalizeUsage, metadata } = result;
    let fullAssistantResponse = '';

    const transformedStream = new ReadableStream({
      async start(controller) {
        const reader = stream.getReader();
        const decoder = new TextDecoder();
        
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              // Stream complete - persist assistant message and increment usage
              try {
                // Persist assistant message
                if (chatSessionId && fullAssistantResponse) {
                  await prisma.chatMessage.create({
                    data: {
                      id: generateId(),
                      sessionId: chatSessionId,
                      role: 'assistant',
                      content: fullAssistantResponse,
                    },
                  });
                  
                  // Update session timestamp
                  await prisma.chatSession.update({
                    where: { id: chatSessionId },
                    data: { updatedAt: new Date() },
                  });
                }

                // Finalize AI usage tracking (tokens, cost)
                await finalizeUsage();
                
                // Increment chat_response usage
                await incrementUsage(userId, 'chat_response');
                
                logger.info('Chat completed and usage recorded', {
                  sessionId: chatSessionId,
                  responseLength: fullAssistantResponse.length,
                });
              } catch (err) {
                logger.error('Failed to finalize chat', err instanceof Error ? err : undefined);
              }
              controller.close();
              break;
            }
            
            // Track response content for persistence
            // Parse the SSE format to extract text
            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n');
            for (const line of lines) {
              if (line.startsWith('0:')) {
                try {
                  const text = JSON.parse(line.slice(2));
                  if (typeof text === 'string') {
                    fullAssistantResponse += text;
                  }
                } catch {
                  // Partial JSON, ignore
                }
              }
            }
            
            controller.enqueue(value);
          }
        } catch (error) {
          logger.error('Stream error', error instanceof Error ? error : undefined);
          controller.error(error);
        }
      },
    });

    logger.info('Returning streaming response', {
      modelId: metadata.modelId,
      modelName: metadata.modelName,
      sessionId: chatSessionId,
    });

    return new Response(transformedStream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Request-ID': requestId,
        'X-Model-ID': metadata.modelId,
        'X-Session-ID': chatSessionId || '',
        'X-New-Session': isNewSession ? 'true' : 'false',
        'X-Is-Standalone': (!projectId) ? 'true' : 'false',
      },
    });
  } catch (error) {
    logger.error('Chat API Error', error instanceof Error ? error : undefined);
    
    // Return user-friendly error message
    const errorMessage = error instanceof Error ? error.message : 'Internal Server Error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
