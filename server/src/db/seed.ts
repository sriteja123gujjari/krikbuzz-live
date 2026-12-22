import crypto from 'node:crypto';
import { config } from '../config.js';
import type { Database } from './index.js';
import { hashPassword } from '../middleware/auth.js';
import type { Match } from '../types.js';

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
    color: '#3B82F6',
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
    color: '#F59E0B',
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
  title: 'IND vs ENG · Practice T20',
  format: 'T20',
  venue: 'M. Chinnaswamy Stadium, Bengaluru',
  status: 'upcoming',
  maxOvers: 20,
  teamA: {
    name: 'India',
    shortName: 'IND',
    color: '#3B82F6',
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
    color: '#EF4444',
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
  createdAt: '2026-12-22T18:00:00.000Z',
  updatedAt: '2026-12-22T18:00:00.000Z',
};

export async function seedDatabase(db: Database): Promise<void> {
  // Seed admin account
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

  // Seed demo fan account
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

  // Seed matches
  await db.upsertMatch(DEMO_MATCH);
  await db.upsertMatch(SECONDARY_MATCH);
}
