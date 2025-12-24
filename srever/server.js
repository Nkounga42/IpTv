// server.js
import express from "express";
import cors from "cors";

const app = express();

app.use(cors());

app.get("/api/hello", (req, res) => {
  res.json({ message: "Hello depuis le serveur" });
});

app.listen(3000, () => {
  console.log("Backend sur http://localhost:3000");
});
