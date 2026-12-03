export async function verifyLineIdToken(token: string): Promise<string | null> {
  const channelId = process.env.LINE_CHANNEL_ID;
  if (!channelId) throw new Error("LINE_CHANNEL_ID is missing");
  const response = await fetch("https://api.line.me/oauth2/v2.1/verify", {
    method: "POST",
    body: new URLSearchParams({ id_token: token, client_id: channelId }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 400 || response.status === 401) return null;
  if (!response.ok) throw new Error("LINE verification unavailable");
  const claims = await response.json();
  return claims.aud === channelId && claims.iss === "https://access.line.me" &&
    typeof claims.sub === "string" && /^U[0-9a-f]{32}$/i.test(claims.sub) ? claims.sub : null;
}
