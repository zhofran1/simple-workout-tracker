import test from 'node:test';
import assert from 'node:assert/strict';
import { profileGoalSchema } from './validation';

const profileInput = {
  displayName: 'Atlet',
  gender: 'non_binary',
  age: '30',
  currentWeightKg: '70',
  currentHeightCm: '175',
  targetWeightKg: '',
  targetHeightCm: '',
  targetDurationWeeks: '',
  trackingStartDate: '2026-12-14',
};

test('profile validation saves the selected gender and treats blank gender as optional', () => {
  assert.equal(profileGoalSchema.parse(profileInput).gender, 'non_binary');
  assert.equal(profileGoalSchema.parse({ ...profileInput, gender: '' }).gender, null);
});

test('profile validation rejects unsupported gender values', () => {
  assert.equal(
    profileGoalSchema.safeParse({ ...profileInput, gender: 'unsupported' }).success,
    false
  );
});
