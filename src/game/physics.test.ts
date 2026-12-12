import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PHYSICS_CONSTANTS,
  createSimulationState,
  getLevelTarget,
  stepJuggleSimulation,
} from './physics';

const idleInput = {
  left: { active: false, targetX: PHYSICS_CONSTANTS.LEFT_REST_X, targetY: PHYSICS_CONSTANTS.FOOT_REST_Y },
  right: { active: false, targetX: PHYSICS_CONSTANTS.RIGHT_REST_X, targetY: PHYSICS_CONSTANTS.FOOT_REST_Y },
};

test('level targets escalate smoothly from Level 1 = 1 kick', () => {
  assert.equal(getLevelTarget(1), 1);
  assert.equal(getLevelTarget(2), 3);
  assert.equal(getLevelTarget(3), 5);
  assert.equal(getLevelTarget(4), 8);
  assert.equal(getLevelTarget(5), 12);
  assert.ok(getLevelTarget(6) > getLevelTarget(5));
});

test('ball falls under gravity and triggers ground_hit when untouched', () => {
  const sim = createSimulationState('levels', 1);
  let sawGroundHit = false;
  for (let i = 0; i < 120; i++) {
    const events = stepJuggleSimulation(sim, idleInput, 1 / 60);
    if (events.some((e) => e.type === 'ground_hit')) {
      sawGroundHit = true;
      break;
    }
  }
  assert.equal(sawGroundHit, true);
  assert.equal(sim.runEnded, true);
  assert.equal(sim.ball.dropped, true);
});

test('moving a foot under a falling ball kicks it upward and clears Level 1', () => {
  const sim = createSimulationState('levels', 1);
  // Place ball falling toward right foot
  sim.ball.x = 0.42;
  sim.ball.y = 0.72;
  sim.ball.vy = -3.2;

  const kickInput = {
    left: idleInput.left,
    right: { active: true, targetX: 0.42, targetY: 0.85 },
  };

  let kicked = false;
  let cleared = false;
  for (let i = 0; i < 10; i++) {
    const events = stepJuggleSimulation(sim, kickInput, 1 / 60);
    if (events.some((e) => e.type === 'kick')) kicked = true;
    if (events.some((e) => e.type === 'level_clear')) cleared = true;
  }

  assert.equal(kicked, true);
  assert.equal(cleared, true);
  assert.equal(sim.kicks, 1);
  assert.equal(sim.levelCleared, true);
  assert.ok(sim.ball.vy > 3.5);
  assert.ok(sim.coinsEarnedThisRun > 0);
});

test('off-center foot contact steers ball laterally', () => {
  const sim = createSimulationState('endless', 1);
  sim.ball.x = 0.65;
  sim.ball.y = 0.75;
  sim.ball.vx = 0;
  sim.ball.vy = -2.5;

  // Foot strikes slightly to the left of ball center -> ball pops right (+vx)
  const input = {
    left: idleInput.left,
    right: { active: true, targetX: 0.42, targetY: 0.65 },
  };

  for (let i = 0; i < 10; i++) {
    stepJuggleSimulation(sim, input, 1 / 60);
    if (sim.kicks > 0) break;
  }

  assert.equal(sim.kicks, 1);
  assert.ok(sim.ball.vx > 0.5, `Expected positive lateral vx, got ${sim.ball.vx}`);
});

test('alternating left and right kicks trigger ALTERNATING trick', () => {
  const sim = createSimulationState('endless', 1);

  // First kick with right foot
  sim.ball.x = 0.42;
  sim.ball.y = 0.72;
  sim.ball.vy = -3.0;
  for (let i = 0; i < 12; i++) {
    stepJuggleSimulation(
      sim,
      { left: idleInput.left, right: { active: true, targetX: 0.42, targetY: 0.65 } },
      1 / 60,
    );
    if (sim.kicks === 1) break;
  }
  assert.equal(sim.kicks, 1);
  assert.equal(sim.lastKickFoot, 'right');

  // Second kick with left foot
  sim.ball.x = -0.42;
  sim.ball.y = 0.72;
  sim.ball.vy = -3.0;
  let trick: string | undefined;
  for (let i = 0; i < 12; i++) {
    const events = stepJuggleSimulation(
      sim,
      { left: { active: true, targetX: -0.42, targetY: 0.65 }, right: idleInput.right },
      1 / 60,
    );
    const kickEvt = events.find((e) => e.type === 'kick');
    if (kickEvt) {
      trick = kickEvt.trick;
      break;
    }
  }

  assert.equal(sim.kicks, 2);
  assert.equal(sim.lastKickFoot, 'left');
  assert.equal(sim.alternatingStreak, 2);
  assert.equal(trick, 'ALTERNATING');
});

test('title attract demo keeps the ball alive indefinitely without dropping', () => {
  const sim = createSimulationState('levels', 1);
  for (let i = 0; i < 600; i++) {
    stepJuggleSimulation(sim, idleInput, 1 / 60, { demoAutoJuggle: true });
  }
  assert.equal(sim.runEnded, false);
  assert.equal(sim.ball.dropped, false);
});
