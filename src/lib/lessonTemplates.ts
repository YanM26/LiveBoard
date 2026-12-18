import { createId } from './mindmapLayout';
import type {
  ChecklistWidgetData,
  ClozeWidgetData,
  FlashcardsWidgetData,
  GrammarWidgetData,
  ListeningWidgetData,
  MatchingWidgetData,
  PollWidgetData,
  QuizWidgetData,
  ReadingWidgetData,
  RoleplayWidgetData,
  SpinnerWidgetData,
  TimerWidgetData,
  WhiteboardItemRecord,
} from '../types/mindmap';

export type LessonTemplateCategory = 'cultural' | 'general' | 'blank';

export type LessonTemplateId =
  | 'global-street-food'
  | 'world-festivals'
  | 'uk-vs-us-culture'
  | 'pop-culture-debate'
  | 'cafe-conversation'
  | 'travel-airport'
  | 'business-meetings'
  | 'tech-daily-habits'
  | 'grammar-tenses'
  | 'ielts-speaking'
  | 'blank-lesson';

export interface LessonTemplateMeta {
  id: LessonTemplateId;
  category: LessonTemplateCategory;
  title: string;
  cefr: string;
  durationMin: number;
  slideCount: number;
  skillFocus: string;
  description: string;
}

export const LESSON_TEMPLATES: LessonTemplateMeta[] = [
  // Cultural Themes
  {
    id: 'global-street-food',
    category: 'cultural',
    title: 'Global Street Food & Dining Etiquette',
    cefr: 'A2–B1',
    durationMin: 45,
    slideCount: 4,
    skillFocus: 'Cultural Fluency & Listening',
    description: 'Explore night markets from Tokyo to Mexico City with a class poll, audio food cards, market listening + quiz, and vendor roleplay.',
  },
  {
    id: 'world-festivals',
    category: 'cultural',
    title: 'Festivals & Traditions Around the World',
    cefr: 'B1–B2',
    durationMin: 50,
    slideCount: 4,
    skillFocus: 'Reading, Vocabulary & Speaking',
    description: 'Discover global celebrations (Diwali, Carnival, Lantern Festival) through warm-up poll, clickable reading passage, tradition matching, and storytelling.',
  },
  {
    id: 'uk-vs-us-culture',
    category: 'cultural',
    title: 'British vs. American English Culture',
    cefr: 'B1–B2',
    durationMin: 45,
    slideCount: 4,
    skillFocus: 'Accents, Vocabulary & Pragmatics',
    description: 'Compare everyday UK and US idioms, polite phrasing, and pronunciation with a comparison table, dual-accent listening + quiz, cloze, and matching.',
  },
  {
    id: 'pop-culture-debate',
    category: 'cultural',
    title: 'Cinema, Music & Pop Culture Debate',
    cefr: 'B2–C1',
    durationMin: 55,
    slideCount: 4,
    skillFocus: 'Opinion Expression & Debate',
    description: 'Debate streaming vs. cinema and global music hits with an opinion poll, prompt wheel, critic flashcards, reading passage, and live debate roleplay.',
  },

  // General English Themes
  {
    id: 'cafe-conversation',
    category: 'general',
    title: 'Everyday Conversation: At the Café',
    cefr: 'A2–B1',
    durationMin: 45,
    slideCount: 6,
    skillFocus: 'Speaking, Listening & Vocabulary',
    description: 'Warm-up poll, audio flashcards, listening dialogue + quiz, cloze practice, matching, and live barista-customer roleplay.',
  },
  {
    id: 'travel-airport',
    category: 'general',
    title: 'Travel & Airport Survival English',
    cefr: 'A2–B1',
    durationMin: 45,
    slideCount: 4,
    skillFocus: 'Real-World Travel & Listening',
    description: 'Master check-in, boarding gates, and customs with audio travel flashcards, airport listening + quiz, dialogue cloze, and gate-change roleplay.',
  },
  {
    id: 'business-meetings',
    category: 'general',
    title: 'Business English: Leading Effective Meetings',
    cefr: 'B2–C1',
    durationMin: 60,
    slideCount: 4,
    skillFocus: 'Workplace Communication',
    description: 'Icebreaker poll, executive expressions flashcards, direct-to-diplomatic phrase matching, and realistic stakeholder meeting roleplay.',
  },
  {
    id: 'tech-daily-habits',
    category: 'general',
    title: 'Technology, AI & Daily Habits',
    cefr: 'B1–B2',
    durationMin: 50,
    slideCount: 4,
    skillFocus: 'Reading, Grammar & Discussion',
    description: 'Discuss screen time and smart tools using a habits poll, modals comparison table, annotated reading passage, and digital detox speaking roleplay.',
  },

  // Blank Deck
  {
    id: 'blank-lesson',
    category: 'blank',
    title: 'Blank Slide Deck',
    cefr: 'Any Level',
    durationMin: 45,
    slideCount: 1,
    skillFocus: 'Start from Scratch',
    description: 'One clean 16:9 blank slide ready for your own text, media, and interactive ESL widgets.',
  },
];

export type SlidePresetCategory = 'blank' | 'cultural' | 'general';

export type SlideLayoutPresetId =
  | 'blank'
  | 'cultural-street-food'
  | 'cultural-festivals'
  | 'cultural-uk-us'
  | 'cultural-etiquette'
  | 'warmup'
  | 'vocabulary'
  | 'listening'
  | 'quiz'
  | 'grammar-table'
  | 'reading'
  | 'grammar-cloze'
  | 'matching'
  | 'roleplay';

export const SLIDE_LAYOUT_PRESETS: Array<{
  id: SlideLayoutPresetId;
  category: SlidePresetCategory;
  label: string;
  description: string;
}> = [
  // Blank
  { id: 'blank', category: 'blank', label: 'Blank 16:9 Slide', description: 'Clean empty canvas ready to build from scratch' },

  // Cultural
  { id: 'cultural-street-food', category: 'cultural', label: 'Global Street Food', description: 'Cultural tasting poll + food idioms + timer' },
  { id: 'cultural-festivals', category: 'cultural', label: 'World Festivals Reading', description: 'Annotated traditions passage + Q&A check' },
  { id: 'cultural-uk-us', category: 'cultural', label: 'UK vs. US Culture', description: 'Side-by-side British & American table + tip' },
  { id: 'cultural-etiquette', category: 'cultural', label: 'Cultural Etiquette Roleplay', description: 'Cross-cultural dining scenario + target phrases' },

  // General
  { id: 'warmup', category: 'general', label: 'Warm-Up & Poll', description: 'Title banner + class poll + timer' },
  { id: 'vocabulary', category: 'general', label: 'Vocabulary Flashcards', description: 'Audio flip cards + teacher note' },
  { id: 'listening', category: 'general', label: 'Listening & Quiz', description: 'Audio script player + comprehension quiz' },
  { id: 'quiz', category: 'general', label: 'Multiple-Choice Quiz', description: 'Auto-graded questions + timer' },
  { id: 'grammar-table', category: 'general', label: 'Grammar Comparison', description: 'Structured rules table + audio examples' },
  { id: 'reading', category: 'general', label: 'Reading Passage', description: 'Text with clickable vocab & Q&A' },
  { id: 'grammar-cloze', category: 'general', label: 'Fill-in-the-Blanks', description: 'Cloze exercise + grammar tip' },
  { id: 'matching', category: 'general', label: 'Matching Pairs', description: 'Word-to-definition pairing activity' },
  { id: 'roleplay', category: 'general', label: 'Speaking Roleplay', description: 'Pair scenario + target phrases + timer' },
];

