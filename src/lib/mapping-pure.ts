// Pure Hair ID pattern matching, shared by the server mapping and the tests.
// A pattern has the same four tokens as a Hair ID; "?" matches one character, "*" anything within a token.

function tokenMatch(pattern: string, value: string): boolean {
  const re = new RegExp('^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
  return re.test(value);
}

export function patternMatches(pattern: string, hairId: string): boolean {
  const p = pattern.trim().split(/\s+/);
  const v = hairId.trim().split(/\s+/);
  if (p.length !== 4 || v.length !== 4) return false;
  return p.every((tok, i) => tokenMatch(tok, v[i]));
}
