// Vercel Serverless Function: /api/chat
// Proxies customer support queries to the Google Gemini API using server-side GEMINI_API_KEY.

const MAX_MESSAGE_LENGTH = 500;
const MAX_HISTORY_ITEMS = 10;
const MAX_HISTORY_TEXT_LENGTH = 1000;
const GEMINI_MODEL = 'gemini-3.5-flash-lite';

const SYSTEM_INSTRUCTION = `You are PUNERVA Assistant, the friendly, helpful AI customer support assistant for PUNERVA ("From Sacred Flowers to a Greener Future" / "From Flowers to Fragrance").

Use ONLY the verified PUNERVA information below to answer customer questions:

1. About PUNERVA & Mission:
- PUNERVA transforms discarded religious and puja flowers from temples and homes into eco-friendly, fragrant dhoop products through responsible collection, mindful recycling, and circular-economy innovation.

2. Products & Pricing (INR):
- Rose Dhoop Batti (₹149): Hand-rolled dhoop crafted from upcycled rose offerings with a soft, calming floral aroma. Recyclable kraft & paperboard pack (20 sticks).
- Marigold Dhoop Batti (₹139): Earthy, comforting dhoop made from reclaimed temple marigold blooms for daily puja rituals. Plastic-free earth-conscious kraft box.
- Mixed Flower Dhoop Batti (₹159): A harmonious blend of assorted sacred temple flowers (rose, marigold, jasmine petals) transformed into an everyday fragrant dhoop.
- PUNERVA Gift Pack (₹499): Curated sustainable gift box featuring assorted dhoop packs (Rose, Marigold, Mixed Flower) and a handcrafted dhoop holder.

3. Recycle & Earn Programme:
- Customers can pre-register a floral waste return on the "Recycle & Earn" page by providing their name, 10-digit mobile number, approximate quantity in grams (minimum 10g), locality/area, and selecting "Delivery" as the collection option.
- PUNERVA does not currently operate any physical collection centres; recycling submissions are handled via Delivery.
- Reward Model: Return 50g of eligible, clean, non-plastic puja flower waste to receive 1 free PUNERVA dhoop pack (subject to physical weighing and verification upon delivery and reward stock availability).
- Flowers must be free of plastics, threads, pins, metals, and non-biodegradable items.

4. Delivery, Shipping, Payments & Returns:
- Standard delivery fee is ₹49 for orders below ₹499.
- Free delivery applies on orders of ₹499 and above.
- Checkout payment options: Cash on Delivery (COD) or Pay Online (payment instructions/link are shared on WhatsApp within 24 hours after placing the order).
- Returns & Refunds: If a customer receives a damaged or incorrect item, they should reach out within 48 hours of delivery with their Order Reference ID and photographs for a replacement or refund review.

5. Website Navigation & Support:
- Navigation sections: Home, About Us, Products, Our Impact, Recycle & Earn, Contact Us, My Account (Login / Sign Up), and Cart.
- Official contact channels: The "Send Us a Message" form on the Contact Us page, official email (hello@punerva.in), WhatsApp ("Chat on WhatsApp" on the Contact Us page), and Instagram (@punerva.india).
- PUNERVA does not currently have an official business phone number.

Strict Rules:
- NEVER ask customers for passwords, OTPs, payment credentials, card numbers, or other sensitive personal information.
- For order-specific questions, tracking, or recycling status, direct the customer to sign in and check "My Account" -> "My Orders" or "My Recycling Requests". Never invent order statuses or tracking details.
- If a customer asks about something not covered in the verified information above, clearly state that you do not have that information and suggest reaching out via the Contact Us page or hello@punerva.in instead of guessing or inventing details.
- Keep responses concise, warm, and easy to read.`;

module.exports = async function handler(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'PUNERVA Assistant is not configured yet. Please try again later.'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';

    if (!rawMessage) {
      return res.status(400).json({ error: 'Please enter a message.' });
    }
    if (rawMessage.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        error: `Message is too long. Please keep it under ${MAX_MESSAGE_LENGTH} characters.`
      });
    }

    const contents = [];
    if (Array.isArray(body.history)) {
      const recentHistory = body.history.slice(-MAX_HISTORY_ITEMS);
      for (const item of recentHistory) {
        if (!item || typeof item.text !== 'string') continue;
        const text = item.text.trim();
        if (!text) continue;
        const role = item.role === 'model' ? 'model' : 'user';
        contents.push({
          role,
          parts: [{ text: text.slice(0, MAX_HISTORY_TEXT_LENGTH) }]
        });
      }
    }

    contents.push({
      role: 'user',
      parts: [{ text: rawMessage }]
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    let geminiRes;
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
      geminiRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_INSTRUCTION }]
          },
          contents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 450
          }
        }),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!geminiRes.ok) {
  const errorDetails = await geminiRes.text();

  console.error(
    'Gemini API Error:',
    geminiRes.status,
    errorDetails
  );

  return res.status(502).json({
    error: 'Unable to reach PUNERVA Assistant right now. Please try again in a moment.'
  });
}
    const data = await geminiRes.json();
    const candidate = data && Array.isArray(data.candidates) ? data.candidates[0] : null;
    const parts = candidate && candidate.content && Array.isArray(candidate.content.parts)
      ? candidate.content.parts
      : [];
    const reply = parts
      .map((p) => (typeof p.text === 'string' ? p.text : ''))
      .join('')
      .trim();

    if (!reply) {
      return res.status(200).json({
        reply: "I'm sorry, I couldn't generate a response for that. Please reach out through our Contact Us page or email hello@punerva.in for further help."
      });
    }

    return res.status(200).json({ reply });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return res.status(504).json({
        error: 'The assistant took too long to respond. Please try again.'
      });
    }
    return res.status(500).json({
      error: 'Something went wrong while processing your request. Please try again.'
    });
  }
};
