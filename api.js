const BASE_URL = "http://localhost:5000/api";

export async function assessRisk(payload) {
  const response = await fetch(`${BASE_URL}/assess-risk`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error("Unable to fetch risk assessment.");
  }

  return response.json();
}