export function buildSlidePresetItems(
  presetId: SlideLayoutPresetId,
  pageId: string,
  slideNumber: number,
  uid: string
): WhiteboardItemRecord[] {
  const now = Date.now();
  const created: WhiteboardItemRecord[] = [];
  let z = 1;

  const push = (partial: Omit<WhiteboardItemRecord, 'id' | 'pageId' | 'zIndex' | 'updatedBy' | 'updatedAtMs'>) => {
    created.push({
      id: createId('item'),
      pageId,
      zIndex: z++,
      updatedBy: uid,
      updatedAtMs: now,
      ...partial,
    });
  };

  if (presetId === 'warmup') {
    push({
      kind: 'text',
      x: 56,
      y: 44,
      width: 760,
      height: 68,
      text: `Slide ${slideNumber} · Warm-Up Discussion`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 56,
      y: 144,
      width: 560,
      height: 410,
      widgetType: 'poll',
      widgetData: {
        question: 'How do you feel about today’s English topic?',
        options: [
          { id: createId('opt'), label: 'Ready to practice speaking', votes: 0 },
          { id: createId('opt'), label: 'Need more vocabulary first', votes: 0 },
          { id: createId('opt'), label: 'Excited for roleplay!', votes: 0 },
        ],
      } satisfies PollWidgetData,
    });
    push({
      kind: 'widget',
      x: 656,
      y: 144,
      width: 340,
      height: 240,
      widgetType: 'timer',
      widgetData: {
        durationSec: 180,
        remainingSec: 180,
        running: false,
        startedAtMs: null,
        soundEnabled: true,
      } satisfies TimerWidgetData,
    });
    push({
      kind: 'sticky',
      x: 656,
      y: 412,
      width: 340,
      height: 142,
      color: '#FEF3C7',
      text: 'Warm-Up Prompt\nAsk a partner two follow-up questions using "Why?" or "How often?".',
    });
    return created;
  }

  if (presetId === 'vocabulary') {
    push({
      kind: 'text',
      x: 56,
      y: 44,
      width: 760,
      height: 68,
      text: `Slide ${slideNumber} · Key Vocabulary`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 56,
      y: 140,
      width: 680,
      height: 460,
      widgetType: 'flashcards',
      widgetData: {
        title: 'Target Vocabulary Deck',
        accent: 'en-US',
        currentIndex: 0,
        flipped: false,
        masteredIds: [],
        cards: [
          {
            id: createId('card'),
            term: 'catch up',
            phonetic: '/kætʃ ʌp/',
            partOfSpeech: 'phrasal verb',
            definition: 'To talk with someone you have not seen for a while and share news.',
            example: 'Let’s grab coffee this weekend and catch up!',
          },
          {
            id: createId('card'),
            term: 'worth a try',
            phonetic: '/wɜːrθ ə traɪ/',
            partOfSpeech: 'expression',
            definition: 'Good enough to test or attempt because it might succeed.',
            example: 'The new bakery down the street is definitely worth a try.',
          },
        ],
      } satisfies FlashcardsWidgetData,
    });
    push({
      kind: 'sticky',
      x: 772,
      y: 140,
      width: 440,
      height: 220,
      color: '#DBEAFE',
      text: 'Pronunciation Tip\n\nClick "Listen" or "0.7×" on each card and have the class repeat together before flipping.',
    });
    return created;
  }

  if (presetId === 'grammar-cloze') {
    push({
      kind: 'text',
      x: 56,
      y: 44,
      width: 820,
      height: 68,
      text: `Slide ${slideNumber} · Grammar Practice`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 56,
      y: 140,
      width: 740,
      height: 460,
      widgetType: 'cloze',
      widgetData: {
        title: 'Complete the Dialogue',
        instruction: 'Type or click words from the Word Bank, then click Check Answers.',
        template: 'I {{1}} studying English two years ago, and I {{2}} so much more confident since then.',
        blanks: [
          { id: createId('blk'), answer: 'started', hint: 'past simple' },
          { id: createId('blk'), answer: 'have become', acceptedAnswers: ["'ve become"], hint: 'present perfect' },
        ],
        wordBank: ['started', 'have become', 'was starting', 'became'],
        responses: {},
        checked: false,
        showAnswers: false,
      } satisfies ClozeWidgetData,
    });
    push({
      kind: 'sticky',
      x: 828,
      y: 140,
      width: 390,
      height: 240,
      color: '#D1FAE5',
      text: 'Quick Grammar Rule\n\n• Finished time (ago, yesterday) → Past Simple\n• Unfinished time (since, for, yet) → Present Perfect',
    });
    return created;
  }

  if (presetId === 'matching') {
    push({
      kind: 'text',
      x: 56,
      y: 44,
      width: 820,
      height: 68,
      text: `Slide ${slideNumber} · Vocabulary Matching`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 56,
      y: 140,
      width: 860,
      height: 470,
      widgetType: 'matching',
      widgetData: {
        title: 'Match Each Expression to Its Meaning',
        pairs: [
          { id: createId('pair'), left: 'break the ice', right: 'make people feel relaxed at the start' },
          { id: createId('pair'), left: 'get the hang of it', right: 'learn how to do something smoothly' },
          { id: createId('pair'), left: 'on the same page', right: 'agreeing about the shared plan' },
          { id: createId('pair'), left: 'call it a day', right: 'stop working for the rest of the day' },
        ],
        matchedIds: [],
      } satisfies MatchingWidgetData,
    });
    return created;
  }

  if (presetId === 'roleplay') {
    push({
      kind: 'text',
      x: 56,
      y: 44,
      width: 820,
      height: 68,
      text: `Slide ${slideNumber} · Speaking Roleplay`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 56,
      y: 140,
      width: 760,
      height: 490,
      widgetType: 'roleplay',
      widgetData: {
        title: 'Real-Life Conversation Practice',
        cefrLevel: 'B1',
        scenario: 'Two colleagues meet before a conference keynote and discuss their plans for the afternoon.',
        roleALabel: 'Student A · Visitor',
        roleAPrompt: 'Ask for session recommendations and invite your partner for coffee later.',
        roleBLabel: 'Student B · Local Host',
        roleBPrompt: 'Suggest two talks, explain why they are useful, and agree on a meeting time.',
        targetPhrases: [
          { id: createId('phr'), phrase: 'Have you been to this venue before?', used: false },
          { id: createId('phr'), phrase: 'I’d definitely recommend checking out…', used: false },
          { id: createId('phr'), phrase: 'Shall we catch up after the panel?', used: false },
        ],
      } satisfies RoleplayWidgetData,
    });
    push({
      kind: 'widget',
      x: 848,
      y: 140,
      width: 360,
      height: 245,
      widgetType: 'timer',
      widgetData: {
        durationSec: 240,
        remainingSec: 240,
        running: false,
        startedAtMs: null,
        soundEnabled: true,
      } satisfies TimerWidgetData,
    });
    return created;
  }

  if (presetId === 'listening') {
    push({
      kind: 'text',
      x: 48,
      y: 36,
      width: 900,
      height: 64,
      text: `Slide ${slideNumber} · Listening Comprehension`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 48,
      y: 124,
      width: 610,
      height: 540,
      widgetType: 'listening',
      widgetData: {
        title: 'Audio Dialogue',
        accent: 'en-US',
        rate: 0.95,
        showTranscript: false,
        lines: [
          { id: createId('ln'), speaker: 'Host', text: 'Welcome! Have you been waiting long?' },
          { id: createId('ln'), speaker: 'Guest', text: 'Not at all, just about five minutes.' },
          { id: createId('ln'), speaker: 'Host', text: 'Great — let me show you to your table by the window.' },
        ],
        comprehensionQuestion: 'How long has the guest been waiting?',
        comprehensionAnswer: 'About five minutes.',
        showAnswer: false,
      } satisfies ListeningWidgetData,
    });
    push({
      kind: 'widget',
      x: 680,
      y: 124,
      width: 552,
      height: 540,
      widgetType: 'quiz',
      widgetData: {
        title: 'Listening Check',
        currentIndex: 0,
        selectedIndices: {},
        revealedIds: [],
        questions: [
          {
            id: createId('q'),
            prompt: 'Where is the host taking the guest?',
            options: ['To the front desk', 'To a table by the window', 'Outside to the patio'],
            correctIndex: 1,
            explanation: 'The host says: “let me show you to your table by the window.”',
          },
        ],
      } satisfies QuizWidgetData,
    });
    return created;
  }

  if (presetId === 'quiz') {
    push({
      kind: 'text',
      x: 48,
      y: 36,
      width: 900,
      height: 64,
      text: `Slide ${slideNumber} · Class Quiz Challenge`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 48,
      y: 124,
      width: 780,
      height: 540,
      widgetType: 'quiz',
      widgetData: {
        title: 'Quick Language Check',
        currentIndex: 0,
        selectedIndices: {},
        revealedIds: [],
        questions: [
          {
            id: createId('q'),
            prompt: 'Choose the most natural polite request:',
            options: [
              'Could I possibly have a glass of water?',
              'Give me water quickly.',
              'I wanting a water now.',
            ],
            correctIndex: 0,
            explanation: '“Could I possibly have…” is polite and natural.',
          },
        ],
      } satisfies QuizWidgetData,
    });
    push({
      kind: 'widget',
      x: 852,
      y: 124,
      width: 380,
      height: 250,
      widgetType: 'timer',
      widgetData: {
        durationSec: 120,
        remainingSec: 120,
        running: false,
        startedAtMs: null,
        soundEnabled: true,
      } satisfies TimerWidgetData,
    });
    return created;
  }

  if (presetId === 'grammar-table') {
    push({
      kind: 'text',
      x: 48,
      y: 36,
      width: 900,
      height: 64,
      text: `Slide ${slideNumber} · Grammar Focus`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 48,
      y: 124,
      width: 1184,
      height: 540,
      widgetType: 'grammar',
      widgetData: {
        title: 'Key Grammar Patterns',
        subtitle: 'Click the speaker icon on any row to model pronunciation',
        headers: ['Pattern', 'When to Use', 'Example Sentence'],
        rows: [
          {
            id: createId('row'),
            cells: ['Could I have + noun?', 'Polite requests', 'Could I have the menu, please?'],
          },
          {
            id: createId('row'),
            cells: ['Would you mind + -ing?', 'Extra polite requests', 'Would you mind speaking a bit slower?'],
          },
        ],
        tip: 'Encourage students to stress the polite modal slightly for warm intonation.',
      } satisfies GrammarWidgetData,
    });
    return created;
  }

  if (presetId === 'reading') {
    push({
      kind: 'text',
      x: 48,
      y: 36,
      width: 900,
      height: 64,
      text: `Slide ${slideNumber} · Reading & Vocabulary`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 48,
      y: 124,
      width: 1184,
      height: 540,
      widgetType: 'reading',
      widgetData: {
        title: 'Short Reading Passage',
        cefrLevel: 'B1',
        paragraphs: [
          'Every weekday morning, local cafés fill with commuters who stop by for a quick espresso before heading to the office.',
          'Learning a few polite expressions makes everyday interactions smoother and helps travelers feel right at home.',
        ],
        highlights: [
          {
            id: createId('hl'),
            term: 'commuters',
            definition: 'People who travel regularly between home and work.',
          },
          {
            id: createId('hl'),
            term: 'feel right at home',
            definition: 'Feel completely comfortable and relaxed in a place.',
          },
        ],
        questions: [
          {
            id: createId('rq'),
            question: 'How do polite expressions help travelers?',
            answer: 'They make everyday interactions smoother and help travelers feel comfortable.',
            revealed: false,
          },
        ],
      } satisfies ReadingWidgetData,
    });
    return created;
  }

  if (presetId === 'cultural-street-food') {
    push({
      kind: 'text',
      x: 48,
      y: 36,
      width: 960,
      height: 64,
      text: `Slide ${slideNumber} · Global Street Food Culture`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 48,
      y: 124,
      width: 640,
      height: 540,
      widgetType: 'poll',
      widgetData: {
        question: 'Which street food destination would you visit first?',
        options: [
          { id: createId('opt'), label: 'Tokyo night markets (takoyaki & ramen)', votes: 0 },
          { id: createId('opt'), label: 'Mexico City stands (tacos al pastor & elote)', votes: 0 },
          { id: createId('opt'), label: 'Bangkok food stalls (pad thai & mango sticky rice)', votes: 0 },
          { id: createId('opt'), label: 'São Paulo pastel & caldo de cana', votes: 0 },
        ],
      } satisfies PollWidgetData,
    });
    push({
      kind: 'widget',
      x: 716,
      y: 124,
      width: 516,
      height: 244,
      widgetType: 'timer',
      widgetData: {
        durationSec: 180,
        remainingSec: 180,
        running: false,
        startedAtMs: null,
        soundEnabled: true,
      } satisfies TimerWidgetData,
    });
    push({
      kind: 'sticky',
      x: 716,
      y: 392,
      width: 516,
      height: 272,
      color: '#FEF3C7',
      text: 'Cultural Discussion Prompts\n\n• What street food best represents your hometown?\n• How do you describe its flavor (savory, spicy, crispy, tangy)?\n• What dining etiquette should visitors know before trying it?',
    });
    return created;
  }

  if (presetId === 'cultural-festivals') {
    push({
      kind: 'text',
      x: 48,
      y: 36,
      width: 960,
      height: 64,
      text: `Slide ${slideNumber} · World Festivals & Traditions`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 48,
      y: 124,
      width: 1184,
      height: 540,
      widgetType: 'reading',
      widgetData: {
        title: 'Lanterns, Parades & Shared Tables',
        cefrLevel: 'B1–B2',
        paragraphs: [
          'Across the world, seasonal festivals bring entire neighborhoods outdoors to celebrate renewal, harvest, and community spirit. During Diwali in India, families light clay oil lamps to symbolize knowledge triumphing over darkness.',
          'In Brazil, Carnival fills avenues with samba rhythms and elaborate costumes, while Taiwan’s Pingxi Lantern Festival invites visitors to release glowing paper lanterns carrying wishes for the year ahead.',
        ],
        highlights: [
          {
            id: createId('hl'),
            term: 'community spirit',
            definition: 'A shared feeling of belonging, pride, and cooperation among local people.',
          },
          {
            id: createId('hl'),
            term: 'triumphing over',
            definition: 'Winning or overcoming something difficult or negative.',
          },
          {
            id: createId('hl'),
            term: 'elaborate',
            definition: 'Made with rich detail, careful design, and artistic effort.',
          },
        ],
        questions: [
          {
            id: createId('rq'),
            question: 'What do the clay oil lamps represent during Diwali?',
            answer: 'They symbolize knowledge triumphing over darkness.',
            revealed: false,
          },
          {
            id: createId('rq'),
            question: 'Which tradition from your culture brings neighborhoods together outdoors?',
            answer: 'Open speaking prompt — encourage descriptive adjectives and present simple.',
            revealed: false,
          },
        ],
      } satisfies ReadingWidgetData,
    });
    return created;
  }

  if (presetId === 'cultural-uk-us') {
    push({
      kind: 'text',
      x: 48,
      y: 36,
      width: 960,
      height: 64,
      text: `Slide ${slideNumber} · British vs. American English`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 48,
      y: 124,
      width: 1184,
      height: 540,
      widgetType: 'grammar',
      widgetData: {
        title: 'Everyday Cultural Differences (UK vs. US)',
        subtitle: 'Click the speaker button to compare pronunciation and phrasing',
        headers: ['Context', 'British English (UK)', 'American English (US)'],
        rows: [
          { id: createId('row'), cells: ['Waiting in line', 'Stand in the queue', 'Wait in line'] },
          { id: createId('row'), cells: ['Food to take home', 'Order a takeaway', 'Get takeout / to go'] },
          { id: createId('row'), cells: ['City transit', 'Take the Underground / Tube', 'Take the subway'] },
          { id: createId('row'), cells: ['Paying at a restaurant', 'Could we have the bill?', 'Could we get the check?'] },
        ],
        tip: 'Both varieties are equally correct — staying consistent within a conversation sounds most natural!',
      } satisfies GrammarWidgetData,
    });
    return created;
  }

  if (presetId === 'cultural-etiquette') {
    push({
      kind: 'text',
      x: 48,
      y: 36,
      width: 960,
      height: 64,
      text: `Slide ${slideNumber} · Cross-Cultural Etiquette Roleplay`,
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'widget',
      x: 48,
      y: 124,
      width: 800,
      height: 540,
      widgetType: 'roleplay',
      widgetData: {
        title: 'Dinner Invitation Abroad',
        cefrLevel: 'B1',
        scenario: 'You have been invited to dinner at a host family’s home in a new country and want to follow local customs politely.',
        roleALabel: 'Student A · International Guest',
        roleAPrompt: 'Ask politely about house customs (shoes, seating, small gifts) and compliment the meal warmly.',
        roleBLabel: 'Student B · Local Host',
        roleBPrompt: 'Make your guest feel welcome, explain two local dining customs, and offer a traditional dish.',
        targetPhrases: [
          { id: createId('phr'), phrase: 'Is it customary to take off my shoes?', used: false },
          { id: createId('phr'), phrase: 'I brought a small gift from my hometown.', used: false },
          { id: createId('phr'), phrase: 'Make yourself right at home!', used: false },
          { id: createId('phr'), phrase: 'This dish is delicious — what is in it?', used: false },
        ],
      } satisfies RoleplayWidgetData,
    });
    push({
      kind: 'widget',
      x: 876,
      y: 124,
      width: 356,
      height: 248,
      widgetType: 'timer',
      widgetData: {
        durationSec: 240,
        remainingSec: 240,
        running: false,
        startedAtMs: null,
        soundEnabled: true,
      } satisfies TimerWidgetData,
    });
    return created;
  }

  // Blank 16:9 slide (completely clean canvas so teacher can build freely)
  return created;
}

