// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by the same autopilot that drives the
// home team, so the frame is what a short game really looks like and the same seed always gives
// the same frame. The goal scene keeps playing until Merah scores (a forced finish only if the
// autopilot never finds the net in ninety simulated seconds); the end scene plays, then the
// clock is wound to its last seconds so the frame shows full time.
import { STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 22;
const END_PLAY_SECONDS = 14;
const GOAL_LIMIT_SECONDS = 90;
const SAMPLE = STEP;

function idleControl() {
  return { x: 0, y: 0, sprint: false, shoot: false, pass: false, aim: null };
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and return
 * the screen to draw over it and the best scoreline to show.
 */
export function stageShot(name, world) {
  world.reset(0);
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / SAMPLE; index += 1) world.step(SAMPLE, idleControl(), true, true);
    return { screen: SCREEN_TITLE, best: '' };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / SAMPLE; index += 1) {
      if (world.step(SAMPLE, idleControl(), true) & EVENT_GOAL) break;
    }
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'goal') {
    let scored = false;
    for (let index = 0; index < GOAL_LIMIT_SECONDS / SAMPLE; index += 1) {
      const events = world.step(SAMPLE, idleControl(), true);
      if (events & EVENT_GOAL) {
        scored = world.state.goalTeam === 0;
        if (scored) break;
        // Biru scored instead: restart from kickoff and try again while time is left.
        world.kickoff(0);
      }
      if (events & EVENT_OVER) break;
    }
    if (!scored) {
      // The autopilot never found the net: stage the moment from the real state instead.
      const state = world.state;
      state.scoreHome = 1;
      state.scoreAway = 0;
      state.goalTeam = 0;
      state.phase = 'goal';
      state.phaseTimer = 1.6;
      state.ball.x = 48 + 1184 + 12;
      state.ball.y = 96 + 576 / 2;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.ball.owner = -1;
    }
    return { screen: SCREEN_PLAY, best: '' };
  }
  // end: play a stretch, then wind the clock to its last seconds with Merah ahead.
  for (let index = 0; index < END_PLAY_SECONDS / SAMPLE; index += 1) {
    if (world.step(SAMPLE, idleControl(), true) & EVENT_OVER) break;
  }
  const state = world.state;
  if (state.phase !== 'over') {
    state.scoreHome = Math.max(state.scoreHome, 2);
    state.scoreAway = Math.max(state.scoreAway, 1);
    state.clock = 1.2;
    for (let index = 0; index < 3 / SAMPLE; index += 1) {
      if (world.step(SAMPLE, idleControl(), true) & EVENT_OVER) break;
    }
  }
  const line = `${state.scoreHome}-${state.scoreAway}`;
  return { screen: SCREEN_OVER, best: line };
}
