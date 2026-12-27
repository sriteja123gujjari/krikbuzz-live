'use client';

interface PlayerJerseyProps {
  playerName?: string;
  teamShort?: string;
  jerseyNumber?: number;
  size?: 'sm' | 'md' | 'lg';
  isActive?: boolean;
}

const HEAD_IMAGES: Record<string, string> = {
  'Axar Patel': '/images/head-axar.png',
  'Rohit Sharma': '/images/head-rohit.png',
  'Virat Kohli': '/images/head-virat.png',
  'Suryakumar Yadav': '/images/head-suryakumar.png',
  'Jasprit Bumrah': '/images/head-bumrah.png',
  'Travis Head': '/images/head-travis-head.png',
  'Pat Cummins': '/images/head-cummins.png',
};

interface HeadStyle {
  skin: string;
  hair: string;
  beard: 'full' | 'stubble' | 'mustache' | 'none';
  turban?: boolean;
  hairStyle: 'short' | 'spiky' | 'wavy' | 'fade' | 'buzz';
}

const PLAYER_STYLES: Record<string, HeadStyle> = {
  'Rohit Sharma': { skin: '#C99068', hair: '#18181B', beard: 'full', hairStyle: 'fade' },
  'Yashasvi Jaiswal': { skin: '#C88E65', hair: '#18181B', beard: 'none', hairStyle: 'wavy' },
  'Virat Kohli': { skin: '#D49E76', hair: '#1A1A1A', beard: 'full', hairStyle: 'spiky' },
  'Suryakumar Yadav': { skin: '#BC8159', hair: '#18181B', beard: 'full', hairStyle: 'fade' },
  'Rishabh Pant': { skin: '#D29B73', hair: '#18181B', beard: 'stubble', hairStyle: 'short' },
  'Hardik Pandya': { skin: '#BC835C', hair: '#18181B', beard: 'full', hairStyle: 'spiky' },
  'Ravindra Jadeja': { skin: '#C78E65', hair: '#1A1A1A', beard: 'full', hairStyle: 'wavy' },
  'Kuldeep Yadav': { skin: '#D09972', hair: '#18181B', beard: 'stubble', hairStyle: 'short' },
  'Jasprit Bumrah': { skin: '#C68D64', hair: '#18181B', beard: 'full', hairStyle: 'short' },
  'Arshdeep Singh': { skin: '#CE966E', hair: '#18181B', beard: 'full', hairStyle: 'short', turban: true },
  'Abhishek Sharma': { skin: '#D6A179', hair: '#18181B', beard: 'stubble', hairStyle: 'wavy' },
  'Sanju Samson': { skin: '#B57B54', hair: '#18181B', beard: 'full', hairStyle: 'fade' },
  'Tilak Varma': { skin: '#C58B62', hair: '#18181B', beard: 'stubble', hairStyle: 'fade' },
  'Travis Head': { skin: '#EBC2A4', hair: '#6B4423', beard: 'mustache', hairStyle: 'short' },
  'Mitchell Marsh': { skin: '#EAC0A1', hair: '#4A311D', beard: 'full', hairStyle: 'fade' },
  'Glenn Maxwell': { skin: '#ECC4A7', hair: '#5A3B22', beard: 'stubble', hairStyle: 'short' },
  'Josh Inglis': { skin: '#EDC5A8', hair: '#6A4728', beard: 'stubble', hairStyle: 'fade' },
  'Marcus Stoinis': { skin: '#E5B898', hair: '#3B2616', beard: 'full', hairStyle: 'wavy' },
  'Tim David': { skin: '#EAC1A3', hair: '#4B321E', beard: 'stubble', hairStyle: 'short' },
  'Pat Cummins': { skin: '#EBC2A4', hair: '#3A2617', beard: 'stubble', hairStyle: 'short' },
  'Mitchell Starc': { skin: '#EDC6A9', hair: '#5B3E26', beard: 'stubble', hairStyle: 'fade' },
  'Adam Zampa': { skin: '#EBC2A4', hair: '#5B3E26', beard: 'stubble', hairStyle: 'wavy' },
  'Josh Hazlewood': { skin: '#ECC3A6', hair: '#4E3520', beard: 'stubble', hairStyle: 'short' },
  'Phil Salt': { skin: '#EFC8AC', hair: '#6A4A2E', beard: 'stubble', hairStyle: 'buzz' },
  'Jos Buttler': { skin: '#EFC8AC', hair: '#6F4F32', beard: 'stubble', hairStyle: 'short' },
  'Harry Brook': { skin: '#F0CAB0', hair: '#7D5B3B', beard: 'none', hairStyle: 'wavy' },
  'Jofra Archer': { skin: '#7C4F32', hair: '#151515', beard: 'full', hairStyle: 'buzz' },
  'Adil Rashid': { skin: '#C78E65', hair: '#18181B', beard: 'full', hairStyle: 'short' },
  'Mark Wood': { skin: '#F0C9AE', hair: '#6F4F32', beard: 'stubble', hairStyle: 'short' },
};

