import { RequestError } from "./error-handler.mjs";

const indianE164Pattern = /^\+91[6-9]\d{9}$/;

export async function normalizeIndianPhoneNumber(value) {
  const sourceApi = process.env.PYTHON_SOURCE_API_URL?.trim().replace(
    /\/+$/u,
    "",
  );
  if (!sourceApi)
    throw new RequestError(
      "Phone number validation service is unavailable.",
      503,
    );

  let response;
  try {
    response = await fetch(`${sourceApi}/phone/normalize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mobileNumber: value }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new RequestError(
      "Phone number validation service is unavailable. Please try again.",
      503,
    );
  }

  if (response.status === 422)
    throw new RequestError("Enter a valid 10-digit Indian mobile number.", 400);
  if (!response.ok)
    throw new RequestError("Phone number validation service failed.", 502);

  const result = await response.json().catch(() => null);
  if (
    typeof result?.phoneNumber !== "string" ||
    !indianE164Pattern.test(result.phoneNumber)
  )
    throw new Error(
      "Phone number validation service returned an invalid number.",
    );

  return result.phoneNumber;
}
