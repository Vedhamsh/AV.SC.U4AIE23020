// Next.js API route to proxy notification requests (avoids CORS)
export default async function handler(req, res) {
  const API_BASE = "http://20.207.122.201/evaluation-service/notifications";
  const token = process.env.NEXT_PUBLIC_NOTIFICATION_TOKEN || "";

  try {
    const response = await fetch(API_BASE, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      return res.status(response.status).json({ error: `API error: ${response.status}` });
    }

    const data = await response.json();
    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
