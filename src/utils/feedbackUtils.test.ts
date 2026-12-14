import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FEEDBACK_DESCRIPTION_MAX,
  FEEDBACK_SUBJECT_MAX,
  getFeedbackCategoryLabel,
  getFeedbackStatusLabel,
  isFeedbackCategory,
  isFeedbackStatus,
  sanitizeFeedbackPagePath,
  validateFeedbackInput,
} from './feedbackUtils';

test('sanitizeFeedbackPagePath strips query params, fragments, origins, and traversal segments', () => {
  assert.equal(sanitizeFeedbackPagePath('/galleries?token=secret_123&foo=bar#section'), '/galleries');
  assert.equal(
    sanitizeFeedbackPagePath('https://piclaya.com/editor/gal_123?resumePublish=1#top'),
    '/editor/gal_123',
  );
  assert.equal(sanitizeFeedbackPagePath('///settings//..//account\n\r'), '/settings/account');
  assert.equal(sanitizeFeedbackPagePath('dashboard'), '/dashboard');
  assert.equal(sanitizeFeedbackPagePath(''), '/dashboard');
  assert.equal(sanitizeFeedbackPagePath(null), '/dashboard');
  assert.equal(sanitizeFeedbackPagePath(undefined), '/dashboard');

  const longPath = `/${'a'.repeat(220)}`;
  assert.equal(sanitizeFeedbackPagePath(longPath).length, 160);
});

test('validateFeedbackInput validates category, subject, and description cleanly', () => {
  assert.equal(
    validateFeedbackInput({ category: 'invalid', subject: 'Bug report', description: 'Something happened here.' }).ok,
    false,
  );
  assert.equal(
    validateFeedbackInput({ category: 'bug', subject: 'Hi', description: 'Something happened here.' }).ok,
    false,
  );
  assert.equal(
    validateFeedbackInput({
      category: 'bug',
      subject: 'x'.repeat(FEEDBACK_SUBJECT_MAX + 1),
      description: 'Detailed bug description.',
    }).ok,
    false,
  );
  assert.equal(
    validateFeedbackInput({ category: 'feature', subject: 'Dark mode', description: 'Too short' }).ok,
    false,
  );
  assert.equal(
    validateFeedbackInput({
      category: 'feedback',
      subject: 'Great flow',
      description: 'a'.repeat(FEEDBACK_DESCRIPTION_MAX + 1),
    }).ok,
    false,
  );

  const valid = validateFeedbackInput({
    category: 'bug',
    subject: '  Upload   preview   flickers  ',
    description: '  When switching tabs in the editor, the preview flickers briefly.  ',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.category, 'bug');
    assert.equal(valid.data.subject, 'Upload preview flickers');
    assert.equal(
      valid.data.description,
      'When switching tabs in the editor, the preview flickers briefly.',
    );
  }
});

test('category and status guards and labels cover all supported values', () => {
  assert.equal(isFeedbackCategory('bug'), true);
  assert.equal(isFeedbackCategory('feature'), true);
  assert.equal(isFeedbackCategory('feedback'), true);
  assert.equal(isFeedbackCategory('other'), true);
  assert.equal(isFeedbackCategory('billing'), false);

  assert.equal(isFeedbackStatus('new'), true);
  assert.equal(isFeedbackStatus('under_review'), true);
  assert.equal(isFeedbackStatus('in_progress'), true);
  assert.equal(isFeedbackStatus('resolved'), true);
  assert.equal(isFeedbackStatus('closed'), true);
  assert.equal(isFeedbackStatus('archived'), false);

  assert.equal(getFeedbackCategoryLabel('bug'), 'Report a bug');
  assert.equal(getFeedbackCategoryLabel('feature'), 'Suggest a feature');
  assert.equal(getFeedbackStatusLabel('under_review'), 'Under Review');
  assert.equal(getFeedbackStatusLabel('in_progress'), 'In Progress');
});
