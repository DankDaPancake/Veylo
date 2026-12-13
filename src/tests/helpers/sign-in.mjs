import assert from "node:assert/strict";

export async function signInResponse(origin, email, password) {
  const request = () => fetch(origin + "/api/auth/sign-in/email", {
    method: "POST", headers: { "Content-Type": "application/json", origin }, body: JSON.stringify({ email, password }),
  });
  let response = await request();
  if (response.status === 429) {
    const delay = Number(response.headers.get("retry-after") ?? "10");
    assert.ok(Number.isFinite(delay) && delay >= 0 && delay <= 60);
    await response.body?.cancel();
    await new Promise(resolve => setTimeout(resolve, (delay + 1) * 1000));
    response = await request();
  }
  return response;
}

export async function signInAt(origin, email, password) {
  const response = await signInResponse(origin, email, password);
  assert.equal(response.status, 200, "Real Better Auth sign-in must succeed");
  return response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
}
