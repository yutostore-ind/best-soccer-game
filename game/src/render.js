// Everything the eye sees, and nothing else: the pitch, the two teams, the ball, the
// scoreboard and the clock, and the four screens (title, play, paused, full time). The
// renderer never reads input and never changes the world; it paints the state it is given.
import { BALL, FIELD, FONT, GOAL_DEPTH, GOAL_MOUTH, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');

  function drawPitch() {
    const { x, y, width, height } = PITCH;
    // Mowing stripes.
    const stripes = 12;
    for (let index = 0; index < stripes; index += 1) {
      ctx.fillStyle = index % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(x + (width / stripes) * index, y, width / stripes + 1, height);
    }
    // Frame and lines.
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, width, height);
    ctx.beginPath();
    ctx.moveTo(x + width / 2, y);
    ctx.lineTo(x + width / 2, y + height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and goal areas, both ends.
    for (const side of [0, 1]) {
      const boxW = 150;
      const boxH = 300;
      const areaW = 64;
      const areaH = 180;
      const bx = side === 0 ? x : x + width - boxW;
      const ax = side === 0 ? x : x + width - areaW;
      ctx.strokeRect(bx, y + (height - boxH) / 2, boxW, boxH);
      ctx.strokeRect(ax, y + (height - areaH) / 2, areaW, areaH);
      ctx.beginPath();
      ctx.arc(side === 0 ? x + boxW : x + width - boxW, y + height / 2, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs.
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI / 2);
    ctx.arc(x + width, y, 18, Math.PI / 2, Math.PI);
    ctx.arc(x + width, y + height, 18, Math.PI, Math.PI * 1.5);
    ctx.arc(x, y + height, 18, Math.PI * 1.5, Math.PI * 2);
    ctx.stroke();
    // Goals: white posts and a net behind each line.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x - GOAL_DEPTH : x + width;
      const mouthTop = y + (height - GOAL_MOUTH) / 2;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.fillRect(gx, mouthTop, GOAL_DEPTH, GOAL_MOUTH);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx + (side === 0 ? GOAL_DEPTH : 0), mouthTop);
      ctx.lineTo(gx, mouthTop);
      ctx.lineTo(gx, mouthTop + GOAL_MOUTH);
      ctx.lineTo(gx + (side === 0 ? GOAL_DEPTH : 0), mouthTop + GOAL_MOUTH);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx, mouthTop + (GOAL_MOUTH / 5) * i);
        ctx.lineTo(gx + (side === 0 ? GOAL_DEPTH : 0), mouthTop + (GOAL_MOUTH / 5) * i);
        ctx.stroke();
      }
    }
  }

  function drawPlayer(player) {
    const team = TEAMS[player.team];
    // Shadow, then the shirt, then the number.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(player.x + 3, player.y + PLAYER.radius - 2, PLAYER.radius, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    if (player.controlled) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER.radius - 16);
      ctx.lineTo(player.x - 7, player.y - PLAYER.radius - 6);
      ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = team.trim;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.num), player.x, player.y + 1);
  }

  function drawBall(ball) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x + 3, ball.y + 4, BALL.radius + 1, (BALL.radius + 1) * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9aa5b1';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state) {
    const home = TEAMS[0];
    const away = TEAMS[1];
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 72);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 72);
    ctx.lineTo(FIELD.width, 72);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = home.color;
    ctx.fillText(home.name, 300, 28);
    ctx.fillStyle = away.color;
    ctx.fillText(away.name, FIELD.width - 300, 28);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${state.scoreHome}  -  ${state.scoreAway}`, FIELD.width / 2, 28);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(clockText(state.clock), FIELD.width / 2, 58);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('GOLAZO • STREET CUP', 110, 58);
    ctx.textAlign = 'right';
    ctx.fillText(state.phase === 'over' ? 'FULL TIME' : '2 MENIT', FIELD.width - 110, 58);
  }

  function banner(text, sub) {
    ctx.fillStyle = 'rgba(12, 20, 32, 0.55)';
    ctx.fillRect(0, FIELD.height / 2 - 90, FIELD.width, 180);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillText(text, FIELD.width / 2, FIELD.height / 2 - 22);
    if (sub) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `26px ${FONT}`;
      ctx.fillText(sub, FIELD.width / 2, FIELD.height / 2 + 52);
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(12, 20, 32, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 110px ${FONT}`;
    ctx.fillText('GOLAZO', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText('STREET CUP  •  5 lawan 5  •  2 menit', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `22px ${FONT}`;
    ctx.fillText('Merah lawan Biru. Bawa bola, tembak ke gawang lawan, dan menangkan pertandingan.', FIELD.width / 2, 392);
    ctx.fillText('WASD / Panah: gerak  •  Spasi: tembak  •  X: oper  •  Shift: lari  •  P: jeda', FIELD.width / 2, 428);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('Tekan SPASI atau klik untuk mulai', FIELD.width / 2, 500);
    if (best) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `20px ${FONT}`;
      ctx.fillText(`Hasil terbaik: ${best}`, FIELD.width / 2, 548);
    }
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(12, 20, 32, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText('FULL TIME', FIELD.width / 2, 240);
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(`${TEAMS[0].name} ${state.scoreHome}  -  ${state.scoreAway} ${TEAMS[1].name}`, FIELD.width / 2, 340);
    const result =
      state.scoreHome > state.scoreAway ? 'MERAH MENANG!' : state.scoreHome < state.scoreAway ? 'BIRU MENANG!' : 'HASIL SERI!';
    ctx.fillStyle = state.scoreHome >= state.scoreAway ? PALETTE.gold : PALETTE.muted;
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText(result, FIELD.width / 2, 420);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `24px ${FONT}`;
    ctx.fillText('Tekan SPASI atau klik untuk main lagi', FIELD.width / 2, 500);
    if (best) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `20px ${FONT}`;
      ctx.fillText(`Hasil terbaik: ${best}`, FIELD.width / 2, 548);
    }
  }

  function draw(state, screen, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPitch();
    // Depth order: players further down the pitch paint last.
    const order = [...state.players].sort((a, b) => a.y - b.y);
    for (const player of order) drawPlayer(player);
    drawBall(state.ball);
    drawScoreboard(state);
    if (state.phase === 'goal') {
      const scorer = state.goalTeam === 0 ? TEAMS[0].name : TEAMS[1].name;
      banner('GOOOL!', `${scorer} cetak gol  •  ${state.scoreHome} - ${state.scoreAway}`);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) banner('JEDA', 'Tekan P atau Spasi untuk lanjut');
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, clockText };
}
