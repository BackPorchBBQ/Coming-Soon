export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    return res.status(500).json({
      error: "Database configuration missing."
    });
  }

  const headers = {
    apikey: key,
    "Content-Type": "application/json"
  };

  try {
    res.setHeader("Cache-Control", "no-store");

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Chicago",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());

    const response = await fetch(
      `${url}/rest/v1/weekly_drops?select=id,pickup_date,total_lbs,sold_lbs,price_cents&is_active=eq.true&pickup_date=gte.${today}&order=pickup_date.asc&limit=1`,
      { headers }
    );

    if (!response.ok) {
      throw new Error("Database request failed");
    }

    const drops = await response.json();

    if (!drops.length) {
      return res.status(200).json({
        active: false
      });
    }

    const drop = drops[0];

    const slotsResponse = await fetch(
      `${url}/rest/v1/pickup_slots?select=id,start_time,end_time&drop_id=eq.${drop.id}&order=start_time.asc`,
      { headers }
    );

    if (!slotsResponse.ok) {
      throw new Error("Pickup request failed");
    }

    const slots = await slotsResponse.json();

    return res.status(200).json({
      active: true,
      pickup_date: drop.pickup_date,
      total_lbs: drop.total_lbs,
      sold_lbs: drop.sold_lbs,
      remaining_lbs: Math.max(
        0, drop.total_lbs - drop.sold_lbs
      ),
      price_cents: drop.price_cents,
      pickup_slots: slots
    });

  } catch (error) {
    return res.status(500).json({
      error: "Unable to load weekly drop."
    });
  }
}
