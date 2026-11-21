// The phases are independent reference fixtures, not a coherent scored match.
export const PLAYERS = [
  { id: 'brandon', name: 'Brandon', isSelf: true, score: 0 },
  { id: 'ava', name: 'Ava', isSelf: false, score: 0 },
  { id: 'max', name: 'Max', isSelf: false, score: 0 },
  { id: 'zoe', name: 'Zoe', isSelf: false, score: 0 },
];

export const GAMES = [
  {
    id: 'confessions', name: 'Confessions', title: ['Confessions'], color: 'purple', icon: 'megaphone', stamp: 'ANONYMOUS',
    writing: {
      rule: 'Write an anonymous confession. Get points if nobody guesses it’s yours, and points for guessing others’.',
      question: 'What’s the pettiest thing you’ve ever done to get back at someone?',
      type: 'fields', fields: [{ key: 'confession', label: 'Your confession', value: 'I faked my own funeral to skip a wedding.', multiline: true }],
    },
    playing: {
      rule: 'Guess who wrote it. You can’t pick yourself.',
      question: '“I faked my own funeral to skip a wedding.”',
      type: 'players', selected: 'max', action: 'Lock in guess',
    },
  },
  {
    id: 'most-likely-to', name: 'Most Likely To?', title: ['Most Likely To?'], color: 'blue', icon: 'dice', stamp: 'NO MERCY',
    writing: {
      rule: 'Finish the sentence, then rank everyone. Get points for matching the group.',
      question: 'Who is most likely to…', type: 'ranking',
      fields: [{ key: 'completion', label: 'Finish the sentence', value: 'get arrested at a funeral' }],
      rankingLabel: 'Your order, you included', rankingNote: 'Rank all of you now, before the group’s order shows.',
      order: ['zoe', 'brandon', 'ava', 'max'],
    },
    playing: {
      rule: 'Group’s order vs yours. Points for matching.',
      question: 'Who is most likely to… get arrested at a funeral?', type: 'comparison', action: 'Next',
      results: [
        { playerId: 'zoe', average: '1.3', yourRank: 2, points: 1 },
        { playerId: 'brandon', average: '2.0', yourRank: 1, points: 0, highlighted: true },
        { playerId: 'ava', average: '2.7', yourRank: 3, points: 2 },
        { playerId: 'max', average: '4.0', yourRank: 4, points: 2 },
      ],
    },
  },
  {
    id: 'group-or-dare', name: 'Group or Dare', title: ['Group or Dare'], color: 'coral', icon: 'megaphone', stamp: 'ALL IN OR NOT',
    writing: {
      rule: 'Strike a deal: your big dare for everyone’s small one. Up to 3 points.',
      question: 'Write your deal', type: 'fields', fields: [
        { key: 'solo', label: 'I’ll do this…', value: 'Sing happy birthday to a stranger', multiline: true },
        { key: 'group', label: '…if everyone does this', value: 'Everyone hums along', multiline: true },
      ],
    },
    playing: {
      rule: 'Opt in for 1 point. Everyone in earns 3.',
      question: 'Ava will sing happy birthday to a stranger if everyone hums along.', type: 'choices', selected: 'in', action: 'Lock in',
      options: [{ id: 'in', text: 'I’m in (+1)', badge: 'check' }, { id: 'out', text: 'I’m out (0)', badge: 'cross' }],
      note: 'Anyone out and nobody does the group dare, but Ava can still go solo for 3.',
    },
  },
  {
    id: 'would-you-rather', name: 'Would You Rather?', title: ['Would You', 'Rather?'], color: 'purple', icon: 'cards', stamp: 'LEAST WANTED WINS',
    writing: {
      rule: 'Write two options. Each faces someone else’s, and the fewer votes wins a point.',
      question: 'Would you rather…', type: 'fields', fields: [
        { key: 'a', label: 'Option A', badge: 'A', value: 'never use your phone again', multiline: true },
        { key: 'b', label: 'Option B', badge: 'B', value: 'never be alone again', multiline: true },
      ],
    },
    playing: {
      rule: 'Pick the one you’d rather do. The least-picked wins a point.', question: 'Would you rather…', type: 'choices', selected: 'a', action: 'Lock in vote', separator: 'OR',
      options: [{ id: 'a', badge: 'A', text: 'never use your phone again' }, { id: 'b', badge: 'B', text: 'fight one horse-sized duck' }],
    },
  },
  {
    id: 'never-have-i-ever', name: 'Never Have I Ever', title: ['Never Have', 'I Ever'], color: 'blue', icon: 'burst', stamp: 'NO LYING',
    writing: {
      rule: 'Write something you’ve never done. Get a point for everyone who has, and for each of theirs you’ve done.',
      question: 'Never have I ever…', type: 'fields', fields: [{ key: 'statement', label: 'Something you’ve never done', value: 'set off a fire alarm on purpose', multiline: true }],
    },
    playing: {
      rule: 'Be honest. Admit it for a point.', question: 'Never have I ever… set off a fire alarm on purpose.', type: 'choices', selected: 'have', action: 'Lock in',
      options: [{ id: 'have', text: 'I have (+1)', badge: 'check' }, { id: 'never', text: 'Never', badge: 'cross' }],
    },
  },
  {
    id: 'two-truths-and-a-lie', name: 'Two Truths And A Lie', title: ['Two Truths', 'And A Lie'], color: 'coral', icon: 'cards', stamp: 'TRUST NO ONE',
    writing: {
      rule: 'Write two truths and one believable lie. Get a point for each person you fool, and for spotting others’ lies.',
      question: 'Write two truths and a lie', type: 'fields', fields: [
        { key: 'truth1', label: 'Truth 1', value: 'I’ve never broken a bone' },
        { key: 'truth2', label: 'Truth 2', value: 'I once won a pie-eating contest' },
        { key: 'lie', label: 'The lie', value: 'I speak three languages' },
      ],
    },
    playing: {
      rule: 'Tap the lie.', question: 'Max’s three statements', type: 'choices', selected: '2', action: 'Lock in guess',
      options: [
        { id: '1', badge: '1', text: 'I’ve never broken a bone' },
        { id: '2', badge: '2', text: 'I once won a pie-eating contest' },
        { id: '3', badge: '3', text: 'I speak three languages' },
      ],
    },
  },
  {
    id: 'what-is-the-question', name: 'What Is The Question?', title: ['What Is', 'The Question?'], color: 'purple', icon: 'megaphone', stamp: 'SAME FOR ALL',
    writing: {
      rule: 'Everyone gets the same answer. Write the funniest question for it. Top votes earn points.',
      question: 'Prompt is the answer, but what is the question?', type: 'fields',
      fields: [{ key: 'question', label: 'Your question', value: '', placeholder: 'What’s the question?', multiline: true }],
    },
    playing: {
      rule: 'Rank your top 3. Points for the funniest. You can’t vote for your own.',
      question: 'Prompt is the answer, but what is the question?', type: 'choices', selected: '1', action: 'Lock in vote', unresolvedRanking: true,
      options: [
        { id: '1', badge: '1', text: 'Did you die?' },
        { id: '2', badge: '2', text: 'What’s the first rule of group chat?' },
        { id: '3', badge: '3', text: 'What did you say when the bill came?' },
      ],
    },
  },
  {
    id: 'finish-the-punchline', name: 'Finish The Punchline', title: ['Finish The', 'Punchline'], color: 'blue', icon: 'burst', stamp: 'FUNNIEST WINS',
    writing: {
      rule: 'Everyone gets the same setup. Write your punchline. Top votes earn points.',
      question: 'I asked for a raise, and my boss pulled out…', type: 'fields',
      fields: [{ key: 'punchline', label: 'Your punchline', value: 'a mirror and told me to be honest', multiline: true }],
    },
    playing: {
      rule: 'Rank your top 3. Points for the funniest.', question: 'I asked for a raise, and my boss pulled out…', type: 'choices', selected: '1', action: 'Lock in vote', unresolvedRanking: true,
      options: [
        { id: '1', badge: '1', text: 'a mirror and told me to be honest' },
        { id: '2', badge: '2', text: 'a flamethrower' },
        { id: '3', badge: '3', text: 'my own resume' },
      ],
    },
  },
  {
    id: 'boast-and-roast', name: 'Boast And Roast', title: ['Boast And', 'Roast'], color: 'coral', icon: 'megaphone', stamp: 'BE ACCURATE',
    writing: {
      rule: 'The game picks who you boast about and who you roast. The group votes for the most accurate. Top votes earn points.',
      question: 'Boast about Ava. Roast Max.', type: 'fields', fields: [
        { key: 'boast', label: 'Boast about Ava', value: 'Could talk a cat into a bath', multiline: true },
        { key: 'roast', label: 'Roast Max', value: 'Has never once arrived on time', multiline: true },
      ],
    },
    playing: {
      rule: 'Rank the most accurate. Points for the top 3.', question: 'Boast about Ava', type: 'tabs', selected: '1', action: 'Lock in vote', unresolvedRanking: true,
      options: [
        { id: '1', badge: '1', text: 'Could talk a cat into a bath' },
        { id: '2', badge: '2', text: 'Always remembers your birthday' },
        { id: '3', badge: '3', text: 'Best driver in the group' },
      ],
      // TODO: Real Roasts ballots are absent from the references. Never reuse boasts here.
      roasts: [],
    },
  },
  {
    id: 'on-a-scale-of-100', name: 'On A Scale Of 100', title: ['On A Scale', 'Of 100'], color: 'purple', icon: 'dice', stamp: 'NO MIDDLE',
    writing: {
      rule: 'Rate every player from 1 to 100. The group votes whose number was most accurate. Top votes earn points.',
      question: 'How chaotic is…', type: 'ratings',
      ratings: [{ playerId: 'ava', value: 72 }, { playerId: 'max', value: 35 }, { playerId: 'zoe', value: 90 }, { playerId: 'brandon', value: 50 }],
    },
    playing: {
      rule: 'Pick the most accurate number. Points for the top 3.', question: 'How chaotic is Ava?', type: 'ratings', selected: 'max', action: 'Lock in vote',
      ratings: [{ playerId: 'max', value: 70, color: 'blue' }, { playerId: 'zoe', value: 90, color: 'purple' }, { playerId: 'brandon', value: 40, color: 'coral' }],
      note: 'Ava rated herself',
      options: [{ id: 'zoe', text: 'Zoe’s 90' }, { id: 'max', text: 'Max’s 70' }],
    },
  },
];

export const PUNISHMENT = {
  id: 'placement-punishment', name: 'Placement Punishment', title: ['Placement', 'Punishment'], color: 'coral', icon: 'burst', stamp: 'NO ESCAPE',
  writing: {
    rule: 'Write a punishment you’d hate to do. Everyone but the winner does one, picked in order of finish. Last place gets the winner’s pick.',
    question: 'Write a punishment for yourself', type: 'fields',
    fields: [{ key: 'punishment', label: 'Your punishment', value: 'Let the group read your last text out loud', multiline: true }],
  },
};

export const WRITING_SCREENS = [...GAMES, PUNISHMENT];
export const FIXTURE_META = {
  writing: { prompt: 1, totalPrompts: 4, remainingSeconds: 102, totalSharedSeconds: 120 },
  playing: { round: 4, totalRounds: 5, remainingSeconds: 42 },
};
