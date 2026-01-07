import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { executeAiTaskStream, type TaskType } from '@/lib/ai/executor';
import { getRequestId } from '@/lib/observability/request-context';
import { Logger } from '@/lib/observability/logger';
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

    // 2. Parse the request body
    const { messages, mode = 'default', actionType } = await req.json();

    // 3. Get user's locale and plan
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

    // 4. Get user's plan ID
    const planSlug = user.Subscription?.plan || 'free';
    const plan = await prisma.plan.findUnique({
      where: { slug: planSlug },
      select: { id: true },
    });

    if (!plan) {
      logger.error('Plan not found', undefined, { planSlug });
      return new Response('Plan configuration error', { status: 500 });
    }

    // 5. Determine task type based on mode
    let taskType: TaskType = 'chat';
    if (mode === 'think') {
      taskType = 'reasoning';
    }

    // 6. Build system prompt with locale-specific instructions
    const baseSystemPrompt = SYSTEM_PROMPTS[mode] || SYSTEM_PROMPTS.default;
    const localeInstructions = getLocaleInstructions(locale);
    const systemPrompt = `${baseSystemPrompt}\n\n${localeInstructions}`;

    // 7. Execute through centralized executor
    logger.info('Executing AI task through executor', {
      taskType,
      planId: plan.id,
      messageCount: messages.length,
    });

    const result = await executeAiTaskStream({
      requestId,
      userId,
      planId: plan.id,
      taskType,
      messages: messages as CoreMessage[],
      options: {
        systemPrompt,
        skipPersonalisation: false,
      },
    });

    // 8. Create a streaming response that finalizes usage on completion
    const { stream, finalizeUsage, metadata } = result;

    // Transform the stream to track completion
    const transformedStream = new ReadableStream({
      async start(controller) {
        const reader = stream.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              // Finalize usage tracking
              try {
                await finalizeUsage();
                logger.info('Usage finalized for chat stream');
              } catch (err) {
                logger.error('Failed to finalize usage', err instanceof Error ? err : undefined);
              }
              controller.close();
              break;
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
    });

    return new Response(transformedStream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Request-ID': requestId,
        'X-Model-ID': metadata.modelId,
      },
    });
  } catch (error) {
    logger.error('Chat API Error', error instanceof Error ? error : undefined);
    
    // Return user-friendly error message
    const errorMessage = error instanceof Error ? error.message : 'Internal Server Error';
    return new Response(errorMessage, { status: 500 });
  }
}
