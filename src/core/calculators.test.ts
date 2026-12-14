import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBMI,
  calculateEffectiveExerciseLoad,
  calculateSessionVolume,
  calculateSetVolume,
  formatDurationHuman,
  formatDurationSeconds,
} from './calculators';

test('calculateBMI computes adult categories accurately', () => {
  const normal = calculateBMI(70, 175, 25);
  assert.equal(normal.bmi, 22.9);
  assert.equal(normal.category, 'Berat Badan Normal');
  assert.equal(normal.isAdultClassificationApplied, true);

  const under = calculateBMI(50, 175, 22);
  assert.equal(under.bmi, 16.3);
  assert.equal(under.category, 'Berat Badan Kurang');

  const over = calculateBMI(85, 175, 30);
  assert.equal(over.bmi, 27.8);
  assert.equal(over.category, 'Berat Badan Berlebih');
});

test('calculateBMI withholds adult classification for users under 18', () => {
  const teen = calculateBMI(53.3, 170, 15, 'female');
  assert.equal(teen.bmi, 18.4);
  assert.equal(teen.isAdultClassificationApplied, false);
  assert.equal(teen.category, 'Usia di bawah 18 tahun');
  assert.match(teen.note, /kurva pertumbuhan/);
});

test('calculateBMI classifies using the unrounded value and does not vary by gender', () => {
  const justOverBoundary = calculateBMI(76.6, 175, 30, 'female');
  const sameInputs = calculateBMI(76.6, 175, 30, 'male');
  assert.equal(justOverBoundary.bmi, 25);
  assert.equal(justOverBoundary.category, 'Berat Badan Berlebih');
  assert.deepEqual(sameInputs, justOverBoundary);
});

test('calculateBMI rejects non-positive inputs', () => {
  assert.throws(() => calculateBMI(0, 170, 25));
  assert.throws(() => calculateBMI(70, -10, 25));
  assert.throws(() => calculateBMI(70, 170, Number.NaN));
});

test('effective bodyweight load adds profile weight and external load, while external mode stays unchanged', () => {
  assert.equal(calculateEffectiveExerciseLoad('bodyweight', 5, 70), 75);
  assert.equal(calculateEffectiveExerciseLoad('bodyweight', 0, 70), 70);
  assert.equal(calculateEffectiveExerciseLoad('bodyweight', 5, null), 5);
  assert.equal(calculateEffectiveExerciseLoad('external', 25, 70), 25);
});

test('training volume and duration formatting are accurate', () => {
  assert.equal(calculateSetVolume(10, 60), 600);
  assert.equal(
    calculateSessionVolume([
      { reps: 10, weightKg: 50, completed: true },
      { reps: 10, weightKg: 50, completed: false },
      { reps: 8, weightKg: 55, completed: true },
    ]),
    940
  );
  assert.equal(formatDurationSeconds(3665), '1:01:05');
  assert.equal(formatDurationHuman(1), '1 detik');
  assert.equal(formatDurationHuman(2400), '40 menit');
});
