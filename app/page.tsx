"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";

type Preference =
  | "coffee"
  | "restaurants"
  | "grocery"
  | "parks"
  | "gyms"
  | "transit"
  | "nightlife"
  | "quiet";

interface BreakdownItem {
  category: string;
  score: number;
  insight: string;
}

interface AnalysisResult {
  score: number;
  summary: string;
  breakdown: BreakdownItem[];
  pros: string[];
  cons: string[];
}

const PREFERENCES: { id: Preference; label: string; emoji: string }[] = [
  { id: "coffee", label: "Coffee shops", emoji: "☕" },
  { id: "restaurants", label: "Restaurants", emoji: "🍽️" },
  { id: "grocery", label: "Grocery stores", emoji: "🛒" },
  { id: "parks", label: "Parks", emoji: "🌳" },
  { id: "gyms", label: "Gyms", emoji: "💪" },
  { id: "transit", label: "Transit access", emoji: "🚇" },
  { id: "nightlife", label: "Nightlife", emoji: "🎉" },
  { id: "quiet", label: "Quiet streets", emoji: "🤫" },
];

function getScoreColor(score: number): string {
  if (score >= 75) return "text-green-600";
  if (score >= 50) return "text-yellow-600";
  return "text-red-500";
}

function getScoreBg(score: number): string {
  if (score >= 75) return "bg-green-50 border-green-200";
  if (score >= 50) return "bg-yellow-50 border-yellow-200";
  return "bg-red-50 border-red-200";
}

function getScoreLabel(score: number): string {
  if (score >= 75) return "Great fit";
  if (score >= 50) return "Decent fit";
  return "Poor fit";
}

function ScoreCircle({ score }: { score: number }) {
  const circumference = 2 * Math.PI * 54;
  const strokeDash = (score / 100) * circumference;
  const colorClass =
    score >= 75 ? "#16a34a" : score >= 50 ? "#ca8a04" : "#ef4444";

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle
          cx="70"
          cy="70"
          r="54"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="10"
        />
        <circle
          cx="70"
          cy="70"
          r="54"
          fill="none"
          stroke={colorClass}
          strokeWidth="10"
          strokeDasharray={`${strokeDash} ${circumference}`}
          strokeLinecap="round"
          transform="rotate(-90 70 70)"
        />
        <text
          x="70"
          y="68"
          textAnchor="middle"
          dominantBaseline="middle"
          className="font-bold"
          fontSize="28"
          fontWeight="700"
          fill={colorClass}
        >
          {score}
        </text>
        <text
          x="70"
          y="90"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize="11"
          fill="#64748b"
        >
          out of 100
        </text>
      </svg>
      <Badge
        className={
          score >= 75
            ? "bg-green-100 text-green-800 border-green-200"
            : score >= 50
              ? "bg-yellow-100 text-yellow-800 border-yellow-200"
              : "bg-red-100 text-red-800 border-red-200"
        }
      >
        {getScoreLabel(score)}
      </Badge>
    </div>
  );
}

function MiniScoreBar({ score }: { score: number }) {
  return (
    <div className="w-full bg-slate-100 rounded-full h-2">
      <div
        className={`h-2 rounded-full transition-all ${score >= 75 ? "bg-green-500" : score >= 50 ? "bg-yellow-500" : "bg-red-400"}`}
        style={{ width: `${score}%` }}
      />
    </div>
  );
}

export default function Home() {
  const [address, setAddress] = useState("");
  const [selectedPreferences, setSelectedPreferences] = useState<Preference[]>(
    []
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [resolvedAddress, setResolvedAddress] = useState<string | null>(null);

  function togglePreference(pref: Preference) {
    setSelectedPreferences((prev) =>
      prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!address.trim()) {
      setError("Please enter an address.");
      return;
    }
    if (selectedPreferences.length === 0) {
      setError("Please select at least one lifestyle preference.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setResolvedAddress(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: address.trim(),
          preferences: selectedPreferences,
        }),
      });

      const data = (await response.json()) as {
        result?: AnalysisResult;
        resolvedAddress?: string;
        error?: string;
      };

      if (!response.ok || data.error) {
        setError(data.error ?? "Something went wrong. Please try again.");
        return;
      }

      if (data.result) {
        setResult(data.result);
        setResolvedAddress(data.resolvedAddress ?? null);
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-slate-900">
          Find Your Neighborhood Fit
        </h1>
        <p className="text-slate-500 max-w-xl mx-auto">
          Enter an address, tell us what matters to you, and we'll score how
          well that neighborhood matches your lifestyle using real map data and
          AI.
        </p>
      </div>

      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Your Details</CardTitle>
          <CardDescription>
            Enter an address and choose the lifestyle features you care about
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label
                htmlFor="address"
                className="text-sm font-medium text-slate-700"
              >
                Address
              </label>
              <input
                id="address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="123 Main St, San Francisco, CA"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                disabled={loading}
              />
            </div>

            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-700">
                Lifestyle Preferences
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {PREFERENCES.map(({ id, label, emoji }) => (
                  <label
                    key={id}
                    className={`flex items-center gap-2.5 rounded-lg border p-3 cursor-pointer transition-all ${
                      selectedPreferences.includes(id)
                        ? "border-blue-400 bg-blue-50"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    } ${loading ? "opacity-60 pointer-events-none" : ""}`}
                  >
                    <Checkbox
                      checked={selectedPreferences.includes(id)}
                      onCheckedChange={() => togglePreference(id)}
                      disabled={loading}
                      className="shrink-0"
                    />
                    <span className="text-sm text-slate-700 select-none">
                      {emoji} {label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg
                    className="animate-spin h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v8H4z"
                    />
                  </svg>
                  Analyzing neighborhood...
                </span>
              ) : (
                "Find My Fit Score"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {result && (
        <div className="space-y-6">
          {resolvedAddress && (
            <p className="text-sm text-slate-500 text-center">
              Results for:{" "}
              <span className="font-medium text-slate-700">
                {resolvedAddress}
              </span>
            </p>
          )}

          <Card className={`shadow-sm border ${getScoreBg(result.score)}`}>
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <ScoreCircle score={result.score} />
                <div className="flex-1 space-y-2 text-center sm:text-left">
                  <h2 className="text-xl font-semibold text-slate-900">
                    Neighborhood Fit Score
                  </h2>
                  <p className="text-slate-600 leading-relaxed">
                    {result.summary}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-green-700">
                  Pros
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {result.pros.map((pro, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                      <span className="text-green-500 mt-0.5 shrink-0">✓</span>
                      {pro}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-red-600">
                  Cons
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {result.cons.map((con, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                      <span className="text-red-400 mt-0.5 shrink-0">✗</span>
                      {con}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          <Separator />

          <div className="space-y-3">
            <h3 className="text-base font-semibold text-slate-800">
              Category Breakdown
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {result.breakdown.map((item) => {
                const prefMeta = PREFERENCES.find(
                  (p) => p.id === item.category || p.label.toLowerCase() === item.category.toLowerCase()
                );
                return (
                  <Card
                    key={item.category}
                    className="shadow-sm border border-slate-200"
                  >
                    <CardContent className="pt-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-800 capitalize">
                          {prefMeta?.emoji} {item.category}
                        </span>
                        <span
                          className={`text-sm font-bold ${getScoreColor(item.score)}`}
                        >
                          {item.score}/100
                        </span>
                      </div>
                      <MiniScoreBar score={item.score} />
                      <p className="text-xs text-slate-500 leading-relaxed">
                        {item.insight}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
