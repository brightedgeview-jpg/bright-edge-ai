"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Loader2, CheckCircle2, AlertCircle, RefreshCw, Sparkles } from "lucide-react";
import {
  fetchModelList,
  fetchAiPreferences,
  updateAiPreferences,
  resetAiPreferences,
} from "@/lib/ai/api";
import type { ModelListResult } from "@/lib/ai/models";
import type { AiPreferencesRow } from "@/lib/types";

type ModelPreference = "best_free" | "fast" | "coding" | "manual";

const PREFERENCE_LABELS: Record<ModelPreference, string> = {
  best_free: "Best free (general purpose)",
  fast: "Fast (low latency)",
  coding: "Coding (website generation)",
  manual: "Manual (explicit model)",
};

const PREFERENCE_DESCRIPTIONS: Record<ModelPreference, string> = {
  best_free: "High-quality model for chat, reasoning, and analysis.",
  fast: "Small, snappy model for quick responses.",
  coding: "Specialized model for code and website generation.",
  manual: "You pick the exact model id.",
};

export function AiModelManager() {
  const [models, setModels] = useState<ModelListResult["models"]>([]);
  const [preferences, setPreferences] = useState<AiPreferencesRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<ModelPreference | "reset" | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [modelsRes, prefsRes] = await Promise.all([
        fetchModelList(),
        fetchAiPreferences(),
      ]);
      setModels(modelsRes.models ?? []);
      setPreferences(prefsRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load AI settings");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave(field: ModelPreference, modelId: string | null) {
    setSaving(field);
    setWarnings([]);
    setError(null);
    try {
      const res = await updateAiPreferences({ [field]: modelId });
      setPreferences(res.preferences);
      setWarnings(res.warnings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save preference");
    } finally {
      setSaving(null);
    }
  }

  async function handleReset() {
    setSaving("reset");
    setWarnings([]);
    setError(null);
    try {
      const prefs = await resetAiPreferences();
      setPreferences(prefs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset preferences");
    } finally {
      setSaving(null);
    }
  }

  function getAvailableOptions(preference: ModelPreference) {
    // For "manual", show all models; for others, show available models
    const filtered = models.filter((m) => {
      if (preference === "manual") return true;
      return m.available !== false;
    });
    return filtered;
  }

  function getPinnedModel(preference: ModelPreference): string | null {
    if (!preferences) return null;
    switch (preference) {
      case "best_free":
        return preferences.best_free_model;
      case "fast":
        return preferences.fast_model;
      case "coding":
        return preferences.coding_model;
      case "manual":
        return preferences.manual_model;
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin" />
            AI Model Manager
          </CardTitle>
          <CardDescription>Loading model catalog and preferences…</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            AI Model Manager
          </CardTitle>
          <CardDescription className="text-destructive">{error}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5" />
          AI Model Manager
        </CardTitle>
        <CardDescription>
          Pin specific FreeLLMAPI models for each role. "Dynamic" means the
          system will auto-pick the best currently-available model from the live
          gateway. Pins are validated against the live model list on save.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {warnings.length > 0 && (
          <div className="space-y-1 text-sm text-amber-400">
            {warnings.map((w, i) => (
              <div key={i} className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-4">
          {(["best_free", "fast", "coding", "manual"] as ModelPreference[]).map(
            (pref) => {
              const options = getAvailableOptions(pref);
              const pinned = getPinnedModel(pref);
              const isSaving = saving === pref;

              return (
                <div key={pref} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{PREFERENCE_LABELS[pref]}</p>
                      <p className="text-sm text-muted-foreground">
                        {PREFERENCE_DESCRIPTIONS[pref]}
                      </p>
                    </div>
                    <Badge variant="outline">{pref === "manual" ? "Manual" : "Auto"}</Badge>
                  </div>
                  <Select
                    value={pinned ?? "auto"}
                    onValueChange={(v) =>
                      handleSave(pref, v === "auto" ? null : v)
                    }
                    disabled={isSaving || models.length === 0}
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={
                          pinned
                            ? options.find((m) => m.id === pinned)?.name ?? pinned
                            : "Dynamic (auto-select best available)"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto" disabled={pref === "manual"}>
                        Dynamic (auto-select)
                      </SelectItem>
                      <Separator />
                      {options.map((m) => (
                        <SelectItem
                          key={m.id}
                          value={m.id}
                          disabled={m.available === false}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span>{m.name ?? m.id}</span>
                            {m.available === false && (
                              <span className="text-xs text-muted-foreground">
                                unavailable
                              </span>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {pinned && (
                    <p className="text-xs text-muted-foreground">
                      Pinned: <code className="font-mono">{pinned}</code>
                    </p>
                  )}
                </div>
              );
            }
          )}
        </div>

        <Separator />

        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">Reset all preferences</p>
            <p className="text-sm text-muted-foreground">
              Clear all pins — every role returns to dynamic resolution.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={handleReset}
            disabled={saving === "reset"}
          >
            {saving === "reset" ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : null}
            Reset to Dynamic
          </Button>
        </div>

        {models.length === 0 && (
          <div className="text-center text-sm text-muted-foreground py-4">
            <p>No models loaded from FreeLLMAPI.</p>
            <p className="mt-1">
              Ensure <code>FREELLMAPI_API_KEY</code> is set and the gateway is
              reachable at <code>http://127.0.0.1:31415/v1</code>.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}