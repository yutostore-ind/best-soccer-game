// The game's rules and state, with no drawing and no browser in it: two 5-a-side teams on a
// pitch, a ball with real momentum, tackles, shots, passes, a two-minute match clock and a
// full-time whistle. step() advances one fixed step and returns what happened as bit flags, so
// the caller can react without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns.
import { BALL, GOAL_DEPTH, GOAL_MOUTH, MATCH_SECONDS, PITCH, PLAYER, TEAM_AWAY, TEAM_HOME } from './config.js';

export const EVENT_KICK = 1;
export const EVENT_GOAL = 2;
export const EVENT_OVER = 4;
export const EVENT_SAVE = 8;

const KICKOFF_PAUSE = 0.9;
const GOAL_PAUSE = 2.0;
const CONTROL_SWITCH_EVERY = 0.4;
const SHOOT_RANGE = 460;
/** A tackle wins the ball this often; a failed tackle knocks it loose instead. */
const STEAL_CHANCE = 0.6;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Formation spots for one team: goalkeeper, two defenders, a midfielder, a striker. */
function formation(team) {
  const { x, y, width, height } = PITCH;
  const cy = y + height / 2;
  const left = team === TEAM_HOME;
  const sign = left ? 1 : -1;
  const gx = left ? x + 34 : x + width - 34;
  const at = (fx, fy) => ({ x: left ? x + width * fx : x + width * (1 - fx), y: cy + height * fy });
  return [
    { role: 'GK', num: 1, ...{ x: gx, y: cy } },
    { role: 'DF', num: 2, ...at(0.26, -0.26) },
    { role: 'DF', num: 3, ...at(0.26, 0.26) },
    { role: 'MF', num: 8, ...at(0.47, -0.05) },
    { role: 'FW', num: 9, ...at(0.62, 0.08) },
  ];
}

function goalCentre(team) {
  // The goal the team attacks: home attacks the right goal, away the left.
  const { x, y, width, height } = PITCH;
  return team === TEAM_HOME
    ? { x: x + width, y: y + height / 2 }
    : { x, y: y + height / 2 };
}

function ownGoalCentre(team) {
  const { x, y, width, height } = PITCH;
  return team === TEAM_HOME
    ? { x, y: y + height / 2 }
    : { x: x + width, y: y + height / 2 };
}

