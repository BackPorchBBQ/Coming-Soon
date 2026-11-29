
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const { quantity } = req.body || {};

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return res.status(400).json({
        error: "Please select between 1 and 10 pounds."
      });
    }

    const secretKey = process.env.STRIPE_SECRET_KEY;
    const priceId = process.env.STRIPE_PRICE_ID;

    if (!secretKey || !priceId || !secretKey.startsWith("sk_test_")) {
      return res.status(500).json({
        error: "Stripe test configuration is missing."
      });
    }

    const siteUrl = `https://${process.env.VERCEL_URL}`;

    const params = new URLSearchParams();

    params.append("mode", "payment");
    params.append("payment_method_types[0]", "card");
    params.append("line_items[0][price]", priceId);
    params.append("line_items[0][quantity]", String(quantity));
    params.append("customer_creation", "always");

    params.append(
      "success_url",
      `${siteUrl}/?payment=success&session_id={CHECKOUT_SESSION_ID}`
    );

    params.append(
      "cancel_url",
      `${siteUrl}/?payment=cancelled`
    );

    const response = await fetch(
      "https://api.stripe.com/v1/checkout/sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: params.toString()
      }
    );

    const session = await response.json();

    if (!response.ok) {
      console.error("Stripe checkout creation failed.");
      return res.status(502).json({
        error: "Unable to start checkout."
      });
    }

    return res.status(200).json({
      url: session.url
    });

  } catch (error) {
    console.error("Checkout error:", error.message);

    return res.status(500).json({
      error: "Something went wrong. Please try again."
    });
  }
}
