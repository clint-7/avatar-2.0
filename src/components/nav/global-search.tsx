"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, Loader2, User, Trophy, Star } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/client";
import type { DiscoverProfile } from "@/lib/data/store-types";
import type { PublicFigure } from "@/lib/types";

interface SearchResults {
  query: string;
  people: DiscoverProfile[];
  achievements: { achievement: { id: string; title: string }; author: { username: string } }[];
  figures: PublicFigure[];
}

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (query.trim().length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    timer.current = setTimeout(async () => {
      try {
        const data = await apiFetch<SearchResults>(`/api/search?q=${encodeURIComponent(query.trim())}`);
        setResults(data);
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [query]);

  const empty =
    results && results.people.length === 0 && results.achievements.length === 0 && results.figures.length === 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex h-10 w-full items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 text-sm text-muted-foreground transition-colors hover:border-violetx-500/30 hover:text-foreground"
        >
          <Search className="h-4 w-4" />
          <span className="hidden sm:inline">Search people, achievements, public figures…</span>
          <span className="sm:hidden">Search</span>
        </button>
      </DialogTrigger>
      <DialogContent className="top-[18%] max-w-xl translate-y-0 p-0">
        <div className="border-b border-white/[0.06] p-4">
          <DialogTitle className="sr-only">Search Ascend</DialogTitle>
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people, achievements, public figures…"
              className="h-9 border-0 bg-transparent px-0 focus-visible:ring-0"
            />
            {loading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
          </div>
        </div>
        <div className="max-h-[55vh] overflow-y-auto p-3">
          {!results && !loading ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">Type at least 2 characters to search.</p>
          ) : null}
          {empty ? <p className="px-2 py-6 text-center text-sm text-muted-foreground">No results for “{results?.query}”.</p> : null}
          {results && results.people.length > 0 ? (
            <div className="mb-3">
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">People</p>
              {results.people.map((p) => (
                <Link
                  key={p.profile.id}
                  href={`/@${p.profile.username}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.05]"
                >
                  <User className="h-4 w-4 text-violetx-300" />
                  <div>
                    <div className="text-sm font-medium">{p.profile.display_name}</div>
                    <div className="text-xs text-muted-foreground">@{p.profile.username} · Level {p.profile.level}</div>
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
          {results && results.achievements.length > 0 ? (
            <div className="mb-3">
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Achievements</p>
              {results.achievements.map((a) => (
                <Link
                  key={a.achievement.id}
                  href={`/achievements/${a.achievement.id}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.05]"
                >
                  <Trophy className="h-4 w-4 text-amber-300" />
                  <div>
                    <div className="line-clamp-1 text-sm font-medium">{a.achievement.title}</div>
                    <div className="text-xs text-muted-foreground">by @{a.author.username}</div>
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
          {results && results.figures.length > 0 ? (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Public figures</p>
              {results.figures.map((f) => (
                <Link
                  key={f.id}
                  href={`/famous/${f.slug}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.05]"
                >
                  <Star className="h-4 w-4 text-violetx-300" />
                  <div>
                    <div className="text-sm font-medium">{f.full_name}</div>
                    <div className="text-xs text-muted-foreground">{f.headline}</div>
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
