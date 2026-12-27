import handler from "./api/check.js";
function connect(server) {
  server.middlewares.use("/api/check", async (req, res) => {
    try {
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 500000) {
          res.writeHead(413);
          res.end();
          return;
        }
      }
      if (body) req.body = JSON.parse(body);
      res.status = (code) => {
        res.statusCode = code;
        return res;
      };
      res.json = (value) => {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(value));
      };
      await handler(req, res);
    } catch {
      res.writeHead(400);
      res.end();
    }
  });
}
export default {
  plugins: [
    {
      name: "local-check-api",
      configureServer: connect,
      configurePreviewServer: connect,
    },
  ],
};
