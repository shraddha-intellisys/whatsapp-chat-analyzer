const express = require("express");
const cors = require("cors");
const analyzeRoutes = require("./routes/analyze.routes");

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/analyze", analyzeRoutes);
app.get("/api/health", (_, res) => res.json({ ok: true }));

app.listen(5000, () => console.log("Backend running on http://localhost:5000"));
