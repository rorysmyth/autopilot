export function validatePersonaResult(result) {
  const issues = [];

  // 1. Score is integer 1-10
  if (!Number.isInteger(result.score) || result.score < 1 || result.score > 10) {
    issues.push(`Score must be integer 1-10, got ${result.score}`);
  }

  // 2. If completed: false, score must be <= 5
  if (result.completed === false && result.score > 5) {
    issues.push(`Score ${result.score} too high for incomplete journey`);
  }

  // 3. stepsCompleted <= stepsTotal
  if (result.stepsCompleted > result.stepsTotal) {
    issues.push(`stepsCompleted (${result.stepsCompleted}) > stepsTotal (${result.stepsTotal})`);
  }

  // 4. qualitativeFeedback at least 100 characters
  if (!result.qualitativeFeedback || result.qualitativeFeedback.length < 100) {
    issues.push(`qualitativeFeedback too short (${result.qualitativeFeedback?.length || 0} chars, need 100)`);
  }

  // 5. Score <= 4 must include at least one critical/major issue
  if (result.score <= 4) {
    const hasCriticalOrMajor = result.issues?.some(
      (i) => i.severity === 'critical' || i.severity === 'major'
    );
    if (!hasCriticalOrMajor) {
      issues.push(`Score ${result.score} requires at least one critical or major issue`);
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

export function validateUxrResult(result) {
  const issues = [];

  // 1. satisfactionScore is integer 1-10
  if (
    !Number.isInteger(result.satisfactionScore) ||
    result.satisfactionScore < 1 ||
    result.satisfactionScore > 10
  ) {
    issues.push(`satisfactionScore must be integer 1-10, got ${result.satisfactionScore}`);
  }

  // 2. taskCompleted is boolean
  if (typeof result.taskCompleted !== 'boolean') {
    issues.push(`taskCompleted must be boolean, got ${typeof result.taskCompleted}`);
  }

  // 3. If task not completed, satisfaction should be low
  if (result.taskCompleted === false && result.satisfactionScore > 6) {
    issues.push(
      `satisfactionScore ${result.satisfactionScore} seems high for incomplete task`
    );
  }

  // 4. friction array exists
  if (!Array.isArray(result.friction)) {
    issues.push('friction must be an array');
  }

  // 5. wouldUseAgain and wouldRecommend are booleans
  if (typeof result.wouldUseAgain !== 'boolean') {
    issues.push(`wouldUseAgain must be boolean`);
  }
  if (typeof result.wouldRecommend !== 'boolean') {
    issues.push(`wouldRecommend must be boolean`);
  }

  // 6. Low satisfaction should have friction items
  if (result.satisfactionScore <= 4 && (!result.friction || result.friction.length === 0)) {
    issues.push(`Low satisfaction (${result.satisfactionScore}) should include friction items`);
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
