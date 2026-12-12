"use client";

import { Globe } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { SetupNotice } from "@/components/setup-notice";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { isFreellmConfigured } from "@/lib/config";
import { createClient } from "@/lib/supabase/client";

export const metadata = { title: "AI Website Builder" };

const industries = ["technology", "healthcare", "creative"] as const;

export default function WebsiteBuilderPage() {
  const supabase = createClient();
if (!supabase) return null;
  const [brief, setBrief] = useState({
    business_name: "",
    business_description: "",
    industry: "technology",
    services: "",
    target_audience: "",
    design_notes: "",
  });
  const [generating, setGenerating] = useState(false);
  const [websites, setWebsites] = useState<Array<{
    id: string;
    business_name: string | null;
    generation_count: number;
    edit_count: number;
  }>>([]);
  const [selectedWebsite, setSelectedWebsite] = useState<{
    id: string;
    business_name: string | null;
    generation_count: number;
    edit_count: number;
    version: number | null;
    last_error: string | null;
  } | null>(null);
  const [editing, setEditing] = useState(false);
  const [editInstructions, setEditInstructions] = useState("");

  // Load user's websites on mount
  useEffect(() => {
    const loadWebsites = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("websites")
        .select("*")
        .eq("owner_id", user.id)
        .order("generation_count", { ascending: false })
        .limit(20);
      if (data) setWebsites(data as any);
    };
    loadWebsites();
  }, [supabase]);

  const handleGenerate = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setGenerating(true);
    try {
      const payload: Record<string, unknown> = {
        business_name: brief.business_name,
        business_description: brief.business_description,
        industry: brief.industry,
        services: brief.services,
        target_audience: brief.target_audience,
        design_notes: brief.design_notes,
      };

      const { error } = await supabase
        .from("jobs")
        .insert({
          owner_id: user.id,
          type: "website.generate" as const,
          payload,
          max_attempts: 3,
          status: "queued",
        });
      if (error) throw error;

      // Reset form
      setBrief({
        business_name: "",
        business_description: "",
        industry: "technology",
        services: "",
        target_audience: "",
        design_notes: "",
      });
    } catch (err: any) {
      console.error("Generate error:", err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleEdit = (website: any) => {
    setSelectedWebsite(website);
    setEditing(true);
    setEditInstructions("Improve the mobile layout and add a testimonial section with 3 client quotes");
  };

  const handleSaveEdit = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !selectedWebsite) return;
    setEditing(false);
    try {
      const { error } = await supabase
        .from("jobs")
        .insert({
          owner_id: user.id,
          type: "website.edit" as const,
          payload: {
            websiteId: selectedWebsite.id,
            editInstructions: editInstructions,
          },
          max_attempts: 3,
          status: "queued",
        });
      if (error) throw error;
    } catch (err: any) {
      console.error("Edit enqueue error:", err.message);
    }
  };

  const handleDelete = async (websiteId: string) => {
    if (!confirm("Delete this website?")) return;
    await supabase.from("websites").delete().eq("id", websiteId);
    await supabase.from("website_versions").delete().eq("website_id", websiteId);
    setWebsites((websites) => websites.filter((w) => w.id !== websiteId));
    setSelectedWebsite(null);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="AI Website Builder"
        description="Generate complete, industry-matched client websites from a short brief — copy, structure, imagery and styling."
      />

      {!isFreellmConfigured && (
        <SetupNotice
          service="FreeLLMAPI"
          message="Website generation is powered by the FreeLLMAPI gateway. Add your FREELLMAPI_API_KEY to the environment to enable it."
        />
      )}

      {/* Design System Selector */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Design System</CardTitle>
          <CardDescription>
            Choose an industry design system to apply colour, typography and spacing presets.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Select
            onValueChange={(v) => setBrief((prev) => ({ ...prev, industry: v }))}
            defaultValue={brief.industry}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {industries.map((industry) => (
                <SelectItem key={industry} value={industry}>
                  {industry}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Brief form */}
      <Card>
        <CardHeader>
          <CardTitle>Create a new website</CardTitle>
          <CardDescription>
            Enter your business details to generate a responsive website.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Input
              placeholder="Business name"
              value={brief.business_name}
              onChange={(e) => setBrief((prev) => ({ ...prev, business_name: e.target.value }))}
            />
            <textarea
              className="be-input min-h-[100px]"
              placeholder="Business description (e.g. 'We're a boutique bakery in Seattle serving artisanal breads and pastries')"
              value={brief.business_description}
              onChange={(e) => setBrief((prev) => ({ ...prev, business_description: e.target.value }))}
              rows={3}
            />
            <Input
              placeholder="Services (e.g. 'artisanal breads, custom cakes, catering')"
              value={brief.services}
              onChange={(e) => setBrief((prev) => ({ ...prev, services: e.target.value }))}
            />
            <Input
              placeholder="Target audience (e.g. 'families with children, health-conscious adults')"
              value={brief.target_audience}
              onChange={(e) => setBrief((prev) => ({ ...prev, target_audience: e.target.value }))}
            />
            <Input
              placeholder="Design notes (e.g. 'warm colors, elegant fonts, modern layout')"
              value={brief.design_notes}
              onChange={(e) => setBrief((prev) => ({ ...prev, design_notes: e.target.value }))}
            />
            <div>
              <Button
                onClick={handleGenerate}
                disabled={generating}
                className="flex items-center justify-center gap-2"
              >
                {generating ? (
                  <span className="spinner spinner-spin sm:spinner-sm" />
                ) : (
                  <>
                    Generate Website
                    <svg
                      className="h-2 w-2"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Generated websites list */}
      <Card>
        <CardHeader>
          <CardTitle>My Generated Websites</CardTitle>
        </CardHeader>
        <CardContent>
          {websites.length === 0 && (
            <EmptyState
              icon={Globe}
              title="No websites yet"
              description="Select a design system and enter business details above to generate your first website."
            />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {websites.map((website) => (
              <Card key={website.id} className="p-4 hover:shadow-lg transition-shadow">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-medium">{website.business_name || `Website ${website.id.slice(0, 8)}`}</h4>
                    <p className="text-sm text-muted-foreground">
                      {website.generation_count} generations | {website.edit_count} edits
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleEdit(website)}
                      title="Edit"
                    >
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                      >
                        <path d="M8 5v2h2M15 5v2h2M2 12h20M2 19h6M16 21h2M2 15h6m-6 4h6m4-11v7m0-3h4m-4-5v7m-6 9H8m10-6h4m-3 3l3-3m-3 3l3 3m-6-3l3-3m6 3l-3 3m-3 3l-3-3" />
                      </svg>
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete(website.id)}
                      title="Delete"
                      style={{ color: "red" }}
                    >
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                      >
                        <path d="M18 6L6 18M6 6l12 12" />
                      </svg>
                    </Button>
                  </div>
                </div>
                {selectedWebsite?.id === website.id && editing && (
                  <div className="mt-4 p-4 border rounded-lg bg-muted">
                    <h5 className="font-medium mb-2">Edit Website</h5>
                    <p className="text-sm text-muted-foreground mb-3">
                      Apply natural-language edits to the generated website.
                    </p>
                    <textarea
                      className="w-full p-2 rounded border"
                      value={editInstructions}
                      onChange={(e) => setEditInstructions(e.target.value)}
                      placeholder="e.g. Add a testimonial section with 3 client quotes, improve mobile spacing"
                      rows={3}
                    />
                    <div className="flex gap-2 mt-3">
                      <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
                      <Button onClick={handleSaveEdit}>Save Edit</Button>
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}