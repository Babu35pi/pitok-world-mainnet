"use client";

import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { fetchVideos } from "../lib/videos-client";
import { VIDEOS_FEED_KEY, VIDEO_CATEGORIES, type Video, type VideoCategory } from "../lib/videos";
import {
  cardStyle,
  chipStyle,
  headingStyle,
  inputStyle,
  mutedTextStyle,
  primaryButtonStyle,
  secondaryButtonStyle,
} from "../lib/pitok-styles";
import { VideoList } from "./video-feed";

const TRENDING_TAG_LIMIT = 8;

function countTrendingTags(videos: Video[] | undefined): string[] {
  const counts = new Map<string, number>();
  for (const video of videos ?? []) {
    for (const tag of video.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, TRENDING_TAG_LIMIT)
    .map(([tag]) => tag);
}

export function ExploreScreen() {
  const [draftQuery, setDraftQuery] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<VideoCategory | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [hdOnly, setHdOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const searchParams = new URLSearchParams();
  if (query) searchParams.set("q", query);
  if (category) searchParams.set("category", category);
  if (tag) searchParams.set("tag", tag);
  const searchQueryString = searchParams.toString();
  const searchUrl = searchQueryString ? `/api/videos?${searchQueryString}` : VIDEOS_FEED_KEY;

  const { data: results, error, isLoading } = useSWR(searchUrl, fetchVideos);
  const { data: feed } = useSWR(VIDEOS_FEED_KEY, fetchVideos);
  const trendingTags = countTrendingTags(feed);
  const visibleResults = hdOnly ? results?.filter((video) => video.quality === "hd") : results;
  const hasActiveFilters = query !== "" || category !== null || tag !== null || hdOnly;

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setQuery(draftQuery.trim());
  };

  const clearFilters = () => {
    setDraftQuery("");
    setQuery("");
    setCategory(null);
    setTag(null);
    setHdOnly(false);
  };

  return (
    <section aria-labelledby="explore-heading" style={{ display: "grid", gap: 16 }}>
      <h2 id="explore-heading" style={headingStyle}>
        Explore
      </h2>

      <form role="search" onSubmit={handleSearch} style={{ display: "flex", gap: 8 }}>
        <label htmlFor="explore-search" className="sr-only">
          Search videos by title
        </label>
        <input
          id="explore-search"
          type="search"
          value={draftQuery}
          maxLength={60}
          placeholder="Search videos"
          onChange={(event) => setDraftQuery(event.target.value)}
          style={{ ...inputStyle, flex: 1 }}
        />
        <button type="submit" style={primaryButtonStyle}>
          Search
        </button>
      </form>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={() => setShowFilters((open) => !open)}
          aria-expanded={showFilters}
          style={secondaryButtonStyle}
        >
          Filters
        </button>
        {hasActiveFilters && (
          <button type="button" onClick={clearFilters} style={secondaryButtonStyle}>
            Clear filters
          </button>
        )}
      </div>

      {showFilters && (
        <div aria-label="Filters" style={{ ...cardStyle, display: "grid", gap: 12 }}>
          <button
            type="button"
            onClick={() => setHdOnly((on) => !on)}
            aria-pressed={hdOnly}
            style={{ ...chipStyle(hdOnly), justifySelf: "start" }}
          >
            HD only
          </button>
        </div>
      )}

      <div role="group" aria-label="Categories" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {VIDEO_CATEGORIES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={category === option}
            onClick={() => setCategory((current) => (current === option ? null : option))}
            style={chipStyle(category === option)}
          >
            {option.charAt(0).toUpperCase() + option.slice(1)}
          </button>
        ))}
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        <h3 style={{ fontSize: 14, fontWeight: 800 }}>Trending tags</h3>
        {trendingTags.length === 0 ? (
          <p style={mutedTextStyle}>No trending tags yet.</p>
        ) : (
          <div role="group" aria-label="Trending tags" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {trendingTags.map((trendingTag) => (
              <button
                key={trendingTag}
                type="button"
                aria-pressed={tag === trendingTag}
                onClick={() => setTag((current) => (current === trendingTag ? null : trendingTag))}
                style={chipStyle(tag === trendingTag)}
              >
                #{trendingTag}
              </button>
            ))}
          </div>
        )}
      </div>

      <VideoList
        videos={visibleResults}
        isLoading={isLoading}
        error={error}
        emptyMessage="No videos match these filters yet."
      />
    </section>
  );
}
