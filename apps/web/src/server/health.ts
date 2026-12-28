/** Liveness only: no versions, settings or other details that help an attacker. */
export function healthResponse(): Response {
  return Response.json({ status: 'ok' }, { headers: { 'cache-control': 'no-store' } })
}
