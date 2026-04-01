import app from "./app";

// Previne que erros não tratados derrubem o servidor inteiro
process.on("uncaughtException", (err) => {
  console.error("[Server] Erro não capturado (uncaughtException):", err?.message ?? err);
});
process.on("unhandledRejection", (reason) => {
  console.error("[Server] Promise não tratada (unhandledRejection):", (reason as any)?.message ?? reason);
});

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