export function buildEnglishLessonDeck(
  templateId: LessonTemplateId | string,
  title: string,
  uid: string
): Record<string, WhiteboardItemRecord> {
  const now = Date.now();
  const items: Record<string, WhiteboardItemRecord> = {};
  let z = 1;

  const addSlide = (id: string, slideTitle: string, pageOrder: number, teacherNotes: string) => {
    items[id] = {
      id,
      kind: 'page',
      title: slideTitle,
      pageOrder,
      text: teacherNotes,
      x: 0,
      y: 0,
      width: 1280,
      height: 720,
      zIndex: 0,
      updatedBy: uid,
      updatedAtMs: now + pageOrder,
    };
  };

  const addItem = (
    pageId: string,
    partial: Omit<WhiteboardItemRecord, 'id' | 'pageId' | 'zIndex' | 'updatedBy' | 'updatedAtMs'>
  ) => {
    const id = createId('item');
    items[id] = {
      id,
      pageId,
      zIndex: z++,
      updatedBy: uid,
      updatedAtMs: now,
      ...partial,
    };
  };

  if (templateId === 'global-street-food') {
    const s1 = 'slide_food_poll';
    const s2 = 'slide_food_vocab';
    const s3 = 'slide_food_listen';
    const s4 = 'slide_food_roleplay';

    addSlide(s1, '1. Street Food Warm-Up', 0, 'CEFR A2–B1 · 8 min\nPoll the class on their dream street food city, then elicit flavor adjectives (crispy, savory, spicy).');
    addSlide(s2, '2. Culinary Vocabulary', 1, '10 min · Audio Flashcards\nDrill US/UK pronunciation at 1.0× and 0.7× before flipping each card.');
    addSlide(s3, '3. Night Market Listening', 2, '12 min · Listening + Quiz\nPlay the dialogue once with the transcript hidden, answer the quiz together, then reveal the script.');
    addSlide(s4, '4. Street Stall Roleplay', 3, '15 min · Pair Speaking\nStart the 3-minute timer. Students alternate between Street Vendor and Traveler.');

    addItem(s1, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 960,
      height: 68,
      text: title || 'Global Street Food & Dining Etiquette',
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    addItem(s1, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 640,
      height: 540,
      widgetType: 'poll',
      widgetData: {
        question: 'Which street food city would you explore first?',
        options: [
          { id: createId('opt'), label: 'Tokyo night markets (takoyaki & ramen)', votes: 2 },
          { id: createId('opt'), label: 'Mexico City stands (tacos al pastor & elote)', votes: 3 },
          { id: createId('opt'), label: 'Bangkok street stalls (pad thai & mango sticky rice)', votes: 2 },
          { id: createId('opt'), label: 'São Paulo street fairs (pastel & caldo de cana)', votes: 1 },
        ],
      } satisfies PollWidgetData,
    });
    addItem(s1, {
      kind: 'widget',
      x: 716,
      y: 124,
      width: 516,
      height: 244,
      widgetType: 'timer',
      widgetData: { durationSec: 180, remainingSec: 180, running: false, startedAtMs: null, soundEnabled: true } satisfies TimerWidgetData,
    });
    addItem(s1, {
      kind: 'sticky',
      x: 716,
      y: 392,
      width: 516,
      height: 272,
      color: '#FEF3C7',
      text: 'Warm-Up Pair Questions\n\n1. What is the most memorable street food you have tried?\n2. Do you prefer sweet, savory, or spicy snacks?\n3. Is tipping customary at food stalls in your country?',
    });

    addItem(s2, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 860,
      height: 64,
      text: 'Taste, Texture & Etiquette Vocabulary',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s2, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 780,
      height: 540,
      widgetType: 'flashcards',
      widgetData: {
        title: 'Street Food Essentials',
        accent: 'en-US',
        currentIndex: 0,
        flipped: false,
        masteredIds: [],
        cards: [
          {
            id: createId('card'),
            term: 'savory',
            phonetic: '/ˈseɪ.vər.i/',
            partOfSpeech: 'adjective',
            definition: 'Salty, spicy, or rich in flavor rather than sweet.',
            example: 'I love a warm, savory pastry with cheese and herbs.',
          },
          {
            id: createId('card'),
            term: 'made to order',
            phonetic: '/meɪd tuː ˈɔːr.dər/',
            partOfSpeech: 'phrase',
            definition: 'Cooked fresh only after a customer requests it.',
            example: 'Every taco at this stall is grilled fresh and made to order.',
          },
          {
            id: createId('card'),
            term: 'local specialty',
            phonetic: '/ˈloʊ.kəl ˈspeʃ.əl.ti/',
            partOfSpeech: 'noun phrase',
            definition: 'A signature dish a specific city or region is famous for.',
            example: 'Don’t leave Osaka without trying takoyaki — it’s a local specialty.',
          },
          {
            id: createId('card'),
            term: 'cash only',
            phonetic: '/kæʃ ˈoʊn.li/',
            partOfSpeech: 'expression',
            definition: 'Accepting paper bills and coins, not credit cards.',
            example: 'Bring small bills because many night-market stalls are cash only.',
          },
        ],
      } satisfies FlashcardsWidgetData,
    });
    addItem(s2, {
      kind: 'sticky',
      x: 856,
      y: 124,
      width: 376,
      height: 260,
      color: '#CCFBF1',
      text: 'Cultural Etiquette Note\n\nIn Japan, walking while eating is generally avoided — step beside the stall to finish your snack!',
    });

    addItem(s3, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Listening: Ordering at a Night Market',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s3, {
      kind: 'widget',
      x: 48,
      y: 120,
      width: 612,
      height: 552,
      widgetType: 'listening',
      widgetData: {
        title: 'At the Night Market Stall',
        accent: 'en-US',
        rate: 0.95,
        showTranscript: false,
        lines: [
          { id: createId('ln'), speaker: 'Vendor', text: 'Evening! Would you like to try our crispy dumplings? They are made to order.' },
          { id: createId('ln'), speaker: 'Traveler', text: 'They smell amazing! Are they spicy, or do you have a mild sauce?' },
          { id: createId('ln'), speaker: 'Vendor', text: 'The dumplings are savory and mild — you can add chili oil on the side.' },
          { id: createId('ln'), speaker: 'Traveler', text: 'Perfect! I’ll take one portion, please. Do you take card or is it cash only?' },
        ],
        comprehensionQuestion: 'How are the dumplings seasoned, and how can customers add spice?',
        comprehensionAnswer: 'They are savory and mild, with chili oil available on the side.',
        showAnswer: false,
      } satisfies ListeningWidgetData,
    });
    addItem(s3, {
      kind: 'widget',
      x: 684,
      y: 120,
      width: 548,
      height: 552,
      widgetType: 'quiz',
      widgetData: {
        title: 'Market Listening Check',
        currentIndex: 0,
        selectedIndices: {},
        revealedIds: [],
        questions: [
          {
            id: createId('q'),
            prompt: 'Why are the dumplings hot and fresh?',
            options: ['They are made to order', 'They were cooked yesterday', 'They are served frozen'],
            correctIndex: 0,
            explanation: 'The vendor says: “They are made to order.”',
          },
          {
            id: createId('q'),
            prompt: 'What does the traveler check before paying?',
            options: ['If tipping is required', 'Whether card is accepted or cash only', 'If there is a discount'],
            correctIndex: 1,
            explanation: 'The traveler asks: “Do you take card or is it cash only?”',
          },
        ],
      } satisfies QuizWidgetData,
    });

    addItem(s4, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 900,
      height: 64,
      text: 'Speaking Roleplay: Exploring a Local Food Market',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s4, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 800,
      height: 540,
      widgetType: 'roleplay',
      widgetData: {
        title: 'Street Food Tasting Roleplay',
        cefrLevel: 'A2–B1',
        scenario: 'A curious traveler visits a lively street food market and asks a local vendor about ingredients, spice levels, and local etiquette.',
        roleALabel: 'Student A · Traveler',
        roleAPrompt: 'Ask what the local specialty is, check ingredients/spice level, and order politely.',
        roleBLabel: 'Student B · Local Vendor',
        roleBPrompt: 'Recommend your signature dish, describe its flavor/texture, and explain one local custom.',
        targetPhrases: [
          { id: createId('phr'), phrase: 'What is your local specialty here?', used: false },
          { id: createId('phr'), phrase: 'Is it very spicy, or more savory?', used: false },
          { id: createId('phr'), phrase: 'Everything is made to order!', used: false },
          { id: createId('phr'), phrase: 'Do you take card, or is it cash only?', used: false },
        ],
      } satisfies RoleplayWidgetData,
    });
    addItem(s4, {
      kind: 'widget',
      x: 876,
      y: 124,
      width: 356,
      height: 248,
      widgetType: 'timer',
      widgetData: { durationSec: 180, remainingSec: 180, running: false, startedAtMs: null, soundEnabled: true } satisfies TimerWidgetData,
    });

    return items;
  }

  if (templateId === 'world-festivals') {
    const s1 = 'slide_fest_poll';
    const s2 = 'slide_fest_read';
    const s3 = 'slide_fest_match';
    const s4 = 'slide_fest_speak';

    addSlide(s1, '1. Festival Icebreaker', 0, 'CEFR B1–B2 · 8 min\nAsk students which cultural celebration they would love to experience in person.');
    addSlide(s2, '2. Reading: Global Celebrations', 1, '14 min · Reading & Clickable Vocab\nClick highlighted terms together, then reveal comprehension answers.');
    addSlide(s3, '3. Traditions Matching', 2, '10 min · Vocabulary Consolidation\nMatch cultural nouns and celebration idioms.');
    addSlide(s4, '4. Cultural Exchange Roleplay', 3, '18 min · Speaking Production\nPairs invite each other to their favorite local festival.');

    addItem(s1, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 960,
      height: 68,
      text: title || 'Festivals & Traditions Around the World',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s1, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 640,
      height: 540,
      widgetType: 'poll',
      widgetData: {
        question: 'Which festival element excites you the most?',
        options: [
          { id: createId('opt'), label: 'Live music, parades & dancing', votes: 3 },
          { id: createId('opt'), label: 'Traditional dishes shared with family', votes: 2 },
          { id: createId('opt'), label: 'Lanterns, fireworks & light displays', votes: 2 },
          { id: createId('opt'), label: 'Learning the history & folklore', votes: 1 },
        ],
      } satisfies PollWidgetData,
    });
    addItem(s1, {
      kind: 'widget',
      x: 716,
      y: 124,
      width: 516,
      height: 540,
      widgetType: 'spinner',
      widgetData: {
        title: 'Cultural Discussion Wheel',
        entries: [
          'Favorite holiday food',
          'Best local parade',
          'A childhood tradition',
          'New Year custom',
          'Dream festival abroad',
          'Music at celebrations',
        ],
        selectedIndex: null,
        spinNonce: 0,
      } satisfies SpinnerWidgetData,
    });

    addItem(s2, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 960,
      height: 64,
      text: 'Reading: How Light & Rhythm Unite Communities',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s2, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 1184,
      height: 540,
      widgetType: 'reading',
      widgetData: {
        title: 'Celebrations Across Continents',
        cefrLevel: 'B1–B2',
        paragraphs: [
          'From India’s Festival of Lights (Diwali) to Brazil’s vibrant Carnival and Scotland’s Hogmanay, cultural festivals preserve heritage while welcoming newcomers into shared rituals.',
          'Anthropologists note that preparing seasonal recipes, decorating public squares, and gathering across generations create lasting social bonds that outlive passing trends.',
        ],
        highlights: [
          { id: createId('hl'), term: 'preserve heritage', definition: 'Protect cultural traditions and history for future generations.' },
          { id: createId('hl'), term: 'shared rituals', definition: 'Meaningful activities performed together in a familiar, symbolic way.' },
          { id: createId('hl'), term: 'social bonds', definition: 'Strong connections and trust between people in a community.' },
        ],
        questions: [
          {
            id: createId('rq'),
            question: 'What dual role do cultural festivals play according to paragraph 1?',
            answer: 'They preserve heritage while welcoming newcomers into shared rituals.',
            revealed: false,
          },
          {
            id: createId('rq'),
            question: 'Which three actions build lasting social bonds?',
            answer: 'Preparing seasonal recipes, decorating public squares, and gathering across generations.',
            revealed: false,
          },
        ],
      } satisfies ReadingWidgetData,
    });

    addItem(s3, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Match the Festival Term to Its Meaning',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s3, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 1184,
      height: 540,
      widgetType: 'matching',
      widgetData: {
        title: 'Celebration Vocabulary',
        pairs: [
          { id: createId('pair'), left: 'handed down', right: 'passed from older generations to younger ones' },
          { id: createId('pair'), left: 'festive atmosphere', right: 'a joyful, lively mood during a celebration' },
          { id: createId('pair'), left: 'dress up', right: 'wear traditional or special celebratory clothing' },
          { id: createId('pair'), left: 'mark the occasion', right: 'do something memorable to honor an important day' },
        ],
        matchedIds: [],
      } satisfies MatchingWidgetData,
    });

    addItem(s4, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Roleplay: Inviting a Friend to a Local Festival',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s4, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 800,
      height: 540,
      widgetType: 'roleplay',
      widgetData: {
        title: 'Cultural Exchange Invitation',
        cefrLevel: 'B1–B2',
        scenario: 'Your international friend is visiting your city right before a major annual celebration.',
        roleALabel: 'Student A · Local Guide',
        roleAPrompt: 'Describe what happens during the festival, what to wear, and which traditional food they must try.',
        roleBLabel: 'Student B · Visiting Friend',
        roleBPrompt: 'Ask about the history of the event, etiquette tips, and compare it with a celebration from your own country.',
        targetPhrases: [
          { id: createId('phr'), phrase: 'This tradition has been handed down for generations.', used: false },
          { id: createId('phr'), phrase: 'The streets have such a festive atmosphere.', used: false },
          { id: createId('phr'), phrase: 'People usually dress up and gather at sunset.', used: false },
          { id: createId('phr'), phrase: 'We do something similar to mark the occasion!', used: false },
        ],
      } satisfies RoleplayWidgetData,
    });
    addItem(s4, {
      kind: 'widget',
      x: 876,
      y: 124,
      width: 356,
      height: 248,
      widgetType: 'timer',
      widgetData: { durationSec: 240, remainingSec: 240, running: false, startedAtMs: null, soundEnabled: true } satisfies TimerWidgetData,
    });

    return items;
  }

  if (templateId === 'uk-vs-us-culture') {
    const s1 = 'slide_ukus_table';
    const s2 = 'slide_ukus_listen';
    const s3 = 'slide_ukus_cloze';
    const s4 = 'slide_ukus_match';

    addSlide(s1, '1. UK vs. US Everyday Guide', 0, 'CEFR B1–B2 · 10 min\nCompare everyday words and polite understatement in British vs. American English.');
    addSlide(s2, '2. Accent Listening & Quiz', 1, '12 min · Listening\nSwitch between en-GB and en-US audio accents to hear the contrast live.');
    addSlide(s3, '3. Translation Cloze', 2, '10 min · Cloze Practice\nComplete a London-to-New York conversation using context clues.');
    addSlide(s4, '4. Idiom Match-Up', 3, '12 min · Matching\nPair UK expressions with their US equivalents.');

    addItem(s1, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 960,
      height: 68,
      text: title || 'British vs. American English Culture',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s1, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 1184,
      height: 540,
      widgetType: 'grammar',
      widgetData: {
        title: 'Two Varieties, One Global Language',
        subtitle: 'Click the speaker icon to hear each row aloud',
        headers: ['Situation', 'British English (UK)', 'American English (US)'],
        rows: [
          { id: createId('row'), cells: ['Small talk greeting', 'You alright? / Lovely weather!', 'How’s it going? / Nice day!'] },
          { id: createId('row'), cells: ['City transit', 'Mind the gap on the Tube', 'Watch your step on the subway'] },
          { id: createId('row'), cells: ['Vacation plans', 'Going on holiday in autumn', 'Going on vacation in the fall'] },
          { id: createId('row'), cells: ['Polite feedback', 'That’s quite interesting (understated)', 'Let’s rethink this part (more direct)'] },
        ],
        tip: 'Tip: British speakers often use understatement (“not bad” = very good!), while American speakers tend to use warmer superlatives (“awesome!”).',
      } satisfies GrammarWidgetData,
    });

    addItem(s2, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Listening: London Meets New York',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s2, {
      kind: 'widget',
      x: 48,
      y: 120,
      width: 612,
      height: 552,
      widgetType: 'listening',
      widgetData: {
        title: 'Catching Up in London',
        accent: 'en-GB',
        rate: 0.95,
        showTranscript: false,
        lines: [
          { id: createId('ln'), speaker: 'Oliver (UK)', text: 'Brilliant to see you! Did you take the Tube straight from Heathrow?' },
          { id: createId('ln'), speaker: 'Hannah (US)', text: 'Yeah! Though I almost stood on the wrong side of the escalator.' },
          { id: createId('ln'), speaker: 'Oliver (UK)', text: 'Classic London rule — stand on the right! Fancy grabbing a takeaway coffee?' },
          { id: createId('ln'), speaker: 'Hannah (US)', text: 'Sounds awesome. I’ll grab a latte to go before we walk to the museum.' },
        ],
        comprehensionQuestion: 'Which London escalator rule did Oliver remind Hannah about?',
        comprehensionAnswer: 'Stand on the right side of the escalator.',
        showAnswer: false,
      } satisfies ListeningWidgetData,
    });
    addItem(s2, {
      kind: 'widget',
      x: 684,
      y: 120,
      width: 548,
      height: 552,
      widgetType: 'quiz',
      widgetData: {
        title: 'Cultural Nuance Quiz',
        currentIndex: 0,
        selectedIndices: {},
        revealedIds: [],
        questions: [
          {
            id: createId('q'),
            prompt: 'What does Oliver mean by “Fancy grabbing a takeaway coffee?”',
            options: [
              'Would you like to get coffee to go?',
              'Do you want an expensive fancy restaurant?',
              'Should we stay inside the café all day?',
            ],
            correctIndex: 0,
            explanation: '“Fancy + -ing?” is a warm British way to ask “Would you like to…?”, and “takeaway” = “to go”.',
          },
          {
            id: createId('q'),
            prompt: 'When a British friend says a movie was “not bad at all”, they usually mean:',
            options: ['It was terrible', 'It was genuinely very good', 'They fell asleep'],
            correctIndex: 1,
            explanation: 'British understatement uses “not bad at all” as sincere praise.',
          },
        ],
      } satisfies QuizWidgetData,
    });

    addItem(s3, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Complete the Cross-Atlantic Postcard',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s3, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 820,
      height: 540,
      widgetType: 'cloze',
      widgetData: {
        title: 'Switch Between UK & US Vocabulary',
        instruction: 'Use the Word Bank to fill in the natural expressions.',
        template:
          'We arrived in London for our {{1}} last week. At the café, we waited politely in the {{2}}, ordered two coffees for {{3}}, and asked the waiter for the {{4}} before catching the Tube.',
        blanks: [
          { id: createId('blk'), answer: 'holiday', acceptedAnswers: ['vacation'], hint: 'UK for vacation' },
          { id: createId('blk'), answer: 'queue', acceptedAnswers: ['line'], hint: 'UK for line' },
          { id: createId('blk'), answer: 'takeaway', acceptedAnswers: ['to go'], hint: 'UK for to go' },
          { id: createId('blk'), answer: 'bill', acceptedAnswers: ['check'], hint: 'UK for check' },
        ],
        wordBank: ['holiday', 'queue', 'takeaway', 'bill', 'sidewalk', 'elevator'],
        responses: {},
        checked: false,
        showAnswers: false,
      } satisfies ClozeWidgetData,
    });
    addItem(s3, {
      kind: 'sticky',
      x: 896,
      y: 124,
      width: 336,
      height: 260,
      color: '#DAD7FE',
      text: 'Bonus Challenge\n\nAsk students to retell the exact same postcard aloud using American English equivalents!',
    });

    addItem(s4, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Match the UK Word to Its US Twin',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s4, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 1184,
      height: 540,
      widgetType: 'matching',
      widgetData: {
        title: 'UK ↔ US Vocabulary Pairs',
        pairs: [
          { id: createId('pair'), left: 'lift (UK)', right: 'elevator (US)' },
          { id: createId('pair'), left: 'pavement (UK)', right: 'sidewalk (US)' },
          { id: createId('pair'), left: 'flat (UK)', right: 'apartment (US)' },
          { id: createId('pair'), left: 'trainers (UK)', right: 'sneakers (US)' },
          { id: createId('pair'), left: 'biscuit (UK)', right: 'cookie (US)' },
        ],
        matchedIds: [],
      } satisfies MatchingWidgetData,
    });

    return items;
  }

  if (templateId === 'pop-culture-debate') {
    const s1 = 'slide_pop_poll';
    const s2 = 'slide_pop_vocab';
    const s3 = 'slide_pop_read';
    const s4 = 'slide_pop_debate';

    addSlide(s1, '1. Streaming vs. Cinema', 0, 'CEFR B2–C1 · 10 min\nTake the quick class vote, then spin the wheel for spontaneous 60-second opinions.');
    addSlide(s2, '2. Critic Vocabulary', 1, '12 min · Audio Flashcards\nTeach advanced expressions for reviewing films, series, and albums.');
    addSlide(s3, '3. Reading: Global Pop Waves', 2, '13 min · Reading Comprehension\nDiscuss why non-English cinema & music dominate global charts today.');
    addSlide(s4, '4. Live Cultural Debate', 3, '20 min · Debate Roleplay\nPairs debate theaters vs. streaming using persuasive discourse markers.');

    addItem(s1, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 960,
      height: 68,
      text: title || 'Cinema, Music & Pop Culture Debate',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s1, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 640,
      height: 540,
      widgetType: 'poll',
      widgetData: {
        question: 'Where do you prefer watching a brand-new film?',
        options: [
          { id: createId('opt'), label: 'Big cinema screen with surround sound', votes: 3 },
          { id: createId('opt'), label: 'At home on streaming with subtitles', votes: 4 },
          { id: createId('opt'), label: 'Only cinema for action / sci-fi spectacles', votes: 2 },
        ],
      } satisfies PollWidgetData,
    });
    addItem(s1, {
      kind: 'widget',
      x: 716,
      y: 124,
      width: 516,
      height: 540,
      widgetType: 'spinner',
      widgetData: {
        title: 'Hot-Take Prompt Wheel',
        entries: [
          'Subtitles vs. Dubbing',
          'Best film soundtrack',
          'Are remakes lazy?',
          'Binge vs. weekly episodes',
          'Live concerts vs. studio',
          'Underrated world cinema',
        ],
        selectedIndex: null,
        spinNonce: 0,
      } satisfies SpinnerWidgetData,
    });

    addItem(s2, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Sound Like a Film & Music Critic',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s2, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 820,
      height: 540,
      widgetType: 'flashcards',
      widgetData: {
        title: 'Pop Culture Expressions',
        accent: 'en-US',
        currentIndex: 0,
        flipped: false,
        masteredIds: [],
        cards: [
          {
            id: createId('card'),
            term: 'thought-provoking',
            phonetic: '/ˈθɔːt prəˌvoʊ.kɪŋ/',
            partOfSpeech: 'adjective',
            definition: 'Stimulating serious reflection and debate after watching or reading.',
            example: 'The documentary was genuinely thought-provoking.',
          },
          {
            id: createId('card'),
            term: 'live up to the hype',
            phonetic: '/lɪv ʌp tuː ðə haɪp/',
            partOfSpeech: 'idiom',
            definition: 'Be just as impressive as all the publicity promised.',
            example: 'Surprisingly, the sequel really lived up to the hype.',
          },
          {
            id: createId('card'),
            term: 'binge-worthy',
            phonetic: '/ˈbɪndʒ ˌwɜːr.ði/',
            partOfSpeech: 'adjective',
            definition: 'So gripping that you want to watch multiple episodes in one sitting.',
            example: 'That mystery miniseries is completely binge-worthy.',
          },
        ],
      } satisfies FlashcardsWidgetData,
    });
    addItem(s2, {
      kind: 'sticky',
      x: 896,
      y: 124,
      width: 336,
      height: 260,
      color: '#FEF3C7',
      text: 'Mini Review Task\n\nDescribe the last movie or series you watched in 3 sentences using at least one card from this deck.',
    });

    addItem(s3, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Reading: Why Pop Culture Has No Borders Anymore',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s3, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 1184,
      height: 540,
      widgetType: 'reading',
      widgetData: {
        title: 'The Global Streaming Era',
        cefrLevel: 'B2–C1',
        paragraphs: [
          'A decade ago, international films rarely reached mainstream audiences outside film festivals. Today, Korean thrillers, Brazilian dramas, and Latin pop anthems top global charts overnight.',
          'Critics argue that subtitles and algorithm-driven discovery have broadened cultural curiosity — though independent cinemas warn that theatrical storytelling still deserves protection.',
        ],
        highlights: [
          { id: createId('hl'), term: 'mainstream audiences', definition: 'The general public rather than a small niche group.' },
          { id: createId('hl'), term: 'broadened cultural curiosity', definition: 'Expanded people’s interest in stories and traditions from other countries.' },
        ],
        questions: [
          {
            id: createId('rq'),
            question: 'What two factors helped non-English stories reach global audiences?',
            answer: 'Subtitles and algorithm-driven discovery on streaming platforms.',
            revealed: false,
          },
        ],
      } satisfies ReadingWidgetData,
    });

    addItem(s4, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Debate: Will Streaming Replace Movie Theaters?',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s4, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 800,
      height: 540,
      widgetType: 'roleplay',
      widgetData: {
        title: 'Podcast Cultural Debate',
        cefrLevel: 'B2–C1',
        scenario: 'Two pop-culture podcast hosts debate whether cinemas are still essential in the streaming era.',
        roleALabel: 'Student A · Cinema Purist',
        roleAPrompt: 'Defend the shared theatrical experience, big-screen cinematography, and distraction-free focus.',
        roleBLabel: 'Student B · Streaming Advocate',
        roleBPrompt: 'Highlight accessibility, global indie exposure, subtitles, and watching on your own schedule.',
        targetPhrases: [
          { id: createId('phr'), phrase: 'While I see your point, nothing replaces…', used: false },
          { id: createId('phr'), phrase: 'From a cultural perspective, streaming has…', used: false },
          { id: createId('phr'), phrase: 'Did it really live up to the hype?', used: false },
          { id: createId('phr'), phrase: 'That’s a compelling argument, however…', used: false },
        ],
      } satisfies RoleplayWidgetData,
    });
    addItem(s4, {
      kind: 'widget',
      x: 876,
      y: 124,
      width: 356,
      height: 248,
      widgetType: 'timer',
      widgetData: { durationSec: 240, remainingSec: 240, running: false, startedAtMs: null, soundEnabled: true } satisfies TimerWidgetData,
    });

    return items;
  }

  if (templateId === 'travel-airport') {
    const s1 = 'slide_air_vocab';
    const s2 = 'slide_air_listen';
    const s3 = 'slide_air_cloze';
    const s4 = 'slide_air_roleplay';

    addSlide(s1, '1. Airport Vocabulary', 0, 'CEFR A2–B1 · 10 min\nReview essential boarding and luggage terms with audio pronunciation.');
    addSlide(s2, '2. Check-In Listening & Quiz', 1, '12 min · Listening\nPlay the check-in desk audio first without transcript, then check comprehension.');
    addSlide(s3, '3. Boarding Gate Cloze', 2, '10 min · Guided Practice\nFill in practical travel phrases using the Word Bank.');
    addSlide(s4, '4. Delayed Flight Roleplay', 3, '13 min · Speaking Production\nSolve a missed connection politely at the airline desk.');

    addItem(s1, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 960,
      height: 68,
      text: title || 'Travel & Airport Survival English',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s1, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 780,
      height: 540,
      widgetType: 'flashcards',
      widgetData: {
        title: 'Essential Airport Terms',
        accent: 'en-US',
        currentIndex: 0,
        flipped: false,
        masteredIds: [],
        cards: [
          {
            id: createId('card'),
            term: 'boarding pass',
            phonetic: '/ˈbɔːr.dɪŋ pæs/',
            partOfSpeech: 'noun',
            definition: 'The ticket (paper or digital) required to get onto an airplane.',
            example: 'Please have your passport and boarding pass ready at the gate.',
          },
          {
            id: createId('card'),
            term: 'carry-on bag',
            phonetic: '/ˈkær.i ɒn bæɡ/',
            partOfSpeech: 'noun',
            definition: 'A small suitcase or backpack you bring into the airplane cabin.',
            example: 'My carry-on bag fits easily in the overhead bin.',
          },
          {
            id: createId('card'),
            term: 'connecting flight',
            phonetic: '/kəˈnek.tɪŋ flaɪt/',
            partOfSpeech: 'noun phrase',
            definition: 'A second flight you transfer to on the way to your final destination.',
            example: 'We have a two-hour layover before our connecting flight to Lisbon.',
          },
        ],
      } satisfies FlashcardsWidgetData,
    });
    addItem(s1, {
      kind: 'sticky',
      x: 856,
      y: 124,
      width: 376,
      height: 260,
      color: '#DBEAFE',
      text: 'Travel Warm-Up\n\nAsk students: Window seat or aisle seat — and why? How early do you arrive before an international flight?',
    });

    addItem(s2, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Listening: At the Check-In Counter',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s2, {
      kind: 'widget',
      x: 48,
      y: 120,
      width: 612,
      height: 552,
      widgetType: 'listening',
      widgetData: {
        title: 'Airline Check-In Dialogue',
        accent: 'en-US',
        rate: 0.95,
        showTranscript: false,
        lines: [
          { id: createId('ln'), speaker: 'Agent', text: 'Good afternoon! May I see your passport and booking confirmation?' },
          { id: createId('ln'), speaker: 'Passenger', text: 'Here you go. I’d like to check this suitcase and keep my backpack as a carry-on.' },
          { id: createId('ln'), speaker: 'Agent', text: 'No problem. Would you prefer a window or an aisle seat?' },
          { id: createId('ln'), speaker: 'Passenger', text: 'An aisle seat if possible, please. Which gate does the flight leave from?' },
        ],
        comprehensionQuestion: 'Which seat does the passenger prefer, and which bag are they checking?',
        comprehensionAnswer: 'An aisle seat; they are checking their suitcase and keeping their backpack as a carry-on.',
        showAnswer: false,
      } satisfies ListeningWidgetData,
    });
    addItem(s2, {
      kind: 'widget',
      x: 684,
      y: 120,
      width: 548,
      height: 552,
      widgetType: 'quiz',
      widgetData: {
        title: 'Airport Check-In Quiz',
        currentIndex: 0,
        selectedIndices: {},
        revealedIds: [],
        questions: [
          {
            id: createId('q'),
            prompt: 'Which item is the passenger taking into the cabin?',
            options: ['Their suitcase', 'Their backpack', 'Both bags'],
            correctIndex: 1,
            explanation: 'They say: “keep my backpack as a carry-on.”',
          },
          {
            id: createId('q'),
            prompt: 'What is the polite way to request a seat preference?',
            options: ['Give me window.', 'An aisle seat if possible, please.', 'I sit aisle now.'],
            correctIndex: 1,
            explanation: 'Adding “if possible, please” keeps travel requests friendly and effective.',
          },
        ],
      } satisfies QuizWidgetData,
    });

    addItem(s3, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Complete the Gate Announcement & Reply',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s3, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 820,
      height: 540,
      widgetType: 'cloze',
      widgetData: {
        title: 'Airport Survival Cloze',
        instruction: 'Complete the travel dialogue using the Word Bank.',
        template:
          'Excuse me, my flight has been {{1}} by two hours, and I’m worried I might miss my {{2}} flight. Could you check if there is an {{3}} flight to Toronto and print my updated {{4}}?',
        blanks: [
          { id: createId('blk'), answer: 'delayed', hint: 'late' },
          { id: createId('blk'), answer: 'connecting', hint: 'transfer' },
          { id: createId('blk'), answer: 'earlier', acceptedAnswers: ['alternative', 'later'], hint: 'time' },
          { id: createId('blk'), answer: 'boarding pass', hint: 'ticket' },
        ],
        wordBank: ['delayed', 'connecting', 'earlier', 'boarding pass', 'luggage', 'customs'],
        responses: {},
        checked: false,
        showAnswers: false,
      } satisfies ClozeWidgetData,
    });
    addItem(s3, {
      kind: 'widget',
      x: 896,
      y: 124,
      width: 336,
      height: 244,
      widgetType: 'timer',
      widgetData: { durationSec: 180, remainingSec: 180, running: false, startedAtMs: null, soundEnabled: true } satisfies TimerWidgetData,
    });

    addItem(s4, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Roleplay: Rebooking a Delayed Flight',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s4, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 800,
      height: 540,
      widgetType: 'roleplay',
      widgetData: {
        title: 'Customer Service Desk Simulation',
        cefrLevel: 'A2–B1',
        scenario: 'Weather has delayed Flight 402 by 90 minutes, putting the passenger’s connecting flight at risk.',
        roleALabel: 'Student A · Passenger',
        roleAPrompt: 'Stay calm, explain your connecting flight time, and ask about rebooking and checked luggage.',
        roleBLabel: 'Student B · Airline Agent',
        roleBPrompt: 'Apologize politely, offer a seat on the next available flight, and confirm the new gate and meal voucher.',
        targetPhrases: [
          { id: createId('phr'), phrase: 'My flight has been delayed — will I make my connection?', used: false },
          { id: createId('phr'), phrase: 'Could you book me on the next available flight?', used: false },
          { id: createId('phr'), phrase: 'Will my checked luggage transfer automatically?', used: false },
          { id: createId('phr'), phrase: 'Here is your new boarding pass and gate number.', used: false },
        ],
      } satisfies RoleplayWidgetData,
    });
    addItem(s4, {
      kind: 'widget',
      x: 876,
      y: 124,
      width: 356,
      height: 248,
      widgetType: 'timer',
      widgetData: { durationSec: 180, remainingSec: 180, running: false, startedAtMs: null, soundEnabled: true } satisfies TimerWidgetData,
    });

    return items;
  }

  if (templateId === 'tech-daily-habits') {
    const s1 = 'slide_tech_poll';
    const s2 = 'slide_tech_grammar';
    const s3 = 'slide_tech_read';
    const s4 = 'slide_tech_speak';

    addSlide(s1, '1. Screen Time Warm-Up', 0, 'CEFR B1–B2 · 8 min\nPoll students on the app or AI tool they rely on most every morning.');
    addSlide(s2, '2. Advice & Habit Modals', 1, '12 min · Grammar Table\nCompare should, ought to, tend to, and used to for describing tech habits.');
    addSlide(s3, '3. Reading: Smarter Workdays', 2, '14 min · Reading Passage\nExplore how AI assistants change focus and creative routines.');
    addSlide(s4, '4. Digital Detox Challenge', 3, '16 min · Speaking Roleplay\nPlan a realistic 48-hour digital detox with a partner.');

    addItem(s1, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 960,
      height: 68,
      text: title || 'Technology, AI & Daily Habits',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s1, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 640,
      height: 540,
      widgetType: 'poll',
      widgetData: {
        question: 'Which digital habit would be hardest to give up for a week?',
        options: [
          { id: createId('opt'), label: 'Messaging apps & voice notes', votes: 3 },
          { id: createId('opt'), label: 'Maps, rideshare & navigation', votes: 3 },
          { id: createId('opt'), label: 'Music & podcast streaming', votes: 2 },
          { id: createId('opt'), label: 'AI study & productivity tools', votes: 2 },
        ],
      } satisfies PollWidgetData,
    });
    addItem(s1, {
      kind: 'widget',
      x: 716,
      y: 124,
      width: 516,
      height: 540,
      widgetType: 'checklist',
      widgetData: {
        title: 'Class Warm-Up: True for You?',
        items: [
          { id: createId('chk'), text: 'I check notifications within 10 minutes of waking up', done: false },
          { id: createId('chk'), text: 'I use Do Not Disturb mode while studying or working', done: false },
          { id: createId('chk'), text: 'I have tried an AI tool to practice English this month', done: false },
          { id: createId('chk'), text: 'I prefer reading long articles on paper rather than screens', done: false },
        ],
      } satisfies ChecklistWidgetData,
    });

    addItem(s2, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Grammar Focus: Describing Habits & Giving Advice',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s2, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 1184,
      height: 540,
      widgetType: 'grammar',
      widgetData: {
        title: 'Habit Patterns in Natural English',
        subtitle: 'Click the speaker icon on any row to practice rhythm and stress',
        headers: ['Structure', 'Function', 'Example Sentence'],
        rows: [
          { id: createId('row'), cells: ['tend to + verb', 'Present regular habit', 'I tend to scroll on my phone after dinner.'] },
          { id: createId('row'), cells: ['used to + verb', 'Past habit (now changed)', 'We used to print paper maps before road trips.'] },
          { id: createId('row'), cells: ['be used to + -ing', 'Be accustomed to something', 'She is used to taking online classes every week.'] },
          { id: createId('row'), cells: ['ought to / should', 'Constructive advice', 'You ought to silence alerts during deep focus.'] },
        ],
        tip: 'Watch the contrast: “used to + verb” (past habit) vs. “be used to + -ing” (comfortable with now).',
      } satisfies GrammarWidgetData,
    });

    addItem(s3, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Reading: Designing Mindful Tech Routines',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s3, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 1184,
      height: 540,
      widgetType: 'reading',
      widgetData: {
        title: 'Attention in the Age of Smart Tools',
        cefrLevel: 'B1–B2',
        paragraphs: [
          'Modern apps and AI assistants can summarize notes, translate menus, and automate repetitive tasks in seconds. Yet productivity researchers point out that constant notifications fragment our attention.',
          'Rather than quitting technology altogether, many professionals adopt intentional boundaries — batching messages twice a day and keeping phones outside the bedroom at night.',
        ],
        highlights: [
          { id: createId('hl'), term: 'fragment our attention', definition: 'Break concentration into small, distracted pieces.' },
          { id: createId('hl'), term: 'intentional boundaries', definition: 'Deliberate personal rules that protect time and mental energy.' },
        ],
        questions: [
          {
            id: createId('rq'),
            question: 'What approach do researchers recommend instead of quitting technology completely?',
            answer: 'Adopting intentional boundaries, such as batching messages and keeping phones out of the bedroom.',
            revealed: false,
          },
        ],
      } satisfies ReadingWidgetData,
    });

    addItem(s4, {
      kind: 'text',
      x: 48,
      y: 36,
      width: 920,
      height: 64,
      text: 'Roleplay: Coaching a Friend on Digital Balance',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s4, {
      kind: 'widget',
      x: 48,
      y: 124,
      width: 800,
      height: 540,
      widgetType: 'roleplay',
      widgetData: {
        title: 'Digital Wellness Check-In',
        cefrLevel: 'B1–B2',
        scenario: 'Your friend feels overwhelmed by constant pings and wants practical advice to build healthier study and work habits.',
        roleALabel: 'Student A · Busy Student/Professional',
        roleAPrompt: 'Describe two tech habits you tend to struggle with and ask for realistic ideas.',
        roleBLabel: 'Student B · Productivity Coach',
        roleBPrompt: 'Suggest two intentional boundaries and explain how smart tools can still save time.',
        targetPhrases: [
          { id: createId('phr'), phrase: 'I tend to lose track of time when…', used: false },
          { id: createId('phr'), phrase: 'Have you tried setting intentional boundaries?', used: false },
          { id: createId('phr'), phrase: 'I used to keep alerts on, but now…', used: false },
          { id: createId('phr'), phrase: 'You ought to try a 48-hour weekend reset.', used: false },
        ],
      } satisfies RoleplayWidgetData,
    });
    addItem(s4, {
      kind: 'widget',
      x: 876,
      y: 124,
      width: 356,
      height: 248,
      widgetType: 'timer',
      widgetData: { durationSec: 240, remainingSec: 240, running: false, startedAtMs: null, soundEnabled: true } satisfies TimerWidgetData,
    });

    return items;
  }

  if (templateId === 'grammar-tenses') {
    const s1 = 'slide_hook';
    const s2 = 'slide_match';
    const s3 = 'slide_cloze';
    const s4 = 'slide_speak';

    addSlide(
      s1,
      '1. Timeline Hook',
      0,
      'CEFR B1–B2 · 10 min\nAsk students: "Have you ever missed a flight?" Follow up with "When did it happen?" Highlight the shift from Present Perfect to Past Simple.'
    );
    addSlide(
      s2,
      '2. Time Markers Match',
      1,
      '8 min · Pair work\nLet students call out which time markers pair with finished vs. unfinished time before clicking.'
    );
    addSlide(
      s3,
      '3. Cloze Challenge',
      2,
      '12 min · Guided practice\nUse Word Bank for B1 groups, or ask B2 students to type without looking. Use "Answer Key" to verify together.'
    );
    addSlide(
      s4,
      '4. Speaking Wheel',
      3,
      '15 min · Production\nSpin the prompt wheel. Each student answers in Present Perfect, then the class asks 2 Past Simple follow-up questions.'
    );

    // Slide 1
    addItem(s1, {
      kind: 'text',
      x: 56,
      y: 44,
      width: 960,
      height: 74,
      text: title || 'Past Simple vs. Present Perfect',
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    addItem(s1, {
      kind: 'shape',
      x: 56,
      y: 152,
      width: 560,
      height: 220,
      shapeType: 'rounded',
      fillColor: '#EEF2FF',
      strokeColor: '#4F46E5',
      strokeWidth: 2,
      text: 'PAST SIMPLE\nFinished time in the past\n\n"I visited Lisbon in 2023."\nMarkers: yesterday, last year, in 2023, two days ago',
      fontSize: 'md',
      fontWeight: 'semibold',
    });
    addItem(s1, {
      kind: 'shape',
      x: 660,
      y: 152,
      width: 560,
      height: 220,
      shapeType: 'rounded',
      fillColor: '#ECFDF5',
      strokeColor: '#059669',
      strokeWidth: 2,
      text: 'PRESENT PERFECT\nLife experience or unfinished time\n\n"I have visited Lisbon twice."\nMarkers: ever, never, since, for, already, yet',
      fontSize: 'md',
      fontWeight: 'semibold',
    });
    addItem(s1, {
      kind: 'widget',
      x: 56,
      y: 404,
      width: 680,
      height: 266,
      widgetType: 'poll',
      widgetData: {
        question: 'Warm-Up: Which sentence sounds more natural right now?',
        options: [
          { id: createId('opt'), label: 'I have lived here since 2022.', votes: 0 },
          { id: createId('opt'), label: 'I lived here since 2022.', votes: 0 },
          { id: createId('opt'), label: 'Not sure yet — let’s check!', votes: 0 },
        ],
      } satisfies PollWidgetData,
    });
    addItem(s1, {
      kind: 'sticky',
      x: 780,
      y: 404,
      width: 440,
      height: 266,
      color: '#FEF3C7',
      text: 'Student Discovery Task\n\nWrite one true sentence about a trip you took (Past Simple) and one about a place you have never visited (Present Perfect).',
    });

    // Slide 2
    addItem(s2, {
      kind: 'text',
      x: 56,
      y: 40,
      width: 820,
      height: 68,
      text: 'Match the Time Marker to Its Meaning',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s2, {
      kind: 'widget',
      x: 56,
      y: 132,
      width: 860,
      height: 520,
      widgetType: 'matching',
      widgetData: {
        title: 'Grammar Time Markers',
        pairs: [
          { id: createId('pair'), left: 'since 2019', right: 'starting point up to now (Present Perfect)' },
          { id: createId('pair'), left: 'three weeks ago', right: 'finished moment in the past (Past Simple)' },
          { id: createId('pair'), left: 'for five years', right: 'duration continuing to today (Present Perfect)' },
          { id: createId('pair'), left: 'last Tuesday', right: 'specific completed day (Past Simple)' },
          { id: createId('pair'), left: 'just / already', right: 'recent action with present result (Present Perfect)' },
        ],
        matchedIds: [],
      } satisfies MatchingWidgetData,
    });
    addItem(s2, {
      kind: 'sticky',
      x: 944,
      y: 132,
      width: 280,
      height: 260,
      color: '#FCE7F3',
      text: 'Watch Out!\n\nWe use "for" + length of time (for 3 years), and "since" + starting point (since Monday).',
    });

    // Slide 3
    addItem(s3, {
      kind: 'text',
      x: 56,
      y: 40,
      width: 820,
      height: 68,
      text: 'Complete the Travel Story',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s3, {
      kind: 'widget',
      x: 56,
      y: 132,
      width: 820,
      height: 520,
      widgetType: 'cloze',
      widgetData: {
        title: 'Fill in the Correct Verb Form',
        instruction: 'Choose between Past Simple and Present Perfect.',
        template:
          'Maya {{1}} in Dublin since 2021. She {{2}} there right after university. So far, she {{3}} over twenty podcasts in English, and last month she {{4}} her first live workshop.',
        blanks: [
          { id: createId('blk'), answer: 'has lived', acceptedAnswers: ["'s lived"], hint: 'live' },
          { id: createId('blk'), answer: 'moved', hint: 'move' },
          { id: createId('blk'), answer: 'has recorded', acceptedAnswers: ["'s recorded"], hint: 'record' },
          { id: createId('blk'), answer: 'hosted', hint: 'host' },
        ],
        wordBank: ['has lived', 'moved', 'has recorded', 'hosted', 'lived', 'has moved'],
        responses: {},
        checked: false,
        showAnswers: false,
      } satisfies ClozeWidgetData,
    });
    addItem(s3, {
      kind: 'widget',
      x: 904,
      y: 132,
      width: 320,
      height: 240,
      widgetType: 'timer',
      widgetData: {
        durationSec: 240,
        remainingSec: 240,
        running: false,
        startedAtMs: null,
        soundEnabled: true,
      } satisfies TimerWidgetData,
    });

    // Slide 4
    addItem(s4, {
      kind: 'text',
      x: 56,
      y: 40,
      width: 860,
      height: 68,
      text: 'Spin & Speak: Have You Ever…?',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s4, {
      kind: 'widget',
      x: 56,
      y: 136,
      width: 440,
      height: 510,
      widgetType: 'spinner',
      widgetData: {
        title: 'Speaking Prompt Wheel',
        entries: [
          'Tried sushi?',
          'Missed a train?',
          'Met a celebrity?',
          'Spoken on stage?',
          'Lost luggage?',
          'Learned a song?',
        ],
        selectedIndex: null,
        spinNonce: 0,
      } satisfies SpinnerWidgetData,
    });
    addItem(s4, {
      kind: 'widget',
      x: 536,
      y: 136,
      width: 684,
      height: 510,
      widgetType: 'checklist',
      widgetData: {
        title: 'Lesson Mastery Check & Homework',
        items: [
          { id: createId('chk'), text: 'Ask 1 "Have you ever…?" question to a classmate', done: false },
          { id: createId('chk'), text: 'Ask 2 Past Simple follow-up questions (When? Where?)', done: false },
          { id: createId('chk'), text: 'Write 5 sentences about your year using since / for / ago', done: false },
        ],
      } satisfies ChecklistWidgetData,
    });

    return items;
  }

  if (templateId === 'business-meetings') {
    const s1 = 'slide_agenda';
    const s2 = 'slide_idioms';
    const s3 = 'slide_match';
    const s4 = 'slide_roleplay';

    addSlide(s1, '1. Meeting Warm-Up', 0, 'CEFR B2–C1 · 8 min\nPoll students on their biggest meeting challenge in English.');
    addSlide(s2, '2. Key Expressions', 1, '12 min · Drill pronunciation with UK/US accent toggle.');
    addSlide(s3, '3. Diplomacy Matching', 2, '10 min · Compare direct vs. diplomatic workplace phrases.');
    addSlide(s4, '4. Live Simulation', 3, '20 min · Run a 4-minute timed meeting roleplay and tick off target phrases.');

    addItem(s1, {
      kind: 'text',
      x: 56,
      y: 44,
      width: 920,
      height: 70,
      text: title || 'Business English: Leading Effective Meetings',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s1, {
      kind: 'widget',
      x: 56,
      y: 146,
      width: 620,
      height: 440,
      widgetType: 'poll',
      widgetData: {
        question: 'What is hardest when joining a meeting in English?',
        options: [
          { id: createId('opt'), label: 'Interrupting politely to share an idea', votes: 0 },
          { id: createId('opt'), label: 'Disagreeing without sounding too direct', votes: 0 },
          { id: createId('opt'), label: 'Summarizing next steps clearly', votes: 0 },
        ],
      } satisfies PollWidgetData,
    });
    addItem(s1, {
      kind: 'widget',
      x: 716,
      y: 146,
      width: 500,
      height: 440,
      widgetType: 'checklist',
      widgetData: {
        title: 'Today’s Communication Goals',
        items: [
          { id: createId('chk'), text: 'Open a meeting and align on the agenda', done: false },
          { id: createId('chk'), text: 'Use softeners when challenging an idea', done: false },
          { id: createId('chk'), text: 'Close with clear action owners & deadlines', done: false },
        ],
      } satisfies ChecklistWidgetData,
    });

    addItem(s2, {
      kind: 'text',
      x: 56,
      y: 40,
      width: 820,
      height: 68,
      text: 'High-Impact Meeting Expressions',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s2, {
      kind: 'widget',
      x: 56,
      y: 132,
      width: 780,
      height: 520,
      widgetType: 'flashcards',
      widgetData: {
        title: 'Executive Vocabulary',
        accent: 'en-GB',
        currentIndex: 0,
        flipped: false,
        masteredIds: [],
        cards: [
          {
            id: createId('card'),
            term: 'touch base',
            phonetic: '/tʌtʃ beɪs/',
            partOfSpeech: 'idiom',
            definition: 'Briefly make contact to update each other on progress.',
            example: 'Let’s touch base on Thursday to review the client deck.',
          },
          {
            id: createId('card'),
            term: 'circle back',
            phonetic: '/ˈsɜːr.kəl bæk/',
            partOfSpeech: 'phrasal verb',
            definition: 'Return to a topic later once more information is available.',
            example: 'Great point — let’s circle back to pricing after the demo.',
          },
          {
            id: createId('card'),
            term: 'get everyone on board',
            phonetic: '/ɡet ˈev.ri.wʌn ɒn bɔːrd/',
            partOfSpeech: 'idiom',
            definition: 'Gain agreement and support from all stakeholders.',
            example: 'We need to get the engineering leads on board before Monday.',
          },
        ],
      } satisfies FlashcardsWidgetData,
    });
    addItem(s2, {
      kind: 'sticky',
      x: 868,
      y: 132,
      width: 356,
      height: 260,
      color: '#DBEAFE',
      text: 'Speaking Challenge\n\nAsk each student to create one realistic sentence from their actual job using today’s idioms.',
    });

    addItem(s3, {
      kind: 'text',
      x: 56,
      y: 40,
      width: 880,
      height: 68,
      text: 'Upgrade Direct Phrases to Diplomatic English',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s3, {
      kind: 'widget',
      x: 56,
      y: 132,
      width: 1160,
      height: 520,
      widgetType: 'matching',
      widgetData: {
        title: 'Direct vs. Diplomatic',
        pairs: [
          { id: createId('pair'), left: 'That won’t work.', right: 'I see a potential challenge with that timeline.' },
          { id: createId('pair'), left: 'Wait, let me talk.', right: 'May I jump in for a quick second?' },
          { id: createId('pair'), left: 'You are off topic.', right: 'In the interest of time, let’s park that for later.' },
          { id: createId('pair'), left: 'Send it today.', right: 'Would you be able to share a draft by end of day?' },
        ],
        matchedIds: [],
      } satisfies MatchingWidgetData,
    });

    addItem(s4, {
      kind: 'text',
      x: 56,
      y: 40,
      width: 820,
      height: 68,
      text: 'Simulation: Product Launch Check-In',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s4, {
      kind: 'widget',
      x: 56,
      y: 132,
      width: 800,
      height: 530,
      widgetType: 'roleplay',
      widgetData: {
        title: 'Stakeholder Alignment Meeting',
        cefrLevel: 'B2–C1',
        scenario: 'Your team is two weeks from launch, and the marketing lead wants to add a last-minute feature.',
        roleALabel: 'Student A · Project Lead',
        roleAPrompt: 'Keep the meeting on track, acknowledge the idea diplomatically, and protect the launch date.',
        roleBLabel: 'Student B · Marketing Lead',
        roleBPrompt: 'Pitch the customer value of the new feature and propose a realistic compromise.',
        targetPhrases: [
          { id: createId('phr'), phrase: 'May I jump in for a quick second?', used: false },
          { id: createId('phr'), phrase: 'I see where you’re coming from, however…', used: false },
          { id: createId('phr'), phrase: 'Let’s circle back to this in phase two.', used: false },
          { id: createId('phr'), phrase: 'Just to recap our action items…', used: false },
        ],
      } satisfies RoleplayWidgetData,
    });
    addItem(s4, {
      kind: 'widget',
      x: 888,
      y: 132,
      width: 336,
      height: 250,
      widgetType: 'timer',
      widgetData: {
        durationSec: 240,
        remainingSec: 240,
        running: false,
        startedAtMs: null,
        soundEnabled: true,
      } satisfies TimerWidgetData,
    });

    return items;
  }

  if (templateId === 'ielts-speaking') {
    const s1 = 'slide_cue';
    const s2 = 'slide_vocab';
    const s3 = 'slide_collocations';
    const s4 = 'slide_rubric';

    addSlide(s1, '1. Part 2 Cue Card', 0, 'IELTS Speaking · Give 1 minute prep, then 2 minutes uninterrupted speaking using the live timer.');
    addSlide(s2, '2. Band 8+ Vocabulary', 1, 'Practice stress and natural intonation using the UK/US pronunciation button.');
    addSlide(s3, '3. Collocation Match', 2, 'Upgrade basic adjectives to high-scoring lexical resource.');
    addSlide(s4, '4. Fluency Checklist', 3, 'Review self-assessment criteria and assign voice-note homework.');

    addItem(s1, {
      kind: 'text',
      x: 56,
      y: 40,
      width: 860,
      height: 68,
      text: title || 'IELTS Speaking Part 2: A Memorable Journey',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s1, {
      kind: 'shape',
      x: 56,
      y: 136,
      width: 740,
      height: 460,
      shapeType: 'rounded',
      fillColor: '#FFFBEB',
      strokeColor: '#D97706',
      strokeWidth: 2,
      text: 'CUE CARD\n\nDescribe a memorable journey you made recently.\n\nYou should say:\n• where you went and who you traveled with\n• how you prepared for the trip\n• what unexpected moment stood out\n• and explain why this journey left a lasting impression.',
      fontSize: 'md',
      fontWeight: 'semibold',
    });
    addItem(s1, {
      kind: 'widget',
      x: 832,
      y: 136,
      width: 384,
      height: 256,
      widgetType: 'timer',
      widgetData: {
        durationSec: 120,
        remainingSec: 120,
        running: false,
        startedAtMs: null,
        soundEnabled: true,
      } satisfies TimerWidgetData,
    });
    addItem(s1, {
      kind: 'sticky',
      x: 832,
      y: 420,
      width: 384,
      height: 176,
      color: '#DBEAFE',
      text: 'Examiner Tip\n\nSpend 1 minute jotting keywords on the canvas, then aim to speak for the full 2:00 without rushing.',
    });

    addItem(s2, {
      kind: 'text',
      x: 56,
      y: 40,
      width: 820,
      height: 68,
      text: 'Band 8+ Travel Vocabulary',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s2, {
      kind: 'widget',
      x: 56,
      y: 132,
      width: 840,
      height: 520,
      widgetType: 'flashcards',
      widgetData: {
        title: 'High-Scoring Lexical Resource',
        accent: 'en-GB',
        currentIndex: 0,
        flipped: false,
        masteredIds: [],
        cards: [
          {
            id: createId('card'),
            term: 'off the beaten track',
            phonetic: '/ɒf ðə ˈbiː.tən træk/',
            partOfSpeech: 'idiom',
            definition: 'In a quiet place far away from popular tourist crowds.',
            example: 'We stayed in a tiny coastal village completely off the beaten track.',
          },
          {
            id: createId('card'),
            term: 'breathtaking scenery',
            phonetic: '/ˈbreθ.teɪ.kɪŋ ˈsiː.nər.i/',
            partOfSpeech: 'collocation',
            definition: 'Extremely impressive and beautiful natural views.',
            example: 'The train wound through mountains with breathtaking scenery.',
          },
          {
            id: createId('card'),
            term: 'broaden one’s horizons',
            phonetic: '/ˈbrɔː.dən wʌnz həˈraɪ.zənz/',
            partOfSpeech: 'expression',
            definition: 'Expand your understanding of the world through new experiences.',
            example: 'Traveling solo really helped broaden my horizons.',
          },
        ],
      } satisfies FlashcardsWidgetData,
    });

    addItem(s3, {
      kind: 'text',
      x: 56,
      y: 40,
      width: 820,
      height: 68,
      text: 'Upgrade Basic Words to Natural Collocations',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s3, {
      kind: 'widget',
      x: 56,
      y: 132,
      width: 1160,
      height: 520,
      widgetType: 'matching',
      widgetData: {
        title: 'Collocation Upgrade',
        pairs: [
          { id: createId('pair'), left: 'very busy city', right: 'bustling metropolis' },
          { id: createId('pair'), left: 'good memory', right: 'lasting impression' },
          { id: createId('pair'), left: 'local food', right: 'authentic regional cuisine' },
          { id: createId('pair'), left: 'change of plans', right: 'unexpected detour' },
        ],
        matchedIds: [],
      } satisfies MatchingWidgetData,
    });

    addItem(s4, {
      kind: 'text',
      x: 56,
      y: 40,
      width: 820,
      height: 68,
      text: 'Self-Assessment & Next Steps',
      fontSize: 'xl',
      fontWeight: 'bold',
    });
    addItem(s4, {
      kind: 'widget',
      x: 56,
      y: 132,
      width: 760,
      height: 490,
      widgetType: 'checklist',
      widgetData: {
        title: 'Speaking Band Criteria Check',
        items: [
          { id: createId('chk'), text: 'Spoke fluently for 1.5–2 minutes with minimal hesitation', done: false },
          { id: createId('chk'), text: 'Used at least 2 natural collocations from Slide 2–3', done: false },
          { id: createId('chk'), text: 'Included narrative connectors (meanwhile, eventually, looking back)', done: false },
          { id: createId('chk'), text: 'Varied past tenses accurately while telling the story', done: false },
        ],
      } satisfies ChecklistWidgetData,
    });

    return items;
  }

  if (templateId === 'blank-lesson') {
    const s1 = 'slide_1';
    addSlide(
      s1,
      title?.trim() ? `1. ${title.trim().slice(0, 48)}` : '1. Blank Slide',
      0,
      'Start from scratch: add headings, media, or interactive ESL widgets from the right studio panel.'
    );
    return items;
  }

  // Default flagship interactive English lesson: Everyday Conversation — At the Café (A2–B1, 5 rich slides)
  const s1 = 'slide_warmup';
  const s2 = 'slide_vocab';
  const s3 = 'slide_listening';
  const s4 = 'slide_cloze';
  const s5 = 'slide_matching';
  const s6 = 'slide_roleplay';

  addSlide(
    s1,
    '1. Warm-Up · Café Habits',
    0,
    'CEFR A2–B1 · 6 minutes\nAsk students to vote on their go-to café drink, then ask 2 follow-up questions: "How often do you visit cafés?" and "Do you prefer sitting inside or grabbing takeaway?"'
  );
  addSlide(
    s2,
    '2. Vocabulary Flashcards',
    1,
    '8 minutes · Pronunciation Drill\nPlay each word at 1.0× and 0.7× speed using the Listen button. Have students repeat aloud before flipping to reveal the definition and example.'
  );
  addSlide(
    s3,
    '3. Listening & Quick Quiz',
    2,
    '10 minutes · Listening Comprehension\nKeep the transcript hidden on the first listen! Play at 0.95×, answer the Multiple-Choice Quiz together, then reveal the script.'
  );
  addSlide(
    s4,
    '4. Ordering Dialogue (Cloze)',
    3,
    '8 minutes · Guided Practice\nLet students click words from the Word Bank to complete polite café requests. Highlight "Could I have…" vs. direct "Give me…".'
  );
  addSlide(
    s5,
    '5. Café Expressions Match',
    4,
    '6 minutes · Pair Check\nHave students match real barista phrases (e.g. "for here or to go?") with their everyday meaning.'
  );
  addSlide(
    s6,
    '6. Live Café Roleplay',
    5,
    '12 minutes · Speaking Production\nStart the 3-minute timer. Pairs act out Customer & Barista while checking off each polite expression as they use it.'
  );

  // Slide 1 — Warm-Up
  addItem(s1, {
    kind: 'text',
    x: 56,
    y: 40,
    width: 960,
    height: 76,
    text: title || 'Everyday Conversation: Ordering at a Café',
    fontSize: 'xl',
    fontWeight: 'bold',
    textAlign: 'left',
  });
  addItem(s1, {
    kind: 'text',
    x: 56,
    y: 112,
    width: 780,
    height: 44,
    text: 'CEFR A2–B1 · Polite Requests, Café Vocabulary & Live Roleplay · 45 min',
    fontSize: 'md',
    fontWeight: 'normal',
    textAlign: 'left',
  });
  addItem(s1, {
    kind: 'widget',
    x: 56,
    y: 178,
    width: 600,
    height: 468,
    widgetType: 'poll',
    widgetData: {
      question: 'Warm-Up Poll: What is your favorite café order?',
      options: [
        { id: createId('opt'), label: 'Iced latte or cappuccino', votes: 3 },
        { id: createId('opt'), label: 'Freshly brewed tea or matcha', votes: 2 },
        { id: createId('opt'), label: 'Hot chocolate & a pastry', votes: 1 },
        { id: createId('opt'), label: 'Black coffee, no sugar', votes: 2 },
      ],
    } satisfies PollWidgetData,
  });
  addItem(s1, {
    kind: 'widget',
    x: 696,
    y: 178,
    width: 528,
    height: 236,
    widgetType: 'timer',
    widgetData: {
      durationSec: 180,
      remainingSec: 180,
      running: false,
      startedAtMs: null,
      soundEnabled: true,
    } satisfies TimerWidgetData,
  });
  addItem(s1, {
    kind: 'sticky',
    x: 696,
    y: 440,
    width: 528,
    height: 206,
    color: '#FEF3C7',
    text: 'Icebreaker Questions (3 min in pairs)\n\n1. Do you prefer working from a café or at home?\n2. What is the nicest café you have ever visited?\n3. What polite phrases do you already know in English?',
  });

  // Slide 2 — Vocabulary Flashcards
  addItem(s2, {
    kind: 'text',
    x: 56,
    y: 38,
    width: 840,
    height: 68,
    text: 'Key Café Vocabulary & Pronunciation',
    fontSize: 'xl',
    fontWeight: 'bold',
  });
  addItem(s2, {
    kind: 'widget',
    x: 56,
    y: 128,
    width: 740,
    height: 528,
    widgetType: 'flashcards',
    widgetData: {
      title: 'Essential Café Phrases',
      accent: 'en-US',
      currentIndex: 0,
      flipped: false,
      masteredIds: [],
      cards: [
        {
          id: createId('card'),
          term: 'oat milk',
          phonetic: '/oʊt mɪlk/',
          partOfSpeech: 'noun',
          definition: 'A dairy-free milk made from oats, popular in espresso drinks.',
          example: 'Could I have a medium latte with oat milk, please?',
        },
        {
          id: createId('card'),
          term: 'for here or to go?',
          phonetic: '/fɔːr hɪər ɔːr tuː ɡoʊ/',
          partOfSpeech: 'expression',
          definition: 'Asking whether you will eat/drink inside the café or take it away.',
          example: 'To go, please — I’m catching the 9 o’clock train.',
        },
        {
          id: createId('card'),
          term: 'freshly baked',
          phonetic: '/ˈfreʃ.li beɪkt/',
          partOfSpeech: 'adjective',
          definition: 'Made in the oven very recently and still warm.',
          example: 'Our almond croissants are freshly baked every morning.',
        },
        {
          id: createId('card'),
          term: 'I’ll have the…',
          phonetic: '/aɪl hæv ðə/',
          partOfSpeech: 'polite phrase',
          definition: 'A natural, friendly way to tell a server what you want to order.',
          example: 'I’ll have the blueberry muffin and a small Americano.',
        },
      ],
    } satisfies FlashcardsWidgetData,
  });
  addItem(s2, {
    kind: 'sticky',
    x: 828,
    y: 128,
    width: 396,
    height: 244,
    color: '#DBEAFE',
    text: 'Politeness Upgrade\n\nAvoid: "Give me a coffee."\nUse: "Could I have a coffee, please?"\nUse: "I’d like a cappuccino to go."',
  });
  addItem(s2, {
    kind: 'sticky',
    x: 828,
    y: 400,
    width: 396,
    height: 256,
    color: '#D1FAE5',
    text: 'Pronunciation Practice\n\nSwitch between US and UK accents on the card header. Notice how "oat", "water", and "here" change!',
  });

  // Slide 3 — Listening + Quiz (Multi-Widget Slide)
  addItem(s3, {
    kind: 'text',
    x: 48,
    y: 36,
    width: 960,
    height: 64,
    text: 'Listening Practice & Comprehension Check',
    fontSize: 'xl',
    fontWeight: 'bold',
  });
  addItem(s3, {
    kind: 'widget',
    x: 48,
    y: 120,
    width: 612,
    height: 552,
    widgetType: 'listening',
    widgetData: {
      title: 'At the Counter · Audio Dialogue',
      accent: 'en-US',
      rate: 0.95,
      showTranscript: false,
      lines: [
        {
          id: createId('ln'),
          speaker: 'Barista',
          text: 'Good morning! What can I get started for you today?',
        },
        {
          id: createId('ln'),
          speaker: 'Customer',
          text: 'Hi! Could I have a medium iced latte with oat milk, please?',
        },
        {
          id: createId('ln'),
          speaker: 'Barista',
          text: 'Of course. Is that for here or to go?',
        },
        {
          id: createId('ln'),
          speaker: 'Customer',
          text: 'To go, please. And are the almond croissants freshly baked?',
        },
      ],
      comprehensionQuestion: 'Which drink, milk choice, and pastry did the customer ask about?',
      comprehensionAnswer: 'A medium iced latte with oat milk (to go) and freshly baked almond croissants.',
      showAnswer: false,
    } satisfies ListeningWidgetData,
  });
  addItem(s3, {
    kind: 'widget',
    x: 684,
    y: 120,
    width: 548,
    height: 552,
    widgetType: 'quiz',
    widgetData: {
      title: 'Quick Café Quiz',
      currentIndex: 0,
      selectedIndices: {},
      revealedIds: [],
      questions: [
        {
          id: createId('q'),
          prompt: 'Which phrasing is the most polite way to order at a café?',
          options: [
            'Give me an iced latte.',
            'Could I have an iced latte with oat milk, please?',
            'I want you make a latte.',
          ],
          correctIndex: 1,
          explanation: '“Could I have… please?” is warm, natural, and polite in English.',
        },
        {
          id: createId('q'),
          prompt: 'What does “to go” mean when a barista asks?',
          options: [
            'You will take your drink outside / takeaway',
            'You want to sit at a table inside',
            'You want extra sugar in your cup',
          ],
          correctIndex: 0,
          explanation: '“To go” (US) or “takeaway” (UK) means taking your order with you.',
        },
      ],
    } satisfies QuizWidgetData,
  });

  // Slide 4 — Cloze Dialogue
  addItem(s4, {
    kind: 'text',
    x: 56,
    y: 38,
    width: 840,
    height: 68,
    text: 'Complete the Café Conversation',
    fontSize: 'xl',
    fontWeight: 'bold',
  });
  addItem(s4, {
    kind: 'widget',
    x: 56,
    y: 128,
    width: 820,
    height: 528,
    widgetType: 'cloze',
    widgetData: {
      title: 'Polite Ordering Fill-in-the-Blanks',
      instruction: 'Click words from the Word Bank or type into each blank, then check your answers.',
      template:
        'Barista: Good morning! What can I {{1}} for you today? Customer: Hi! {{2}} I have an iced latte with oat milk, please? Barista: Sure — is that {{3}} or to go? Customer: To go, please. And I’ll {{4}} a warm croissant as well.',
      blanks: [
        { id: createId('blk'), answer: 'get', hint: 'verb' },
        { id: createId('blk'), answer: 'Could', acceptedAnswers: ['Can', 'May'], hint: 'polite modal' },
        { id: createId('blk'), answer: 'for here', hint: 'location' },
        { id: createId('blk'), answer: 'have', acceptedAnswers: ['take'], hint: 'order verb' },
      ],
      wordBank: ['get', 'Could', 'for here', 'have', 'make', 'away'],
      responses: {},
      checked: false,
      showAnswers: false,
    } satisfies ClozeWidgetData,
  });
  addItem(s4, {
    kind: 'sticky',
    x: 908,
    y: 128,
    width: 316,
    height: 270,
    color: '#FEF3C7',
    text: 'Grammar Focus\n\n"Could I have…?" and "I’d like…" are the two most natural polite structures for ordering food and drinks in English.',
  });

  // Slide 5 — Matching Pairs
  addItem(s5, {
    kind: 'text',
    x: 56,
    y: 38,
    width: 840,
    height: 68,
    text: 'Match the Barista Phrase to Its Meaning',
    fontSize: 'xl',
    fontWeight: 'bold',
  });
  addItem(s5, {
    kind: 'widget',
    x: 56,
    y: 128,
    width: 1168,
    height: 528,
    widgetType: 'matching',
    widgetData: {
      title: 'Real-World Café English',
      pairs: [
        { id: createId('pair'), left: 'Leave room for milk?', right: 'Do you want space at the top of your cup?' },
        { id: createId('pair'), left: 'Anything else for you?', right: 'Would you like to add food or another drink?' },
        { id: createId('pair'), left: 'Tap or insert your card', right: 'Pay contactless or put your chip card in the reader' },
        { id: createId('pair'), left: 'Keep the change', right: 'You can keep the extra coins as a tip' },
      ],
      matchedIds: [],
    } satisfies MatchingWidgetData,
  });

  // Slide 6 — Roleplay + Timer
  addItem(s6, {
    kind: 'text',
    x: 56,
    y: 38,
    width: 840,
    height: 68,
    text: 'Speaking Challenge: At the Counter',
    fontSize: 'xl',
    fontWeight: 'bold',
  });
  addItem(s6, {
    kind: 'widget',
    x: 56,
    y: 128,
    width: 800,
    height: 536,
    widgetType: 'roleplay',
    widgetData: {
      title: 'Busy Morning Café Roleplay',
      cefrLevel: 'A2–B1',
      scenario: 'It is 8:30 AM at a neighborhood coffee shop. The customer has a dairy allergy and wants a quick breakfast before work.',
      roleALabel: 'Student A · Customer',
      roleAPrompt: 'Order a drink with oat milk, ask if the pastries are freshly baked, and request everything to go.',
      roleBLabel: 'Student B · Barista',
      roleBPrompt: 'Greet warmly, recommend a pastry, confirm drink size & milk choice, and ask how they would like to pay.',
      targetPhrases: [
        { id: createId('phr'), phrase: 'Could I have a medium latte with oat milk, please?', used: false },
        { id: createId('phr'), phrase: 'Is that for here or to go?', used: false },
        { id: createId('phr'), phrase: 'Are the croissants freshly baked?', used: false },
        { id: createId('phr'), phrase: 'Can I pay by contactless card?', used: false },
      ],
    } satisfies RoleplayWidgetData,
  });
  addItem(s6, {
    kind: 'widget',
    x: 888,
    y: 128,
    width: 336,
    height: 244,
    widgetType: 'timer',
    widgetData: {
      durationSec: 180,
      remainingSec: 180,
      running: false,
      startedAtMs: null,
      soundEnabled: true,
    } satisfies TimerWidgetData,
  });
  addItem(s6, {
    kind: 'widget',
    x: 888,
    y: 396,
    width: 336,
    height: 268,
    widgetType: 'checklist',
    widgetData: {
      title: 'Homework & Wrap-Up',
      items: [
        { id: createId('chk'), text: 'Swap roles so everyone plays Customer & Barista', done: false },
        { id: createId('chk'), text: 'Record a 30-second café order voice note', done: false },
        { id: createId('chk'), text: 'Review all 4 flashcards on Slide 2', done: false },
      ],
    } satisfies ChecklistWidgetData,
  });

  return items;
}
