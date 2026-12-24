import type { Ball, BatterStats, BowlerStats, MatchScorecard } from './types';

export interface PlayerBio {
  name: string;
  team: string;
  teamShort: string;
  role: string;
  battingStyle: string;
  bowlingStyle: string;
  jersey: number;
  accent: string;
}

export const PLAYER_DIRECTORY: Record<string, PlayerBio> = {
  // India
  'Rohit Sharma': { name: 'Rohit Sharma', team: 'India', teamShort: 'IND', role: 'Opening Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', jersey: 45, accent: '#1D4ED8' },
  'Yashasvi Jaiswal': { name: 'Yashasvi Jaiswal', team: 'India', teamShort: 'IND', role: 'Opening Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Leg-break', jersey: 64, accent: '#1D4ED8' },
  'Virat Kohli': { name: 'Virat Kohli', team: 'India', teamShort: 'IND', role: 'Top-order Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', jersey: 18, accent: '#1D4ED8' },
  'Suryakumar Yadav': { name: 'Suryakumar Yadav', team: 'India', teamShort: 'IND', role: 'Middle-order Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', jersey: 63, accent: '#1D4ED8' },
  'Rishabh Pant': { name: 'Rishabh Pant', team: 'India', teamShort: 'IND', role: 'Wicket-keeper Batter', battingStyle: 'Left-hand bat', bowlingStyle: '—', jersey: 17, accent: '#1D4ED8' },
  'Hardik Pandya': { name: 'Hardik Pandya', team: 'India', teamShort: 'IND', role: 'All-rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium', jersey: 33, accent: '#1D4ED8' },
  'Ravindra Jadeja': { name: 'Ravindra Jadeja', team: 'India', teamShort: 'IND', role: 'All-rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox', jersey: 8, accent: '#1D4ED8' },
  'Axar Patel': { name: 'Axar Patel', team: 'India', teamShort: 'IND', role: 'All-rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox', jersey: 20, accent: '#1D4ED8' },
  'Kuldeep Yadav': { name: 'Kuldeep Yadav', team: 'India', teamShort: 'IND', role: 'Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm wrist-spin', jersey: 23, accent: '#1D4ED8' },
  'Jasprit Bumrah': { name: 'Jasprit Bumrah', team: 'India', teamShort: 'IND', role: 'Fast Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', jersey: 93, accent: '#1D4ED8' },
  'Arshdeep Singh': { name: 'Arshdeep Singh', team: 'India', teamShort: 'IND', role: 'Fast Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm medium-fast', jersey: 2, accent: '#1D4ED8' },
  'Abhishek Sharma': { name: 'Abhishek Sharma', team: 'India', teamShort: 'IND', role: 'All-rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox', jersey: 4, accent: '#1D4ED8' },
  'Sanju Samson': { name: 'Sanju Samson', team: 'India', teamShort: 'IND', role: 'Wicket-keeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: '—', jersey: 9, accent: '#1D4ED8' },
  'Tilak Varma': { name: 'Tilak Varma', team: 'India', teamShort: 'IND', role: 'Middle-order Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak', jersey: 72, accent: '#1D4ED8' },
  'Rinku Singh': { name: 'Rinku Singh', team: 'India', teamShort: 'IND', role: 'Finisher', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak', jersey: 35, accent: '#1D4ED8' },
  'Varun Chakravarthy': { name: 'Varun Chakravarthy', team: 'India', teamShort: 'IND', role: 'Mystery Spinner', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg-break', jersey: 29, accent: '#1D4ED8' },
  'Ravi Bishnoi': { name: 'Ravi Bishnoi', team: 'India', teamShort: 'IND', role: 'Leg-spinner', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg-break', jersey: 56, accent: '#1D4ED8' },
  'Mohammed Shami': { name: 'Mohammed Shami', team: 'India', teamShort: 'IND', role: 'Fast Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', jersey: 11, accent: '#1D4ED8' },

  // Australia
  'Travis Head': { name: 'Travis Head', team: 'Australia', teamShort: 'AUS', role: 'Opening Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak', jersey: 62, accent: '#B45309' },
  'Mitchell Marsh': { name: 'Mitchell Marsh', team: 'Australia', teamShort: 'AUS', role: 'All-rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', jersey: 8, accent: '#B45309' },
  'Glenn Maxwell': { name: 'Glenn Maxwell', team: 'Australia', teamShort: 'AUS', role: 'All-rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', jersey: 32, accent: '#B45309' },
  'Josh Inglis': { name: 'Josh Inglis', team: 'Australia', teamShort: 'AUS', role: 'Wicket-keeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: '—', jersey: 48, accent: '#B45309' },
  'Marcus Stoinis': { name: 'Marcus Stoinis', team: 'Australia', teamShort: 'AUS', role: 'All-rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', jersey: 17, accent: '#B45309' },
  'Tim David': { name: 'Tim David', team: 'Australia', teamShort: 'AUS', role: 'Finisher', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', jersey: 85, accent: '#B45309' },
  'Matthew Wade': { name: 'Matthew Wade', team: 'Australia', teamShort: 'AUS', role: 'Wicket-keeper Batter', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium', jersey: 13, accent: '#B45309' },
  'Pat Cummins': { name: 'Pat Cummins', team: 'Australia', teamShort: 'AUS', role: 'Fast Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', jersey: 30, accent: '#B45309' },
  'Mitchell Starc': { name: 'Mitchell Starc', team: 'Australia', teamShort: 'AUS', role: 'Fast Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast', jersey: 56, accent: '#B45309' },
  'Adam Zampa': { name: 'Adam Zampa', team: 'Australia', teamShort: 'AUS', role: 'Leg-spinner', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg-break', jersey: 88, accent: '#B45309' },
  'Josh Hazlewood': { name: 'Josh Hazlewood', team: 'Australia', teamShort: 'AUS', role: 'Fast Bowler', battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast-medium', jersey: 38, accent: '#B45309' },
  'Nathan Ellis': { name: 'Nathan Ellis', team: 'Australia', teamShort: 'AUS', role: 'Fast Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium', jersey: 12, accent: '#B45309' },

  // England
  'Phil Salt': { name: 'Phil Salt', team: 'England', teamShort: 'ENG', role: 'Wicket-keeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', jersey: 61, accent: '#991B1B' },
  'Ben Duckett': { name: 'Ben Duckett', team: 'England', teamShort: 'ENG', role: 'Opening Batter', battingStyle: 'Left-hand bat', bowlingStyle: '—', jersey: 17, accent: '#991B1B' },
  'Jos Buttler': { name: 'Jos Buttler', team: 'England', teamShort: 'ENG', role: 'Wicket-keeper Batter', battingStyle: 'Right-hand bat', bowlingStyle: '—', jersey: 63, accent: '#991B1B' },
  'Harry Brook': { name: 'Harry Brook', team: 'England', teamShort: 'ENG', role: 'Middle-order Batter', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', jersey: 88, accent: '#991B1B' },
  'Liam Livingstone': { name: 'Liam Livingstone', team: 'England', teamShort: 'ENG', role: 'All-rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg-break', jersey: 23, accent: '#991B1B' },
  'Jacob Bethell': { name: 'Jacob Bethell', team: 'England', teamShort: 'ENG', role: 'All-rounder', battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox', jersey: 82, accent: '#991B1B' },
  'Jamie Overton': { name: 'Jamie Overton', team: 'England', teamShort: 'ENG', role: 'All-rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', jersey: 75, accent: '#991B1B' },
  'Brydon Carse': { name: 'Brydon Carse', team: 'England', teamShort: 'ENG', role: 'Fast Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', jersey: 92, accent: '#991B1B' },
  'Jofra Archer': { name: 'Jofra Archer', team: 'England', teamShort: 'ENG', role: 'Fast Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', jersey: 22, accent: '#991B1B' },
  'Adil Rashid': { name: 'Adil Rashid', team: 'England', teamShort: 'ENG', role: 'Leg-spinner', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg-break', jersey: 95, accent: '#991B1B' },
  'Mark Wood': { name: 'Mark Wood', team: 'England', teamShort: 'ENG', role: 'Fast Bowler', battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', jersey: 33, accent: '#991B1B' },
};

export function getPlayerBio(name: string): PlayerBio {
  return (
    PLAYER_DIRECTORY[name] || {
      name,
      team: 'Squad Player',
      teamShort: 'XI',
      role: 'Cricketer',
      battingStyle: 'Right-hand bat',
      bowlingStyle: '—',
      jersey: 0,
      accent: '#334155',
    }
  );
}

export function getTeamFlagUrl(teamShort?: string): string | null {
  switch ((teamShort || '').toUpperCase()) {
    case 'IND':
      return '/images/flag-ind.jpg';
    case 'AUS':
      return '/images/flag-aus.svg';
    case 'ENG':
      return '/images/flag-eng.jpg';
    default:
      return null;
  }
}

export interface PlayerLiveProfile {
  bio: PlayerBio;
  batting: BatterStats | null;
  bowling: BowlerStats | null;
  scoringMix: { dots: number; ones: number; twos: number; threes: number; fours: number; sixes: number };
  bowlingDots: number;
  bowlingExtras: number;
  bowlingWicketsList: Array<{ batter: string; type: string; overLabel: string }>;
  recentBalls: Ball[];
  batBoundaryPct: number;
  batDotPct: number;
}

export function computePlayerLiveProfile(
  playerName: string,
  scorecard: MatchScorecard | null,
  allBalls: Ball[]
): PlayerLiveProfile {
  const bio = getPlayerBio(playerName);
  const cycleBalls = scorecard
    ? allBalls.filter((b) => b.cycle === scorecard.cycle)
    : allBalls;

  let batting: BatterStats | null = null;
  let bowling: BowlerStats | null = null;

  if (scorecard) {
    for (const inn of scorecard.innings) {
      const b = inn.batters.find((x) => x.name === playerName);
      if (b) batting = b;
      const bw = inn.bowlers.find((x) => x.name === playerName);
      if (bw) bowling = bw;
    }
  }

  const faced = cycleBalls.filter((b) => b.batsman === playerName && b.extraType !== 'wide');
  const scoringMix = { dots: 0, ones: 0, twos: 0, threes: 0, fours: 0, sixes: 0 };
  for (const b of faced) {
    if (b.runs === 0) scoringMix.dots += 1;
    else if (b.runs === 1) scoringMix.ones += 1;
    else if (b.runs === 2) scoringMix.twos += 1;
    else if (b.runs === 3) scoringMix.threes += 1;
    else if (b.runs === 4) scoringMix.fours += 1;
    else if (b.runs === 6) scoringMix.sixes += 1;
  }

  const bowled = cycleBalls.filter((b) => b.bowler === playerName);
  const bowlingDots = bowled.filter((b) => b.isLegal && b.totalRuns === 0 && !b.isWicket).length;
  const bowlingExtras = bowled.filter((b) => b.extraType === 'wide' || b.extraType === 'noball').reduce((a, b) => a + b.extras, 0);
  const bowlingWicketsList = bowled
    .filter((b) => b.isWicket && b.wicketType !== 'run out')
    .map((b) => ({
      batter: b.dismissedPlayer || b.batsman,
      type: b.wicketType || 'out',
      overLabel: `${b.over - 1}.${b.ballInOver}`,
    }));

  const batBoundaryRuns = scoringMix.fours * 4 + scoringMix.sixes * 6;
  const batTotalRuns = batting?.runs || 0;
  const batBoundaryPct = batTotalRuns > 0 ? Math.round((batBoundaryRuns / batTotalRuns) * 100) : 0;
  const batDotPct = faced.length > 0 ? Math.round((scoringMix.dots / faced.length) * 100) : 0;

  const recentBalls = cycleBalls
    .filter((b) => b.batsman === playerName || b.bowler === playerName)
    .sort((a, b) => b.seq - a.seq)
    .slice(0, 12);

  return {
    bio,
    batting,
    bowling,
    scoringMix,
    bowlingDots,
    bowlingExtras,
    bowlingWicketsList,
    recentBalls,
    batBoundaryPct,
    batDotPct,
  };
}
