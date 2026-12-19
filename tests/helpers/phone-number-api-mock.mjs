import { createServer } from "node:http";
import { once } from "node:events";

export async function startPhoneNumberApiMock() {
  const server = createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== "/phone/normalize") {
      response.writeHead(404);
      response.end();
      return;
    }

    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const digits =
      typeof body.mobileNumber === "string"
        ? body.mobileNumber.replace(/\D/g, "")
        : "";
    const nationalNumber =
      digits.length === 12 && digits.startsWith("91")
        ? digits.slice(2)
        : digits;
    if (!/^[6-9]\d{9}$/.test(nationalNumber)) {
      response.writeHead(422, { "content-type": "application/json" });
      response.end(
        JSON.stringify({ detail: "Enter a valid Indian mobile number." }),
      );
      return;
    }

    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ phoneNumber: `+91${nationalNumber}` }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Could not start the phone number API mock.");
  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  };
}
