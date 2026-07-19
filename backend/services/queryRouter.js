/**
 * Routing logic to determine if Firestore should be queried and which collections are relevant.
 * @param {{intent: string, confidence: number, stadiumId: string|null, queryKeywords: string[]}} classification 
 * @returns {{shouldQueryFirestore: boolean, collections: string[], groundingReason: string}}
 */
export function routeQuery(classification) {
  const { intent } = classification;

  // Direct AI responses for general knowledge / conversations
  const directAiIntents = [
    'General FIFA Knowledge',
    'General Conversation',
    'Small Talk',
    'Translation',
    'Vision'
  ];

  if (directAiIntents.includes(intent)) {
    return {
      shouldQueryFirestore: false,
      collections: [],
      groundingReason: `General knowledge query classified as "${intent}". Answering directly using Gemini's knowledge.`
    };
  }

  // Determine relevant database collections to query based on intent
  let collections = [];
  switch (intent) {
    case 'Navigation':
    case 'Accessibility':
      collections = ['stadiums', 'alerts'];
      break;
    case 'Crowd Information':
      collections = ['stadiums', 'alerts', 'transport'];
      break;
    case 'Food':
      collections = ['stadiums']; // For concession stands & food facilities wait times
      break;
    case 'Transport':
      collections = ['transport', 'alerts'];
      break;
    case 'Medical':
    case 'Emergency':
      collections = ['stadiums']; // First aid, security stations, exits
      break;
    case 'Weather':
      collections = ['weather'];
      break;
    case 'Match Information':
    case 'Ticketing':
      collections = ['matches', 'stadiums'];
      break;
    case 'Planning':
    case 'Travel Assistance':
      collections = ['stadiums', 'matches', 'weather', 'alerts', 'transport'];
      break;
    default:
      collections = ['stadiums'];
  }

  return {
    shouldQueryFirestore: true,
    collections,
    groundingReason: `Query requires live venue grounding for "${intent}". Querying collection(s): ${collections.join(', ')}.`
  };
}

export default routeQuery;
