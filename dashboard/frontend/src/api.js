export async function api(path, options) {
  const response = await fetch(path, options);
  let body;
  try { body = await response.json(); }
  catch { throw new Error('서버 응답을 읽지 못했습니다. Python 서버 실행 상태를 확인하세요.'); }
  if (!response.ok) throw new Error(body.error || '요청을 처리하지 못했습니다.');
  return body;
}

export function post(path, body = {}) {
  return api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

export function number(value, digits = 2) {
  return value == null ? '—' : Number(value).toLocaleString('en-US', {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
}
