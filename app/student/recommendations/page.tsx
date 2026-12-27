"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import Recommendations from "@/components/Recommendations";
import { api, Button, Card, Empty, Loader, PageHeader, useFetch } from "@/components/ui";

export default function RecommendationsPage() {
  const state = useFetch<{ recommendations: any[] }>("/api/student/recommendations");
  const [items, setItems] = useState<any[] | null>(null);
  const [tipState, setTipState] = useState<"loading" | "failed" | "">("");
  const asked = useRef(false);

  async function loadTips() {
    setTipState("loading");
    try {
      const r = await api("/api/student/recommendations", { method: "POST" });
      setItems(r.recommendations);
      setTipState(r.recommendations.some((x: any) => !x.aiTip) ? "failed" : "");
    } catch {
      setTipState("failed");
    }
  }

  // If a weak topic has no AI tip yet, ask the server to generate one (once).
  useEffect(() => {
    if (!state.data) return;
    setItems(state.data.recommendations);
    if (!asked.current && state.data.recommendations.some((r) => !r.aiTip)) {
      asked.current = true;
      loadTips();
    }
  }, [state.data]);

  return (
    <>
      <PageHeader
        title="Learning recommendations"
        sub="Topics where you scored below 50%, with the materials to revise and an AI-written study tip."
        action={tipState === "failed" ? <Button variant="secondary" onClick={loadTips}>Retry AI tips</Button> : undefined}
      />
      <Loader state={state}>
        {() =>
          !items ? null : items.length === 0 ? (
            <Card><Empty title="No recommendations right now" hint="You are at or above 50% in every topic with released results. Keep going." /></Card>
          ) : (
            <Recommendations items={items} tipState={tipState} />
          )
        }
      </Loader>
    </>
  );
}
