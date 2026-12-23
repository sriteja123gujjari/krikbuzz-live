import crypto from 'node:crypto';
import { config } from '../config.js';
import type { Database } from './index.js';
import { hashPassword } from '../middleware/auth.js';
import type { Ball, Match } from '../types.js';

export const DEMO_MATCH: Match = {
  id: 'demo',
  title: 'IND vs AUS · 3rd T20I',
  format: 'T20',
  venue: 'Wankhede Stadium, Mumbai',
  status: 'live',
  maxOvers: 20,
  teamA: {
    name: 'India',
    shortName: 'IND',
    color: '#2B8CFF',
    squad: [
      'Rohit Sharma',
      'Yashasvi Jaiswal',
      'Virat Kohli',
      'Suryakumar Yadav',
      'Rishabh Pant',
      'Hardik Pandya',
      'Ravindra Jadeja',
      'Axar Patel',
      'Kuldeep Yadav',
      'Jasprit Bumrah',
      'Arshdeep Singh',
    ],
    bowlers: ['Jasprit Bumrah', 'Arshdeep Singh', 'Hardik Pandya', 'Axar Patel', 'Kuldeep Yadav'],
  },
  teamB: {
    name: 'Australia',
    shortName: 'AUS',
    color: '#FFC400',
    squad: [
      'Travis Head',
      'Mitchell Marsh',
      'Glenn Maxwell',
      'Josh Inglis',
      'Marcus Stoinis',
      'Tim David',
      'Matthew Wade',
      'Pat Cummins',
      'Mitchell Starc',
      'Adam Zampa',
      'Josh Hazlewood',
    ],
    bowlers: ['Mitchell Starc', 'Josh Hazlewood', 'Pat Cummins', 'Adam Zampa', 'Marcus Stoinis'],
  },
  tossWinner: 'IND',
  tossDecision: 'bat',
  cycle: 1,
  createdAt: '2026-12-21T18:00:00.000Z',
  updatedAt: '2026-12-21T18:00:00.000Z',
};

export const SECONDARY_MATCH: Match = {
  id: 'ind-eng-t20',
  title: 'IND vs ENG · 1st T20I',
  format: 'T20',
  venue: 'M. Chinnaswamy Stadium, Bengaluru',
  status: 'live',
  maxOvers: 20,
  teamA: {
    name: 'India',
    shortName: 'IND',
    color: '#2B8CFF',
    squad: [
      'Abhishek Sharma',
      'Sanju Samson',
      'Tilak Varma',
      'Suryakumar Yadav',
      'Hardik Pandya',
      'Rinku Singh',
      'Axar Patel',
      'Varun Chakravarthy',
      'Ravi Bishnoi',
      'Arshdeep Singh',
      'Mohammed Shami',
    ],
    bowlers: ['Arshdeep Singh', 'Mohammed Shami', 'Hardik Pandya', 'Varun Chakravarthy', 'Axar Patel'],
  },
  teamB: {
    name: 'England',
    shortName: 'ENG',
    color: '#FF3B5C',
    squad: [
      'Phil Salt',
      'Ben Duckett',
      'Jos Buttler',
      'Harry Brook',
      'Liam Livingstone',
      'Jacob Bethell',
      'Jamie Overton',
      'Brydon Carse',
      'Jofra Archer',
      'Adil Rashid',
      'Mark Wood',
    ],
    bowlers: ['Jofra Archer', 'Mark Wood', 'Brydon Carse', 'Adil Rashid', 'Liam Livingstone'],
  },
  tossWinner: 'ENG',
  tossDecision: 'bowl',
  cycle: 1,
  createdAt: '2026-12-22T12:00:00.000Z',
  updatedAt: '2026-12-22T12:00:00.000Z',
};

export const AUS_ENG_MATCH: Match = {
  id: 'aus-eng-t5',
  title: 'AUS vs ENG · T5 Blitz',
  format: 'T5',
  venue: 'MCG, Melbourne',
  status: 'completed',
  maxOvers: 3,
  teamA: {
    name: 'Australia',
    shortName: 'AUS',
    color: '#FFC400',
    squad: [
      'Travis Head',
      'Mitchell Marsh',
      'Glenn Maxwell',
      'Josh Inglis',
      'Tim David',
      'Marcus Stoinis',
      'Pat Cummins',
      'Mitchell Starc',
      'Adam Zampa',
      'Josh Hazlewood',
      'Nathan Ellis',
    ],
    bowlers: ['Mitchell Starc', 'Pat Cummins', 'Adam Zampa'],
  },
  teamB: {
    name: 'England',
    shortName: 'ENG',
    color: '#FF3B5C',
    squad: [
      'Phil Salt',
      'Jos Buttler',
      'Harry Brook',
      'Liam Livingstone',
      'Ben Duckett',
      'Jacob Bethell',
      'Jofra Archer',
      'Mark Wood',
      'Adil Rashid',
      'Brydon Carse',
      'Jamie Overton',
    ],
    bowlers: ['Jofra Archer', 'Mark Wood', 'Adil Rashid'],
  },
  tossWinner: 'AUS',
  tossDecision: 'bat',
  cycle: 1,
  createdAt: '2026-12-21T10:00:00.000Z',
  updatedAt: '2026-12-21T11:30:00.000Z',
};

