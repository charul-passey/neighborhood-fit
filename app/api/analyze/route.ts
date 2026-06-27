import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

type PreferenceCategory =
  | "coffee"
  | "restaurants"
  | "grocery"
  | "parks"
  | "gyms"
  | "transit"
  | "nightlife"
  | "quiet";

interface OverpassCountResult {
  elements: Array<{ tags: { total: string } }>;
}

interface AnalysisResult {
  score: number;
  summary: string;
  breakdown: Array<{ category: string; score: number; insight: string }>;
  pros: string[];
  cons: string[];
}

const categoryQueries: Record<
  PreferenceCategory,
  (lat: number, lon: number) => string
> = {
  coffee: (lat, lon) =>
    `[out:json];node["amenity"="cafe"](around:800,${lat},${lon});out count;`,
  restaurants: (lat, lon) =>
    `[out:json];node["amenity"="restaurant"](around:800,${lat},${lon});out count;`,
  grocery: (lat, lon) =>
    `[out:json];node["shop"="supermarket"](around:800,${lat},${lon});out count;`,
  parks: (lat, lon) =>
    `[out:json];node["leisure"="park"](around:800,${lat},${lon});out count;`,
  gyms: (lat, lon) =>
    `[out:json];node["leisure"="fitness_centre"](around:800,${lat},${lon});out count;`,
  transit: (lat, lon) =>
    `[out:json];node["public_transport"="stop_position"](around:400,${lat},${lon});out count;`,
  nightlife: (lat, lon) =>
    `[out:json];node["amenity"="bar"](around:800,${lat},${lon});out count;`,
  quiet: (lat, lon) =>
    `[out:json];node["amenity"="bar"](around:800,${lat},${lon});out count;`,
};

async function getOverpassCount(query: string): Promise<number> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });

    if (!response.ok) {
      return 0;
    }

    const data = (await response.json()) as OverpassCountResult;
    const total = data?.elements?.[0]?.tags?.total;
    return total ? parseInt(total, 10) : 0;
  } catch {
    return 0;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  try {
    const { address, preferences } = (await request.json()) as {
      address: string;
      preferences: PreferenceCategory[];
    };

    if (!address || !preferences || preferences.length === 0) {
      return Response.json(
        { error: "Address and preferences are required." },
        { status: 400 }
      );
    }

    const geocodeUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`;
    const geocodeResponse = await fetch(geocodeUrl, {
      headers: { "User-Agent": "neighborhood-fit-app" },
    });

    if (!geocodeResponse.ok) {
      return Response.json(
        { error: "Failed to reach geocoding service. Please try again." },
        { status: 502 }
      );
    }

    const geocodeData = (await geocodeResponse.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
    }>;

    if (!geocodeData || geocodeData.length === 0) {
      return Response.json(
        {
          error:
            "Address not found. Please try a more specific address including city and state.",
        },
        { status: 404 }
      );
    }

    const lat = parseFloat(geocodeData[0].lat);
    const lon = parseFloat(geocodeData[0].lon);
    const resolvedAddress = geocodeData[0].display_name;

    const poiCounts: Record<string, number> = {};

    await Promise.all(
      preferences.map(async (pref) => {
        const queryFn = categoryQueries[pref];
        if (!queryFn) return;
        const query = queryFn(lat, lon);
        const count = await getOverpassCount(query);
        if (pref === "quiet") {
          poiCounts["quiet"] = count;
        } else {
          poiCounts[pref] = count;
        }
      })
    );

    const poiSummary = Object.entries(poiCounts)
      .map(([key, count]) => {
        if (key === "quiet") {
          return `quiet streets: ${count} bars nearby (fewer = quieter)`;
        }
        return `${key}: ${count} locations within walking distance`;
      })
      .join("\n");

    const userMessage = `Analyze this neighborhood for lifestyle fit:

Address: ${resolvedAddress}
Selected preferences: ${preferences.join(", ")}

POI counts near this address:
${poiSummary}

Return a JSON object with exactly this structure:
{
  "score": <overall fit score 0-100 based on how well the POI counts match the selected preferences>,
  "summary": "<2-3 sentence summary of the neighborhood fit>",
  "breakdown": [
    {
      "category": "<preference name>",
      "score": <category-specific score 0-100>,
      "insight": "<one specific insight about this category for this neighborhood>"
    }
  ],
  "pros": ["<specific pro>", "<specific pro>", ...],
  "cons": ["<specific con>", "<specific con>", ...]
}

For the "quiet" preference, higher counts of bars is a negative (less quiet). Score each category based on the POI counts relative to what's typical for urban neighborhoods. Return only valid JSON, no markdown.`;

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system:
        "You are a neighborhood lifestyle analyst. Given POI counts near an address, generate a fit score 0-100 and specific insights. Always return valid JSON exactly matching the requested structure.",
      messages: [{ role: "user", content: userMessage }],
    });

    const rawContent = message.content[0];
    if (rawContent.type !== "text") {
      return Response.json(
        { error: "Unexpected response from AI." },
        { status: 500 }
      );
    }

    let analysisResult: AnalysisResult;
    try {
      analysisResult = JSON.parse(rawContent.text) as AnalysisResult;
    } catch {
      return Response.json(
        { error: "Failed to parse AI response. Please try again." },
        { status: 500 }
      );
    }

    return Response.json({ result: analysisResult, resolvedAddress });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return Response.json(
      { error: `Analysis failed: ${message}` },
      { status: 500 }
    );
  }
}
