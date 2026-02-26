import express from "express";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;


const sessions = {};


async function sendMessage(to, message) {
  await axios.post(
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
}

/* ================================
   Webhook Verification
================================ */
app.get("/webhook", (req, res) => {
  const VERIFY_TOKEN = process.env.VERIFY_TOKEN;

  if (
    req.query["hub.mode"] === "subscribe" &&
    req.query["hub.verify_token"] === VERIFY_TOKEN
  ) {
    return res.status(200).send(req.query["hub.challenge"]);
  }
  res.sendStatus(403);
});

/* ================================
   Receive Messages
================================ */
app.post("/webhook", async (req, res) => {
  try {
    const body = req.body;

    if (
      body.object &&
      body.entry?.[0]?.changes?.[0]?.value?.messages
    ) {
      const message =
        body.entry[0].changes[0].value.messages[0];

      const from = message.from;
      const text = message.text?.body?.trim();

      if (!sessions[from]) {
        sessions[from] = { step: "start" };
      }

      const user = sessions[from];

      /* ================================
         FLOW LOGIC
      ================================= */

      // START MENU
      if (user.step === "start") {
        await sendMessage(
          from,
`Welcome to Freshpod India !!

Freshpod India provides smart helmet disinfection machines that sanitize helmets quickly using advanced UV + Ozone technology. Designed for bike riders, apartments, offices, parking areas, and commercial spaces — ensuring hygiene, safety, and convenience.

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

Our machine uses advanced UV + Ozone technology to sanitize helmets in just minutes.

✅ Kills 99% germs & bacteria
✅ Quick automatic process
✅ Safe & eco-friendly
✅ Perfect for apartments, offices & parking areas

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
          await sendMessage(from, "You Given an Invalid response . Please try again");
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

        console.log("Collected Data:", user);

        delete sessions[from]; // reset
      }

      res.sendStatus(200);
    }
  } catch (error) {
    console.error(error.response?.data || error.message);
    res.sendStatus(500);
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});