export const FINAL_MATCH: Match = {
  id: 'ind-aus-final',
  title: 'IND vs AUS · Series Final',
  format: 'T20',
  venue: 'Narendra Modi Stadium, Ahmedabad',
  status: 'upcoming',
  maxOvers: 20,
  teamA: DEMO_MATCH.teamA,
  teamB: DEMO_MATCH.teamB,
  tossWinner: 'IND',
  tossDecision: 'bowl',
  cycle: 1,
  createdAt: '2026-12-23T14:00:00.000Z',
  updatedAt: '2026-12-23T14:00:00.000Z',
};

function buildScriptedBalls(
  matchId: string,
  innings: number,
  seqStart: number,
  entries: Array<{
    over: number;
    ballInOver: number;
    legalBallIndex: number;
    runs: number;
    extras?: number;
    extraType?: Ball['extraType'];
    isWicket?: boolean;
    wicketType?: string;
    batsman: string;
    nonStriker: string;
    bowler: string;
    commentary: string;
  }>
): Array<Omit<Ball, 'id'>> {
  const baseTime = new Date('2026-12-22T11:30:00.000Z').getTime();
  return entries.map((e, i) => {
    const extras = e.extras ?? 0;
    const extraType = e.extraType ?? null;
    const isLegal = extraType !== 'wide' && extraType !== 'noball';
    const eventLabel = e.isWicket
      ? 'W'
      : extraType === 'wide'
        ? `${extras}wd`
        : extraType === 'noball'
          ? `${extras}nb`
          : String(e.runs);
    return {
      matchId,
      seq: seqStart + i,
      cycle: 1,
      innings,
      over: e.over,
      ballInOver: e.ballInOver,
      legalBallIndex: e.legalBallIndex,
      isLegal,
      runs: e.runs,
      extras,
      totalRuns: e.runs + extras,
      extraType,
      isWicket: Boolean(e.isWicket),
      wicketType: e.wicketType ?? null,
      dismissedPlayer: e.isWicket ? e.batsman : null,
      batsman: e.batsman,
      nonStriker: e.nonStriker,
      bowler: e.bowler,
      eventLabel,
      commentary: e.commentary,
      timestamp: new Date(baseTime + (seqStart + i) * 15000).toISOString(),
    };
  });
}

