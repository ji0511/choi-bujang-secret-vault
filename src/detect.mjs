export function detect(events) {
  if (!Array.isArray(events)) {
    throw new TypeError('invalid_detection_events');
  }

  const users = new Map();

  for (const event of events) {
    if (event.method !== 'GET') continue;

    const subject = event.identity?.sub;
    const time = Date.parse(event.at);

    if (typeof subject !== 'string' || !Number.isFinite(time)) continue;

    if (!users.has(subject)) {
      users.set(subject, []);
    }

    users.get(subject).push(time);
  }

  for (const [subject, times] of users) {
    times.sort((a, b) => a - b);

    let start = 0;

    for (let end = 0; end < times.length; end++) {
      while (times[end] - times[start] > 600000) {
        start++;
      }

      if (end - start + 1 > 120) {
        return {
          action: 'propose_revocation',
          reasonCode: 'burst_read',
          subject,
        };
      }
    }
  }

  return { action: 'observe' };
}