function getFallbackStyle(name?: string, teamShort?: string): HeadStyle {
  if (name && PLAYER_STYLES[name]) return PLAYER_STYLES[name];
  const isSubcontinent = teamShort === 'IND';
  return {
    skin: isSubcontinent ? '#C99068' : '#EAC1A3',
    hair: isSubcontinent ? '#18181B' : '#4E3520',
    beard: 'stubble',
    hairStyle: 'fade',
  };
}

function getJerseySrc(teamShort?: string): string {
  switch ((teamShort || '').toUpperCase()) {
    case 'IND':
      return '/images/jersey-ind.png';
    case 'AUS':
      return '/images/jersey-aus.svg';
    case 'ENG':
      return '/images/jersey-eng.svg';
    default:
      return '/images/jersey-ind.png';
  }
}

function StylizedCricketerHead({ style, uid }: { style: HeadStyle; uid: string }) {
  const skinGrad = `skin-${uid}`;
  const hairGrad = `hair-${uid}`;
  return (
    <svg viewBox="0 0 100 112" className="h-full w-full drop-shadow-sm" aria-hidden="true">
      <defs>
        <radialGradient id={skinGrad} cx="46%" cy="38%" r="62%">
          <stop offset="0%" stopColor={style.skin} stopOpacity="1" />
          <stop offset="72%" stopColor={style.skin} stopOpacity="0.96" />
          <stop offset="100%" stopColor="#6B3F24" stopOpacity="0.95" />
        </radialGradient>
        <linearGradient id={hairGrad} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={style.hair} />
          <stop offset="100%" stopColor="#09090B" />
        </linearGradient>
      </defs>
      {/* Neck */}
      <path d="M35 72 L35 104 C35 112, 65 112, 65 104 L65 72 Z" fill={`url(#${skinGrad})`} />
      <path d="M35 72 Q50 90 65 72 L65 86 Q50 97 35 86 Z" fill="#000000" opacity="0.18" />
      {/* Ears */}
      <ellipse cx="22" cy="52" rx="6.2" ry="9.5" fill={style.skin} />
      <ellipse cx="22.8" cy="52" rx="3" ry="5.5" fill="#000000" opacity="0.12" />
      <ellipse cx="78" cy="52" rx="6.2" ry="9.5" fill={style.skin} />
      <ellipse cx="77.2" cy="52" rx="3" ry="5.5" fill="#000000" opacity="0.12" />
      {/* Face */}
      <path d="M24 38 C24 17, 76 17, 76 38 L74 60 C72 78, 60 88, 50 88 C40 88, 28 78, 26 60 Z" fill={`url(#${skinGrad})`} stroke="#5C341D" strokeOpacity="0.35" strokeWidth="1" />
      {/* Subtle cheek warmth */}
      <ellipse cx="34" cy="59" rx="6" ry="3.5" fill="#D97757" opacity="0.14" />
      <ellipse cx="66" cy="59" rx="6" ry="3.5" fill="#D97757" opacity="0.14" />
      {/* Forehead highlight */}
      <ellipse cx="50" cy="34" rx="14" ry="5.5" fill="#FFFFFF" opacity="0.12" />
      {/* Hair or Turban */}
      {style.turban ? (
        <path
          d="M17 42 C17 12, 83 12, 83 42 C72 34, 62 31, 50 31 C38 31, 28 34, 17 42 Z"
          fill="#111827"
          stroke="#030712"
          strokeWidth="1"
        />
      ) : (
        <>
          <path
            d={
              style.hairStyle === 'spiky'
                ? 'M22 44 C20 20, 32 10, 50 6 C68 10, 80 20, 78 44 C75 30, 68 24, 50 24 C32 24, 25 30, 22 44 Z'
                : style.hairStyle === 'wavy'
                  ? 'M22 46 C18 22, 32 10, 50 10 C68 10, 82 22, 78 46 C75 32, 65 26, 50 28 C35 26, 25 32, 22 46 Z'
                  : 'M22 44 C22 18, 36 11, 50 11 C64 11, 78 18, 78 44 C74 30, 66 25, 50 25 C34 25, 26 30, 22 44 Z'
            }
            fill={`url(#${hairGrad})`}
          />
          <path d="M36 17 Q50 12 64 18" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </>
      )}
      {/* Eyebrows */}
      <path d="M31.5 42.5 Q39 38 45.5 42" stroke={style.hair} strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M54.5 42 Q61 38 68.5 42.5" stroke={style.hair} strokeWidth="3" strokeLinecap="round" fill="none" />
      {/* Eyes with glint */}
      <ellipse cx="39" cy="49" rx="4.4" ry="2.9" fill="#FFFFFF" stroke="#2D1B12" strokeWidth="0.6" />
      <circle cx="39" cy="49" r="2.2" fill="#231812" />
      <circle cx="38.2" cy="48.2" r="0.7" fill="#FFFFFF" opacity="0.9" />
      <ellipse cx="61" cy="49" rx="4.4" ry="2.9" fill="#FFFFFF" stroke="#2D1B12" strokeWidth="0.6" />
      <circle cx="61" cy="49" r="2.2" fill="#231812" />
      <circle cx="60.2" cy="48.2" r="0.7" fill="#FFFFFF" opacity="0.9" />
      {/* Nose */}
      <path d="M50 46 L48 61 Q50 63.5 53 61" stroke="#5C341D" strokeOpacity="0.35" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <ellipse cx="49.5" cy="59.5" rx="1.2" ry="1.8" fill="#FFFFFF" opacity="0.18" />
      {/* Beard */}
      {style.beard === 'full' && (
        <path
          d="M25 56 C27 78, 39 89, 50 89 C61 89, 73 78, 75 56 L72 60 C70 72, 61 78, 50 78 C39 78, 30 72, 28 60 Z"
          fill={style.hair}
          opacity="0.9"
        />
      )}
      {style.beard === 'stubble' && (
        <path
          d="M26 58 C28 77, 40 87, 50 87 C60 87, 72 77, 74 58 L71 62 C68 72, 60 79, 50 79 C40 79, 32 72, 29 62 Z"
          fill={style.hair}
          opacity="0.28"
        />
      )}
      {/* Mustache */}
      {(style.beard === 'full' || style.beard === 'mustache') && (
        <path d="M38.5 68 Q50 62.5 61.5 68 Q55 71 50 69 Q45 71 38.5 68 Z" fill={style.hair} />
      )}
      {/* Smile */}
      <path d="M41.5 72 Q50 77.5 58.5 72" stroke="#8C4334" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function PlayerJersey({
  playerName,
  teamShort,
  jerseyNumber,
  size = 'md',
  isActive = false,
}: PlayerJerseyProps) {
  const jerseySrc = getJerseySrc(teamShort);
  const headPhoto = playerName ? HEAD_IMAGES[playerName] : undefined;
  const style = getFallbackStyle(playerName, teamShort);

  const dims =
    size === 'lg'
      ? { box: 'h-24 w-24', head: 'h-[62px] w-[62px] top-[6px]', jersey: 'h-[36px] w-[82%]' }
      : size === 'sm'
        ? { box: 'h-14 w-14', head: 'h-9 w-9 top-[2px]', jersey: 'h-[22px] w-[82%]' }
        : { box: 'h-[74px] w-[80px]', head: 'h-[50px] w-[50px] top-[4px]', jersey: 'h-[28px] w-[82%]' };

  return (
    <div
      className={`relative shrink-0 overflow-hidden select-none transition-transform duration-300 ${dims.box} ${
        isActive ? 'scale-[1.04]' : ''
      }`}
    >
      {/* Jersey shoulders scaled cleanly to match head proportions */}
      <img
        src={jerseySrc}
        alt={`${teamShort || 'Team'} jersey`}
        className={`absolute left-1/2 bottom-0 z-10 -translate-x-1/2 object-contain object-bottom ${dims.jersey}`}
      />

      {/* Head portrait seated cleanly behind V-neck collar */}
      <div className={`absolute left-1/2 z-0 -translate-x-1/2 ${dims.head}`}>
        {headPhoto ? (
          <img
            src={headPhoto}
            alt={playerName || 'Player'}
            className="h-full w-full object-contain object-bottom drop-shadow-sm"
          />
        ) : (
          <StylizedCricketerHead style={style} uid={(playerName || teamShort || 'p').toLowerCase().replace(/[^a-z0-9]/g, '')} />
        )}
      </div>

      {jerseyNumber && jerseyNumber > 0 ? (
        <span
          className="absolute right-1 bottom-0.5 z-20 rounded bg-black/75 px-1 py-px font-mono text-[8px] font-bold leading-none text-white"
          aria-hidden="true"
        >
          {jerseyNumber}
        </span>
      ) : null}
    </div>
  );
}
