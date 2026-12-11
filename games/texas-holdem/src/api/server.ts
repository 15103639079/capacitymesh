// express assembly (thin shell — no business logic here)

import express from "express";
import { routes } from "./routes";

const app = express();
app.use(express.json());
app.use(routes());

const PORT = Number(process.env.PORT ?? 3111);
app.listen(PORT, () => {
  console.log(`texas-holdem api listening on :${PORT}`);
});
