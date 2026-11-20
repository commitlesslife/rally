import { NextResponse } from "next/server";
import {
  ACTIVITY_CATEGORIES,
  AVOID_TAGS,
  HYDERABAD_LOCALITIES,
  INTEREST_TAGS,
  MOOD_OPTIONS,
  SUPPORTED_CITIES,
} from "@/content/taxonomy";

export async function GET() {
  return NextResponse.json({
    cities: SUPPORTED_CITIES,
    localities: HYDERABAD_LOCALITIES,
    categories: ACTIVITY_CATEGORIES,
    interestTags: INTEREST_TAGS,
    moods: MOOD_OPTIONS,
    avoidTags: AVOID_TAGS,
  });
}
