export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

export default function middleware(request: Request) {
  const authorization = request.headers.get("authorization");

  if (authorization) {
    try {
      const basicAuth = authorization.split(" ")[1];
      const decoded = atob(basicAuth);
      const [user, password] = decoded.split(":");

      // Check environment variables or fall back to defaults
      const expectedUser = process.env.APP_USER || "admin";
      const expectedPassword = process.env.APP_PASSWORD || "senrei123";

      if (user === expectedUser && password === expectedPassword) {
        // x-middleware-next tells Vercel to allow the request
        const response = new Response(null);
        response.headers.set("x-middleware-next", "1");
        return response;
      }
    } catch (e) {
      // Decode failed, ignore and prompt auth again
    }
  }

  return new Response("Authentication Required", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Secure Area"',
    },
  });
}
