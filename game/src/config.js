// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The pitch itself, inside the HUD bar at the top and the frame at the sides. */
export const PITCH = { x: 48, y: 96, width: 1184, height: 576 };
export const GOAL_MOUTH = 150;
export const GOAL_DEPTH = 26;

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match, in seconds of play. */
export const MATCH_SECONDS = 120;

export const TEAM_HOME = 0;
export const TEAM_AWAY = 1;

export const TEAMS = [
  { name: 'MERAH', short: 'MER', color: '#e5484d', dark: '#8f2327', trim: '#ffffff' },
  { name: 'BIRU', short: 'BIR', color: '#3b82f6', dark: '#1d4ed8', trim: '#ffffff' },
];

export const PLAYER = {
  radius: 14,
  speed: 265,
  sprint: 345,
  accel: 2400,
  tackleRadius: 34,
  stealCooldown: 1.4,
};

export const BALL = {
  radius: 9,
  friction: 0.55,
  maxSpeed: 1150,
  shootSpeed: 880,
  passSpeed: 700,
  dribbleOffset: 20,
};

export const PALETTE = {
  backdrop: '#0c1420',
  grassA: '#2f9e44',
  grassB: '#2b8f3d',
  line: '#f2f7f2',
  panel: '#101a2c',
  panelEdge: '#223349',
  text: '#f4f7fb',
  muted: '#9fb0c3',
  gold: '#f2c94c',
  ball: '#ffffff',
  shadow: 'rgba(0, 0, 0, 0.30)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'golazo-street-cup.best';