async function seedIndEngBalls(db: Database): Promise<void> {
  if ((await db.getLatestSeq(SECONDARY_MATCH.id)) > 0) return;
  const balls = buildScriptedBalls(SECONDARY_MATCH.id, 1, 1, [
    { over: 1, ballInOver: 1, legalBallIndex: 1, runs: 4, batsman: 'Abhishek Sharma', nonStriker: 'Sanju Samson', bowler: 'Jofra Archer', commentary: 'FOUR! Cracking drive through extra cover off the first ball.' },
    { over: 1, ballInOver: 2, legalBallIndex: 2, runs: 1, batsman: 'Abhishek Sharma', nonStriker: 'Sanju Samson', bowler: 'Jofra Archer', commentary: 'Guided softly to third man for a single.' },
    { over: 1, ballInOver: 3, legalBallIndex: 3, runs: 6, batsman: 'Sanju Samson', nonStriker: 'Abhishek Sharma', bowler: 'Jofra Archer', commentary: 'SIX! Clean pick-up over deep square leg.' },
    { over: 1, ballInOver: 4, legalBallIndex: 4, runs: 0, batsman: 'Sanju Samson', nonStriker: 'Abhishek Sharma', bowler: 'Jofra Archer', commentary: 'Sharp bouncer, Samson sways out of the line.' },
    { over: 1, ballInOver: 5, legalBallIndex: 5, runs: 4, batsman: 'Sanju Samson', nonStriker: 'Abhishek Sharma', bowler: 'Jofra Archer', commentary: 'FOUR! Cut past backward point with crisp timing.' },
    { over: 1, ballInOver: 6, legalBallIndex: 6, runs: 1, batsman: 'Sanju Samson', nonStriker: 'Abhishek Sharma', bowler: 'Jofra Archer', commentary: 'Pushed to mid-off to keep strike for over 2.' },
    { over: 2, ballInOver: 1, legalBallIndex: 7, runs: 2, batsman: 'Sanju Samson', nonStriker: 'Abhishek Sharma', bowler: 'Mark Wood', commentary: 'Punched into the deep cover gap for a quick two.' },
    { over: 2, ballInOver: 2, legalBallIndex: 8, runs: 0, isWicket: true, wicketType: 'caught', batsman: 'Sanju Samson', nonStriker: 'Abhishek Sharma', bowler: 'Mark Wood', commentary: 'WICKET! Mark Wood strikes — Samson skies it to mid-on.' },
    { over: 2, ballInOver: 3, legalBallIndex: 9, runs: 4, batsman: 'Tilak Varma', nonStriker: 'Abhishek Sharma', bowler: 'Mark Wood', commentary: 'FOUR! Tilak Varma opens his account with a sweet flick.' },
    { over: 2, ballInOver: 4, legalBallIndex: 10, runs: 1, batsman: 'Tilak Varma', nonStriker: 'Abhishek Sharma', bowler: 'Mark Wood', commentary: 'Tidy single worked off the hips.' },
    { over: 2, ballInOver: 5, legalBallIndex: 11, runs: 6, batsman: 'Abhishek Sharma', nonStriker: 'Tilak Varma', bowler: 'Mark Wood', commentary: 'SIX! Launched straight back over the bowler.' },
    { over: 2, ballInOver: 6, legalBallIndex: 12, runs: 0, batsman: 'Abhishek Sharma', nonStriker: 'Tilak Varma', bowler: 'Mark Wood', commentary: 'Good length yorker-ish delivery, defended solidly.' },
    { over: 3, ballInOver: 1, legalBallIndex: 13, runs: 1, batsman: 'Tilak Varma', nonStriker: 'Abhishek Sharma', bowler: 'Adil Rashid', commentary: 'Leg-break pushed into mid-wicket for 1.' },
    { over: 3, ballInOver: 2, legalBallIndex: 14, runs: 4, batsman: 'Abhishek Sharma', nonStriker: 'Tilak Varma', bowler: 'Adil Rashid', commentary: 'FOUR! Swept fiercely in front of square.' },
    { over: 3, ballInOver: 3, legalBallIndex: 15, runs: 2, batsman: 'Abhishek Sharma', nonStriker: 'Tilak Varma', bowler: 'Adil Rashid', commentary: 'Placed nicely wide of long-on for a pair.' },
  ]);
  for (const b of balls) {
    await db.insertBall(b);
  }
}

