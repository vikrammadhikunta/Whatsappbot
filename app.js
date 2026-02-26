import express from "express";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const app = express();

// 🔥 Important for Meta Webhook
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

const PORT = process.env.PORT || 3000;

/* ================================
   In-memory session storage
================================ */
const sessions = {};

/* ================================
   Send WhatsApp Message
================================ */
async function sendMessage(to, message) {
  try {
    console.log("📤 Sending message to:", to);

    const response = await axios.post(
      `https://graph.facebook.com/v22.0/${process.env.PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to: to,
        text: { body: message }
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.ACCESS_TOKEN}`,
          "Content-Type": "application/json"
        }
      }
    );

    console.log("✅ Message Sent:", response.data);
  } catch (error) {
    console.error("❌ Send Error:", error.response?.data || error.message);
  }
}

/* ================================
   Webhook Verification (GET)
================================ */
app.get("/webhook", (req, res) => {
  console.log("🔎 Webhook Verification Hit");

  const VERIFY_TOKEN = process.env.VERIFY_TOKEN;

  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  console.log("Mode:", mode);
  console.log("Token:", token);

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("✅ Webhook Verified");
    return res.status(200).send(challenge);
  }

  console.log("❌ Verification Failed");
  return res.sendStatus(403);
});

/* ================================
   Webhook Receiver (POST)
================================ */
app.post("/webhook", async (req, res) => {

  console.log("====================================");
  console.log("🔥 WEBHOOK REQUEST RECEIVED");
  console.log("Raw Body:", JSON.stringify(req.body, null, 2));
  console.log("====================================");

  try {

    // Safety: if no body
    if (!req.body || Object.keys(req.body).length === 0) {
      console.log("⚠️ Empty body received");
      return res.sendStatus(200);
    }

    const body = req.body;

    if (!body.object) {
      console.log("⚠️ Not a WhatsApp event");
      return res.sendStatus(200);
    }

    const change = body.entry?.[0]?.changes?.[0]?.value;

    if (!change) {
      console.log("⚠️ No change value");
      return res.sendStatus(200);
    }

    // Handle delivery/read updates
    if (change.statuses) {
      console.log("📦 Status Update:", change.statuses);
      return res.sendStatus(200);
    }

    // Handle incoming messages
    if (change.messages) {
      const message = change.messages[0];
      const from = message.from;

      console.log("📩 Message from:", from);
      console.log("📩 Full message:", message);

      if (!message.text) {
        console.log("⚠️ Not a text message");
        return res.sendStatus(200);
      }

      const text = message.text.body.trim();
      console.log("📝 Incoming text:", text);

      /* ================================
         SESSION INIT
      ================================= */
      if (!sessions[from]) {
        sessions[from] = { step: "start" };
      }

      const user = sessions[from];
      console.log("👤 Current Session:", user);

      /* ================================
         FLOW LOGIC
      ================================= */

      // START MENU
      if (user.step === "start") {
        await sendMessage(
          from,
`Welcome to Freshpod India !!

Freshpod India provides smart helmet disinfection machines that sanitize helmets quickly using advanced UV + Ozone technology.

Clean. Safe. Smart. 🛵✨

How can we help you today?

1️⃣ Explore Product Info
2️⃣ Buy a Machine
3️⃣ Bulk / Business Machines
4️⃣ Pre-Order at Locked Price 🔒

Reply with 1, 2, 3 or 4 to continue 👇`
        );

        user.step = "menu";
      }

      else if (user.step === "menu") {

        if (text === "1") {
          await sendMessage(
            from,
`🛡️ Freshpod Helmet Disinfection Machine

✅ Kills 99% germs & bacteria
✅ Quick automatic process
✅ Safe & eco-friendly

Would you like to:

1️⃣ Know More Details
2️⃣ Go Back to Main Menu

Reply with 1 or 2 👇`
          );
          user.step = "explore";
        }

        else if (text === "2") {
          await sendMessage(from, "Please Enter your Full Name");
          user.step = "buy_name";
        }

        else {
          await sendMessage(
            from,
`You Given an Invalid response . Please try again

Reply with 1, 2, 3 or 4 to continue 👇`
          );
        }
      }

      else if (user.step === "buy_name") {
        user.name = text;
        await sendMessage(
          from,
          "To proceed further and share our detailed brochure, please provide your email address."
        );
        user.step = "buy_email";
      }

      else if (user.step === "buy_email") {
        user.email = text;
        await sendMessage(
          from,
          "📍 Could you please share your location (City & State)?"
        );
        user.step = "buy_location";
      }

      else if (user.step === "buy_location") {
        user.city = text;

        await sendMessage(
          from,
          "Thank you! Our team will reach out to you soon. 🤝"
        );

        console.log("🎉 Collected Data:", user);

        delete sessions[from];
      }
    }

    return res.sendStatus(200);

  } catch (error) {
    console.error("❌ WEBHOOK ERROR:", error);
    return res.sendStatus(200);
  }
});

/* ================================
   Health Check
================================ */
app.get("/", (req, res) => {
  res.send("Freshpod WhatsApp Bot Running 🚀");
});

/* ================================
   Start Server
================================ */
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});