export function createWorld(random) {
  const players = [];
  for (const team of [TEAM_HOME, TEAM_AWAY]) {
    for (const spot of formation(team)) {
      players.push({
        team, role: spot.role, num: spot.num,
        x: spot.x, y: spot.y, vx: 0, vy: 0,
        homeX: spot.x, homeY: spot.y,
        faceX: team === TEAM_HOME ? 1 : -1, faceY: 0,
        stealTimer: 0, controlled: false,
      });
    }
  }
  const ball = { x: 0, y: 0, vx: 0, vy: 0, owner: -1 };
  const state = {
    players, ball,
    scoreHome: 0, scoreAway: 0,
    clock: MATCH_SECONDS,
    phase: 'kickoff',
    phaseTimer: KICKOFF_PAUSE,
    goalTeam: -1,
    kickoffTeam: TEAM_HOME,
    controlled: 4,
    switchTimer: 0,
    elapsed: 0,
    kicks: 0,
  };

  function reset(kickoffTeam) {
    state.kickoffTeam = kickoffTeam;
    for (const player of players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.stealTimer = 0;
      player.faceX = player.team === TEAM_HOME ? 1 : -1;
      player.faceY = 0;
      player.controlled = false;
    }
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = PITCH.y + PITCH.height / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.owner = players.findIndex((p) => p.team === kickoffTeam && p.role === 'FW');
    const taker = players[ball.owner];
    taker.x = ball.x - (kickoffTeam === TEAM_HOME ? 1 : -1) * (PLAYER.radius + BALL.dribbleOffset);
    taker.y = ball.y;
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.clock = MATCH_SECONDS;
    state.phase = 'kickoff';
    state.phaseTimer = KICKOFF_PAUSE;
    state.goalTeam = -1;
    state.elapsed = 0;
    state.kicks = 0;
    pickControlled();
  }

  /** The home outfield player nearest the ball wears the ring. */
  function pickControlled() {
    let best = -1;
    let bestDist = Infinity;
    for (let index = 0; index < players.length; index += 1) {
      const player = players[index];
      if (player.team !== TEAM_HOME || player.role === 'GK') continue;
      const d = dist(player.x, player.y, ball.x, ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = index;
      }
    }
    for (const player of players) player.controlled = false;
    state.controlled = best;
    if (best >= 0) players[best].controlled = true;
  }

  function movePlayer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const len = Math.hypot(dx, dy);
    const wantX = len > 4 ? (dx / len) * speed : 0;
    const wantY = len > 4 ? (dy / len) * speed : 0;
    player.vx += clamp(wantX - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    player.vy += clamp(wantY - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    player.x = clamp(player.x + player.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
    player.y = clamp(player.y + player.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
    if (Math.hypot(player.vx, player.vy) > 20) {
      player.faceX = player.vx / Math.hypot(player.vx, player.vy);
      player.faceY = player.vy / Math.hypot(player.vx, player.vy);
    }
  }

  function drivePlayer(player, vx, vy, dt) {
    player.vx += clamp(vx - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    player.vy += clamp(vy - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    player.x = clamp(player.x + player.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
    player.y = clamp(player.y + player.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
    if (Math.hypot(player.vx, player.vy) > 20) {
      player.faceX = player.vx / Math.hypot(player.vx, player.vy);
      player.faceY = player.vy / Math.hypot(player.vx, player.vy);
    }
  }

  /** Where a player should stand when nobody tells it otherwise: its spot, shifted toward the ball. */
  function holdingSpot(player) {
    const pull = 0.22;
    const tx = player.homeX + (ball.x - player.homeX) * pull;
    const ty = player.homeY + (ball.y - player.homeY) * pull;
    return { x: tx, y: ty };
  }

  /** The closest outfield player of a team to the ball. */
  function nearestOutfield(team) {
    let best = -1;
    let bestDist = Infinity;
    for (let index = 0; index < players.length; index += 1) {
      const player = players[index];
      if (player.team !== team || player.role === 'GK') continue;
      const d = dist(player.x, player.y, ball.x, ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = index;
      }
    }
    return best;
  }

  function goalkeeperTarget(player) {
    const goal = ownGoalCentre(player.team);
    const mouthTop = PITCH.y + (PITCH.height - GOAL_MOUTH) / 2;
    const mouthBottom = mouthTop + GOAL_MOUTH;
    const inward = player.team === TEAM_HOME ? 1 : -1;
    const rush = dist(ball.x, ball.y, goal.x, goal.y) < 190 ? 46 : 22;
    return {
      x: goal.x + inward * rush,
      y: clamp(ball.y, mouthTop + 20, mouthBottom - 20),
    };
  }

  function think(player, dt) {
    if (player.stealTimer > 0) player.stealTimer -= dt;
    if (player.role === 'GK') {
      // A goalkeeper who just caught the ball plays it out to a teammate at once,
      // instead of standing on it while the match waits.
      if (ball.owner === players.indexOf(player)) {
        passBall(player);
        return;
      }
      const target = goalkeeperTarget(player);
      movePlayer(player, target.x, target.y, PLAYER.speed * 0.95, dt);
      return;
    }
    if (ball.owner === players.indexOf(player)) {
      // I have the ball: dribble straight at the goal I attack. Standing on it at my
      // support spot while everyone waits is how a match freezes.
      const goal = goalCentre(player.team);
      movePlayer(player, goal.x, goal.y, PLAYER.speed, dt);
      return;
    }
    const owner = ball.owner >= 0 ? players[ball.owner] : null;
    const myTeamHasBall = owner !== null && owner.team === player.team;
    const ballFree = owner === null;
    const chaseIndex = ballFree || !myTeamHasBall ? nearestOutfield(player.team) : -1;
    if (players.indexOf(player) === chaseIndex) {
      // Chase the ball; a defender close to the carrier wins it back. The chase is a
      // touch slower than a sprint, so a carrier who breaks away stays away.
      movePlayer(player, ball.x, ball.y, PLAYER.speed * 0.94, dt);
      return;
    }
    if (myTeamHasBall) {
      // Support the carrier: spread out ahead of the ball.
      const ahead = player.team === TEAM_HOME ? 1 : -1;
      const spot = holdingSpot(player);
      movePlayer(player, spot.x + ahead * 90, spot.y, PLAYER.speed * 0.85, dt);
      return;
    }
    const spot = holdingSpot(player);
    movePlayer(player, spot.x, spot.y, PLAYER.speed * 0.85, dt);
  }

  /** The autopilot's control for the home player: chase, dribble upfield, shoot in range. */
  function autopilotControl() {
    const player = players[state.controlled];
    if (!player) return { x: 0, y: 0, sprint: false, shoot: false, pass: false, aim: null };
    const goal = goalCentre(TEAM_HOME);
    const goalDist = dist(player.x, player.y, goal.x, goal.y);
    if (ball.owner === state.controlled) {
      const nearestFoe = nearestOutfield(TEAM_AWAY);
      const foe = nearestFoe >= 0 ? players[nearestFoe] : null;
      const pressured = foe !== null && dist(foe.x, foe.y, player.x, player.y) < 70;
      // In range, shoot even under pressure — the away AI does exactly this, and a
      // carrier who keeps passing instead of shooting never scores.
      if (goalDist < SHOOT_RANGE * 0.9) {
        const corner = (random() < 0.5 ? -1 : 1) * (GOAL_MOUTH / 2 - 22);
        return { x: 0, y: 0, sprint: false, shoot: true, pass: false, aim: { x: goal.x, y: goal.y + corner } };
      }
      if (pressured) {
        return { x: 0, y: 0, sprint: false, shoot: false, pass: true, aim: null };
      }
      const dx = goal.x - player.x;
      const dy = goal.y - player.y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: dx / len, y: dy / len, sprint: goalDist > 200, shoot: false, pass: false, aim: null };
    }
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len, sprint: len > 220, shoot: false, pass: false, aim: null };
  }

  function shootBall(player, aim) {
    const goal = goalCentre(player.team);
    // No aim given: pick a corner, away from the goalkeeper standing central.
    // Human-sized error: a share of shots sail wide or clip the post instead of finding the net.
    const corner = (random() < 0.5 ? -1 : 1) * (GOAL_MOUTH / 2 - 22) + (random() - 0.5) * 60;
    const target = aim ?? { x: goal.x, y: goal.y + corner };
    const dx = target.x - ball.x;
    const dy = target.y - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * BALL.shootSpeed;
    ball.vy = (dy / len) * BALL.shootSpeed;
    ball.owner = -1;
    state.kicks += 1;
  }

  function passBall(player) {
    let best = -1;
    let bestScore = -Infinity;
    for (let index = 0; index < players.length; index += 1) {
      const mate = players[index];
      if (mate.team !== player.team || index === players.indexOf(player) || mate.role === 'GK') continue;
      const forward = player.team === TEAM_HOME ? mate.x - player.x : player.x - mate.x;
      const d = dist(mate.x, mate.y, player.x, player.y);
      const score = forward * 1.4 - d * 0.4 + random() * 30;
      if (score > bestScore) {
        bestScore = score;
        best = index;
      }
    }
    if (best < 0) {
      shootBall(player, null);
      return;
    }
    const mate = players[best];
    const dx = mate.x - ball.x;
    const dy = mate.y - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * BALL.passSpeed;
    ball.vy = (dy / len) * BALL.passSpeed;
    ball.owner = -1;
    state.kicks += 1;
  }

  function kickoff(team) {
    for (const player of players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.faceX = player.team === TEAM_HOME ? 1 : -1;
      player.faceY = 0;
    }
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = PITCH.y + PITCH.height / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.owner = players.findIndex((p) => p.team === team && p.role === 'FW');
    const taker = players[ball.owner];
    taker.x = ball.x - (team === TEAM_HOME ? 1 : -1) * (PLAYER.radius + BALL.dribbleOffset);
    taker.y = ball.y;
    state.kickoffTeam = team;
    state.phase = 'kickoff';
    state.phaseTimer = KICKOFF_PAUSE;
    state.goalTeam = -1;
    pickControlled();
  }

  /**
   * One fixed step. `control` is the human input {x, y, sprint, shoot, pass, aim} for the
   * controlled home player; with `auto` set the autopilot drives that player instead. With
   * `attract` set (the title screen's backdrop) the clock never runs down and a goal just
   * restarts from kickoff without changing the score. Returns EVENT_* flags.
   */
  function step(dt, control, auto, attract = false) {
    let events = 0;
    state.elapsed += dt;
    if (state.phase === 'over') return events;

    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) kickoff(state.goalTeam === TEAM_HOME ? TEAM_AWAY : TEAM_HOME);
      return events;
    }
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = 'play';
      for (const player of players) {
        if (player.role === 'GK') continue;
        const spot = holdingSpot(player);
        movePlayer(player, spot.x, spot.y, PLAYER.speed * 0.5, dt);
      }
      return events;
    }

    if (!attract) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'over';
        return events | EVENT_OVER;
      }
    }

    state.switchTimer -= dt;
    if (state.switchTimer <= 0) {
      pickControlled();
      state.switchTimer = CONTROL_SWITCH_EVERY;
    }

    const input = auto ? autopilotControl() : control;
    const me = players[state.controlled];

    // The controlled player answers the input; everyone else thinks for itself.
    for (let index = 0; index < players.length; index += 1) {
      const player = players[index];
      if (index === state.controlled) continue;
      think(player, dt);
    }
    if (me) {
      const speed = input.sprint ? PLAYER.sprint : PLAYER.speed;
      drivePlayer(me, input.x * speed, input.y * speed, dt);
      if (input.shoot && ball.owner === state.controlled) {
        shootBall(me, input.aim);
        events |= EVENT_KICK;
      } else if (input.pass && ball.owner === state.controlled) {
        passBall(me);
        events |= EVENT_KICK;
      }
    }

    // Away team shoots when it owns the ball inside range.
    const awayCarrier = ball.owner >= 0 && players[ball.owner].team === TEAM_AWAY ? players[ball.owner] : null;
    if (awayCarrier !== null) {
      const goal = goalCentre(TEAM_AWAY);
      if (dist(awayCarrier.x, awayCarrier.y, goal.x, goal.y) < SHOOT_RANGE * 0.9) {
        const corner = (random() < 0.5 ? -1 : 1) * (GOAL_MOUTH / 2 - 22);
        shootBall(awayCarrier, { x: goal.x, y: goal.y + corner });
        events |= EVENT_KICK;
      }
    }

    // The ball: carried, or free with friction and bounces.
    if (ball.owner >= 0) {
      const owner = players[ball.owner];
      const fx = owner.faceX;
      const fy = owner.faceY;
      ball.x = owner.x + fx * (PLAYER.radius + BALL.dribbleOffset - 6);
      ball.y = owner.y + fy * (PLAYER.radius + BALL.dribbleOffset - 6);
      ball.vx = 0;
      ball.vy = 0;
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      const damp = Math.exp(-BALL.friction * dt);
      ball.vx *= damp;
      ball.vy *= damp;
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > BALL.maxSpeed) {
        ball.vx = (ball.vx / speed) * BALL.maxSpeed;
        ball.vy = (ball.vy / speed) * BALL.maxSpeed;
      }
      const top = PITCH.y + BALL.radius;
      const bottom = PITCH.y + PITCH.height - BALL.radius;
      if (ball.y < top) {
        ball.y = top;
        ball.vy = Math.abs(ball.vy) * 0.7;
      } else if (ball.y > bottom) {
        ball.y = bottom;
        ball.vy = -Math.abs(ball.vy) * 0.7;
      }
      const mouthTop = PITCH.y + (PITCH.height - GOAL_MOUTH) / 2;
      const mouthBottom = mouthTop + GOAL_MOUTH;
      const inMouth = ball.y > mouthTop && ball.y < mouthBottom;
      const leftLine = PITCH.x - GOAL_DEPTH;
      const rightLine = PITCH.x + PITCH.width + GOAL_DEPTH;
      if (ball.x < PITCH.x - BALL.radius && !inMouth) {
        ball.x = PITCH.x - BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.7;
      } else if (ball.x > PITCH.x + PITCH.width + BALL.radius && !inMouth) {
        ball.x = PITCH.x + PITCH.width + BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.7;
      }
      // A goal: the ball crossed a goal line inside the mouth.
      if (ball.x <= leftLine || ball.x >= rightLine) {
        if (attract) {
          kickoff(ball.x <= leftLine ? TEAM_HOME : TEAM_AWAY);
          return events;
        }
        if (ball.x <= leftLine) state.scoreAway += 1;
        else state.scoreHome += 1;
        state.goalTeam = ball.x <= leftLine ? TEAM_AWAY : TEAM_HOME;
        state.phase = 'goal';
        state.phaseTimer = GOAL_PAUSE;
        return events | EVENT_GOAL;
      }
      // A loose ball is won by the first player who reaches it; a goalkeeper's catch is a save.
      // A hard shot beats a goalkeeper who is not right on it: only a near-perfect position
      // stops a ball travelling fast, so corner shots can score.
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      for (let index = 0; index < players.length; index += 1) {
        const player = players[index];
        if (player.stealTimer > 0) continue;
        const reach = player.role === 'GK' && ballSpeed > 650 ? 34 : PLAYER.radius + BALL.radius + 2;
        if (dist(player.x, player.y, ball.x, ball.y) < reach) {
          ball.owner = index;
          if (player.role === 'GK') events |= EVENT_SAVE;
          break;
        }
      }
    }

    // Tackles: a defender close to the carrier usually wins the ball; a failed tackle
    // knocks it loose instead, so play stays open. Either way both rest a moment.
    if (ball.owner >= 0) {
      const owner = players[ball.owner];
      for (let index = 0; index < players.length; index += 1) {
        const player = players[index];
        if (player.team === owner.team || player.stealTimer > 0) continue;
        if (dist(player.x, player.y, owner.x, owner.y) < PLAYER.tackleRadius) {
          if (random() < STEAL_CHANCE) {
            ball.owner = index;
          } else {
            const angle = random() * Math.PI * 2;
            ball.x = owner.x + Math.cos(angle) * 30;
            ball.y = owner.y + Math.sin(angle) * 30;
            ball.vx = Math.cos(angle) * 320;
            ball.vy = Math.sin(angle) * 320;
            ball.owner = -1;
          }
          player.stealTimer = PLAYER.stealCooldown;
          owner.stealTimer = PLAYER.stealCooldown;
          break;
        }
      }
    }
    return events;
  }

  reset(TEAM_HOME);
  return { state, reset, step, kickoff, pickControlled };
}