async function seedAusEngCompletedBalls(db: Database): Promise<void> {
  if ((await db.getLatestSeq(AUS_ENG_MATCH.id)) > 0) return;
  const inn1 = buildScriptedBalls(AUS_ENG_MATCH.id, 1, 1, [
    { over: 1, ballInOver: 1, legalBallIndex: 1, runs: 4, batsman: 'Travis Head', nonStriker: 'Mitchell Marsh', bowler: 'Jofra Archer', commentary: 'FOUR! Head wastes no time crashing it through cover.' },
    { over: 1, ballInOver: 2, legalBallIndex: 2, runs: 6, batsman: 'Travis Head', nonStriker: 'Mitchell Marsh', bowler: 'Jofra Archer', commentary: 'SIX! Pulled cleanly deep into the stands.' },
    { over: 1, ballInOver: 3, legalBallIndex: 3, runs: 1, batsman: 'Travis Head', nonStriker: 'Mitchell Marsh', bowler: 'Jofra Archer', commentary: 'Tapped to mid-on for a single.' },
    { over: 1, ballInOver: 4, legalBallIndex: 4, runs: 2, batsman: 'Mitchell Marsh', nonStriker: 'Travis Head', bowler: 'Jofra Archer', commentary: 'Driven through long-off for two.' },
    { over: 1, ballInOver: 5, legalBallIndex: 5, runs: 0, isWicket: true, wicketType: 'bowled', batsman: 'Mitchell Marsh', nonStriker: 'Travis Head', bowler: 'Jofra Archer', commentary: 'WICKET! Archer castles Marsh middle stump.' },
    { over: 1, ballInOver: 6, legalBallIndex: 6, runs: 4, batsman: 'Glenn Maxwell', nonStriker: 'Travis Head', bowler: 'Jofra Archer', commentary: 'FOUR! Reverse-ramp straight past short third.' },
    { over: 2, ballInOver: 1, legalBallIndex: 7, runs: 1, batsman: 'Travis Head', nonStriker: 'Glenn Maxwell', bowler: 'Adil Rashid', commentary: 'Single taken into the leg side.' },
    { over: 2, ballInOver: 2, legalBallIndex: 8, runs: 6, batsman: 'Glenn Maxwell', nonStriker: 'Travis Head', bowler: 'Adil Rashid', commentary: 'SIX! Switch-hit sails over cover.' },
    { over: 2, ballInOver: 3, legalBallIndex: 9, runs: 4, batsman: 'Glenn Maxwell', nonStriker: 'Travis Head', bowler: 'Adil Rashid', commentary: 'FOUR! Flat slog-sweep races to the fence.' },
    { over: 2, ballInOver: 4, legalBallIndex: 10, runs: 0, batsman: 'Glenn Maxwell', nonStriker: 'Travis Head', bowler: 'Adil Rashid', commentary: 'Wrong-un beats the outside edge.' },
    { over: 2, ballInOver: 5, legalBallIndex: 11, runs: 2, batsman: 'Glenn Maxwell', nonStriker: 'Travis Head', bowler: 'Adil Rashid', commentary: 'Whipped to deep mid-wicket for two.' },
    { over: 2, ballInOver: 6, legalBallIndex: 12, runs: 1, batsman: 'Glenn Maxwell', nonStriker: 'Travis Head', bowler: 'Adil Rashid', commentary: 'Rotated strike at the end of over 2.' },
    { over: 3, ballInOver: 1, legalBallIndex: 13, runs: 6, batsman: 'Glenn Maxwell', nonStriker: 'Travis Head', bowler: 'Mark Wood', commentary: 'SIX! Huge blow over long-on.' },
    { over: 3, ballInOver: 2, legalBallIndex: 14, runs: 0, isWicket: true, wicketType: 'caught', batsman: 'Glenn Maxwell', nonStriker: 'Travis Head', bowler: 'Mark Wood', commentary: 'WICKET! Wood bounces Maxwell out.' },
    { over: 3, ballInOver: 3, legalBallIndex: 15, runs: 1, batsman: 'Josh Inglis', nonStriker: 'Travis Head', bowler: 'Mark Wood', commentary: 'Quick single tucked behind square.' },
    { over: 3, ballInOver: 4, legalBallIndex: 16, runs: 4, batsman: 'Travis Head', nonStriker: 'Josh Inglis', bowler: 'Mark Wood', commentary: 'FOUR! Blazed straight down the ground.' },
    { over: 3, ballInOver: 5, legalBallIndex: 17, runs: 1, batsman: 'Travis Head', nonStriker: 'Josh Inglis', bowler: 'Mark Wood', commentary: 'Worked to point for one.' },
    { over: 3, ballInOver: 6, legalBallIndex: 18, runs: 2, batsman: 'Josh Inglis', nonStriker: 'Travis Head', bowler: 'Mark Wood', commentary: 'Australia finish strongly on 46/2.' },
  ]);

  const inn2 = buildScriptedBalls(AUS_ENG_MATCH.id, 2, 19, [
    { over: 1, ballInOver: 1, legalBallIndex: 1, runs: 6, batsman: 'Phil Salt', nonStriker: 'Jos Buttler', bowler: 'Mitchell Starc', commentary: 'SIX! Salt welcomes Starc over deep fine leg.' },
    { over: 1, ballInOver: 2, legalBallIndex: 2, runs: 4, batsman: 'Phil Salt', nonStriker: 'Jos Buttler', bowler: 'Mitchell Starc', commentary: 'FOUR! Punched through extra cover.' },
    { over: 1, ballInOver: 3, legalBallIndex: 3, runs: 0, batsman: 'Phil Salt', nonStriker: 'Jos Buttler', bowler: 'Mitchell Starc', commentary: 'Full swinging yorker jammed out.' },
    { over: 1, ballInOver: 4, legalBallIndex: 4, runs: 1, batsman: 'Phil Salt', nonStriker: 'Jos Buttler', bowler: 'Mitchell Starc', commentary: 'Single punched to cover.' },
    { over: 1, ballInOver: 5, legalBallIndex: 5, runs: 4, batsman: 'Jos Buttler', nonStriker: 'Phil Salt', bowler: 'Mitchell Starc', commentary: 'FOUR! Buttler scoops cleanly past short fine.' },
    { over: 1, ballInOver: 6, legalBallIndex: 6, runs: 2, batsman: 'Jos Buttler', nonStriker: 'Phil Salt', bowler: 'Mitchell Starc', commentary: 'Good running between the wickets.' },
    { over: 2, ballInOver: 1, legalBallIndex: 7, runs: 0, isWicket: true, wicketType: 'lbw', batsman: 'Phil Salt', nonStriker: 'Jos Buttler', bowler: 'Pat Cummins', commentary: 'WICKET! Cummins traps Salt in front.' },
    { over: 2, ballInOver: 2, legalBallIndex: 8, runs: 1, batsman: 'Harry Brook', nonStriker: 'Jos Buttler', bowler: 'Pat Cummins', commentary: 'Nudged to square leg for one.' },
    { over: 2, ballInOver: 3, legalBallIndex: 9, runs: 6, batsman: 'Jos Buttler', nonStriker: 'Harry Brook', bowler: 'Pat Cummins', commentary: 'SIX! Towering hit over mid-wicket.' },
    { over: 2, ballInOver: 4, legalBallIndex: 10, runs: 1, batsman: 'Jos Buttler', nonStriker: 'Harry Brook', bowler: 'Pat Cummins', commentary: 'Single down to long-on.' },
    { over: 2, ballInOver: 5, legalBallIndex: 11, runs: 4, batsman: 'Harry Brook', nonStriker: 'Jos Buttler', bowler: 'Pat Cummins', commentary: 'FOUR! Slashed over backward point.' },
    { over: 2, ballInOver: 6, legalBallIndex: 12, runs: 1, batsman: 'Harry Brook', nonStriker: 'Jos Buttler', bowler: 'Pat Cummins', commentary: 'England need 17 off the final over.' },
    { over: 3, ballInOver: 1, legalBallIndex: 13, runs: 2, batsman: 'Harry Brook', nonStriker: 'Jos Buttler', bowler: 'Adam Zampa', commentary: 'Swept safely for a couple.' },
    { over: 3, ballInOver: 2, legalBallIndex: 14, runs: 1, batsman: 'Harry Brook', nonStriker: 'Jos Buttler', bowler: 'Adam Zampa', commentary: 'Pushed to long-off for 1.' },
    { over: 3, ballInOver: 3, legalBallIndex: 15, runs: 4, batsman: 'Jos Buttler', nonStriker: 'Harry Brook', bowler: 'Adam Zampa', commentary: 'FOUR! Reverse-sweep splits the gap.' },
    { over: 3, ballInOver: 4, legalBallIndex: 16, runs: 0, isWicket: true, wicketType: 'caught', batsman: 'Jos Buttler', nonStriker: 'Harry Brook', bowler: 'Adam Zampa', commentary: 'WICKET! Crucial breakthrough as Buttler falls at long-on.' },
    { over: 3, ballInOver: 5, legalBallIndex: 17, runs: 4, batsman: 'Liam Livingstone', nonStriker: 'Harry Brook', bowler: 'Adam Zampa', commentary: 'FOUR! Drilled straight past the umpire.' },
    { over: 3, ballInOver: 6, legalBallIndex: 18, runs: 2, batsman: 'Liam Livingstone', nonStriker: 'Harry Brook', bowler: 'Adam Zampa', commentary: 'Australia hold on to win a thriller by 3 runs!' },
  ]);

  for (const b of [...inn1, ...inn2]) {
    await db.insertBall(b);
  }
}

export async function seedDatabase(db: Database): Promise<void> {
  const existingAdmin = await db.getUserByEmail(config.admin.email);
  if (!existingAdmin) {
    await db.createUser({
      id: crypto.randomUUID(),
      email: config.admin.email,
      name: config.admin.name,
      passwordHash: hashPassword(config.admin.password),
      role: 'admin',
      createdAt: new Date().toISOString(),
    });
    console.log(`[seed] Created admin user: ${config.admin.email}`);
  }

  const existingFan = await db.getUserByEmail(config.demoFan.email);
  if (!existingFan) {
    await db.createUser({
      id: crypto.randomUUID(),
      email: config.demoFan.email,
      name: config.demoFan.name,
      passwordHash: hashPassword(config.demoFan.password),
      role: 'fan',
      createdAt: new Date().toISOString(),
    });
    console.log(`[seed] Created demo fan user: ${config.demoFan.email}`);
  }

  await db.upsertMatch(DEMO_MATCH);
  await db.upsertMatch(SECONDARY_MATCH);
  await db.upsertMatch(AUS_ENG_MATCH);
  await db.upsertMatch(FINAL_MATCH);

  await seedIndEngBalls(db);
  await seedAusEngCompletedBalls(db);
}
